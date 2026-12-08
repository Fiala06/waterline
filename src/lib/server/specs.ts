// Equipment, livestock and plants for a tank. Every change also writes an
// event, so History shows what was added, removed, counted or trimmed.
import { error } from "@sveltejs/kit";
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { EQUIPMENT_TYPE_LABEL, equipmentName, parseSchedule, scheduleLabel, scheduleTotalHours, withoutLabel, type EquipmentType, type Schedule, type WithoutType } from "$lib/equipment";
import { MAX_LIVESTOCK_COUNT } from "$lib/livestock";
import { zonedToUtc } from "$lib/time";
import { db } from "./db";
import { requireRoleOn, visibleTo } from "./members";
import {
  equipment,
  equipmentPlugs,
  events,
  livestock,
  parReadings,
  photoLivestock,
  photos,
  plants,
  tanks,
  tasks,
  type Equipment,
  type Livestock,
  type Plant,
} from "./db/schema";
import { getTank } from "./tanks";
import { completeTask } from "./tasks";
import { restartDoses } from "./dosers";
import { removeEntryPhotoFiles } from "./photos";

const now = () => new Date().toISOString();

/** When the change happened and what the History entry says, from the log form. */
export interface EntryMeta {
  at?: string;
  note?: string | null;
  /** the offline queue's id, so a replayed form isn't applied twice */
  clientId?: string | null;
  /** made by an import, undone with it */
  importId?: string | null;
}

/** A History entry, by whoever made the change (#348: "by …" on a shared tank), or null for the app's own (a smart plug). */
function logEvent(
  loggedBy: string | null,
  tankId: string,
  category: "livestock" | "equipment" | "maintenance",
  data: Record<string, unknown>,
  meta: EntryMeta = {},
) {
  return db
    .insert(events)
    .values({
      tankId,
      category,
      occurredAt: meta.at ?? now(),
      note: meta.note ?? null,
      data,
      clientId: meta.clientId ?? null,
      importId: meta.importId ?? null,
      loggedBy,
    })
    .returning()
    .get();
}

/**
 * The counts on a tank's tabs (#242): animals in the tank or in quarantine,
 * plants and equipment still there. A query each, counted in the database
 * rather than by loading every row, since the shell shows them on every page.
 * The tank is one the caller already may see.
 */
export function tankTabCounts(tankId: string) {
  const animals = db
    .select({ n: sql<number>`coalesce(sum(${livestock.count}), 0)` })
    .from(livestock)
    .where(and(eq(livestock.tankId, tankId), isNull(livestock.removedAt), sql`${livestock.status} in ('in_tank', 'quarantine')`))
    .get();
  const plantRows = db.select({ n: count() }).from(plants).where(and(eq(plants.tankId, tankId), isNull(plants.removedAt))).get();
  const items = db.select({ n: count() }).from(equipment).where(and(eq(equipment.tankId, tankId), isNull(equipment.removedAt))).get();
  return { livestock: Number(animals?.n ?? 0), plants: plantRows?.n ?? 0, equipment: items?.n ?? 0 };
}

// ── Equipment ───────────────────────────────────────────────────────────────

export function listEquipment(
  userId: string,
  tankId: string,
  opts: { removed?: boolean } = {},
) {
  getTank(userId, tankId);
  return db
    .select()
    .from(equipment)
    .where(
      and(
        eq(equipment.tankId, tankId),
        opts.removed
          ? isNotNull(equipment.removedAt)
          : isNull(equipment.removedAt),
      ),
    )
    .orderBy(asc(equipment.createdAt))
    .all();
}

export function getEquipment(userId: string, id: string): Equipment {
  const row = db
    .select({ e: equipment })
    .from(equipment)
    .innerJoin(tanks, eq(tanks.id, equipment.tankId))
    .where(and(eq(equipment.id, id), visibleTo(userId)))
    .get();
  if (!row) error(404, "Equipment not found");
  return row.e;
}

export interface EquipmentInput {
  type: EquipmentType;
  brand: string | null;
  model: string | null;
  specs: Record<string, unknown>;
  installedAt: string | null;
  notes: string | null;
  /** when it runs (#25); null or left out: all day */
  schedule?: Schedule | null;
  /** the product barcode it was scanned from (#147); left out: unchanged */
  barcode?: string | null;
}

