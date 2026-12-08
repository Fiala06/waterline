import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

// Undo for a deleted entry (#393): it goes at once, with its readings and
// photos, and comes back as it was, with its photos and what pointed at it,
// for the person who deleted it within ten minutes; then it's gone for good,
// photo files and all.
const dir = mkdtempSync(join(tmpdir(), 'wl-entry-trash-'));
vi.mock('$env/dynamic/private', () => ({ env: { DATA_DIR: dir } }));
const { db } = await import('./db');
const { deletedEntries, photos, tankParameters, tanks, taskCompletions, testReadings } = await import('./db/schema');
const { eq } = await import('drizzle-orm');
const { getUser, upsertUser } = await import('./users');
const { createTank } = await import('./tanks');
const { createEvent, createTest, deleteEvent, deleteTest, getEvent, getTest } = await import('./logs');
const { completeTask, createTask } = await import('./tasks');
const { pruneDeletedEntries, restoreEntry, UNDO_DELETE_MS } = await import('./entry-trash');
const { acceptMemberInvites, inviteMember } = await import('./members');
const { addEquipment, addLivestock, changeCount, deleteEquipmentAddedByMistake, deleteLivestockAddedByMistake, getEquipment, getLivestock } = await import('./specs');
const { events, equipment } = await import('./db/schema');

const me = getUser(upsertUser({ email: 'trash@example.com', name: 'Trash', googleSub: 'g-trash' }).id)!;
const friend = getUser(upsertUser({ email: 'trash-friend@example.com', name: 'Friend', googleSub: 'g-trash-friend' }).id)!;
const tank = createTank(me, { name: 'Community 120', type: 'freshwater', nominalVolumeL: 120 });
acceptMemberInvites(friend.email, friend.id, { id: inviteMember(tank, friend.email, 'log', me.id).member.id });
const params = db.select().from(tankParameters).where(eq(tankParameters.tankId, tank.id)).all();

/** A photo on an entry, with its files on disk. */
function photoOn(entry: { eventId?: string; testId?: string }, name: string) {
	const path = `${tank.id}/${name}.jpg`;
	const thumbPath = `${tank.id}/${name}_t.jpg`;
	mkdirSync(join(dir, 'photos', tank.id), { recursive: true });
	for (const p of [path, thumbPath]) writeFileSync(join(dir, 'photos', p), 'jpg');
	return db.insert(photos).values({ tankId: tank.id, ...entry, path, thumbPath, width: 1, height: 1, takenAt: '2026-12-01T10:00:00Z' }).returning().get();
}

