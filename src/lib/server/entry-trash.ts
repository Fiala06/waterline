// Undo for a deleted entry (#393). Deleting a test or an event takes it out at
// once, with its readings and photos, but keeps a copy in deleted_entries for
// ten minutes: the entry, its readings, its photos' rows (the files stay on
// disk meanwhile) and everything that pointed at it. Undo puts it all back;
// after that the scheduler clears the copy and removes the photo files.
import { and, eq, inArray, isNull, lt } from 'drizzle-orm';
import { db } from './db';
import {
	deletedEntries,
	events,
	livestock,
	photoLivestock,
	photos,
	photoShares,
	planRuns,
	plants,
	publicPages,
	tankParameters,
	tanks,
	taskCompletions,
	tasks,
	testReadings,
	tests,
	type Event,

	type Test
} from './db/schema';
import { requireRoleOn } from './members';
import { removePhotoFiles } from './photos';

export const UNDO_DELETE_MS = 10 * 60_000;

type Photo = typeof photos.$inferSelect;
type Kind = 'test' | 'event';
type Reading = typeof testReadings.$inferSelect;
type Followed = { id: string; nextDue: string | null; snoozedUntil: string | null };

interface Snapshot {
	entry: Test | Event;
	readings: Reading[];
	photos: Photo[];
	photoLivestock: (typeof photoLivestock.$inferSelect)[];
	photoShares: (typeof photoShares.$inferSelect)[];
	/** what had one of its photos: tanks' covers, public pages' share images, livestock and plants' own photos */
	covers: { tankId: string; photoId: string }[];
	ogImages: { tankId: string; photoId: string }[];
	livestockPhotos: { id: string; photoId: string }[];
	plantPhotos: { id: string; photoId: string }[];
	/** task completions it was the entry of, and the courses and plans started from it */
	completions: string[];
	taskFrom: string[];
	planFrom: string[];
	/** routines that counted from it ("a day after a water change"), as they were */
	followed: Followed[];
}

/**
 * The entry goes, with its readings and photos' rows, and a copy is kept for
 * Undo. Call before the entry's own delete, in the same transaction: the copy
 * reads what still points at it.
 */
export function trashEntry(userId: string, kind: Kind, entry: Test | Event) {
	const id = entry.id;
	const entryPhotos = db
		.select()
		.from(photos)
		.where(kind === 'test' ? eq(photos.testId, id) : eq(photos.eventId, id))
		.all();
	const photoIds = entryPhotos.map((p) => p.id);
	const some = photoIds.length > 0;
	const snapshot: Snapshot = {
		entry,
		readings: kind === 'test' ? db.select().from(testReadings).where(eq(testReadings.testId, id)).all() : [],
		photos: entryPhotos,
		photoLivestock: some ? db.select().from(photoLivestock).where(inArray(photoLivestock.photoId, photoIds)).all() : [],
		photoShares: some ? db.select().from(photoShares).where(inArray(photoShares.photoId, photoIds)).all() : [],
		covers: some
			? db
					.select({ tankId: tanks.id, photoId: tanks.coverPhotoId })
					.from(tanks)
					.where(inArray(tanks.coverPhotoId, photoIds))
					.all()
					.map((r) => ({ tankId: r.tankId, photoId: r.photoId! }))
			: [],
		ogImages: some
			? db
					.select({ tankId: publicPages.tankId, photoId: publicPages.ogPhotoId })
					.from(publicPages)
					.where(inArray(publicPages.ogPhotoId, photoIds))
					.all()
					.map((r) => ({ tankId: r.tankId, photoId: r.photoId! }))
			: [],
		livestockPhotos: some
			? db
					.select({ id: livestock.id, photoId: livestock.photoId })
					.from(livestock)
					.where(inArray(livestock.photoId, photoIds))
					.all()
					.map((r) => ({ id: r.id, photoId: r.photoId! }))
			: [],
		plantPhotos: some
			? db
					.select({ id: plants.id, photoId: plants.photoId })
					.from(plants)
					.where(inArray(plants.photoId, photoIds))
					.all()
					.map((r) => ({ id: r.id, photoId: r.photoId! }))
			: [],
		completions:
			kind === 'event' ? db.select({ id: taskCompletions.id }).from(taskCompletions).where(eq(taskCompletions.eventId, id)).all().map((r) => r.id) : [],
		taskFrom: kind === 'event' ? db.select({ id: tasks.id }).from(tasks).where(eq(tasks.fromEventId, id)).all().map((r) => r.id) : [],
		planFrom: kind === 'event' ? db.select({ id: planRuns.id }).from(planRuns).where(eq(planRuns.fromEventId, id)).all().map((r) => r.id) : [],
		followed: db
			.select({ id: tasks.id, nextDue: tasks.nextDue, snoozedUntil: tasks.snoozedUntil })
			.from(tasks)
			.where(eq(tasks.triggerEntryId, id))
			.all()
	};
	if (some) {
		db.update(tanks).set({ coverPhotoId: null }).where(inArray(tanks.coverPhotoId, photoIds)).run();
		db.update(publicPages).set({ ogPhotoId: null }).where(inArray(publicPages.ogPhotoId, photoIds)).run();
		db.delete(photos).where(inArray(photos.id, photoIds)).run();
	}
	// one copy per entry: deleting it again after an Undo replaces the earlier one
	db.delete(deletedEntries).where(eq(deletedEntries.id, id)).run();
	db.insert(deletedEntries)
		.values({ id, tankId: entry.tankId, kind, deletedBy: userId, deletedAt: new Date().toISOString(), snapshot: snapshot as unknown as Record<string, unknown> })
		.run();
}

