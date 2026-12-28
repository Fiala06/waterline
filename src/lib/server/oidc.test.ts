import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// another OpenID Connect provider, and turning the other ways to sign in off
const { env } = vi.hoisted(() => ({ env: {} as Record<string, string | undefined> }));
env.DATA_DIR = mkdtempSync(join(tmpdir(), 'wl-oidc-'));
vi.mock('$env/dynamic/private', () => ({ env }));
const { db } = await import('./db');
const { serverSettings, users } = await import('./db/schema');
const { getServerSettings } = await import('./mail');
const { hashPassword } = await import('./password');
const { setupNeeded } = await import('./setup');
const { accountName, googleClient, joining, localAdminLogin, oidcClient, oidcMissing, providerAdminPossible } = await import('./sign-in');
const { oidcAccountConflict, oidcIdOf, upsertUser } = await import('./users');

const OIDC = { AUTH_OIDC_ISSUER: 'https://id.example.com', AUTH_OIDC_ID: 'waterline', AUTH_OIDC_SECRET: 'secret' };
const GOOGLE = { AUTH_GOOGLE_ID: 'x.apps.googleusercontent.com', AUTH_GOOGLE_SECRET: 'secret' };

beforeEach(() => {
	for (const k of Object.keys(env)) if (k !== 'DATA_DIR') delete env[k];
	db.delete(users).run();
	getServerSettings();
	db.update(serverSettings).set({ adminEmail: null, localAdminPasswordHash: null }).where(eq(serverSettings.id, 1)).run();
});

describe('the provider in the environment', () => {
	it('is on once issuer, ID and secret are all set, and says which are missing', () => {
		expect(oidcClient()).toBeNull();
		expect(oidcMissing()).toEqual([]);
		Object.assign(env, OIDC, { AUTH_OIDC_SECRET: ' ' });
		expect(oidcClient()).toBeNull();
		expect(oidcMissing()).toEqual(['AUTH_OIDC_SECRET']);
		Object.assign(env, OIDC, { AUTH_OIDC_NAME: 'Pocket ID' });
		expect(oidcClient()).toEqual({ issuer: 'https://id.example.com', clientId: 'waterline', clientSecret: 'secret', name: 'Pocket ID', trustEmail: false });
		expect(oidcMissing()).toEqual([]);
	});

	it('is named in the texts, beside Google when both are on', () => {
		expect(accountName()).toBe('Google');
		Object.assign(env, OIDC, { AUTH_OIDC_NAME: 'Pocket ID' });
		expect(accountName()).toBe('Pocket ID');
		Object.assign(env, GOOGLE);
		expect(accountName()).toBe('Google or Pocket ID');
	});

	it('lets new people join by the same rules as Google', () => {
		expect(joining()).toBeNull();
		Object.assign(env, OIDC);
		expect(joining()).toBe('private');
		env.OPEN_SIGNUP = 'true';
		expect(joining()).toBe('open');
	});
});

describe('turning the other ways to sign in off', () => {
	it('GOOGLE_SIGN_IN=off wins over a client', () => {
		Object.assign(env, GOOGLE);
		expect(googleClient()).not.toBeNull();
		env.GOOGLE_SIGN_IN = 'off';
		expect(googleClient()).toBeNull();
	});

	it('LOCAL_ADMIN_LOGIN=off wins over the saved password and the one in the environment', () => {
		db.update(serverSettings).set({ localAdminPasswordHash: hashPassword('brine shrimp at dawn') }).where(eq(serverSettings.id, 1)).run();
		env.LOCAL_ADMIN_PASSWORD_HASH = hashPassword('kelp forest by noon');
		expect(localAdminLogin()?.hashes).toHaveLength(2);
		env.LOCAL_ADMIN_LOGIN = 'off';
		expect(localAdminLogin()).toBeNull();
	});

	it('first start asks for the setup code only when the login it makes could be used', () => {
		expect(setupNeeded()).toBe(true);
		Object.assign(env, OIDC);
		expect(providerAdminPossible()).toBe(false);
		expect(setupNeeded()).toBe(true);
		env.ADMIN_EMAIL = 'keeper@example.com';
		expect(providerAdminPossible()).toBe(true);
		expect(setupNeeded()).toBe(false);
		delete env.ADMIN_EMAIL;
		env.LOCAL_ADMIN_LOGIN = 'off';
		expect(setupNeeded()).toBe(false);
	});
});

describe('accounts', () => {
	const id = (sub: string, issuer = 'https://id.example.com') => oidcIdOf(issuer, sub);

	it("takes over the local admin's account, tanks and all, for the admin's address", () => {
		const local = upsertUser({ email: 'admin@localhost', name: 'Admin' });
		env.ADMIN_EMAIL = 'keeper@example.com';
		expect(upsertUser({ email: 'Keeper@example.com', name: 'Keeper', oidcId: id('1') })).toMatchObject({ id: local.id, email: 'keeper@example.com', oidcId: id('1'), isAdmin: true });
	});

	it('is one account with Google for the same address', () => {
		const google = upsertUser({ email: 'a@example.com', googleSub: 'g-1' });
		expect(upsertUser({ email: 'a@example.com', oidcId: id('1') })).toMatchObject({ id: google.id, googleSub: 'g-1', oidcId: id('1') });
	});

	it('is kept when the address changes at the provider', () => {
		const u = upsertUser({ email: 'old@example.com', oidcId: id('1') });
		expect(upsertUser({ email: 'new@example.com', oidcId: id('1') })).toMatchObject({ id: u.id, email: 'new@example.com' });
	});

	it("isn't given to someone else who gets the address later", () => {
		upsertUser({ email: 'a@example.com', oidcId: id('1') });
		expect(oidcAccountConflict('A@example.com', id('1'))).toBe(false);
		expect(oidcAccountConflict('A@example.com', id('2'))).toBe(true);
		expect(() => upsertUser({ email: 'a@example.com', oidcId: id('2') })).toThrow('another account');
	});

	it('links again by address when the server moves to a new provider, and never by an ID from another issuer', () => {
		const u = upsertUser({ email: 'a@example.com', oidcId: id('1') });
		const moved = id('1', 'https://new.example.com');
		expect(oidcAccountConflict('a@example.com', moved)).toBe(false);
		expect(upsertUser({ email: 'b@example.com', oidcId: moved }).id).not.toBe(u.id);
		expect(upsertUser({ email: 'a@example.com', oidcId: id('9', 'https://new.example.com') })).toMatchObject({ id: u.id, oidcId: id('9', 'https://new.example.com') });
	});
});
