// A doser's doses (#196): kept with the doser as its settings (the equipment
// form), listed where its equipment is, and logged in History by the scheduler
// at their time, in the owner's time zone, as doses like any other: a dosing
// reminder for the same product is marked done by one, and the tasks that
// follow a dose move with it.
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lt, sql } from 'drizzle-orm';
import { deliveredMl, doseDueOn, doseFromAmount, doseLabel, dosesLabel, parseDosesLabel, rateText, startFrom, type DoseSpec } from '$lib/dosers';
import { equipmentName } from '$lib/equipment';
import { logCompletes } from '$lib/tasks';
import { addDays, utcToZoned, zonedToUtc } from '$lib/time';
import { db } from './db';
import { autoDoses, equipment, equipmentPlugs, events, tanks, tasks, users, type AutoDose, type Equipment, type User } from './db/schema';
import { logger } from './log';
import { completeTask, followLog, isPaused, lastDoneOn } from './tasks';

/** A dose as the form gives it: an existing row's id, or null for a new one. */
export interface DoseInput extends DoseSpec {
	id: string | null;
}

/** A doser's doses, in the order the keeper put them. */
export function listDoses(equipmentId: string): AutoDose[] {
	return db.select().from(autoDoses).where(eq(autoDoses.equipmentId, equipmentId)).orderBy(asc(autoDoses.position), asc(autoDoses.createdAt)).all();
}

/** The doses of each doser still in a tank, by the doser's id. */
export function dosesByEquipment(tankId: string): Map<string, AutoDose[]> {
	const rows = db
		.select({ dose: autoDoses })
		.from(autoDoses)
		.innerJoin(equipment, eq(equipment.id, autoDoses.equipmentId))
		.where(and(eq(autoDoses.tankId, tankId), isNull(equipment.removedAt)))
		.orderBy(asc(autoDoses.position), asc(autoDoses.createdAt))
		.all();
	const out = new Map<string, AutoDose[]>();
	for (const { dose } of rows) out.set(dose.equipmentId, [...(out.get(dose.equipmentId) ?? []), dose]);
	return out;
}

/** Every dose of a tank's dosers (in the tank), each with its doser: "Thrive+ 1 mL at 10:00 every day" for the growing setup and the summary. */
export function autoDoseLines(tankId: string): { itemId: string; item: string; text: string; dose: AutoDose }[] {
	const items = new Map(
		db
			.select()
			.from(equipment)
			.where(and(eq(equipment.tankId, tankId), eq(equipment.type, 'doser'), isNull(equipment.removedAt)))
			.all()
			.map((e) => [e.id, e])
	);
	return [...dosesByEquipment(tankId).entries()].flatMap(([itemId, list]) => {
		const e = items.get(itemId);
		return e ? list.map((dose) => ({ itemId, item: equipmentName(e), text: doseLabel(dose), dose })) : [];
	});
}

/** The doses a tank's dosers have logged, for an export. */
export function dosesOfTanks(tankIds: string[]): AutoDose[] {
	return tankIds.length ? db.select().from(autoDoses).where(inArray(autoDoses.tankId, tankIds)).orderBy(asc(autoDoses.position)).all() : [];
}

/**
 * Keep a doser's doses as the form has them: rows by id are changed, new ones
 * added, the rest removed. A dose made, moved to another time or resumed starts
 * from its next time (startFrom), so a dose set up after its time isn't logged
 * for a day the doser may not have made it. When what it doses changes, History
 * gets a line, as a light's schedule does (#25).
 */