/** The items of a tank that run on a schedule, for its lighting and the day timeline. */
export function scheduledItems(tankId: string) {
  return db
    .select()
    .from(equipment)
    .where(and(eq(equipment.tankId, tankId), isNull(equipment.removedAt)))
    .orderBy(asc(equipment.createdAt))
    .all()
    .flatMap((e) => {
      const schedule = parseSchedule(e.schedule);
      return schedule ? [{ id: e.id, type: e.type as EquipmentType, name: equipmentName(e), schedule }] : [];
    });
}

/**
 * The tank's own lights / CO₂ times follow its light's and CO₂ item's
 * schedules (#25): first on, last off, and the photoperiod as the hours the
 * light runs in all, so everything that reads the tank sees the same day.
 */
export function syncTankSchedule(tankId: string) {
  const items = scheduledItems(tankId);
  const light = items.find((i) => i.type === "light");
  const co2 = items.find((i) => i.type === "co2");
  const patch: Partial<typeof tanks.$inferInsert> = {};
  if (light) {
    patch.lightsOn = light.schedule.periods[0].on;
    patch.lightsOff = light.schedule.periods.at(-1)!.off;
    patch.photoperiodH = scheduleTotalHours(light.schedule);
  }
  if (co2) {
    patch.co2On = co2.schedule.periods[0].on;
    patch.co2Off = co2.schedule.periods.at(-1)!.off;
  }
  if (Object.keys(patch).length) db.update(tanks).set(patch).where(eq(tanks.id, tankId)).run();
}

export function addEquipment(
  userId: string,
  tankId: string,
  input: EquipmentInput,
  timeZone: string,
  importId: string | null = null,
) {
  // the change and its History entry together, or neither (#348)
  return db.transaction(() => {
    getTank(userId, tankId, "owner");
    const e = db
      .insert(equipment)
      .values({ ...input, tankId, importId })
      .returning()
      .get();
    // an install date without a time goes on that day at noon, in the user's zone
    const at = input.installedAt
      ? zonedToUtc(input.installedAt, "12:00", timeZone).toISOString()
      : now();
    logEvent(
      userId,
      tankId,
      "equipment",
      {
        action: "installed",
        equipment_id: e.id,
        item: equipmentName(e),
        ...(input.schedule ? { schedule: scheduleLabel(input.schedule) } : {}),
      },
      { at, importId },
    );
    if (input.schedule) syncTankSchedule(tankId);
    // a heater added to a tank marked "No heater": it has one now
    const tank = getTank(userId, tankId);
    if (tank.withoutEquipment.includes(e.type)) {
      db.update(tanks)
        .set({ withoutEquipment: tank.withoutEquipment.filter((t) => t !== e.type) })
        .where(eq(tanks.id, tankId))
        .run();
    }
    return e;
  });
}

/** Equipment › Goes without: mark (or unmark) that the tank has no filter, heater, light or CO₂, with a History entry. */
export function setWithout(userId: string, tankId: string, type: WithoutType, on: boolean) {
  // the change and its History entry together, or neither (#348)
  return db.transaction(() => {
    const tank = getTank(userId, tankId, "owner");
    const has = tank.withoutEquipment.includes(type);
    if (has === on) return tank;
    const list = on ? [...tank.withoutEquipment, type] : tank.withoutEquipment.filter((t) => t !== type);
    db.update(tanks).set({ withoutEquipment: list }).where(eq(tanks.id, tankId)).run();
    logEvent(userId, tankId, "equipment", on ? { action: "without", type, item: withoutLabel(type) } : { action: "without_off", type, item: EQUIPMENT_TYPE_LABEL[type] });
    return { ...tank, withoutEquipment: list };
  });
}

