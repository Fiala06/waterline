import { fail, redirect, type RequestEvent } from "@sveltejs/kit";
import {
  DEFAULT_SERVICE,
  EQUIPMENT_TYPES,
  MAX_PERIODS,
  SPEC_FIELDS,
  equipmentName,
  parseSchedule,
  parseServiceCadence,
  serviceCadenceValue,
  serviceVerb,
  specToDisplay,
  specToStored,
  type EquipmentType,
  type Schedule,
  type SpecField,
} from "$lib/equipment";
import { normalizeBarcode } from "$lib/barcode";
import { doseFromAmount, doseFromSeconds, MAX_DOSES, MAX_SECONDS, rateText } from "$lib/dosers";
import { parseWeekdays, WEEKDAYS } from "$lib/tasks";
import { addDays, dateInZone, isDate, isTime, todayInZone } from "$lib/time";
import { formatNumber } from "$lib/units";
import { and, eq, isNotNull } from "drizzle-orm";
import { db } from "./db";
import { tasks, type Equipment, type User } from "./db/schema";
import { listDoses, syncDoses, type DoseInput } from "./dosers";
import { recentDosingProducts } from "./logs";
import { listProducts } from "./products";
import { setFlash } from "./flash";
import { num, optStr, str } from "./forms";
import {
  addEquipment,
  getEquipment,
  removeEquipment,
  deleteEquipmentAddedByMistake,
  updateEquipment,
  type EquipmentInput,
} from "./specs";
import { createTask } from "./tasks";
import { readPaid } from "./add-livestock";
import { addExpense } from "./expenses";

/** The item's service reminder: its open maintenance task, if any. */
export function serviceTask(equipmentId: string) {
  return db
    .select()
    .from(tasks)
    .where(and(eq(tasks.equipmentId, equipmentId), isNotNull(tasks.nextDue)))
    .get();
}

/**
 * Keep the item's service reminder in step with the form: create it, change
 * its cadence (due again that long after the last service, or from today), or
 * remove it when switched off. Renaming the item also renames its task without
 * moving its due date or clearing a snooze.
 */
export function syncServiceTask(user: User, e: Equipment, days: number | null) {
  const task = serviceTask(e.id);
  const name = `${serviceVerb(e.type)} ${equipmentName(e)}`;
  const today = todayInZone(user.timeZone);
  const from = e.lastServicedAt
    ? dateInZone(e.lastServicedAt, user.timeZone)
    : today;
  const nextDue = (() => {
    const d = addDays(from, days ?? 0);
    return d < today ? today : d;
  })();
  if (!days) {
    if (task) db.delete(tasks).where(eq(tasks.id, task.id)).run();
    return;
  }
  if (!task) {
    createTask(user.id, e.tankId, {
      name,
      kind: "maintenance",
      recurring: true,
      intervalDays: days,
      scheduleMode: "completion",
      nextDue,
      openFormOnDone: false,
      equipmentId: e.id,
    });
  } else if (task.name !== name || task.intervalDays !== days || !task.recurring) {
    const cadenceChanged = task.intervalDays !== days || !task.recurring;
    db.update(tasks)
      .set({
        name,
        ...(cadenceChanged
          ? {
              recurring: true,
              intervalDays: days,
              scheduleMode: "completion" as const,
              nextDue,
              snoozedUntil: null,
            }
          : {}),
      })
      .where(eq(tasks.id, task.id))
      .run();
  }
}

/** A doser's dose as the form holds it (#196): text fields, and the days ticked (every day: all seven). */
export interface DoseFormRow {
  id: string;
  product: string;
  amount: string;
  at: string;
  seconds: string;
  weekdays: number[];
  paused: boolean;
}

/** The doses of a doser for its form, or none for a new item. */
export function doseFormRows(e: Equipment | null): DoseFormRow[] {
  if (!e || e.type !== "doser") return [];
  return listDoses(e.id).map((d) => {
    const days = parseWeekdays(d.weekdays);
    return {
      id: d.id,
      product: d.product,
      amount: formatNumber(d.amountMl, 3),
      at: d.at,
      seconds: d.seconds ? String(d.seconds) : "",
      weekdays: days.length ? days : WEEKDAYS.map((w) => w.day),
      paused: d.paused,
    };
  });
}

/** Products to offer a doser's dose (#196): dosed on the tank before, then saved under Settings › Products. */
export function doseProducts(userId: string, tankId: string): string[] {
  const seen = new Set<string>();
  return [...recentDosingProducts(tankId, 12).map((r) => r.product), ...listProducts(userId).map((p) => p.name.trim())].filter(
    (name) => name && !seen.has(name.toLowerCase()) && seen.add(name.toLowerCase()),
  );
}

