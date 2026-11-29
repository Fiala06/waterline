import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { and, eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { eventTitle } from '$lib/events';

// a database of its own, with every migration
const dir = mkdtempSync(join(tmpdir(), 'wl-calibration-'));
vi.mock('$env/dynamic/private', () => ({ env: { DATA_DIR: dir } }));
const { db } = await import('./db');
const { equipment, events, users } = await import('./db/schema');
const { upsertUser } = await import('./users');
const { createTank } = await import('./tanks');
const { addEquipment } = await import('./specs');
const { calibrateDoser, listDoses, logDueDoses, logPlugRun, recalcPreview, recalculateDoses, syncDoses } = await import('./dosers');
const { parseDosesForm } = await import('./equipment-form');
const { tankSummary } = await import('./summary');

// One database, and the scheduler's run logs every doser's due dose: the tests go forward in time
// (Nov 1, then Nov 11–24, then Nov 29 on), and each looks at its own tank's days.
// a keeper in Los Angeles: 10:30 there is 18:30Z in November (PST)
const user = (() => {
	const u = upsertUser({ email: 'calibration@example.com', name: 'Keeper' });
	return db.update(users).set({ timeZone: 'America/Los_Angeles' }).where(eq(users.id, u.id)).returning().get();
})();
const tz = user.timeZone;
const newDoser = (name: string) => {
	const tank = createTank(user, { name, type: 'planted', nominalVolumeL: 50 });
	const doser = addEquipment(user.id, tank.id, { type: 'doser', brand: 'BRS', model: '2 Part Doser', specs: {}, installedAt: '2026-10-20', notes: null }, tz);
	return { tank, doser };
};
const fresh = (id: string) => db.select().from(equipment).where(eq(equipment.id, id)).get()!;
const thrive = { id: null, product: 'Thrive+', amountMl: 0.5, at: '10:30', seconds: 60 as number | null, weekdays: null, paused: false };
const dosing = (tankId: string) => db.select().from(events).where(and(eq(events.tankId, tankId), eq(events.category, 'dosing'))).orderBy(events.occurredAt).all();
const gear = (tankId: string, action: string) =>
	db.select().from(events).where(and(eq(events.tankId, tankId), eq(events.category, 'equipment'))).orderBy(events.occurredAt).all().filter((e) => e.data.action === action);

describe('an uncalibrated doser (#371)', () => {
	it('works as before: the amount typed is logged, with no run time or rate', async () => {
		const { tank, doser } = newDoser('Uncalibrated');
		expect(doser).toMatchObject({ flowMlPerMin: null, calibratedAt: null });
		syncDoses(user, doser, [thrive], new Date('2026-11-01T17:00:00Z'));
		expect(listDoses(doser.id)[0]).toMatchObject({ amountMl: 0.5, seconds: 60 });
		await logDueDoses(new Date('2026-11-01T18:32:00Z'));
		const [dose] = dosing(tank.id);
		expect(dose.data).toEqual({ product: 'Thrive+', amount: 0.5, unit: 'mL', auto: true, doser_id: doser.id, dose_id: listDoses(doser.id)[0].id });
		// a plug's run: at the dose's own typed rate, as before
		const run = logPlugRun(user, fresh(doser.id), '2026-11-02T18:30:00.000Z', 30);
		expect(run.data).toMatchObject({ amount: 0.25, seconds: 30, by: 'plug' });
		expect(run.data).not.toHaveProperty('rate');
		// and the form keeps the two fields apart
		const form = new FormData();
		form.set('doses', '1');
		for (const [k, v] of Object.entries({ product: 'Thrive+', amount: '0.5', at: '10:30', seconds: '60' })) form.set(`dose.0.${k}`, v);
		for (let d = 0; d < 7; d++) form.append('dose.0.wd', String(d));
		const errors: Record<string, string> = {};
		expect(parseDosesForm(form, errors, null)).toEqual([expect.objectContaining({ amountMl: 0.5, seconds: 60 })]);
		expect(errors).toEqual({});
		expect(tankSummary(user, tank.id, 30)).toContain('pump not calibrated');
	});
});

describe("recalculating a doser's past doses (#371)", () => {
	const { tank, doser } = newDoser('Recalculated');
	// 0.5 mL typed with 150 s, then 120 s, then 60 s: logged as 0.5 mL each day
	syncDoses(user, doser, [{ ...thrive, seconds: 150 }], new Date('2026-11-11T18:25:00Z'));
	const id = listDoses(doser.id)[0].id;
	const set = (seconds: number | null, at: string) => syncDoses(user, fresh(doser.id), [{ ...thrive, id, seconds }], new Date(at));

	it('previews each entry at the rate, from its own run time or what the doser was set to then, and changes nothing', async () => {
		await logDueDoses(new Date('2026-11-11T18:32:00Z'));
		set(120, '2026-11-18T01:12:00Z');
		await logDueDoses(new Date('2026-11-18T18:32:00Z'));
		set(60, '2026-11-22T04:26:00Z');
		await logDueDoses(new Date('2026-11-22T18:32:00Z'));
		// a run its plug reported, and a day with no run time noted
		logPlugRun(user, fresh(doser.id), '2026-11-23T20:00:00.000Z', 10);
		set(null, '2026-11-24T01:00:00Z');
		await logDueDoses(new Date('2026-11-24T18:32:00Z'));
		// a dose logged by hand isn't the doser's
		db.insert(events).values({ tankId: tank.id, category: 'dosing', occurredAt: '2026-11-20T20:00:00.000Z', note: null, data: { product: 'Thrive+', amount: 2, unit: 'mL' } }).run();
		const before = dosing(tank.id).map((d) => d.data);

		// not calibrated: nothing to preview
		expect(recalcPreview(fresh(doser.id), tz, '2026-11-05', '2026-11-30')).toEqual([]);
		db.update(equipment).set({ flowMlPerMin: 2.2, calibratedAt: '2026-11-29' }).where(eq(equipment.id, doser.id)).run();
		const rows = recalcPreview(fresh(doser.id), tz, '2026-11-05', '2026-11-30');
		expect(rows.map((r) => [r.occurredAt.slice(0, 10), r.was, r.seconds, r.source, r.becomes, r.changes])).toEqual([
			['2026-11-11', 0.5, 150, 'settings', 5.5, true],
			['2026-11-18', 0.5, 120, 'settings', 4.4, true],
			['2026-11-22', 0.5, 60, 'settings', 2.2, true],
			['2026-11-23', 0.08, 10, 'entry', 0.37, true],
			['2026-11-24', 0.5, null, null, null, false]
		]);
		// the date range holds, in the keeper's days
		expect(recalcPreview(fresh(doser.id), tz, '2026-11-18', '2026-11-22').map((r) => r.becomes)).toEqual([4.4, 2.2]);
		expect(dosing(tank.id).map((d) => d.data)).toEqual(before);
	});

	it('changes only the days asked for, keeps what each entry said, and says so in History', () => {
		expect(recalculateDoses(fresh(doser.id), tz, '2026-11-18', '2026-11-23', new Date('2026-11-29T19:00:00Z'))).toBe(3);
		const byDay = new Map(dosing(tank.id).filter((d) => d.data.auto).map((d) => [d.occurredAt.slice(0, 10), d]));
		// outside the range, or with no run time known: as it was
		expect(byDay.get('2026-11-11')!.data).toMatchObject({ amount: 0.5 });
		expect(byDay.get('2026-11-11')!.data).not.toHaveProperty('rate');
		expect(byDay.get('2026-11-24')!.data).toMatchObject({ amount: 0.5 });
		expect(byDay.get('2026-11-18')!.data).toMatchObject({ amount: 4.4, seconds: 120, rate: 2.2, amount_was: 0.5 });
		expect(byDay.get('2026-11-22')!.data).toMatchObject({ amount: 2.2, seconds: 60, rate: 2.2, amount_was: 0.5 });
		expect(byDay.get('2026-11-23')!.data).toMatchObject({ amount: 0.37, seconds: 10, rate: 2.2, amount_was: 0.08, by: 'plug' });
		expect(byDay.get('2026-11-22')!.editedAt).toBe('2026-11-29T19:00:00.000Z');
		expect(eventTitle(byDay.get('2026-11-22')!, user)).toBe('Dosed Thrive+ · 2.2 mL · ran 1 min');
		// the dose logged by hand is untouched
		expect(dosing(tank.id).find((d) => !d.data.auto)!.data).toEqual({ product: 'Thrive+', amount: 2, unit: 'mL' });
		const [line] = gear(tank.id, 'recalculated');
		expect(eventTitle(line, user)).toBe('Recalculated 3 doses of BRS 2 Part Doser at 2.2 mL/min');
		expect(line.data).toMatchObject({ count: 3, rate: 2.2, from: '2026-11-18', to: '2026-11-23' });
		// again: nothing left to change, and no second line
		expect(recalculateDoses(fresh(doser.id), tz, '2026-11-18', '2026-11-23')).toBe(0);
		expect(gear(tank.id, 'recalculated')).toHaveLength(1);
		// at a new rate, the first amount logged is still the one kept
		db.update(equipment).set({ flowMlPerMin: 2 }).where(eq(equipment.id, doser.id)).run();
		expect(recalculateDoses(fresh(doser.id), tz, '2026-11-22', '2026-11-22')).toBe(1);
		expect(byDayOf('2026-11-22')).toMatchObject({ amount: 2, rate: 2, amount_was: 0.5 });
	});
	const byDayOf = (day: string) => dosing(tank.id).find((d) => d.data.auto && d.occurredAt.startsWith(day))!.data;
});

describe('calibrating a doser (#371)', () => {
	const { tank, doser } = newDoser('Calibrated');
	syncDoses(user, doser, [thrive, { ...thrive, product: 'Excel', amountMl: 1, at: '11:00', seconds: null }], new Date('2026-11-21T17:00:00Z'));

	it('saves the rate and the day, keeps each run time and restates its amount, with a line in History', () => {
		const e = calibrateDoser(user, doser, 2.2, new Date('2026-11-29T18:08:00Z'));
		expect(e).toMatchObject({ flowMlPerMin: 2.2, calibratedAt: '2026-11-29' });
		// 60 s is what the pump is set to: it delivers 2.2 mL, not the 0.5 typed; a dose with no run time gets the one its amount takes
		expect(listDoses(doser.id).map((d) => [d.product, d.amountMl, d.seconds])).toEqual([
			['Thrive+', 2.2, 60],
			['Excel', 0.99, 27]
		]);
		const [line] = gear(tank.id, 'calibrated');
		expect(eventTitle(line, user)).toBe('Calibrated BRS 2 Part Doser · 2.2 mL/min');
		expect(line.data).toMatchObject({ equipment_id: doser.id, rate: 2.2, rate_was: null, changes: { flow_rate: [null, '2.2 mL/min'] } });
		expect((line.data.changes as Record<string, string[]>).doses[1]).toBe('Thrive+ 2.2 mL at 10:30 every day · runs 60 s; Excel 0.99 mL at 11:00 every day · runs 27 s');
		// again, at another rate: the old and the new
		calibrateDoser(user, fresh(doser.id), 2, new Date('2026-11-29T18:20:00Z'));
		const again = gear(tank.id, 'calibrated').at(-1)!;
		expect(eventTitle(again, user)).toBe('Calibrated BRS 2 Part Doser · 2.2 → 2 mL/min');
		expect(again.data.changes).toMatchObject({ flow_rate: ['2.2 mL/min', '2 mL/min'] });
		expect(listDoses(doser.id)[0]).toMatchObject({ amountMl: 2, seconds: 60 });
		calibrateDoser(user, fresh(doser.id), 2.2, new Date('2026-11-29T18:25:00Z'));
		// the same rate measured again: the day is kept, and History gets no line
		const lines = gear(tank.id, 'calibrated').length;
		expect(calibrateDoser(user, fresh(doser.id), 2.2, new Date('2026-12-02T18:26:00Z'))).toMatchObject({ flowMlPerMin: 2.2, calibratedAt: '2026-12-02' });
		expect(gear(tank.id, 'calibrated')).toHaveLength(lines);
		db.update(equipment).set({ calibratedAt: '2026-11-29' }).where(eq(equipment.id, doser.id)).run();
	});

	it('logs run time × rate, with both on the entry', async () => {
		await logDueDoses(new Date('2026-11-30T18:32:00Z'));
		const dose = dosing(tank.id).find((d) => d.data.product === 'Thrive+' && d.occurredAt.startsWith('2026-11-30'))!;
		expect(dose.data).toMatchObject({ product: 'Thrive+', amount: 2.2, unit: 'mL', seconds: 60, rate: 2.2, auto: true });
		expect(dose.data).not.toHaveProperty('by');
		expect(eventTitle(dose, user)).toBe('Dosed Thrive+ · 2.2 mL · ran 1 min');
		// a partial or manual run its plug reports: the time it ran at the rate, whatever the dose says
		const run = logPlugRun(user, fresh(doser.id), '2026-12-01T18:30:00.000Z', 10);
		expect(run.data).toMatchObject({ amount: 0.37, seconds: 10, rate: 2.2, by: 'plug' });
		expect(tankSummary(user, tank.id, 30)).toContain('pump 2.2 mL/min, calibrated 2026-11-29');
	});

	it('links the amount and the run time in the form', () => {
		const [row] = listDoses(doser.id);
		const send = (fields: Record<string, string>) => {
			const form = new FormData();
			form.set('doses', '1');
			for (const [k, v] of Object.entries({ id: row.id, product: 'Thrive+', at: '10:30', ...fields })) form.set(`dose.0.${k}`, v);
			for (let d = 0; d < 7; d++) form.append('dose.0.wd', String(d));
			const errors: Record<string, string> = {};
			const [dose] = parseDosesForm(form, errors, 2.2, listDoses(doser.id))!;
			return { amountMl: dose.amountMl, seconds: dose.seconds, errors };
		};
		// the amount changed: the run follows, and the amount is what that run delivers
		expect(send({ amount: '0.5', seconds: '60' })).toEqual({ amountMl: 0.51, seconds: 14, errors: {} });
		expect(send({ amount: '0.5', seconds: '60', by: 'amount' })).toMatchObject({ amountMl: 0.51, seconds: 14 });
		// the run time changed: the amount follows
		expect(send({ amount: '2.2', seconds: '120' })).toEqual({ amountMl: 4.4, seconds: 120, errors: {} });
		expect(send({ amount: '0.5', seconds: '120', by: 'seconds' })).toMatchObject({ amountMl: 4.4, seconds: 120 });
		// a run time alone is enough
		expect(send({ amount: '', seconds: '30' })).toEqual({ amountMl: 1.1, seconds: 30, errors: {} });
		// neither changed: as it was
		expect(send({ amount: '2.2', seconds: '60' })).toEqual({ amountMl: 2.2, seconds: 60, errors: {} });
		// a dose that would run over an hour is turned down
		expect(send({ amount: '500', seconds: '60' }).errors).toHaveProperty(['dose.0.amount']);
		expect(send({ amount: '', seconds: '' }).errors).toHaveProperty(['dose.0.amount']);
	});
});

describe('the migration (#371)', () => {
	it('adds the rate and the day to equipment, empty, and leaves dosers and their doses as they were', () => {
		// a database as it was before: every migration up to the one before this
		const journal = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8')) as { entries: { tag: string }[] };
		const at = journal.entries.findIndex((e) => e.tag === '0082_doser_calibration');
		expect(at).toBeGreaterThan(0);
		const old = mkdtempSync(join(tmpdir(), 'wl-migrations-'));
		mkdirSync(join(old, 'meta'));
		for (const e of journal.entries.slice(0, at)) cpSync(`drizzle/${e.tag}.sql`, join(old, `${e.tag}.sql`));
		writeFileSync(join(old, 'meta', '_journal.json'), JSON.stringify({ ...journal, entries: journal.entries.slice(0, at) }));
		const sqlite = new Database(join(mkdtempSync(join(tmpdir(), 'wl-old-')), 'waterline.db'));
		// rows of their own, without the tank and keeper around them
		sqlite.pragma('foreign_keys = OFF');
		const olddb = drizzle(sqlite);
		migrate(olddb, { migrationsFolder: old });
		const columns = () => (sqlite.prepare('pragma table_info(equipment)').all() as { name: string }[]).map((c) => c.name);
		expect(columns()).not.toContain('flow_ml_per_min');
		sqlite.prepare("insert into equipment (id, tank_id, type, brand, specs) values ('e1', 't1', 'doser', 'BRS', '{}')").run();
		sqlite.prepare("insert into auto_doses (id, tank_id, equipment_id, product, amount_ml, at, seconds) values ('d1', 't1', 'e1', 'Thrive+', 0.5, '10:30', 60)").run();
		sqlite.prepare(`insert into events (id, tank_id, category, occurred_at, data) values ('x1', 't1', 'dosing', '2026-11-22T18:30:00.000Z', '{"product":"Thrive+","amount":0.5,"unit":"mL","auto":true,"doser_id":"e1"}')`).run();

		migrate(olddb, { migrationsFolder: 'drizzle' });
		expect(columns()).toEqual(expect.arrayContaining(['flow_ml_per_min', 'calibrated_at']));
		expect(sqlite.prepare("select brand, flow_ml_per_min, calibrated_at from equipment where id = 'e1'").get()).toEqual({ brand: 'BRS', flow_ml_per_min: null, calibrated_at: null });
		expect(sqlite.prepare("select amount_ml, seconds from auto_doses where id = 'd1'").get()).toEqual({ amount_ml: 0.5, seconds: 60 });
		expect(JSON.parse((sqlite.prepare("select data from events where id = 'x1'").get() as { data: string }).data)).toEqual({ product: 'Thrive+', amount: 0.5, unit: 'mL', auto: true, doser_id: 'e1' });
		sqlite.close();
	});
});
