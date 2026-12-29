// How people sign in, as the admin set it in Server settings. Servers from
// before these settings keep their environment variables (AUTH_GOOGLE_ID,
// AUTH_GOOGLE_SECRET, ADMIN_EMAIL, ALLOWED_EMAILS, OPEN_SIGNUP,
// LOCAL_ADMIN_PASSWORD_HASH, LOCAL_ADMIN_USERNAME) until the same setting is
// saved in the app. LOCAL_ADMIN_PASSWORD_HASH always works, as a way back in.
// Another OpenID Connect provider (AUTH_OIDC_*) is set in the environment only.
import { and, eq, isNotNull } from 'drizzle-orm';
import { env } from '$env/dynamic/private';
import { db } from './db';
import { users } from './db/schema';
import { getServerSettings } from './mail';
import { isValidPasswordHash } from './password';
import { decrypt } from './secrets';

export { listAllows, parseAllowed, signupRules, validAllowed, type SignupMode } from './sign-in-rules';
import { signupRules } from './sign-in-rules';

/** The Google account that becomes the admin. */
export function adminEmail(): string | null {
	return (getServerSettings().adminEmail || env.ADMIN_EMAIL || '').trim().toLowerCase() || null;
}

/** The Google OAuth client, saved in the app or from the environment. */
export function googleClient(): { clientId: string; clientSecret: string; from: 'app' | 'env' } | null {
	const s = getServerSettings();
	const secret = decrypt(s.googleClientSecretEnc);
	if (s.googleClientId && secret) return { clientId: s.googleClientId, clientSecret: secret, from: 'app' };
	if (env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET) return { clientId: env.AUTH_GOOGLE_ID, clientSecret: env.AUTH_GOOGLE_SECRET, from: 'env' };
	return null;
}

/** Another OpenID Connect provider, from the environment, once its issuer, ID and secret are all set. */
export function oidcClient(): { issuer: string; clientId: string; clientSecret: string; name: string } | null {
	const [issuer, clientId, clientSecret, name] = [env.AUTH_OIDC_ISSUER, env.AUTH_OIDC_ID, env.AUTH_OIDC_SECRET, env.AUTH_OIDC_NAME].map((v) => v?.trim() ?? '');
	return issuer && clientId && clientSecret ? { issuer, clientId, clientSecret, name: name || 'OIDC' } : null;
}

/** The providers people can sign in with, for the buttons. */
export function signInProviders(): { id: 'google' | 'oidc'; name: string }[] {
	const oidc = oidcClient();
	return [...(googleClient() ? [{ id: 'google' as const, name: 'Google' }] : []), ...(oidc ? [{ id: 'oidc' as const, name: oidc.name }] : [])];
}

/** The local admin login: its username, and each password that opens it (the app's, and LOCAL_ADMIN_PASSWORD_HASH). */
export function localAdminLogin(): { username: string; hashes: string[]; fromApp: boolean; fromEnv: boolean } | null {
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
 * with an account at a provider, nobody new for now, by invitation, or nobody but the admin.
 * Null when no provider is set up, since then nobody new can sign in at all.
 */
export function joining(): 'open' | 'paused' | 'invite' | 'private' | null {
	if (!signInProviders().length) return null;
	const s = getServerSettings();
	const { mode } = signupRules(s);
	if (mode === 'open') return s.signupPaused ? 'paused' : 'open';
	return mode === 'admin' ? 'private' : 'invite';
}

/** An admin could sign in with Google or the other provider: it's set up, for the admin's address or an admin who signed in with it before. */
export function providerAdminPossible(): boolean {
	const google = !!googleClient();
	const oidc = oidcClient();
	if (!google && !oidc) return false;
	if (adminEmail()) return true;
	const admins = db.select({ sub: users.googleSub }).from(users).where(and(eq(users.isAdmin, true), isNotNull(users.googleSub))).all();
	return admins.some(({ sub }) => (sub!.includes(' ') ? !!oidc && sub!.startsWith(`${oidc.issuer} `) : google));
}