/** Form values (display units) for an equipment item. */
export function equipmentFormValues(e: Equipment | null, user: User) {
  const type = (e?.type ?? "filter") as EquipmentType;
  const specs: Record<string, string> = {};
  for (const t of EQUIPMENT_TYPES) {
    for (const f of SPEC_FIELDS[t]) {
      const v = e?.type === t ? e.specs[f.key] : undefined;
      specs[`${t}.${f.key}`] =
        v == null ? "" : typeof v === "number" ? shown(f, v, user) : String(v);
    }
  }
  const schedule = parseSchedule(e?.schedule);
  const task = e ? serviceTask(e.id) : null;
  const serviceEvery = e
    ? serviceCadenceValue(task?.recurring ? task.intervalDays : null)
    : (DEFAULT_SERVICE[type] ?? "off");
  return {
    type,
    brand: e?.brand ?? "",
    model: e?.model ?? "",
    // the product barcode it was scanned from (#147), kept with it
    barcode: e?.barcode ?? "",
    installedAt: e?.installedAt ?? todayInZone(user.timeZone),
    notes: e?.notes ?? "",
    specs,
    // the Service reminder: a preset, or custom with its days
    serviceEvery,
    serviceDays:
      serviceEvery === "custom" && task?.intervalDays
        ? String(task.intervalDays)
        : "",
    // when it runs (#25): all day, or its periods and ramp
    runs: schedule ? "schedule" : "always",
    periods: schedule?.periods ?? [],
    rampMin: schedule?.rampMin ? String(schedule.rampMin) : "0",
    // a doser's doses (#196)
    doses: doseFormRows(e),
    // its pump's rate (#371), mL a minute, once calibrated: amount and run time follow each other
    rate: e?.type === "doser" ? (e.flowMlPerMin ?? null) : null,
  };
}

/**
 * A doser's doses from the form (#196): rows dose.<i>.product, .amount (mL),
 * .at, .seconds, .wd (the days ticked) and .paused, with .id for a row it
 * already had; a row left blank is skipped. undefined when the form has no
 * such fields (an older page, another type), so the item keeps what it had.
 */
export function parseDosesForm(
  form: FormData,
  errors: Record<string, string>,
  /** the pump's calibrated rate (#371), mL a minute: amount and run time are then one thing */
  rate: number | null = null,
  /** the doses it has, to tell which of the two the keeper changed */
  prev: { id: string; amountMl: number; seconds: number | null }[] = [],
): DoseInput[] | undefined {
  if (!form.has("doses")) return undefined;
  const out: DoseInput[] = [];
  for (let i = 0; i < MAX_DOSES; i++) {
    const key = (k: string) => `dose.${i}.${k}`;
    if (!form.has(key("product")) && !form.has(key("at"))) continue;
    const product = str(form, key("product")).slice(0, 80);
    const amountRaw = str(form, key("amount"));
    const at = str(form, key("at"));
    const secondsRaw = str(form, key("seconds"));
    if (!product && !amountRaw && !at) continue;
    const amount = num(form, key("amount"));
    const days = parseWeekdays(form.getAll(key("wd")).map(String).join(","));
    if (!product) errors[key("product")] = "Enter the product it doses.";
    // calibrated: a run time alone is enough, the amount follows from it
    const fromRunOnly = !!rate && !amountRaw && !!secondsRaw;
    if (!fromRunOnly && (amount == null || amount <= 0)) errors[key("amount")] = "Enter how much, in mL.";
    if (!isTime(at)) errors[key("at")] = "Pick a time.";
    let seconds: number | null = null;
    if (secondsRaw) {
      const n = Math.round(Number(secondsRaw));
      if (!Number.isFinite(n) || n < 1 || n > MAX_SECONDS) errors[key("seconds")] = `Enter 1–${MAX_SECONDS} seconds, or leave it out.`;
      else seconds = n;
    }
    if (!days.length) errors[key("wd")] = "Pick at least one day.";
    const id = optStr(form, key("id"), 64);
    let amountMl = amount ?? 0;
    if (rate && !errors[key("amount")] && !errors[key("seconds")]) {
      // one source of truth (#371): the field the keeper changed leads (the form says which; without
      // scripts, the one that differs from what was kept), and the other is worked out from the rate
      const was = prev.find((d) => d.id === id);
      const by = str(form, key("by"));
      const amountSame = !!was && amountRaw === formatNumber(was.amountMl, 3);
      const secondsSame = !!was && seconds === was.seconds;
      if (was && amountSame && secondsSame) {
        amountMl = was.amountMl;
      } else {
        const lead = fromRunOnly || (seconds != null && (by === "seconds" || (by !== "amount" && amountSame && !secondsSame))) ? "seconds" : "amount";
        const linked = lead === "seconds" ? doseFromSeconds(seconds!, rate) : doseFromAmount(amountMl, rate);
        if (linked.seconds > MAX_SECONDS) errors[key("amount")] = `At ${rateText(rate)} that's a run of over ${MAX_SECONDS / 60} minutes.`;
        amountMl = linked.amountMl;
        seconds = linked.seconds;
      }
    }
    out.push({
      id,
      product,
      amountMl,
      at,
      seconds,
      weekdays: days.length === 7 ? null : days.join(","),
      paused: str(form, key("paused")) === "1",
    });
  }
  return out;
}

