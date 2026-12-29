import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, expect, it, vi } from 'vitest';

// another OpenID Connect provider beside Google, or instead of it
const { env } = vi.hoisted(() => ({ env: {} as Record<string, string | undefined> }));
env.DATA_DIR = mkdtempSync(join(tmpdir(), 'wl-oidc-'));
vi.mock('$env/dynamic/private', () => ({ env }));
const { db } = await import('./db');
const { users } = await import('./db/schema');
const { setupNeeded } = await import('./setup');
const { joining, oidcClient, providerAdminPossible, signInProviders } = await import('./sign-in');
const { googleAccountConflict, upsertUser } = await import('./users');

const OIDC = { AUTH_OIDC_ISSUER: 'https://id.example.com', AUTH_OIDC_ID: 'waterline', AUTH_OIDC_SECRET: 'secret' };
const GOOGLE = { AUTH_GOOGLE_ID: 'x.apps.googleusercontent.com', AUTH_GOOGLE_SECRET: 'secret' };
const at = (sub: string, issuer = OIDC.AUTH_OIDC_ISSUER) => `${issuer} ${sub}`;

beforeEach(() => {
	for (const k of Object.keys(env)) if (k !== 'DATA_DIR') delete env[k];
	db.delete(users).run();
});

it('is on once issuer, ID and secret are all set', () => {
	Object.assign(env, OIDC, { AUTH_OIDC_SECRET: ' ' });
	expect(oidcClient()).toBeNull();
	expect(joining()).toBeNull();
	Object.assign(env, GOOGLE, OIDC, { AUTH_OIDC_NAME: 'Example' });
	expect(signInProviders().map((p) => p.name)).toEqual(['Google', 'Example']);
	expect(joining()).toBe('private');
});

it("needs no setup code once it can let the admin in: by address, or an admin who's used this provider", () => {
	Object.assign(env, OIDC);
	expect(setupNeeded()).toBe(true);
	db.insert(users).values({ email: 'a@example.com', isAdmin: true, googleSub: 'g-1' }).run();
	expect(providerAdminPossible()).toBe(false);
	db.update(users).set({ googleSub: at('1') }).run();
	expect(providerAdminPossible()).toBe(true);
	db.delete(users).run();
	env.ADMIN_EMAIL = 'keeper@example.com';
	expect(setupNeeded()).toBe(false);
});

it("takes over the local admin's account for the admin's address", () => {
	const local = upsertUser({ email: 'admin@localhost', name: 'Admin' });
	env.ADMIN_EMAIL = 'keeper@example.com';
	expect(upsertUser({ email: 'Keeper@example.com', googleSub: at('1') })).toMatchObject({ id: local.id, email: 'keeper@example.com', isAdmin: true });
});

it('is one account with Google for the same address, and keeps it when the address changes', () => {
	const u = upsertUser({ email: 'a@example.com', googleSub: 'g-1' });
	for (const sub of [at('1'), 'g-1', at('1')]) {
		expect(googleAccountConflict('a@example.com', sub)).toBe(false);
		expect(upsertUser({ email: 'a@example.com', googleSub: sub })).toMatchObject({ id: u.id, googleSub: sub });
	}
	expect(upsertUser({ email: 'b@example.com', googleSub: at('1') })).toMatchObject({ id: u.id, email: 'b@example.com' });
});

it("isn't given to someone else at the same provider who gets the address later", () => {
	const u = upsertUser({ email: 'a@example.com', googleSub: at('1') });
	expect(googleAccountConflict('A@example.com', at('2'))).toBe(true);
	expect(() => upsertUser({ email: 'a@example.com', googleSub: at('2') })).toThrow('another account');
	// the same ID from another issuer is someone else
	expect(upsertUser({ email: 'c@example.com', googleSub: at('1', 'https://new.example.com') }).id).not.toBe(u.id);
});
