import {
  EQUIPMENT_TYPE_LABEL,
  equipmentName,
  isWithoutType,
  onNowText,
  parseSchedule,
  pausedText,
  scheduleLabel,
  serviceDueText,
  specSummary,
  WITHOUT_TYPES,
  withoutLabel,
} from "$lib/equipment";
import { error, redirect } from "@sveltejs/kit";
import { doseLabel, doseMarks, nextDoseText, rateText } from "$lib/dosers";
import { dosesByEquipment, resumeDose } from "$lib/server/dosers";
import { MAX_RUN_S, PlugError, plugsOfTank, runPlugFor, switchPlug } from "$lib/server/plugs";
import { dosesLoggedBy } from "$lib/server/dosers";
import { runText } from "$lib/events";
import { plugText } from "$lib/plugs";
import { setFlash } from "$lib/server/flash";
import { num, optStr, refuse, str } from "$lib/server/forms";
import { getTank } from "$lib/server/tanks";
import { addPar, deletePar, getEquipment, listPar, scheduledItems, setEquipmentPaused, setWithout } from "$lib/server/specs";
import { safeReturn } from "$lib/server/redirect";
import { PAR_ZONES } from "$lib/par";
import { effectiveDue } from "$lib/tasks";
import { dateInZone, daysBetween, fmtDate, fmtDateLong, fmtMonthYear, fmtWhen, isDate, todayInZone, utcToZoned, zonedToUtc } from "$lib/time";
import { db } from "$lib/server/db";
import { tasks } from "$lib/server/db/schema";
import { listEquipment } from "$lib/server/specs";
import { and, eq, isNotNull } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { readSort, sortRows } from "$lib/sort";
import { refillDue, refillLine } from "$lib/refills";
import { refillStatsFor } from "$lib/server/refills";

/** What a keeper can sort equipment by (#79) */
const SORTS = ["type", "name", "installed", "serviced"] as const;

const since = (d: string | null) => (d ? fmtMonthYear(d) : null);