/**
 * Undo: the entry back as it was, with its readings, photos and links, for the
 * person who deleted it and within ten minutes. Null when it's too late.
 */
export function restoreEntry(userId: string, id: string, now = Date.now()): { kind: Kind; tankId: string } | null {
	const row = db.select().from(deletedEntries).where(eq(deletedEntries.id, id)).get();
	if (!row || row.deletedBy !== userId || now - Date.parse(row.deletedAt) > UNDO_DELETE_MS) return null;
	requireRoleOn(userId, row.tankId, 'log');
	const s = row.snapshot as unknown as Snapshot;
	db.transaction(() => {
		if (row.kind === 'test') {
			db.insert(tests).values(s.entry as Test).run();
			// a parameter removed since then takes its readings with it
			const params = new Set(
				s.readings.length
					? db
							.select({ id: tankParameters.id })
							.from(tankParameters)
							.where(inArray(tankParameters.id, s.readings.map((r) => r.parameterId)))
							.all()
							.map((r) => r.id)
					: []
			);
			const keep = s.readings.filter((r) => params.has(r.parameterId));
			if (keep.length) db.insert(testReadings).values(keep).run();
		} else {
			db.insert(events).values(s.entry as Event).run();
			if (s.completions.length) db.update(taskCompletions).set({ eventId: id }).where(and(inArray(taskCompletions.id, s.completions), isNull(taskCompletions.eventId))).run();
			if (s.taskFrom.length) db.update(tasks).set({ fromEventId: id }).where(and(inArray(tasks.id, s.taskFrom), isNull(tasks.fromEventId))).run();
			if (s.planFrom.length) db.update(planRuns).set({ fromEventId: id }).where(and(inArray(planRuns.id, s.planFrom), isNull(planRuns.fromEventId))).run();
		}
		if (s.photos.length) {
			db.insert(photos).values(s.photos).run();
			const tagged = s.photoLivestock.filter((t) => db.select({ id: livestock.id }).from(livestock).where(eq(livestock.id, t.livestockId)).get());
			if (tagged.length) db.insert(photoLivestock).values(tagged).onConflictDoNothing().run();
			if (s.photoShares.length) db.insert(photoShares).values(s.photoShares).onConflictDoNothing().run();
			for (const c of s.covers) db.update(tanks).set({ coverPhotoId: c.photoId }).where(and(eq(tanks.id, c.tankId), isNull(tanks.coverPhotoId))).run();
			for (const c of s.ogImages) db.update(publicPages).set({ ogPhotoId: c.photoId }).where(and(eq(publicPages.tankId, c.tankId), isNull(publicPages.ogPhotoId))).run();
			for (const l of s.livestockPhotos) db.update(livestock).set({ photoId: l.photoId }).where(and(eq(livestock.id, l.id), isNull(livestock.photoId))).run();
			for (const p of s.plantPhotos) db.update(plants).set({ photoId: p.photoId }).where(and(eq(plants.id, p.id), isNull(plants.photoId))).run();
		}
		// routines that were waiting on it count from it again, unless they've moved on since
		for (const f of s.followed) {
			db.update(tasks)
				.set({ triggerEntryId: id, nextDue: f.nextDue, snoozedUntil: f.snoozedUntil })
				.where(and(eq(tasks.id, f.id), isNull(tasks.triggerEntryId)))
				.run();
		}
		db.delete(deletedEntries).where(eq(deletedEntries.id, id)).run();
	});
	return { kind: row.kind, tankId: row.tankId };
}

/** The scheduler's tidy-up: copies past their ten minutes go, and their photos' files with them. */
export async function pruneDeletedEntries(now = Date.now()) {
	const before = new Date(now - UNDO_DELETE_MS).toISOString();
	const old = db.select().from(deletedEntries).where(lt(deletedEntries.deletedAt, before)).all();
	if (!old.length) return;
	db.delete(deletedEntries).where(inArray(deletedEntries.id, old.map((r) => r.id))).run();
	const files = old.flatMap((r) => (r.snapshot as unknown as Snapshot).photos ?? []);
	if (files.length) await removePhotoFiles(files);
}