export function syncDoses(user: User, e: Equipment, input: DoseInput[], now = new Date()) {
	const before = listDoses(e.id);
	const local = utcToZoned(now, user.timeZone);
	const keep = new Set<string>();
	db.transaction((tx) => {
		input.forEach((row, i) => {
			const prev = row.id ? before.find((d) => d.id === row.id) : undefined;
			const fields = { product: row.product, amountMl: row.amountMl, at: row.at, seconds: row.seconds, weekdays: row.weekdays, paused: row.paused, position: i };
			if (prev) {
				keep.add(prev.id);
				const restart = prev.at !== row.at || (prev.paused && !row.paused);
				tx.update(autoDoses)
					.set({ ...fields, lastLoggedOn: restart ? startFrom(row, local, prev.lastLoggedOn) : prev.lastLoggedOn })
					.where(eq(autoDoses.id, prev.id))
					.run();
			} else {
				const made = tx
					.insert(autoDoses)
					.values({ ...fields, tankId: e.tankId, equipmentId: e.id, lastLoggedOn: startFrom(row, local, null) })
					.returning()
					.get();
				keep.add(made.id);
			}
		});
		const gone = before.filter((d) => !keep.has(d.id)).map((d) => d.id);
		if (gone.length) tx.delete(autoDoses).where(inArray(autoDoses.id, gone)).run();
	});
	const was = dosesLabel(before);
	const now_ = listDoses(e.id);
	const after = dosesLabel(now_);
	if (was !== after) {
		db.insert(events)
			.values({
				tankId: e.tankId,
				category: 'equipment',
				occurredAt: now.toISOString(),
				note: null,
				data: { action: 'doses', equipment_id: e.id, item: equipmentName(e), doses: after, was, changes: { doses: [was, after] }, list: settingsList(now_) }
			})
			.run();
	}
}

/** What a doser is set to, kept with the History line that says so: the run time each dose had then, for a later recalculation (#371). */
const settingsList = (list: AutoDose[]) => list.map((d) => ({ dose_id: d.id, product: d.product, amountMl: d.amountMl, at: d.at, seconds: d.seconds }));

/**
 * A doser back on after it was paused: each dose starts from its next time, so
 * a dose whose time passed while it was off isn't logged for today.
 */
export function restartDoses(equipmentId: string, timeZone: string, now = new Date()) {
	const local = utcToZoned(now, timeZone);
	for (const d of listDoses(equipmentId))
		db.update(autoDoses).set({ lastLoggedOn: startFrom(d, local, d.lastLoggedOn) }).where(eq(autoDoses.id, d.id)).run();
}

/**
 * Resume one paused dose of a doser (#196), as the form would: from its next
 * time, with the change in History.
 */
export function resumeDose(user: User, e: Equipment, doseId: string) {
	const list = listDoses(e.id);
	if (!list.some((d) => d.id === doseId && d.paused)) return null;
	syncDoses(
		user,
		e,
		list.map((d) => ({ id: d.id, product: d.product, amountMl: d.amountMl, at: d.at, seconds: d.seconds, weekdays: d.weekdays, paused: d.id === doseId ? false : d.paused }))
	);
	return list.find((d) => d.id === doseId)!;
}

/** What a doser has logged, newest first, for its page: read through its tank's History by date (#355). */
export function dosesLoggedBy(e: Pick<Equipment, 'id' | 'tankId'>, limit = 10) {
	return db
		.select()
		.from(events)
		.where(and(eq(events.tankId, e.tankId), eq(events.category, 'dosing'), sql`json_extract(${events.data}, '$.doser_id') = ${e.id}`))
		.orderBy(desc(events.occurredAt))
		.limit(limit)
		.all();
}

/**
 * The scheduler's run (every 5 minutes): each dose whose time has come today,
 * on one of its days, in the owner's time zone, is logged once, at its time.
 * Removed or paused dosers and archived tanks dose nothing here. The tests run
 * it for one tank, so one test's run doesn't log another's doser.
 */