export function updateEquipment(
  userId: string,
  id: string,
  input: EquipmentInput,
) {
  // the change and its History entry together, or neither (#348)
  return db.transaction(() => {
    const before = getEquipment(userId, id);
    requireRoleOn(userId, before.tankId, "owner");
    const after = db
      .update(equipment)
      .set(input)
      .where(eq(equipment.id, id))
      .returning()
      .get();
    // Record what changed so charts can mark it ("8 h → 7 h").
    const changes: Record<string, [unknown, unknown]> = {};
    for (const k of new Set([
      ...Object.keys(before.specs),
      ...Object.keys(after.specs),
    ])) {
      if (before.specs[k] !== after.specs[k])
        changes[k] = [before.specs[k] ?? null, after.specs[k] ?? null];
    }
    if (before.brand !== after.brand)
      changes.brand = [before.brand ?? null, after.brand ?? null];
    if (before.model !== after.model)
      changes.model = [before.model ?? null, after.model ?? null];
    // the schedule changed (#25): its own entry, so trends can relate algae or pH to it
    const wasLabel = scheduleLabel(parseSchedule(before.schedule));
    const nowLabel = scheduleLabel(parseSchedule(after.schedule));
    if (wasLabel !== nowLabel) {
      logEvent(userId, after.tankId, "equipment", {
        action: "schedule",
        equipment_id: id,
        item: equipmentName(after),
        schedule: nowLabel,
        was: wasLabel,
        changes: { schedule: [wasLabel, nowLabel] },
      });
      syncTankSchedule(after.tankId);
    }
    if (
      before.brand !== after.brand ||
      before.model !== after.model ||
      Object.keys(changes).length
    ) {
      logEvent(userId, after.tankId, "equipment", {
        action: "adjusted",
        equipment_id: id,
        item: equipmentName(after),
        changes,
      });
    }
    return after;
  });
}

/**
 * Its History entries (the add, recounts, service…), by the id their data
 * carries, with their photos: for an item added by mistake (#393).
 */
function deleteEntriesAbout(tankId: string, category: "livestock" | "equipment", key: "livestock_id" | "equipment_id", id: string) {
  const ids = db
    .select({ id: events.id })
    .from(events)
    .where(and(eq(events.tankId, tankId), eq(events.category, category), sql`json_extract(${events.data}, ${"$." + key}) = ${id}`))
    .all()
    .map((r) => r.id);
  for (const eventId of ids) removeEntryPhotoFiles({ eventId });
  if (ids.length) db.delete(events).where(inArray(events.id, ids)).run();
  return ids.length;
}

/**
 * Added by mistake (#393): the item goes altogether, with the History entries
 * about it, as if it had never been added; its reminders and plug go too.
 * Anything in Spending for it stays there.
 */
export function deleteEquipmentAddedByMistake(userId: string, id: string) {
  return db.transaction(() => {
    const e = getEquipment(userId, id);
    requireRoleOn(userId, e.tankId, "owner");
    db.delete(tasks).where(eq(tasks.equipmentId, id)).run();
    deleteEntriesAbout(e.tankId, "equipment", "equipment_id", id);
    db.delete(equipment).where(eq(equipment.id, id)).run();
    if (e.schedule) syncTankSchedule(e.tankId);
    return e;
  });
}

/** Moves it to past equipment. Its suggested maintenance reminder goes with it. */
export function removeEquipment(
  userId: string,
  id: string,
  meta: EntryMeta & { reasons?: string[] } = {},
) {
  // the change and its History entry together, or neither (#348)
  return db.transaction(() => {
    const e = getEquipment(userId, id);
    requireRoleOn(userId, e.tankId, "owner");
    db.update(equipment)
      .set({ removedAt: meta.at ?? now() })
      .where(eq(equipment.id, id))
      .run();
    const tasksRemoved = db
      .delete(tasks)
      .where(eq(tasks.equipmentId, id))
      .run().changes;
    // its smart plug (#203) is no longer read
    db.delete(equipmentPlugs).where(eq(equipmentPlugs.equipmentId, id)).run();
    const event = logEvent(
      userId,
      e.tankId,
      "equipment",
      {
        action: "removed",
        equipment_id: id,
        item: equipmentName(e),
        reasons: meta.reasons ?? [],
      },
      meta,
    );
    return Object.assign(e, { event, tasksRemoved });
  });
}

/**
 * Pause or resume an item: switched off on purpose for a while (a doser held
 * back), so the dashboard keeps it in Needs attention until it's resumed.
 * History says when, and on resuming, for how long.
 */
export function setEquipmentPaused(userId: string, id: string, paused: boolean, timeZone: string, at = now(), opts: { byPlug?: boolean } = {}) {
  // the change and its History entry together, or neither (#348)
  return db.transaction(() => {
    const e = getEquipment(userId, id);
    requireRoleOn(userId, e.tankId, "log");
    if (e.removedAt) error(400, "That equipment was removed");
    if (!!e.pausedAt === paused) return e;
    db.update(equipment)
      .set({ pausedAt: paused ? at : null })
      .where(eq(equipment.id, id))
      .run();
    logEvent(opts.byPlug ? null : userId, e.tankId, "equipment", {
      action: paused ? "paused" : "resumed",
      equipment_id: id,
      item: equipmentName(e),
      ...(e.pausedAt && !paused ? { paused_at: e.pausedAt } : {}),
      // switched at its smart plug (#203), not in Waterline
      ...(opts.byPlug ? { by: "plug" } : {}),
    }, { at });
    // a doser back on picks its doses up from their next time, not the ones it missed
    if (!paused && e.type === "doser") restartDoses(id, timeZone, new Date(at));
    return { ...e, pausedAt: paused ? at : null };
  });
}