export const load: PageServerLoad = ({ locals, params, url }) => {
  const user = locals.user!;
  const today = todayInZone(user.timeZone);
  const openTasks = db
    .select()
    .from(tasks)
    .where(and(eq(tasks.tankId, params.id), isNotNull(tasks.nextDue)))
    .all();
  const local = utcToZoned(new Date(), user.timeZone);
  const nowTime = local.time;
  // a doser's doses (#196), by the doser
  const dosesOf = dosesByEquipment(params.id);
  // the smart plugs items run from (#203), by the item
  const plugs = plugsOfTank(params.id);
  // CO₂ cylinders (#368): how long a fill lasts, from the refills logged
  const refills = refillStatsFor(params.id, user.timeZone);
  const view = (e: ReturnType<typeof listEquipment>[number]) => {
    const name = equipmentName(e);
    const task = openTasks.find((t) => t.equipmentId === e.id);
    const due = task && !e.removedAt ? effectiveDue(task) : null;
    const schedule = parseSchedule(e.schedule);
    return {
      // when it runs (#25): "08:00–12:00, 14:00–18:00 · 8 h" and "● On now · off at 12:00"
      schedule: schedule ? { label: scheduleLabel(schedule), now: onNowText(schedule, nowTime) } : null,
      // what a doser puts in (#196): "Next today at 10:00" and "Thrive+ 1 mL at 10:00 every day · runs 30 s", with the last day it was logged
      doses: (e.removedAt ? [] : (dosesOf.get(e.id) ?? [])).map((d) => ({
        id: d.id,
        next: nextDoseText(d, local),
        // a paused doser holds every dose back
        paused: d.paused || !!e.pausedAt,
        label: doseLabel({ ...d, paused: false }),
        last: d.lastLoggedOn ? `last logged ${fmtDate(d.lastLoggedOn)}` : null,
      })),
      // a doser's pump (#371): "Pump 2.2 mL/min · calibrated Nov 29", or a prompt to calibrate it
      pump:
        e.type === "doser" && !e.removedAt
          ? {
              href: `/tanks/${params.id}/equipment/${e.id}/calibrate`,
              line: e.flowMlPerMin ? `Pump ${rateText(e.flowMlPerMin)}${e.calibratedAt ? ` · calibrated ${fmtDate(e.calibratedAt)}` : ""}` : null,
            }
          : null,
      id: e.id,
      type: EQUIPMENT_TYPE_LABEL[e.type],
      name,
      // T2: "Tidewell 200 W" gets "Set 77 °F", not a second "200 W"
      summary: specSummary(e.type, e.specs, user).filter(
        (s) => !name.includes(s),
      ),
      since: since(e.installedAt),
      serviced: e.lastServicedAt
        ? fmtDate(dateInZone(e.lastServicedAt, user.timeZone))
        : null,
      task: task?.name ?? null,
      // "Service due in 12 days" / "✕ Service overdue 3 days", from its reminder
      service: due ? serviceDueText(daysBetween(today, due)) : null,
      notes: e.notes,
      // a CO₂ cylinder (#368): "Last refilled Nov 24 · a fill lasts about 4 months", "▲ Likely running low", and where a refill is logged
      refill:
        e.type === "co2" && !e.removedAt
          ? (() => {
              const s = refills.get(e.id);
              const due = s ? refillDue(s, today) : null;
              return { href: `/tanks/${params.id}/equipment/${e.id}/refills`, line: s ? refillLine(s) : null, low: due?.low ? due.text : null };
            })()
          : null,
      // switched off for a while: "‖ Paused since Nov 3", until Resume
      paused: e.pausedAt ? pausedText(dateInZone(e.pausedAt, user.timeZone), today) : null,
      // its smart plug (#203): "● On · 4.2 W"; Pause and Resume switch it
      // a doser on its plug (#205): "● Running", its last run, and whether the plug reports its runs
      plug: (() => {
        const p = !e.removedAt ? plugs.get(e.id) : undefined;
        if (!p) return null;
        const last = p.runs ? dosesLoggedBy(e, 1)[0] : undefined;
        const secs = typeof last?.data.seconds === "number" ? last.data.seconds : null;
        return {
          ...plugText(p),
          name: p.name,
          runs: p.runs,
          lastRun: last ? `Last ran ${fmtWhen(last.occurredAt, user.timeZone)}${secs != null ? ` · ${runText(secs)}` : ""}` : null,
          unreported: p.runs && !p.hooksAt ? "▲ Runs aren't reported" : null,
        };
      })(),
    };
  };
  const sort = readSort(url, SORTS);
  const current = sortRows(listEquipment(user.id, params.id), sort, (e, k) =>
    k === "type" ? EQUIPMENT_TYPE_LABEL[e.type] : k === "name" ? equipmentName(e) : k === "installed" ? e.installedAt : e.lastServicedAt,
  );
  const items = current.map(view);
  const tank = getTank(user.id, params.id);
  const without = tank.withoutEquipment;
  // PAR readings (#25), reef tanks: the latest at each spot on the map, and every reading listed
  const par = tank.type === "reef" ? listPar(user.id, params.id) : [];
  const latestBySpot = new Map<string, (typeof par)[number]>();
  for (const r of par) if (!latestBySpot.has(r.spot.toLowerCase())) latestBySpot.set(r.spot.toLowerCase(), r);
  return {
    // the day timeline (#25): every item on a schedule, the dosers' doses as ticks (#196), and the time now in the keeper's zone
    timeline: [
      ...scheduledItems(params.id).map((i) => ({ label: i.name, schedule: i.schedule, kind: i.type, marks: [] as string[] })),
      ...current
        .filter((e) => e.type === "doser" && !e.pausedAt && doseMarks(dosesOf.get(e.id) ?? []).length)
        .map((e) => ({ label: equipmentName(e), schedule: { periods: [], rampMin: null }, kind: "doser", marks: doseMarks(dosesOf.get(e.id) ?? []) })),
    ],
    now: nowTime,
    par:
      tank.type === "reef"
        ? {
            // the footprint's shape from the tank's size (2 : 1 when it has none)
            aspect: tank.lengthCm && tank.widthCm ? Math.min(4, Math.max(1, tank.lengthCm / tank.widthCm)) : 2,
            spots: [...latestBySpot.values()].map((r) => ({ id: r.id, spot: r.spot, x: r.x, y: r.y, value: r.value })),
            readings: par.map((r) => ({ id: r.id, spot: r.spot, value: r.value, note: r.note, day: fmtDateLong(dateInZone(r.measuredAt, user.timeZone)) })),
            today,
            zones: PAR_ZONES.map((z) => z.label),
          }
        : null,
    // the tab's toolbar: "4 items"
    toolbarText: items.length
      ? `${items.length} item${items.length === 1 ? "" : "s"}`
      : "",
    items,
    sort,
    past: listEquipment(user.id, params.id, { removed: true }).map(view),
    // Goes without: "No heater" and the like, for the kinds the tank has none of
    withoutOptions: WITHOUT_TYPES.filter(
      (t) => without.includes(t) || !current.some((e) => e.type === t),
    ).map((t) => ({ type: t, label: withoutLabel(t), on: without.includes(t) })),
  };
};