export async function logDueDoses(now = new Date(), onlyTankId?: string): Promise<number> {
	const rows = db
		.select({ dose: autoDoses, item: equipment, tank: tanks, user: users })
		.from(autoDoses)
		.innerJoin(equipment, eq(equipment.id, autoDoses.equipmentId))
		.innerJoin(tanks, eq(tanks.id, autoDoses.tankId))
		.innerJoin(users, eq(users.id, tanks.userId))
		.leftJoin(equipmentPlugs, eq(equipmentPlugs.equipmentId, equipment.id))
		// a doser whose smart plug reports its runs (#205) is logged by them, not by the clock
		.where(and(eq(autoDoses.paused, false), isNull(equipment.removedAt), isNull(equipment.pausedAt), isNull(tanks.archivedAt), isNull(equipmentPlugs.hooksAt), ...(onlyTankId ? [eq(autoDoses.tankId, onlyTankId)] : [])))
		.all();
	let logged = 0;
	for (const r of rows) {
		const local = utcToZoned(now, r.user.timeZone);
		const day = doseDueOn(r.dose, local);
		if (!day) continue;
		try {
			logDose(r.user, r.item, r.dose, day);
			logged++;
		} catch (e) {
			logger.error('server', "A doser's dose couldn't be logged", { tankId: r.tank.id, equipmentId: r.item.id, error: e });
		}
	}
	return logged;
}

/**
 * A run of a doser its smart plug reported (#205): logged as the dose nearest
 * its time of day, the amount from its run time at the pump's calibrated rate
 * (#371), or, uncalibrated, at the dose's own rate (2.5 mL in 30 s: 5 mL a
 * minute), or the dose's amount when either isn't known. A
 * doser with no doses set gets a line in History that it ran. Returns the entry.
 */
export function logPlugRun(user: User, item: Equipment, startedAt: string, seconds: number | null) {
	const local = utcToZoned(new Date(startedAt), user.timeZone);
	const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
	const gap = (t: string) => {
		const d = Math.abs(mins(t) - mins(local.time));
		return Math.min(d, 1440 - d);
	};
	const dose = listDoses(item.id).sort((a, b) => gap(a.at) - gap(b.at))[0];
	if (!dose)
		return db
			.insert(events)
			.values({ tankId: item.tankId, category: 'equipment', occurredAt: startedAt, note: null, data: { action: 'ran', equipment_id: item.id, item: equipmentName(item), ...(seconds != null ? { seconds } : {}), by: 'plug' } })
			.returning()
			.get();
	// calibrated (#371): what the pump delivers in that time; else at the dose's own typed rate
	const amountMl =
		seconds != null && item.flowMlPerMin
			? deliveredMl(seconds, item.flowMlPerMin)
			: seconds != null && dose.seconds
				? Math.round(((dose.amountMl * seconds) / dose.seconds) * 100) / 100
				: dose.amountMl;
	return logDose(user, item, dose, local.date, { at: startedAt, amountMl, seconds });
}

/**
 * One dose, logged for a day at its time: a dosing entry that says the doser
 * made it, the dosing reminder for its product done by it (as a dose logged by
 * hand does, #167), and the tasks that follow a dose due from it (#178).
 */
function logDose(user: User, item: Equipment, dose: AutoDose, date: string, run?: { at: string; amountMl: number; seconds: number | null }) {
	const tz = user.timeZone;
	// a run its smart plug reported (#205): when it really ran, how long, and what that doses
	const at = run?.at ?? zonedToUtc(date, dose.at, tz).toISOString();
	// a calibrated doser (#371): the entry is its run time × the pump's rate, with both kept on it
	const rate = item.flowMlPerMin;
	const seconds = run ? run.seconds : rate && dose.seconds ? dose.seconds : null;
	const amount = run ? run.amountMl : rate && dose.seconds ? deliveredMl(dose.seconds, rate) : dose.amountMl;
	const event = db.transaction((tx) => {
		const made = tx
			.insert(events)
			.values({
				tankId: dose.tankId,
				category: 'dosing',
				occurredAt: at,
				note: null,
				data: {
					product: dose.product,
					amount,
					unit: 'mL',
					auto: true,
					doser_id: item.id,
					dose_id: dose.id,
					...(run ? { by: 'plug' } : {}),
					...(seconds != null ? { seconds } : {}),
					...(rate && seconds != null ? { rate } : {})
				}
			})
			.returning()
			.get();
		if (!dose.lastLoggedOn || dose.lastLoggedOn < date) tx.update(autoDoses).set({ lastLoggedOn: date }).where(eq(autoDoses.id, dose.id)).run();
		return made;
	});
	const product = dose.product.trim().toLowerCase();
	const routine = db
		.select()
		.from(tasks)
		.where(and(eq(tasks.tankId, dose.tankId), eq(tasks.kind, 'dosing'), isNotNull(tasks.nextDue), sql`lower(trim(coalesce(${tasks.product}, ${tasks.name}))) = ${product}`))
		.all()
		.find((t) => !isPaused(t, date) && logCompletes(t, lastDoneOn(t.id, tz), date));
	const done = routine ? completeTask(user.id, routine.id, { at, eventId: event.id, timeZone: tz }) : null;
	if (done?.scheduleMode !== 'after') followLog(dose.tankId, { kind: 'dosing', date, product: dose.product, id: event.id }, tz, done?.id);
	return event;
}