/**
 * A service was logged: the item remembers the date and its service reminder
 * (the maintenance task with its id) is done, so it's due again a cadence later.
 */
export function markServiced(
  userId: string,
  id: string,
  at: string,
  // the keeper's zone works out the next date (#331: UTC put it a day out); the entry
  // it's tied to; and a reminder the entry already marked done, not to be done twice
  opts: { timeZone: string; eventId?: string; alreadyDone?: string | null },
) {
  requireRoleOn(userId, getEquipment(userId, id).tankId, "log");
  db.update(equipment)
    .set({ lastServicedAt: at })
    .where(eq(equipment.id, id))
    .run();
  const task = db
    .select()
    .from(tasks)
    .where(
      and(
        eq(tasks.equipmentId, id),
        isNotNull(tasks.nextDue),
        eq(tasks.kind, "maintenance"),
      ),
    )
    .get();
  if (task && task.id !== opts.alreadyDone)
    completeTask(userId, task.id, {
      at,
      eventId: opts.eventId,
      // a service is always logged in History by whoever calls this
      logged: true,
      timeZone: opts.timeZone,
    });
}

// ── PAR readings (#25): the light over a reef tank, spot by spot ─────────────

export function listPar(userId: string, tankId: string) {
  getTank(userId, tankId);
  return db
    .select()
    .from(parReadings)
    .where(eq(parReadings.tankId, tankId))
    .orderBy(desc(parReadings.measuredAt))
    .all();
}

export function addPar(
  userId: string,
  tankId: string,
  input: { spot: string; x: number; y: number; value: number; note: string | null; measuredAt: string },
) {
  // the change and its History entry together, or neither (#348)
  return db.transaction(() => {
    getTank(userId, tankId, "log");
    const r = db.insert(parReadings).values({ ...input, tankId }).returning().get();
    logEvent(
      userId,
      tankId,
      "equipment",
      { action: "par", par_id: r.id, item: "PAR", spot: input.spot, value: input.value },
      { at: input.measuredAt, note: input.note },
    );
    return r;
  });
}

export function deletePar(userId: string, tankId: string, id: string) {
  // the change and its History entry together, or neither (#348)
  return db.transaction(() => {
    getTank(userId, tankId, "log");
    const r = db.select().from(parReadings).where(and(eq(parReadings.id, id), eq(parReadings.tankId, tankId))).get();
    if (!r) error(404, "Reading not found");
    db.delete(parReadings).where(eq(parReadings.id, id)).run();
    db.delete(events).where(and(eq(events.tankId, tankId), sql`json_extract(${events.data}, '$.par_id') = ${id}`)).run();
    return r;
  });
}

/** Brands the user has on other tanks, for "Tidewell · used in Reef 24". */
export function knownBrands(userId: string) {
  return db
    .select({ brand: equipment.brand, tankName: tanks.name })
    .from(equipment)
    .innerJoin(tanks, eq(tanks.id, equipment.tankId))
    .where(
      and(
        visibleTo(userId),
        isNotNull(equipment.brand),
        ne(equipment.brand, ""),
      ),
    )
    .all()
    .filter(
      (r, i, all) =>
        all.findIndex(
          (x) => x.brand!.toLowerCase() === r.brand!.toLowerCase(),
        ) === i,
    )
    .map((r) => ({ brand: r.brand!, tankName: r.tankName }));
}

// ── Livestock ───────────────────────────────────────────────────────────────

export function listLivestock(
  userId: string,
  tankId: string,
  opts: { removed?: boolean } = {},
) {
  getTank(userId, tankId);
  return db
    .select()
    .from(livestock)
    .where(
      and(
        eq(livestock.tankId, tankId),
        opts.removed
          ? isNotNull(livestock.removedAt)
          : isNull(livestock.removedAt),
      ),
    )
    .orderBy(asc(livestock.createdAt))
    .all();
}

