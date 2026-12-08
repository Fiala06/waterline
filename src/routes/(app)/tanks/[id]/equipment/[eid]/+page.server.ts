import { error } from "@sveltejs/kit";
import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { rateText } from "$lib/dosers";
import { EQUIPMENT_TYPE_LABEL, serviceDueText } from "$lib/equipment";
import { eventTitle } from "$lib/events";
import { fmtMoney, fmtSums } from "$lib/money";
import { effectiveDue, intervalText } from "$lib/tasks";
import { db } from "$lib/server/db";
import { events, tasks } from "$lib/server/db/schema";
import { dosesLoggedBy } from "$lib/server/dosers";
import {
  doseProducts,
  equipmentFormValues,
  removeEquipmentAction,
  deleteEquipmentByMistakeAction,
  saveEquipmentAction,
} from "$lib/server/equipment-form";
import { expensesForEquipment } from "$lib/server/expenses";
import { getEquipment, knownBrands } from "$lib/server/specs";
import { plugOf } from "$lib/server/plugs";
import { plugText } from "$lib/plugs";
import { getTank, roleOn } from "$lib/server/tanks";
import { dateInZone, daysBetween, fmtDate, fmtMonthYear, todayInZone } from "$lib/time";
import { refillDue, refillLine, refillStats } from "$lib/refills";
import { refillsOf } from "$lib/server/refills";
import type { Actions, PageServerLoad } from "./$types";

const since = (d: string | null) => (d ? fmtMonthYear(d) : null);

export const load: PageServerLoad = ({ locals, params }) => {
  const user = locals.user!;
  const e = getEquipment(user.id, params.eid);
  if (e.tankId !== params.id) error(404, "Equipment not found");
  // what's been logged about it: services, settings, its install and removal
  const history = db
    .select()
    .from(events)
    .where(
      and(
        eq(events.tankId, e.tankId),
        sql`json_extract(${events.data}, '$.equipment_id') = ${e.id}`,
      ),
    )
    .orderBy(desc(events.occurredAt))
    .limit(30)
    .all()
    .map((h) => ({
      id: h.id,
      title: eventTitle(h, user),
      note: h.note,
      day: fmtDate(dateInZone(h.occurredAt, user.timeZone)),
    }));
  const task = db
    .select()
    .from(tasks)
    .where(and(eq(tasks.equipmentId, e.id), isNotNull(tasks.nextDue)))
    .get();
  const today = todayInZone(user.timeZone);
  const due = task ? effectiveDue(task) : null;
  // what it cost (#148): the expenses linked to it
  const spent = expensesForEquipment(e.id);
  return {
    tankId: e.tankId,
    values: equipmentFormValues(e, user),
    brands: knownBrands(user.id),
    products: e.type === "doser" ? doseProducts(user.id, e.tankId) : [],
    today,
    about: {
      kicker: [
        EQUIPMENT_TYPE_LABEL[e.type],
        since(e.installedAt) && `since ${since(e.installedAt)}`,
      ]
        .filter(Boolean)
        .join(" · "),
      serviced: e.lastServicedAt
        ? fmtDate(dateInZone(e.lastServicedAt, user.timeZone))
        : null,
      history,
      task: task
        ? {
            id: task.id,
            name: task.name,
            line: [due && `Next ${fmtDate(due)}`, intervalText(task)]
              .filter(Boolean)
              .join(" · "),
            due:
              due && !e.removedAt
                ? serviceDueText(daysBetween(today, due))
                : null,
          }
        : null,
      // its smart plug (#203), or a way to link one: the owner's
      plug:
        !e.removedAt && roleOn(user.id, getTank(user.id, e.tankId)) === "owner"
          ? (() => {
              const p = plugOf(e.id);
              return { href: `/tanks/${e.tankId}/equipment/${e.id}/plug`, name: p ? (p.name ?? "Shelly plug") : null, status: p ? plugText(p) : null };
            })()
          : null,
      cost: {
        total: fmtSums(spent.totals, user.currency),
        rows: spent.rows.map((x) => ({
          id: x.id,
          what: x.what,
          day: fmtDate(x.date),
          amount: fmtMoney(x.amountCents, x.currency),
          receipt: !!x.receiptType,
        })),
        addHref: `/tanks/${e.tankId}/spending/new?equipment=${e.id}`,
      },
      // a CO₂ cylinder (#368): its last refill, how long a fill lasts, and where refills are logged
      refill:
        e.type === "co2" && !e.removedAt
          ? (() => {
              const s = refillStats(refillsOf(e).map((r) => dateInZone(r.occurredAt, user.timeZone)));
              return { href: `/tanks/${e.tankId}/equipment/${e.id}/refills`, line: refillLine(s), due: refillDue(s, today) };
            })()
          : null,
      // a doser's pump (#371): its rate and the day it was calibrated, or a prompt to; the owner's
      pump:
        e.type === "doser" && !e.removedAt && roleOn(user.id, getTank(user.id, e.tankId)) === "owner"
          ? { href: `/tanks/${e.tankId}/equipment/${e.id}/calibrate`, rate: e.flowMlPerMin ? rateText(e.flowMlPerMin) : null, on: e.calibratedAt ? fmtDate(e.calibratedAt) : null }
          : null,
      // a doser (#196): the doses it logged
      doses:
        e.type === "doser"
          ? dosesLoggedBy(e).map((h) => ({
              id: h.id,
              title: eventTitle(h, user),
              day: fmtDate(dateInZone(h.occurredAt, user.timeZone)),
            }))
          : null,
    },
  };
};

export const actions: Actions = {
  save: (e) => saveEquipmentAction(e, e.params.id, e.params.eid),
  remove: (e) => removeEquipmentAction(e, e.params.eid),
  mistake: (e) => deleteEquipmentByMistakeAction(e, e.params.eid),
};