/**
 * The schedule from the form (#25): "runs" is always or schedule; periods come
 * as periodOn / periodOff pairs, blank pairs skipped. undefined when the form
 * has no such fields (an older page), so the item keeps what it had.
 */
export function parseScheduleForm(
  form: FormData,
  errors: Record<string, string>,
): Schedule | null | undefined {
  if (!form.has("runs")) return undefined;
  if (str(form, "runs") !== "schedule") return null;
  const ons = form.getAll("periodOn").map(String);
  const offs = form.getAll("periodOff").map(String);
  const periods: Schedule["periods"] = [];
  for (let i = 0; i < Math.max(ons.length, offs.length); i++) {
    const on = (ons[i] ?? "").trim();
    const off = (offs[i] ?? "").trim();
    if (!on && !off) continue;
    if (!isTime(on) || !isTime(off)) {
      errors.periods = "Give each period an on and an off time.";
      continue;
    }
    if (on === off) {
      errors.periods = "A period's off time must differ from its on time.";
      continue;
    }
    periods.push({ on, off });
  }
  if (!periods.length && !errors.periods)
    errors.periods = "Add at least one period, or choose All day.";
  const ramp = Math.round(Number(str(form, "rampMin") || 0));
  return {
    periods: periods.slice(0, MAX_PERIODS),
    rampMin: Number.isFinite(ramp) && ramp > 0 ? Math.min(240, ramp) : null,
  };
}

const shown = (f: SpecField, stored: number, user: User) =>
  formatNumber(specToDisplay(f, stored, user), 1);

function parse(form: FormData, user: User, before: Equipment | null) {
  const errors: Record<string, string> = {};
  const type = str(form, "type") as EquipmentType;
  if (!EQUIPMENT_TYPES.includes(type)) errors.type = "Choose a type.";
  const specs: Record<string, unknown> = {};
  for (const f of SPEC_FIELDS[type] ?? []) {
    const key = `spec.${f.key}`;
    if (f.kind === "number") {
      // a number left as shown keeps its exact stored value (no 1200 → 1199.98)
      const old = before?.type === type ? before.specs[f.key] : undefined;
      if (typeof old === "number" && str(form, key) === shown(f, old, user)) {
        specs[f.key] = old;
        continue;
      }
      const v = num(form, key);
      if (v == null) continue;
      if (v < 0) errors[key] = "Enter 0 or more.";
      specs[f.key] = specToStored(f, v, user);
    } else {
      const v = optStr(form, key, 80);
      if (v)
        specs[f.key] =
          f.kind === "select" && !f.options?.includes(v) ? null : v;
    }
  }
  const installedAt = optStr(form, "installedAt");
  if (installedAt && !isDate(installedAt)) errors.installedAt = "Pick a date.";
  const schedule = parseScheduleForm(form, errors);
  // a doser's doses (#196); another type keeps none
  const doses =
    type === "doser"
      ? parseDosesForm(form, errors, before?.type === "doser" ? before.flowMlPerMin : null, before?.type === "doser" ? listDoses(before.id) : [])
      : before?.type === "doser"
        ? []
        : undefined;
  const input: EquipmentInput = {
    type,
    brand: optStr(form, "brand", 60),
    model: optStr(form, "model", 60),
    specs,
    installedAt,
    notes: optStr(form, "notes"),
    ...(schedule !== undefined ? { schedule } : {}),
    // a form without the field (an older page, an import) leaves the barcode as it is
    ...(form.has("barcode") ? { barcode: normalizeBarcode(str(form, "barcode")) } : {}),
  };
  if (!input.brand && !input.model) errors.brand = "Enter a brand or model.";
  const serviceEvery = str(form, "serviceEvery");
  const serviceDays = parseServiceCadence(
    serviceEvery,
    str(form, "serviceDays"),
  );
  if (serviceEvery === "custom" && serviceDays == null)
    errors.serviceDays = "Enter 1–730 days.";
  // a form without the field (an older page) leaves the reminder as it is
  return {
    errors,
    input,
    serviceDays: form.has("serviceEvery") ? serviceDays : undefined,
    doses,
  };
}

/**
 * The form as it was sent, for a save that's refused (#261): without scripts the
 * page is drawn again from these, so nothing typed is lost. Fields the form
 * didn't send keep the item's own values.
 */