export function getLivestock(userId: string, id: string): Livestock {
  const row = db
    .select({ l: livestock })
    .from(livestock)
    .innerJoin(tanks, eq(tanks.id, livestock.tankId))
    .where(and(eq(livestock.id, id), visibleTo(userId)))
    .get();
  if (!row) error(404, "Livestock not found");
  return row.l;
}

export interface LivestockInput {
  kind: Livestock["kind"];
  commonName: string;
  scientificName: string | null;
  count: number;
  status: Livestock["status"];
  addedAt: string | null;
  source: string | null;
}

/** A current group (not a named pet) of the same species with this status, other than `except`. */
function sameSpecies(
  tankId: string,
  l: Pick<Livestock, "status" | "scientificName" | "commonName">,
  except?: string,
) {
  return db
    .select()
    .from(livestock)
    .where(
      and(
        eq(livestock.tankId, tankId),
        isNull(livestock.removedAt),
        isNull(livestock.nickname),
        eq(livestock.status, l.status),
        except ? ne(livestock.id, except) : undefined,
        l.scientificName
          ? eq(livestock.scientificName, l.scientificName)
          : sql`lower(${livestock.commonName}) = ${l.commonName.toLowerCase()}`,
      ),
    )
    .get();
}

/** Add animals; the same species with the same status adds to the existing count. */
export function addLivestock(
  userId: string,
  tankId: string,
  input: LivestockInput,
  meta: EntryMeta = {},
) {
  // the change and its History entry together, or neither (#348)
  return db.transaction(() => {
    getTank(userId, tankId, "log");
    const same = sameSpecies(tankId, input);
    const row = same
      ? db
          .update(livestock)
          .set({ count: Math.min(same.count + input.count, MAX_LIVESTOCK_COUNT) })
          .where(eq(livestock.id, same.id))
          .returning()
          .get()
      : db
          .insert(livestock)
          .values({ ...input, tankId, importId: meta.importId ?? null })
          .returning()
          .get();
    const event = logEvent(
      userId,
      tankId,
      "livestock",
      {
        action: "added",
        livestock_id: row.id,
        name: row.commonName,
        scientific_name: row.scientificName,
        count: input.count,
        status: input.status,
        delta: input.count,
      },
      meta,
    );
    return { row, event };
  });
}

export type CountReason = "loss" | "rehomed" | "recount" | "added";

/** Change a count (T4). Decreases need a reason; reaching 0 moves it to past livestock. */
export function changeCount(
  userId: string,
  id: string,
  newCount: number,
  reason: CountReason,
  meta: EntryMeta = {},
) {
  // the change and its History entry together, or neither (#348)
  return db.transaction(() => {
    const at = meta.at ?? now();
    const l = getLivestock(userId, id);
    requireRoleOn(userId, l.tankId, "log");
    const delta = newCount - l.count;
    if (delta === 0)
      return Object.assign(l, {
        event: null as typeof events.$inferSelect | null,
      });
    db.update(livestock)
      .set({ count: Math.max(0, newCount), removedAt: newCount <= 0 ? at : null })
      .where(eq(livestock.id, id))
      .run();
    const event = logEvent(
      userId,
      l.tankId,
      "livestock",
      {
        action:
          reason === "recount" ? "recount" : delta > 0 ? "added" : "removed",
        reason: delta > 0 && reason !== "recount" ? null : reason,
        livestock_id: id,
        name: l.commonName,
        nickname: l.nickname,
        count: Math.abs(delta),
        delta,
        from: l.count,
        to: newCount,
      },
      { ...meta, at },
    );
    return Object.assign(getLivestock(userId, id), { event });
  });
}

/**
 * Added by mistake (#393): the animals go altogether, with the History
 * entries about them, so no loss or rehoming is counted.
 */
export function deleteLivestockAddedByMistake(userId: string, id: string) {
  return db.transaction(() => {
    const l = getLivestock(userId, id);
    requireRoleOn(userId, l.tankId, "log");
    deleteEntriesAbout(l.tankId, "livestock", "livestock_id", id);
    db.delete(livestock).where(eq(livestock.id, id)).run();
    return l;
  });
}