/** Pause or resume one of this tank's items, then back where it was done. */
async function pauseAction(
  { request, locals, params, cookies }: Parameters<Actions[string]>[0],
  paused: boolean,
) {
  const form = await request.formData();
  const e = getEquipment(locals.user!.id, str(form, "id"));
  if (e.tankId !== params.id) error(404, "Equipment not found");
  const name = equipmentName(e);
  // tied to a smart plug (#203): its plug is switched, and the item follows once it has;
  // a doser's (#205) has its schedules on the plug switched off and on instead
  const plug = plugsOfTank(params.id).get(e.id);
  if (plug) {
    try {
      await switchPlug(locals.user!.id, e.id, !paused);
    } catch (err) {
      if (!(err instanceof PlugError)) throw err;
      setFlash(cookies, `✕ ${err.message}, so ${name} is still ${paused ? "on" : "off"}`);
      redirect(303, safeReturn(form.get("from"), `/tanks/${params.id}/equipment`));
    }
    setFlash(
      cookies,
      plug.runs
        ? paused
          ? `‖ ${name} paused · its schedule on the plug is off until you resume it`
          : `✓ ${name} resumed · its schedule on the plug is back on`
        : paused
          ? `‖ ${name} turned off at its plug · it stays in Needs attention until you turn it back on`
          : `✓ ${name} turned back on at its plug`,
    );
    redirect(303, safeReturn(form.get("from"), `/tanks/${params.id}/equipment`));
  }
  setEquipmentPaused(locals.user!.id, e.id, paused, locals.user!.timeZone);
  setFlash(cookies, paused ? `‖ ${name} paused · it stays in Needs attention until you resume it` : `✓ ${name} resumed`);
  redirect(303, safeReturn(form.get("from"), `/tanks/${params.id}/equipment`));
}