export function sentValues(
  form: FormData,
  base: ReturnType<typeof equipmentFormValues>,
): ReturnType<typeof equipmentFormValues> {
  const has = (k: string) => form.has(k);
  const type = EQUIPMENT_TYPES.includes(str(form, "type") as EquipmentType)
    ? (str(form, "type") as EquipmentType)
    : base.type;
  const specs = { ...base.specs };
  for (const f of SPEC_FIELDS[type] ?? [])
    if (has(`spec.${f.key}`)) specs[`${type}.${f.key}`] = str(form, `spec.${f.key}`);
  const doses: DoseFormRow[] = [];
  if (has("doses"))
    for (let i = 0; i < MAX_DOSES; i++) {
      const key = (k: string) => `dose.${i}.${k}`;
      if (!has(key("product")) && !has(key("at"))) continue;
      doses.push({
        id: str(form, key("id")),
        product: str(form, key("product")),
        amount: str(form, key("amount")),
        at: str(form, key("at")),
        seconds: str(form, key("seconds")),
        weekdays: form.getAll(key("wd")).map(Number).filter((d) => Number.isInteger(d)),
        paused: has(key("paused")),
      });
    }
  const ons = form.getAll("periodOn").map(String);
  const offs = form.getAll("periodOff").map(String);
  return {
    ...base,
    type,
    brand: has("brand") ? str(form, "brand") : base.brand,
    model: has("model") ? str(form, "model") : base.model,
    barcode: has("barcode") ? str(form, "barcode") : base.barcode,
    installedAt: has("installedAt") ? str(form, "installedAt") : base.installedAt,
    notes: has("notes") ? str(form, "notes") : base.notes,
    specs,
    serviceEvery: has("serviceEvery") ? str(form, "serviceEvery") : base.serviceEvery,
    serviceDays: has("serviceDays") ? str(form, "serviceDays") : base.serviceDays,
    runs: has("runs") ? (str(form, "runs") === "schedule" ? "schedule" : "always") : base.runs,
    periods: has("periodOn") ? ons.map((on, i) => ({ on, off: offs[i] ?? "" })) : base.periods,
    rampMin: has("rampMin") ? str(form, "rampMin") : base.rampMin,
    doses: has("doses") ? doses : base.doses,
  };
}

export async function saveEquipmentAction(
  event: RequestEvent,
  tankId: string,
  equipmentId: string | null,
) {
  const user = event.locals.user!;
  const form = await event.request.formData();
  const before = equipmentId ? getEquipment(user.id, equipmentId) : null;
  const { errors, input, serviceDays, doses } = parse(form, user, before);
  // a new item's Paid (#402): an expense for it, in Spending
  const paid = equipmentId ? { cents: null } : readPaid(form);
  if ("error" in paid) errors.paid = paid.error;
  if (Object.keys(errors).length)
    return fail(400, { errors, values: sentValues(form, equipmentFormValues(before, user)), paid: str(form, "paid") });
  if (equipmentId) {
    const e = updateEquipment(user.id, equipmentId, input);
    if (serviceDays !== undefined) syncServiceTask(user, e, serviceDays);
    if (doses !== undefined) syncDoses(user, e, doses);
    setFlash(event.cookies, "✓ Equipment saved");
  } else {
    const cents = "cents" in paid ? paid.cents : null;
    // the item and what it cost together, or neither
    const e = db.transaction(() => {
      const e = addEquipment(user.id, tankId, input, user.timeZone);
      // in the keeper's currency as it is now (#307), dated the day it went in
      if (cents != null)
        addExpense(user.id, tankId, { date: e.installedAt ?? todayInZone(user.timeZone), amountCents: cents, category: "equipment", what: equipmentName(e).slice(0, 80), note: null, equipmentId: e.id, currency: user.currency });
      return e;
    });
    if (serviceDays) syncServiceTask(user, e, serviceDays);
    if (doses?.length) syncDoses(user, e, doses);
    setFlash(event.cookies, `✓ ${equipmentName(e)} added${cents != null ? " · logged in Spending" : ""}`);
  }
  redirect(303, `/tanks/${tankId}/equipment`);
}

export function removeEquipmentAction(
  event: RequestEvent,
  equipmentId: string,
) {
  const e = removeEquipment(event.locals.user!.id, equipmentId);
  setFlash(
    event.cookies,
    `${equipmentName(e)} removed${e.tasksRemoved ? " with its reminder" : ""}`,
  );
  redirect(303, `/tanks/${e.tankId}/equipment`);
}

/** Added by mistake (#393): gone altogether, with its History entries. */
export function deleteEquipmentByMistakeAction(event: RequestEvent, equipmentId: string) {
  const e = deleteEquipmentAddedByMistake(event.locals.user!.id, equipmentId);
  setFlash(event.cookies, `${equipmentName(e)} deleted · added by mistake`);
  redirect(303, `/tanks/${e.tankId}/equipment`);
}