/** Quarantine ↔ in tank. Moving in joins an existing group of the same species; a named pet stays its own. */
export function setLivestockStatus(
  userId: string,
  id: string,
  status: Livestock["status"],
) {
  // the change and its History entry together, or neither (#348)
  return db.transaction(() => {
    const l = getLivestock(userId, id);
    requireRoleOn(userId, l.tankId, "log");
    if (l.status === status) return l;
    const same = l.nickname
      ? undefined
      : sameSpecies(l.tankId, { ...l, status }, l.id);
    if (same) {
      db.update(livestock)
        .set({ count: same.count + l.count })
        .where(eq(livestock.id, same.id))
        .run();
      db.delete(livestock).where(eq(livestock.id, id)).run();
    } else {
      db.update(livestock).set({ status }).where(eq(livestock.id, id)).run();
    }
    logEvent(userId, l.tankId, "livestock", {
      action: "status",
      livestock_id: same?.id ?? id,
      name: l.commonName,
      nickname: l.nickname,
      count: l.count,
      status,
    });
    return l;
  });
}

/**
 * Move animals to another of the keeper's tanks (#317): a quarantine tank to
 * the display, or some of a group. Not a loss, a purchase or a rehoming: both
 * tanks get a History entry ("Moved 3 to …", "3 moved in from …") and both
 * lists change together. A whole entry moving keeps its identity (notes, where
 * it came from, the History that follows it); part of a group starts a new
 * entry, or joins the same species there. A pet always moves whole and stays
 * its own. The profile photo stays with the tank it was taken in (it's one of
 * that tank's photos), so it isn't carried over. First slice: tanks the keeper
 * owns. `clientId` makes a resent form a no-op.
 */
export function moveLivestock(
  userId: string,
  id: string,
  toTankId: string,
  count: number,
  opts: { status?: Livestock["status"]; at?: string; clientId?: string | null } = {},
) {
  const l = getLivestock(userId, id);
  const from = getTank(userId, l.tankId, "owner");
  const to = getTank(userId, toTankId, "owner");
  if (to.id === from.id) error(400, "Pick another tank to move them to.");
  if (to.archivedAt) error(400, "That tank is archived. Restore it first.");
  if (l.removedAt) error(400, "These have left the tank.");
  // a resent form: already done
  if (opts.clientId) {
    const done = db.select().from(events).where(and(eq(events.tankId, from.id), eq(events.clientId, opts.clientId))).get();
    if (done) return { id: typeof done.data.to_livestock_id === "string" ? done.data.to_livestock_id : l.id, toTankId: to.id, count: Number(done.data.count) || count };
  }
  const n = l.nickname ? 1 : count;
  if (!Number.isInteger(n) || n < 1 || n > l.count) error(400, `Move from 1 to ${l.count}.`);
  const status = opts.status ?? "in_tank";
  const at = opts.at ?? now();
  const whole = n === l.count;
  return db.transaction(() => {
    const same = l.nickname ? undefined : sameSpecies(to.id, { ...l, status });
    let movedId: string;
    if (same) {
      // joins the group of the same species there
      db.update(livestock).set({ count: Math.min(same.count + n, MAX_LIVESTOCK_COUNT) }).where(eq(livestock.id, same.id)).run();
      if (whole) db.delete(livestock).where(eq(livestock.id, l.id)).run();
      else db.update(livestock).set({ count: l.count - n }).where(eq(livestock.id, l.id)).run();
      movedId = same.id;
    } else if (whole) {
      // the same entry, in its new tank
      db.update(livestock).set({ tankId: to.id, status, photoId: null }).where(eq(livestock.id, l.id)).run();
      movedId = l.id;
    } else {
      db.update(livestock).set({ count: l.count - n }).where(eq(livestock.id, l.id)).run();
      movedId = db
        .insert(livestock)
        .values({ tankId: to.id, kind: l.kind, commonName: l.commonName, scientificName: l.scientificName, count: n, status, addedAt: l.addedAt, source: l.source })
        .returning()
        .get().id;
    }
    const about = { name: l.commonName, scientific_name: l.scientificName, nickname: l.nickname, count: n };
    logEvent(userId, from.id, "livestock", { action: "moved_out", livestock_id: whole && !same ? movedId : l.id, to_livestock_id: movedId, to_tank_id: to.id, to_tank: to.name, ...about, delta: -n }, { at, clientId: opts.clientId ?? null });
    logEvent(userId, to.id, "livestock", { action: "moved_in", livestock_id: movedId, from_livestock_id: l.id, from_tank_id: from.id, from_tank: from.name, status, ...about, delta: n }, { at });
    return { id: movedId, toTankId: to.id, count: n };
  });
}

/**
 * Name an animal, or rename or unname a pet. In a group, naming one takes it
 * out into its own entry ("Corydoras ×6" becomes "×5" and "Pepper"), so each
 * pet has its own photo, notes and history. Returns the pet's entry.
 */
