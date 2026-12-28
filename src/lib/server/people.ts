// People on the server (#27): everyone with an account, for Server settings ›
// People, and what an admin can do about them.
import { error } from '@sveltejs/kit';
import { and, count, eq, inArray, isNotNull, isNull, ne } from 'drizzle-orm';
import { join } from 'node:path';
import { env } from '$env/dynamic/private';
import { db } from './db';
import { assistantTokens, calendarFeeds, invites, oauthCodes, photos, tankMembers, tanks, users, type User } from './db/schema';
import { avatarFile, ownAvatarFile } from './avatar';
import { removeFiles } from './files';
import { exportIdsOf, removeExportFiles } from './export';
import { logger } from './log';
import { removeRestoreUploads } from './restore';
import { adminEmail, googleClient } from './sign-in';
import { LOCAL_ADMIN_FALLBACK_EMAIL } from './users';

export type SignInKind = 'google' | 'oidc' | 'local' | 'invited' | 'none';

/** How a person signs in: their Google account, the other provider, the local admin login, or an invitation they accepted but haven't used yet. */
export function signInKind(u: User, acceptedInvite: boolean): SignInKind {
	if (u.oidcId && !(u.googleSub && googleClient())) return 'oidc';
	if (u.googleSub) return 'google';
	if (u.email === LOCAL_ADMIN_FALLBACK_EMAIL || u.email === adminEmail()) return 'local';
	return acceptedInvite ? 'invited' : 'none';
}

export function listPeople() {
	const tankCounts = new Map(
		db
			.select({ userId: tanks.userId, n: count() })
			.from(tanks)
			.groupBy(tanks.userId)
			.all()
			.map((r) => [r.userId, r.n])
	);
	const accepted = new Set(
		db
			.select({ email: invites.email })
			.from(invites)
			.where(isNotNull(invites.acceptedAt))
			.all()
			.map((r) => r.email)
	);
	return db
		.select()
		.from(users)
		.orderBy(users.createdAt)
		.all()
		.map((u) => ({ user: u, tanks: tankCounts.get(u.id) ?? 0, signIn: signInKind(u, accepted.has(u.email)) }));
}

export const adminCount = () => db.select({ n: count() }).from(users).where(eq(users.isAdmin, true)).get()?.n ?? 0;

/** Make someone an admin, or no longer one: never the last admin. */
export function setAdmin(by: User, userId: string, isAdmin: boolean): User {
	const u = db.select().from(users).where(eq(users.id, userId)).get();
	if (!u) error(404, 'Person not found');
	if (!isAdmin && u.isAdmin && adminCount() <= 1) error(400, 'The server needs at least one admin.');
	const out = db.update(users).set({ isAdmin }).where(eq(users.id, userId)).returning().get();
	logger.info('settings', isAdmin ? `${u.email} made an admin` : `${u.email} is no longer an admin`, { userId: by.id, person: u.id });
	return out;
}

/**
 * Sign them out on every device: sessions from before now stop working on
 * their next request. What an intruder could have set up to stay in goes too
 * (#209): access tokens, connected apps and sign-ins in progress, and the
 * calendar link. Sensor tokens stay: they can only add readings, and each one
 * lives in a device that would have to be set up again.
 */
export function signOutEverywhere(by: User, userId: string): User {
	const u = db.transaction((tx) => {
		tx.delete(assistantTokens).where(and(eq(assistantTokens.userId, userId), eq(assistantTokens.kind, 'assistant'))).run();
		tx.delete(oauthCodes).where(eq(oauthCodes.userId, userId)).run();
		tx.delete(calendarFeeds).where(eq(calendarFeeds.userId, userId)).run();
		return tx.update(users).set({ sessionsRevokedAt: new Date().toISOString() }).where(eq(users.id, userId)).returning().get();
	});
	if (!u) error(404, 'Person not found');
	logger.info('sign-in', `${u.email} signed out everywhere by an admin`, { userId: by.id, person: u.id });
	return u;
}

