import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

// Favorites in one tap (#388): Log now saves a ready favorite as its form's
// Save would, the reminder included, and its Undo takes both back; an entry
// can be logged again or pinned with the same fields.
const dir = mkdtempSync(join(tmpdir(), 'wl-favorite-log-'));
vi.mock('$env/dynamic/private', () => ({ env: { DATA_DIR: dir } }));
const { getUser, upsertUser } = await import('./users');
const { createTank } = await import('./tanks');
const { addFavorite } = await import('./favorites');
const { logAgainHref, logFavoriteNow, pinInputs } = await import('./favorite-log');
const { discardLoggedEvent, getEvent } = await import('./logs');
const { createTask, getTask } = await import('./tasks');
const { todayInZone } = await import('$lib/time');

const me = getUser(upsertUser({ email: 'fav-log@example.com', name: 'Fav', googleSub: 'g-fav-log' }).id)!;
const other = getUser(upsertUser({ email: 'fav-log-2@example.com', name: 'Other', googleSub: 'g-fav-log-2' }).id)!;
const tank = createTank(me, { name: 'Planted 60', type: 'planted', nominalVolumeL: 60 });
const now = { date: '', time: '' };

describe('Log now (#388)', () => {
	it('saves a ready dose at once, and Undo takes it away', () => {
		const fav = addFavorite(me.id, { label: 'Daily ferts', tankId: tank.id, kind: 'dosing', fields: { product: 'Thrive', amount: '5', unit: 'mL' } });
		const r = logFavoriteNow(me, fav.id, tank.id, now);
		if ('error' in r) throw new Error(r.error);
		expect(r.label).toBe('Daily ferts');
		expect(getEvent(me.id, r.event.id)).toMatchObject({ category: 'dosing', data: { product: 'Thrive', amount: 5, unit: 'mL' } });
		expect(() => discardLoggedEvent(other.id, r.event.id)).toThrow();
		discardLoggedEvent(me.id, r.event.id);
		expect(() => getEvent(me.id, r.event.id)).toThrow();
	});

	it('marks a due water change done, and Undo puts the reminder back', () => {
		const today = todayInZone(me.timeZone);
		const task = createTask(me.id, tank.id, { name: 'Water change', kind: 'water_change', recurring: true, intervalDays: 7, scheduleMode: 'completion', nextDue: today, openFormOnDone: false });
		const fav = addFavorite(me.id, { label: '40% water change', tankId: null, kind: 'water_change', fields: { amountMode: 'percent', amount: '40', source: 'tap' } });
		const r = logFavoriteNow(me, fav.id, tank.id, now);
		if ('error' in r) throw new Error(r.error);
		expect(r.taskDone).toBe(true);
		expect(getTask(me.id, task.id).nextDue).not.toBe(today);
		discardLoggedEvent(me.id, r.event.id);
		expect(getTask(me.id, task.id).nextDue).toBe(today);
	});

	it("doesn't save one that needs more, or on a tank it isn't for", () => {
		const partial = addFavorite(me.id, { label: 'Dose', tankId: null, kind: 'dosing', fields: { product: 'Thrive' } });
		expect(logFavoriteNow(me, partial.id, tank.id, now)).toEqual({ error: 'Open it to fill in the rest.' });
		const elsewhere = createTank(me, { name: 'Shrimp 20', type: 'freshwater', nominalVolumeL: 20 });
		const fav = addFavorite(me.id, { label: 'Feed', tankId: elsewhere.id, kind: 'feeding', fields: { food: 'Flakes' } });
		expect(() => logFavoriteNow(me, fav.id, tank.id, now)).toThrow();
		// someone else's favorite isn't found
		expect(() => logFavoriteNow(other, fav.id, elsewhere.id, now)).toThrow();
	});
});

describe('Log again and Pin as favorite (#388)', () => {
	it('carry the entry’s fields', () => {
		const fav = addFavorite(me.id, { label: 'Feed', tankId: null, kind: 'feeding', fields: { food: 'Frozen bloodworms', amount: '1', unit: 'cube' } });
		const r = logFavoriteNow(me, fav.id, tank.id, now);
		if ('error' in r) throw new Error(r.error);
		const href = logAgainHref(r.event, me)!;
		expect(href).toMatch(/^\/entries\/event\/new\?/);
		expect(new URL(href, 'http://x').searchParams.get('food')).toBe('Frozen bloodworms');
		expect(pinInputs(r.event, me)).toEqual({ kind: 'feeding', tank: tank.id, food: 'Frozen bloodworms', feedAmount: '1', feedUnit: 'cube' });
	});
});