/**
 * Calibrate a doser's pump (#371): the rate it delivers, from a timed run the
 * keeper measured. Each dose keeps its run time (that's what the pump is set
 * to) and its amount becomes what that run delivers; a dose with no run time
 * gets the one its amount takes. History says the old and the new rate, and
 * what it doses now when that changed; the same rate again, with nothing
 * changed, isn't logged. Past entries are left as they are.
 */
export function calibrateDoser(user: User, e: Equipment, rate: number, now = new Date()): Equipment {
	const before = listDoses(e.id);
	const day = utcToZoned(now, user.timeZone).date;
	const updated = db.transaction((tx) => {
		for (const d of before) {
			const next = d.seconds ? { amountMl: deliveredMl(d.seconds, rate), seconds: d.seconds } : doseFromAmount(d.amountMl, rate);
			tx.update(autoDoses).set(next).where(eq(autoDoses.id, d.id)).run();
		}
		return tx.update(equipment).set({ flowMlPerMin: rate, calibratedAt: day }).where(eq(equipment.id, e.id)).returning().get();
	});
	const after = listDoses(e.id);
	const was = dosesLabel(before);
	const label = dosesLabel(after);
	// measured again at the same rate, and nothing it doses changed: the day is kept, History has nothing new to say
	if (e.flowMlPerMin === rate && was === label) return updated;
	db.insert(events)
		.values({
			tankId: e.tankId,
			category: 'equipment',
			occurredAt: now.toISOString(),
			note: null,
			data: {
				action: 'calibrated',
				equipment_id: e.id,
				item: equipmentName(e),
				rate,
				rate_was: e.flowMlPerMin,
				changes: { flow_rate: [e.flowMlPerMin ? rateText(e.flowMlPerMin) : null, rateText(rate)], ...(was !== label ? { doses: [was, label] } : {}) },
				// what it doses at the new rate, for the recalculation of entries logged from here
				...(after.length ? { doses: label, list: settingsList(after) } : {})
			}
		})
		.run();
	return updated;
}

/** One entry of a doser in a recalculation's preview (#371). */
export interface RecalcRow {
	id: string;
	occurredAt: string;
	product: string;
	/** the amount logged, in mL */
	was: number | null;
	/** how long the pump ran: on the entry, or what the doser was set to then; null when neither says */
	seconds: number | null;
	source: 'entry' | 'settings' | null;
	/** the amount at the doser's rate, or null when the run time isn't known */
	becomes: number | null;
	changes: boolean;
}

/**
 * What recalculating a doser's past entries would change (#371): each dose it
 * logged from `from` to `to` (the keeper's days, both included), with its run
 * time and what that delivers at the doser's rate now. The run time is the
 * entry's own when it has one (a plug's run, an entry of a calibrated doser);
 * otherwise what the doser was set to at that time, from its History.
 */