/** What goes with a person: their tanks and photos, for the confirmation. */
export function personFootprint(userId: string) {
	const ids = db.select({ id: tanks.id }).from(tanks).where(eq(tanks.userId, userId)).all().map((t) => t.id);
	const photoCount = ids.length ? (db.select({ n: count() }).from(photos).where(inArray(photos.tankId, ids)).get()?.n ?? 0) : 0;
	return { tanks: ids.length, photos: photoCount, tankIds: ids };
}

/** Remove a person and everything of theirs: tanks, entries, photos on disk. Never the last admin, never yourself. */
export async function removePerson(by: User, userId: string): Promise<User> {
	const u = db.select().from(users).where(eq(users.id, userId)).get();
	if (!u) error(404, 'Person not found');
	if (u.id === by.id) error(400, "You can't remove your own account from here.");
	if (u.isAdmin && adminCount() <= 1) error(400, 'The server needs at least one admin.');
	const { tanks: n, photos: p } = await removeAccount(u);
	logger.info('settings', `${u.email} removed from the server with ${n} tank${n === 1 ? '' : 's'} and ${p} photo${p === 1 ? '' : 's'}`, { userId: by.id });
	return u;
}

/**
 * What deleting your own account takes with it (#303), for its page: the
 * tanks you own (and how many people they're shared with), and the tanks
 * others share with you, which you leave.
 */
export function accountFootprint(userId: string) {
	const own = personFootprint(userId);
	// a membership in use: accepted, not removed, not left
	const active = and(isNotNull(tankMembers.acceptedAt), isNull(tankMembers.revokedAt), isNull(tankMembers.leftAt));
	const sharedWith = own.tankIds.length
		? (db.select({ n: count() }).from(tankMembers).where(and(inArray(tankMembers.tankId, own.tankIds), isNotNull(tankMembers.userId), active)).get()?.n ?? 0)
		: 0;
	const member = db.select({ n: count() }).from(tankMembers).where(and(eq(tankMembers.userId, userId), active)).get()?.n ?? 0;
	return { tanks: own.tanks, photos: own.photos, sharedWith, member };
}

/**
 * Delete your own account (#303): everything removePerson takes, asked for by
 * the person themself. Never the server's last admin. Entries they logged on
 * someone else's tank stay with that tank (logged_by isn't a foreign key).
 */
export async function deleteOwnAccount(u: User): Promise<void> {
	if (u.isAdmin && adminCount() <= 1) error(400, "You're the server's only admin. Make someone else an admin in Server settings › People first.");
	const { tanks: n, photos: p } = await removeAccount(u);
	logger.info('settings', `An account deleted itself with ${n} tank${n === 1 ? '' : 's'} and ${p} photo${p === 1 ? '' : 's'}`, { userId: u.id });
}

/** The account row (which cascades to everything else), then its files and built backups. */
async function removeAccount(u: User) {
	const { tankIds, tanks: n, photos: p } = personFootprint(u.id);
	const exportIds = exportIdsOf(u.id);
	// their invitation goes too, so the address can't sign back in by itself
	db.update(invites).set({ revokedAt: new Date().toISOString() }).where(and(eq(invites.email, u.email), ne(invites.email, ''))).run();
	db.delete(users).where(eq(users.id, u.id)).run(); // cascades to everything else
	// then their files (#118): each tank's photos and receipts, and their profile photos
	const data = env.DATA_DIR ?? './data';
	await removeFiles(
		[...tankIds.flatMap((id) => [join(data, 'photos', id), join(data, 'receipts', id)]), avatarFile(u.id), ownAvatarFile(u.id)],
		'settings',
		{ recursive: true }
	);
	// and the backups they had built, which hold all of it (#213)
	removeExportFiles(exportIds);
	// and any backup they'd uploaded to restore and not yet restored (#322)
	removeRestoreUploads(u.id);
	return { tanks: n, photos: p };
}

/** Someone opened the app: remembered to the quarter hour, so the People list can say when they were last seen. */
export function touchLastSeen(u: User) {
	const last = u.lastSeenAt ? Date.parse(u.lastSeenAt) : 0;
	if (Date.now() - last < 15 * 60_000) return;
	db.update(users).set({ lastSeenAt: new Date().toISOString() }).where(eq(users.id, u.id)).run();
}