export const actions: Actions = {
  /** Switched off for a while on purpose (a doser held back): on the dashboard until it's resumed. */
  pause: (e) => pauseAction(e, true),
  resume: (e) => pauseAction(e, false),
  /** Run for… (#205): its plug on for a while, off by itself after; a doser's run is logged as a dose. */
  run: async ({ request, locals, params, cookies }) => {
    const form = await request.formData();
    const e = getEquipment(locals.user!.id, str(form, "id"));
    if (e.tankId !== params.id || e.removedAt) error(404, "Equipment not found");
    const back = safeReturn(form.get("from"), `/tanks/${params.id}/equipment`);
    const amount = num(form, "amount");
    const seconds = amount == null ? NaN : Math.round(amount * (str(form, "unit") === "min" ? 60 : 1));
    // a flash, not refuse(): Run for… is posted from Overview's Needs attention as well as from here (#269)
    if (!Number.isFinite(seconds) || seconds < 1 || seconds > MAX_RUN_S) {
      setFlash(cookies, `✕ Run it for 1 second to ${MAX_RUN_S / 60} minutes`);
      redirect(303, back);
    }
    try {
      await runPlugFor(locals.user!.id, e.id, seconds);
    } catch (err) {
      if (!(err instanceof PlugError)) throw err;
      setFlash(cookies, `✕ ${err.message}, so ${equipmentName(e)} didn't run`);
      redirect(303, back);
    }
    setFlash(cookies, `● ${equipmentName(e)} running for ${runText(seconds)}`);
    redirect(303, back);
  },
  /** One paused dose of a doser (#196) back on, from Needs attention: from its next time. */
  resumeDose: async ({ request, locals, params, cookies }) => {
    const user = locals.user!;
    const form = await request.formData();
    const e = getEquipment(user.id, str(form, "id"));
    if (e.tankId !== params.id || e.removedAt) error(404, "Equipment not found");
    // like resuming a paused task: anyone who can log to the tank
    getTank(user.id, params.id, "log");
    const dose = resumeDose(user, e, str(form, "dose"));
    setFlash(cookies, dose ? `✓ ${dose.product} on ${equipmentName(e)} resumed` : "That dose isn't paused");
    redirect(303, safeReturn(form.get("from"), `/tanks/${params.id}/equipment`));
  },
  /** PAR readings (#25): a reading at a spot, placed by its zone on the map. */
  par: async ({ request, locals, params, cookies }) => {
    const user = locals.user!;
    const form = await request.formData();
    const value = num(form, "value");
    const spot = str(form, "spot").slice(0, 40);
    const zone = PAR_ZONES.find((z) => z.label === str(form, "zone"));
    const day = str(form, "day") || todayInZone(user.timeZone);
    const errors: Record<string, string> = {};
    if (value == null || value < 0 || value > 5000) errors.value = "Enter the PAR reading (0–5000).";
    if (!zone) errors.zone = "Pick where in the tank.";
    if (!isDate(day) || day > todayInZone(user.timeZone)) errors.day = "Pick a day up to today.";
    if (Object.keys(errors).length) return refuse("par", errors);
    addPar(user.id, params.id, {
      spot: spot || zone!.label,
      x: zone!.x,
      y: zone!.y,
      value: Math.round(value!),
      note: optStr(form, "note", 200),
      measuredAt: zonedToUtc(day, "12:00", user.timeZone).toISOString(),
    });
    setFlash(cookies, `✓ PAR ${Math.round(value!)} at ${spot || zone!.label}`);
    redirect(303, `/tanks/${params.id}/equipment#par`);
  },
  parDelete: async ({ request, locals, params, cookies }) => {
    const r = deletePar(locals.user!.id, params.id, str(await request.formData(), "id"));
    setFlash(cookies, `PAR reading at ${r.spot} deleted`);
    redirect(303, `/tanks/${params.id}/equipment#par`);
  },
  /** Goes without: mark or unmark "No heater" (and the like). */
  without: async ({ request, locals, params, cookies }) => {
    const form = await request.formData();
    const type = form.get("type");
    if (!isWithoutType(type)) error(400, "Unknown equipment");
    const on = form.get("on") === "1";
    setWithout(locals.user!.id, params.id, type, on);
    setFlash(cookies, on ? `✓ ${withoutLabel(type)} in this tank` : `${EQUIPMENT_TYPE_LABEL[type]} no longer marked as none`);
    redirect(303, `/tanks/${params.id}/equipment`);
  },
};