export function recalcPreview(e: Equipment, timeZone: string, from: string, to: string): RecalcRow[] {
	const rate = e.flowMlPerMin;
	if (!rate) return [];
	const start = zonedToUtc(from, '00:00', timeZone).toISOString();
	const end = zonedToUtc(addDays(to, 1), '00:00', timeZone).toISOString();
	const entries = db
		.select()
		.from(events)
		.where(and(eq(events.tankId, e.tankId), eq(events.category, 'dosing'), sql`json_extract(${events.data}, '$.doser_id') = ${e.id}`, gte(events.occurredAt, start), lt(events.occurredAt, end)))
		.orderBy(asc(events.occurredAt))
		.all();
	// what the doser was set to, over time
	const settings = db
		.select()
		.from(events)
		.where(and(eq(events.tankId, e.tankId), eq(events.category, 'equipment'), sql`json_extract(${events.data}, '$.equipment_id') = ${e.id}`, sql`json_extract(${events.data}, '$.action') in ('doses', 'calibrated')`))
		.orderBy(asc(events.occurredAt))
		.all()
		.filter((s) => typeof s.data.doses === 'string')
		.map((s) => ({
			at: s.occurredAt,
			list: (Array.isArray(s.data.list) ? (s.data.list as { dose_id?: string; product: string; amountMl: number; at: string; seconds: number | null }[]) : parseDosesLabel(String(s.data.doses))) as {
				dose_id?: string;
				product: string;
				amountMl: number;
				at: string;
				seconds: number | null;
			}[]
		}));
	const norm = (v: unknown) => String(v ?? '').trim().toLowerCase();
	return entries
		.filter((x) => norm(x.data.unit || 'mL') === 'ml')
		.map((x) => {
			const was = typeof x.data.amount === 'number' ? x.data.amount : null;
			let seconds = typeof x.data.seconds === 'number' && x.data.seconds > 0 ? x.data.seconds : null;
			let source: RecalcRow['source'] = seconds != null ? 'entry' : null;
			if (seconds == null) {
				const then = settings.filter((s) => s.at <= x.occurredAt).at(-1);
				const same = (then?.list ?? []).filter((d) => norm(d.product) === norm(x.data.product));
				const local = utcToZoned(x.occurredAt, timeZone).time;
				const spec = same.find((d) => d.dose_id && d.dose_id === x.data.dose_id) ?? same.find((d) => d.at === local) ?? same.find((d) => d.amountMl === was) ?? (same.length === 1 ? same[0] : undefined);
				if (spec?.seconds) {
					seconds = spec.seconds;
					source = 'settings';
				}
			}
			const becomes = seconds != null ? deliveredMl(seconds, rate) : null;
			return { id: x.id, occurredAt: x.occurredAt, product: String(x.data.product ?? ''), was, seconds, source, becomes, changes: becomes != null && becomes !== was };
		});
}

/**
 * Recalculate a doser's past entries at its rate (#371), on the keeper's say:
 * each entry the preview would change gets its new amount, with its run time
 * and the rate, and keeps what it said before (amount_was). History gets a
 * line that says how many, and for which days. Returns how many changed.
 */
export function recalculateDoses(e: Equipment, timeZone: string, from: string, to: string, now = new Date()): number {
	const rate = e.flowMlPerMin;
	if (!rate) return 0;
	const rows = recalcPreview(e, timeZone, from, to).filter((r) => r.changes);
	if (!rows.length) return 0;
	db.transaction((tx) => {
		for (const r of rows) {
			const x = tx.select().from(events).where(eq(events.id, r.id)).get();
			if (!x) continue;
			tx.update(events)
				.set({ data: { ...x.data, amount: r.becomes, seconds: r.seconds, rate, amount_was: 'amount_was' in x.data ? x.data.amount_was : r.was }, editedAt: now.toISOString() })
				.where(eq(events.id, r.id))
				.run();
		}
		tx.insert(events)
			.values({
				tankId: e.tankId,
				category: 'equipment',
				occurredAt: now.toISOString(),
				note: null,
				data: { action: 'recalculated', equipment_id: e.id, item: equipmentName(e), count: rows.length, rate, from, to }
			})
			.run();
	});
	return rows.length;
}