export function nameLivestock(
  userId: string,
  id: string,
  nickname: string | null,
  meta: EntryMeta = {},
) {
  // the change and its History entry together, or neither (#348)
  return db.transaction(() => {
    const l = getLivestock(userId, id);
    requireRoleOn(userId, l.tankId, "log");
    if (l.removedAt)
      error(400, "Livestock that has left the tank can't be renamed");
    nickname = nickname?.trim().slice(0, 60) || null;
    if (nickname === l.nickname) return l;
    if (!nickname && !l.nickname) return l;
    let pet = l;
    if (nickname && !l.nickname && l.count > 1) {
      db.update(livestock)
        .set({ count: l.count - 1 })
        .where(eq(livestock.id, l.id))
        .run();
      pet = db
        .insert(livestock)
        .values({
          tankId: l.tankId,
          kind: l.kind,
          commonName: l.commonName,
          scientificName: l.scientificName,
          count: 1,
          status: l.status,
          addedAt: l.addedAt,
          source: l.source,
          nickname,
        })
        .returning()
        .get();
    } else {
      pet = db
        .update(livestock)
        .set({ nickname })
        .where(eq(livestock.id, l.id))
        .returning()
        .get();
    }
    logEvent(
      userId,
      l.tankId,
      "livestock",
      {
        action: "named",
        livestock_id: pet.id,
        ...(pet.id !== l.id ? { from_id: l.id } : {}),
        name: l.commonName,
        nickname,
        previous: l.nickname,
      },
      meta,
    );
    return pet;
  });
}

/** Notes, where it came from and the profile photo: about the animal, not a change to the tank, so no History entry. A profile photo is also tagged. */
export function updateLivestockDetails(
  userId: string,
  id: string,
  patch: Partial<Pick<Livestock, "notes" | "source" | "photoId">>,
) {
  requireRoleOn(userId, getLivestock(userId, id).tankId, "log");
  if (patch.photoId) tagPhoto(userId, patch.photoId, id, true);
  return db
    .update(livestock)
    .set(patch)
    .where(eq(livestock.id, id))
    .returning()
    .get();
}

// ── Pets in photos ──────────────────────────────────────────────────────────

/** Tag (or untag) a pet in one of its tank's photos. */
export function tagPhoto(
  userId: string,
  photoId: string,
  livestockId: string,
  on: boolean,
) {
  const l = getLivestock(userId, livestockId);
  requireRoleOn(userId, l.tankId, "log");
  const photo = db.select().from(photos).where(eq(photos.id, photoId)).get();
  if (!photo || photo.tankId !== l.tankId) error(404, "Photo not found");
  if (on)
    db.insert(photoLivestock)
      .values({ photoId, livestockId })
      .onConflictDoNothing()
      .run();
  else
    db.delete(photoLivestock)
      .where(
        and(
          eq(photoLivestock.photoId, photoId),
          eq(photoLivestock.livestockId, livestockId),
        ),
      )
      .run();
}

/** The pets tagged in a photo (ids). */
export function photoPets(photoId: string): string[] {
  return db
    .select({ id: photoLivestock.livestockId })
    .from(photoLivestock)
    .where(eq(photoLivestock.photoId, photoId))
    .all()
    .map((r) => r.id);
}

/** A pet's photos, newest first. */
export function petPhotos(userId: string, livestockId: string) {
  getLivestock(userId, livestockId);
  return db
    .select({ id: photos.id, takenAt: photos.takenAt })
    .from(photoLivestock)
    .innerJoin(photos, eq(photos.id, photoLivestock.photoId))
    // a pet moved from another tank (#317): only that tank's photos its viewer can see
    .innerJoin(tanks, eq(tanks.id, photos.tankId))
    .where(and(eq(photoLivestock.livestockId, livestockId), visibleTo(userId)))
    .orderBy(desc(photos.takenAt))
    .all();
}

// ── Plants ──────────────────────────────────────────────────────────────────

export function listPlants(userId: string, tankId: string) {
  getTank(userId, tankId);
  return db
    .select()
    .from(plants)
    .where(and(eq(plants.tankId, tankId), isNull(plants.removedAt)))
    .orderBy(asc(plants.createdAt))
    .all();
}

export function getPlant(userId: string, id: string): Plant {
  const row = db
    .select({ p: plants })
    .from(plants)
    .innerJoin(tanks, eq(tanks.id, plants.tankId))
    .where(and(eq(plants.id, id), visibleTo(userId)))
    .get();
  if (!row) error(404, "Plant not found");
  return row.p;
}

