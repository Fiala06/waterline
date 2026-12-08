import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

// History by parameter and "out of range" (#394): the tests that read one
// parameter, those with a reading out of its target (as $lib/status says),
// or both; with either, nothing but water tests.
const dir = mkdtempSync(join(tmpdir(), 'wl-history-filters-'));
vi.mock('$env/dynamic/private', () => ({ env: { DATA_DIR: dir } }));
const { db } = await import('./db');
const { tankParameters } = await import('./db/schema');
const { and, eq } = await import('drizzle-orm');
const { historyCounts, historyPage, olderCount } = await import('./history-page');
const { createTank } = await import('./tanks');
const { createEvent, createTest } = await import('./logs');
const { getUser, upsertUser } = await import('./users');

const me = getUser(upsertUser({ email: 'hist-filters@example.com', name: 'H', googleSub: 'g-hist-filters' }).id)!;
const tank = createTank(me, { name: 'Community', type: 'freshwater', nominalVolumeL: 100 });
const param = (key: string) => db.select().from(tankParameters).where(and(eq(tankParameters.tankId, tank.id), eq(tankParameters.key, key))).get()!;
const ph = param('ph');
const no3 = param('no3');
db.update(tankParameters).set({ min: 6.5, max: 7.5 }).where(eq(tankParameters.id, ph.id)).run();
db.update(tankParameters).set({ min: 0, max: 20 }).where(eq(tankParameters.id, no3.id)).run();

const test = (at: string, readings: [string, number][]) =>
	createTest(me.id, tank.id, { takenAt: at, note: null, readings: new Map(readings) }, { timeZone: 'UTC' }).test.id;
const inRange = test('2026-11-01T10:00:00Z', [[ph.id, 7], [no3.id, 10]]);
const highNitrate = test('2026-11-02T10:00:00Z', [[ph.id, 7], [no3.id, 40]]);
const lowPh = test('2026-11-03T10:00:00Z', [[ph.id, 6.0]]);
// exactly on the limit is in range
const onLimit = test('2026-11-04T10:00:00Z', [[no3.id, 20]]);
createEvent(me.id, tank.id, { category: 'note', occurredAt: '2026-11-02T11:00:00Z', note: 'nitrate test', data: {} }, { timeZone: 'UTC' });

const ids = (w: { param?: string; out?: boolean; since?: string }) =>
	historyPage({ tankId: tank.id, since: w.since ?? '0000', cat: 'all', param: w.param, out: w.out }).entries.map((e) => e.row.id).sort();

describe('History filters (#394)', () => {
	it('lists the tests that read a parameter', () => {
		expect(ids({ param: no3.id })).toEqual([inRange, highNitrate, onLimit].sort());
	});
	it('lists the tests with a reading out of range, of any parameter or of one', () => {
		expect(ids({ out: true })).toEqual([highNitrate, lowPh].sort());
		expect(ids({ out: true, param: no3.id })).toEqual([highNitrate]);
		expect(ids({ out: true, param: ph.id })).toEqual([lowPh]);
	});
	it('counts only water tests, and the older ones the same way', () => {
		const w = { since: '0000', param: null, out: true };
		expect(historyCounts(tank.id, w)).toMatchObject({ all: 2, test: 2 });
		expect(historyCounts(tank.id, w).note).toBeUndefined();
		expect(olderCount(tank.id, { since: '2026-11-03T00:00:00Z', out: true }, 'all')).toBe(1);
	});
});
