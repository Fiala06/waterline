// How people sign in, as the admin set it in Server settings. Servers from
// before these settings keep their environment variables (AUTH_GOOGLE_ID,
// AUTH_GOOGLE_SECRET, ADMIN_EMAIL, ALLOWED_EMAILS, OPEN_SIGNUP,
// LOCAL_ADMIN_PASSWORD_HASH, LOCAL_ADMIN_USERNAME) until the same setting is
// saved in the app. LOCAL_ADMIN_PASSWORD_HASH works beside the app's password,
// as a way back in. Another OpenID Connect provider (AUTH_OIDC_*) is set in the
// environment only, and GOOGLE_SIGN_IN=off and LOCAL_ADMIN_LOGIN=off turn the
// other two off whatever is saved.
import { and, eq, isNotNull } from 'drizzle-orm';
import { env } from '$env/dynamic/private';
import { db } from './db';
import { users } from './db/schema';
import { getServerSettings } from './mail';
import { isValidPasswordHash } from './password';
import { decrypt } from './secrets';

export { listAllows, parseAllowed, signupRules, validAllowed, type SignupMode } from './sign-in-rules';
import { signupRules } from './sign-in-rules';

/** The account (by its email address) that becomes the admin. */
export function adminEmail(): string | null {
	return (getServerSettings().adminEmail || env.ADMIN_EMAIL || '').trim().toLowerCase() || null;
}

/** GOOGLE_SIGN_IN=off: no Google sign-in, even with a client saved. */
export const googleOff = () => env.GOOGLE_SIGN_IN === 'off';
/** LOCAL_ADMIN_LOGIN=off: no local admin login, even with a password saved or in LOCAL_ADMIN_PASSWORD_HASH. */
export const localAdminOff = () => env.LOCAL_ADMIN_LOGIN === 'off';

/** The Google OAuth client, saved in the app or from the environment. */
export function googleClient(): { clientId: string; clientSecret: string; from: 'app' | 'env' } | null {
	if (googleOff()) return null;
	const s = getServerSettings();
	const secret = decrypt(s.googleClientSecretEnc);
	if (s.googleClientId && secret) return { clientId: s.googleClientId, clientSecret: secret, from: 'app' };
	if (env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET) return { clientId: env.AUTH_GOOGLE_ID, clientSecret: env.AUTH_GOOGLE_SECRET, from: 'env' };
	return null;
}

const OIDC_NEEDS = ['AUTH_OIDC_ISSUER', 'AUTH_OIDC_ID', 'AUTH_OIDC_SECRET'] as const;

/** Another OpenID Connect provider (Pocket ID, Authentik, Keycloak…), from the environment once all three are set. */
export function oidcClient(): { issuer: string; clientId: string; clientSecret: string; name: string; trustEmail: boolean } | null {
	const [issuer, clientId, clientSecret] = OIDC_NEEDS.map((k) => env[k]?.trim());
	if (!issuer || !clientId || !clientSecret) return null;
	return { issuer, clientId, clientSecret, name: env.AUTH_OIDC_NAME?.trim() || 'single sign-on', trustEmail: env.AUTH_OIDC_TRUST_EMAIL === 'true' };
}

/** The AUTH_OIDC_* variables still missing, when only some are set. */
export function oidcMissing(): string[] {
	const missing = OIDC_NEEDS.filter((k) => !env[k]?.trim());
	return missing.length < OIDC_NEEDS.length ? missing : [];
}

/** Whose accounts people sign in with here, for the app's texts: "Google", "Pocket ID" or "Google or Pocket ID". */
export function accountName(): string {
	const oidc = oidcClient();
	if (!oidc) return 'Google';
	return googleClient() ? `Google or ${oidc.name}` : oidc.name;
}

/** The local admin login: its username, and each password that opens it (the app's, and LOCAL_ADMIN_PASSWORD_HASH). */
export function localAdminLogin(): { username: string; hashes: string[]; fromApp: boolean; fromEnv: boolean } | null {
	if (localAdminOff()) return null;
	const s = getServerSettings();
	const app = s.localAdminPasswordHash && isValidPasswordHash(s.localAdminPasswordHash) ? s.localAdminPasswordHash : null;
	const fromEnv = env.LOCAL_ADMIN_PASSWORD_HASH && isValidPasswordHash(env.LOCAL_ADMIN_PASSWORD_HASH) ? env.LOCAL_ADMIN_PASSWORD_HASH : null;
	const hashes = [app, fromEnv].filter((h): h is string => !!h);
	if (!hashes.length) return null;
	return { username: s.localAdminUsername || env.LOCAL_ADMIN_USERNAME?.trim() || 'admin', hashes, fromApp: !!app, fromEnv: !!fromEnv };
}

/**
 * Whether sharing a tank with someone not on the server lets them sign in too
 * (#217): never when sign-in is the admin's alone; always when an admin
 * shares, or when anyone may and new accounts aren't paused (#299); otherwise
 * only if the admin turned on "Sharing a tank invites people" under Who can sign in.
 */
export function shareMayInvite(sharer: { isAdmin: boolean }): boolean {
	const s = getServerSettings();
	const { mode } = signupRules(s);
	if (mode === 'admin') return false;
	if (sharer.isAdmin) return true;
	// new accounts paused (#299): only an admin's share lets someone new in
	if (mode === 'open') return !s.signupPaused;
	return s.shareInvites;
}

/**
 * How someone new gets an account here, for the sign-in page (#299): anyone
 * with an account at the provider, nobody new for now, by invitation, or nobody but the admin.
 * Null when neither Google nor another provider is set up, since then nobody new can sign in at all.
 */
export function joining(): 'open' | 'paused' | 'invite' | 'private' | null {
	if (!googleClient() && !oidcClient()) return null;
	const s = getServerSettings();
	const { mode } = signupRules(s);
	if (mode === 'open') return s.signupPaused ? 'paused' : 'open';
	return mode === 'admin' ? 'private' : 'invite';
}

/** An admin could sign in with Google: it's set up, for the admin's address or an admin who signed in with it before. */
export function googleAdminPossible(): boolean {
	if (!googleClient()) return false;
	if (adminEmail()) return true;
	return !!db.select({ id: users.id }).from(users).where(and(eq(users.isAdmin, true), isNotNull(users.googleSub))).get();
}

/** The same with the other OpenID Connect provider. */
export function oidcAdminPossible(): boolean {
	if (!oidcClient()) return false;
	if (adminEmail()) return true;
	return !!db.select({ id: users.id }).from(users).where(and(eq(users.isAdmin, true), isNotNull(users.oidcId))).get();
}

/** An admin could sign in without the local admin login. */
export const providerAdminPossible = () => googleAdminPossible() || oidcAdminPossible();