describe('deleted entries (#393)', () => {
	it('a test comes back with its readings and photo, once', () => {
		const { test } = createTest(me.id, tank.id, { takenAt: '2026-12-01T10:00:00Z', note: 'weekly', readings: new Map([[params[0].id, 7.2], [params[1].id, 0.25]]) }, { timeZone: 'UTC' });
		const photo = photoOn({ testId: test.id }, 'strip');
		db.update(tanks).set({ coverPhotoId: photo.id }).where(eq(tanks.id, tank.id)).run();

		deleteTest(me.id, test.id);
		expect(() => getTest(me.id, test.id)).toThrow();
		expect(db.select().from(photos).where(eq(photos.id, photo.id)).get()).toBeUndefined();
		expect(db.select().from(tanks).where(eq(tanks.id, tank.id)).get()!.coverPhotoId).toBeNull();
		// the files wait for the Undo
		expect(existsSync(join(dir, 'photos', photo.path))).toBe(true);

		expect(restoreEntry(me.id, test.id)).toEqual({ kind: 'test', tankId: tank.id });
		const back = getTest(me.id, test.id);
		expect(back.test.note).toBe('weekly');
		expect([...back.readings.values()].sort()).toEqual([0.25, 7.2]);
		expect(db.select().from(photos).where(eq(photos.id, photo.id)).get()?.testId).toBe(test.id);
		expect(db.select().from(tanks).where(eq(tanks.id, tank.id)).get()!.coverPhotoId).toBe(photo.id);
		expect(restoreEntry(me.id, test.id)).toBeNull();
	});

	it('an event comes back with the routine completion it was logged by', () => {
		const task = createTask(me.id, tank.id, { name: 'Water change', kind: 'water_change', recurring: true, intervalDays: 7, scheduleMode: 'completion', nextDue: '2026-12-01', openFormOnDone: false });
		const { event } = createEvent(me.id, tank.id, { category: 'water_change', occurredAt: '2026-12-01T11:00:00Z', note: null, data: { percent: 30 } }, { timeZone: 'UTC' });
		completeTask(me.id, task.id, { at: '2026-12-01T11:00:00Z', timeZone: 'UTC', eventId: event.id });
		const done = db.select().from(taskCompletions).where(eq(taskCompletions.taskId, task.id)).get()!;
		expect(done.eventId).toBe(event.id);

		deleteEvent(me.id, event.id);
		expect(db.select().from(taskCompletions).where(eq(taskCompletions.id, done.id)).get()!.eventId).toBeNull();
		restoreEntry(me.id, event.id);
		expect(getEvent(me.id, event.id).data).toEqual({ percent: 30 });
		expect(db.select().from(taskCompletions).where(eq(taskCompletions.id, done.id)).get()!.eventId).toBe(event.id);
	});

	it('only for the person who deleted it, and only for ten minutes', () => {
		const { event } = createEvent(me.id, tank.id, { category: 'note', occurredAt: '2026-12-02T09:00:00Z', note: 'cloudy', data: {} }, { timeZone: 'UTC' });
		deleteEvent(me.id, event.id);
		expect(restoreEntry(friend.id, event.id)).toBeNull();
		expect(restoreEntry(me.id, event.id, Date.now() + UNDO_DELETE_MS + 1000)).toBeNull();
		expect(restoreEntry(me.id, event.id)).not.toBeNull();
	});

	it("a reading whose parameter has gone since stays gone", () => {
		const { test } = createTest(me.id, tank.id, { takenAt: '2026-12-03T10:00:00Z', note: null, readings: new Map([[params[0].id, 7], [params[2].id, 10]]) }, { timeZone: 'UTC' });
		deleteTest(me.id, test.id);
		db.delete(tankParameters).where(eq(tankParameters.id, params[2].id)).run();
		restoreEntry(me.id, test.id);
		expect(db.select().from(testReadings).where(eq(testReadings.testId, test.id)).all().map((r) => r.parameterId)).toEqual([params[0].id]);
	});

	it('after ten minutes it goes for good, with its photo files', async () => {
		const { event } = createEvent(me.id, tank.id, { category: 'note', occurredAt: '2026-12-04T09:00:00Z', note: null, data: {} }, { timeZone: 'UTC' });
		const photo = photoOn({ eventId: event.id }, 'algae');
		deleteEvent(me.id, event.id);
		await pruneDeletedEntries(Date.now() + 60_000);
		expect(existsSync(join(dir, 'photos', photo.path))).toBe(true);
		await pruneDeletedEntries(Date.now() + UNDO_DELETE_MS + 60_000);
		expect(db.select().from(deletedEntries).where(eq(deletedEntries.id, event.id)).get()).toBeUndefined();
		expect(existsSync(join(dir, 'photos', photo.path))).toBe(false);
		expect(existsSync(join(dir, 'photos', photo.thumbPath))).toBe(false);
		expect(restoreEntry(me.id, event.id)).toBeNull();
	});
});

describe('added by mistake (#393)', () => {
	const about = (key: string, id: string) =>
		db.select().from(events).all().filter((e) => (e.data as Record<string, unknown>)[key] === id);

	it('livestock goes with its History entries, and nothing is counted as a loss', () => {
		const { row } = addLivestock(me.id, tank.id, { kind: 'fish', commonName: 'Neon tetra', scientificName: null, count: 6, status: 'in_tank', addedAt: '2026-12-01', source: null });
		changeCount(me.id, row.id, 5, 'loss');
		expect(about('livestock_id', row.id)).toHaveLength(2);
		deleteLivestockAddedByMistake(me.id, row.id);
		expect(() => getLivestock(me.id, row.id)).toThrow();
		expect(about('livestock_id', row.id)).toHaveLength(0);
	});

	it('equipment goes with its History entries; only the owner can', () => {
		const e = addEquipment(me.id, tank.id, { type: 'heater', brand: 'Eheim', model: 'Jäger 100', specs: {}, installedAt: '2026-12-01', notes: null }, 'UTC');
		expect(about('equipment_id', e.id).length).toBeGreaterThan(0);
		expect(() => deleteEquipmentAddedByMistake(friend.id, e.id)).toThrow();
		deleteEquipmentAddedByMistake(me.id, e.id);
		expect(() => getEquipment(me.id, e.id)).toThrow();
		expect(db.select().from(equipment).where(eq(equipment.id, e.id)).get()).toBeUndefined();
		expect(about('equipment_id', e.id)).toHaveLength(0);
	});
});
