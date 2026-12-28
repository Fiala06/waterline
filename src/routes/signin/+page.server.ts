import { fail, isRedirect, redirect } from '@sveltejs/kit';
import { devLoginEnabled, googleEnabled, localAdminEnabled, oidcEnabled, signInWith } from '../../auth';
import { loginBlockedMinutes, loginSucceeded, loginWaitSeconds, recordLoginFailure } from '$lib/server/rate-limit';
import { safeReturn } from '$lib/server/redirect';
import { setupNeeded } from '$lib/server/setup';
import { accountName, googleOff, joining, oidcClient } from '$lib/server/sign-in';
import { getServerSettings } from '$lib/server/mail';
import { logger } from '$lib/server/log';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	// a new server: first, the admin login
	if (setupNeeded()) redirect(303, '/first-run');
	const error = url.searchParams.get('error');
	return {
		google: googleEnabled(),
		googleOff: googleOff(),
		// another OpenID Connect provider, by its name
		oidc: oidcClient()?.name ?? null,
		account: accountName(),
		local: localAdminEnabled(),
		dev: devLoginEnabled(),
		// Without Google or another provider the local admin form is the only way in, so show it on phones too.
		showLocal: url.searchParams.has('local') || !(googleEnabled() || oidcEnabled()),
		host: url.host,
		redirectTo: safeReturn(url.searchParams.get('redirectTo')),
		// how someone new gets an account here, and the admin's private address to ask for one (#299)
		joining: joining(),
		contact: getServerSettings().aboutContact?.trim() || null,
		// a made-up tank to look around first (#301)
		sample: getServerSettings().sampleEnabled,
		// after Settings › Delete account (#303)
		deleted: url.searchParams.has('deleted'),
		error: error
			? error === 'CredentialsSignin'
				? 'Wrong username or password.'
				: error === 'AccessDenied'
					? `This ${accountName()} account isn't allowed on this server. Ask the server owner to add it or send you an invitation.`
					: "Couldn't sign you in. Try again."
			: null
	};
};

/** Sign in with this form's credentials and redirectTo. */
function withProvider(event: Parameters<Actions[string]>[0], providerId: string, fields: string[]) {
	return event.request.formData().then((form) =>
		signInWith(event, providerId, Object.fromEntries(fields.map((f) => [f, String(form.get(f) ?? '')])), safeReturn(form.get('redirectTo')))
	);
}

/** Auth.js throws on a failed credentials sign-in; turn that into a form error. */
async function attempt(run: () => Promise<unknown>, failure: string) {
	try {
		await run();
	} catch (e) {
		if (isRedirect(e)) throw e;
		const type = (e as { type?: string }).type;
		return fail(400, { error: type === 'CredentialsSignin' ? failure : "Couldn't sign you in. Try again." });
	}
}

export const actions: Actions = {
	google: (event) => attempt(() => withProvider(event, 'google', []), "Couldn't sign you in. Try again."),
	oidc: (event) => attempt(() => withProvider(event, 'oidc', []), "Couldn't sign you in. Try again."),
	local: async (event) => {
		if (!localAdminEnabled()) return fail(404);
		const address = event.getClientAddress();
		const wait = loginBlockedMinutes(address);
		if (wait) {
			logger.debug('sign-in', 'Local admin sign-in refused while paused', { address });
			return fail(429, { error: `Too many tries. Try again in ${wait} minute${wait === 1 ? '' : 's'}.` });
		}
		// wrong passwords from many addresses at once: everyone waits a little between tries (#215)
		const seconds = loginWaitSeconds();
		if (seconds) return fail(429, { error: `Too many tries. Try again in ${seconds} second${seconds === 1 ? '' : 's'}.` });
		// counted before the password is checked, so parallel tries see each other (#329)
		const at = recordLoginFailure(address);
		try {
			const failed = await attempt(() => withProvider(event, 'local', ['username', 'password']), 'Wrong username or password.');
			if (failed) {
				// not the username: a password typed into it would be kept in the log (#340)
				logger.warn('sign-in', 'Local admin sign-in failed: wrong username or password', { address });
				if (loginBlockedMinutes(address)) logger.warn('sign-in', 'Local admin sign-in paused for 15 minutes after 5 wrong tries', { address });
			} else loginSucceeded(address, at);
			return failed;
		} catch (e) {
			if (isRedirect(e)) loginSucceeded(address, at); // signed in
			throw e;
		}
	},
	dev: async (event) => {
		if (!devLoginEnabled()) return fail(404);
		return attempt(() => withProvider(event, 'dev', ['email', 'name']), 'Enter a valid email.');
	}
};