export function addPlant(
  userId: string,
  tankId: string,
  input: Pick<Plant, "name" | "scientificName" | "position" | "status">,
  meta: EntryMeta = {},
) {
  // the change and its History entry together, or neither (#348)
  return db.transaction(() => {
    getTank(userId, tankId, "log");
    const p = db
      .insert(plants)
      .values({ ...input, tankId, importId: meta.importId ?? null })
      .returning()
      .get();
    const event = logEvent(
      userId,
      tankId,
      "livestock",
      {
        action: "added",
        plant_id: p.id,
        name: p.name,
        scientific_name: p.scientificName,
        kind: "plant",
      },
      meta,
    );
    return Object.assign(p, { event });
  });
}

export function updatePlant(
  userId: string,
  id: string,
  patch: Partial<Pick<Plant, "position" | "status" | "photoId">>,
) {
  requireRoleOn(userId, getPlant(userId, id).tankId, "log");
  return db
    .update(plants)
    .set(patch)
    .where(eq(plants.id, id))
    .returning()
    .get();
}

/** Rename a plant (#265), logged in History as "Renamed Java fern to …". */
export function renamePlant(userId: string, id: string, name: string, meta: EntryMeta = {}) {
  // the change and its History entry together, or neither (#348)
  return db.transaction(() => {
    const p = getPlant(userId, id);
    requireRoleOn(userId, p.tankId, "log");
    name = name.trim().slice(0, 80);
    if (!name || name === p.name) return p;
    const renamed = db.update(plants).set({ name }).where(eq(plants.id, id)).returning().get();
    logEvent(
      userId,
      p.tankId,
      "livestock",
      { action: "renamed", plant_id: id, name, previous: p.name, kind: "plant" },
      meta,
    );
    return renamed;
  });
}

export function removePlant(userId: string, id: string, meta: EntryMeta = {}) {
  // the change and its History entry together, or neither (#348)
  return db.transaction(() => {
    const p = getPlant(userId, id);
    requireRoleOn(userId, p.tankId, "log");
    db.update(plants)
      .set({ removedAt: meta.at ?? now() })
      .where(eq(plants.id, id))
      .run();
    const event = logEvent(
      userId,
      p.tankId,
      "livestock",
      { action: "removed", plant_id: id, name: p.name, kind: "plant" },
      meta,
    );
    return Object.assign(p, { event });
  });
}

/** "Log trim": one maintenance entry, and the trimmed plants remember the date. */
/**
 * Undo of a plant's Remove (#258): it's back in the tank, and the removal is
 * taken out of History. Only a plant removed in the last few minutes.
 */
export function restorePlant(userId: string, id: string): Plant | null {
  const p = getPlant(userId, id);
  requireRoleOn(userId, p.tankId, "log");
  if (!p.removedAt || Date.now() - Date.parse(p.removedAt) > 10 * 60_000) return null;
  return db.transaction((tx) => {
    const removal = tx
      .select({ id: events.id })
      .from(events)
      .where(
        and(
          eq(events.tankId, p.tankId),
          eq(events.category, "livestock"),
          sql`json_extract(${events.data}, '$.action') = 'removed'`,
          sql`json_extract(${events.data}, '$.plant_id') = ${id}`,
        ),
      )
      .orderBy(desc(events.occurredAt))
      .get();
    if (removal) tx.delete(events).where(eq(events.id, removal.id)).run();
    return tx.update(plants).set({ removedAt: null }).where(eq(plants.id, id)).returning().get();
  });
}

export function logTrim(
  userId: string,
  tankId: string,
  plantIds: string[],
  note: string | null,
) {
  // the change and its History entry together, or neither (#348)
  return db.transaction(() => {
    // a trim is logged, so "view" can't (#106)
    requireRoleOn(userId, tankId, "log");
    const mine = listPlants(userId, tankId).filter((p) =>
      plantIds.includes(p.id),
    );
    if (!mine.length) error(400, "Choose at least one plant");
    const at = now();
    for (const p of mine)
      db.update(plants)
        .set({ lastTrimmedAt: at })
        .where(eq(plants.id, p.id))
        .run();
    return logEvent(
      userId,
      tankId,
      "maintenance",
      { actions: ["Trimmed plants"], plants: mine.map((p) => p.name) },
      { note, at },
    );
  });
}
