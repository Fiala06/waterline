import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { signOut } from '../../../auth';
import { saveOwnAvatar, setAvatarChoice } from '$lib/server/avatar';
import { db } from '$lib/server/db';
import { notificationPrefs } from '$lib/server/db/schema';
import { setFlash } from '$lib/server/flash';
import { parseTimeZone, refuse, str } from '$lib/server/forms';
import { emailConfigured } from '$lib/server/mail';
import { baseUrl, prefsFor } from '$lib/server/notifications';
import { sendPush } from '$lib/server/push';
import { parseTopicUrl } from '$lib/server/push/ntfy';
import { listSubscriptions, removeSubscription, vapidKeys } from '$lib/server/push/webpush';
import { encrypt } from '$lib/server/secrets';
import { listProducts } from '$lib/server/products';
import { listFavorites } from '$lib/server/favorites';
import { listKits } from '$lib/server/kits';
import { listAssistantTokens } from '$lib/server/assistant/tokens';
import { getFeed, makeFeed, removeFeed } from '$lib/server/calendar';
import { listTanks } from '$lib/server/tanks';
import { updateUser } from '$lib/server/users';
import { isCurrency } from '$lib/money';
import { LEAD_OPTIONS, SEND_TIMES } from '$lib/notify-options';
import type { Actions, PageServerLoad } from './$types';

/** "Chrome on Android, Firefox on Windows and ntfy" */
const list = (xs: string[]) => (xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

export const load: PageServerLoad = ({ locals, url }) => {
	const prefs = prefsFor(locals.user!.id);
	const feed = getFeed(locals.user!.id);
	return {
		timeZones: Intl.supportedValuesOf('timeZone'),
		prefs: {
			taskReminders: prefs.taskReminders,
			overdueAlerts: prefs.overdueAlerts,
			outOfRangeAlerts: prefs.outOfRangeAlerts,
			delivery: prefs.delivery,
			leadDays: prefs.leadDays,
			sendTime: prefs.sendTime,
			notifyEmail: prefs.notifyEmail ?? '',
			unsubscribedAt: prefs.unsubscribedAt,
			pushTaskReminders: prefs.pushTaskReminders,
			pushOverdueAlerts: prefs.pushOverdueAlerts,
			pushOutOfRangeAlerts: prefs.pushOutOfRangeAlerts,
			// #180: one push per tank, and quiet hours
			pushGrouped: prefs.pushGrouped,
			quietStart: prefs.quietStart ?? '',
			quietEnd: prefs.quietEnd ?? ''
		},
		// push (#16): this person's devices, and their ntfy topic
		push: {
			publicKey: vapidKeys().publicKey,
			devices: listSubscriptions(locals.user!.id).map((d) => ({ id: d.id, label: d.label, endpoint: d.endpoint, createdAt: d.createdAt, lastSentAt: d.lastSentAt })),
			ntfyUrl: prefs.ntfyUrl,
			ntfyToken: !!prefs.ntfyTokenEnc
		},
		emailReady: emailConfigured(),
		products: listProducts(locals.user!.id).length,
		favorites: listFavorites(locals.user!.id).length,
		kits: listKits(locals.user!.id).length,
		sensors: listAssistantTokens(locals.user!.id, 'sensor').length,
		assistants: listAssistantTokens(locals.user!.id).length,
		// the tasks calendar link (#23), and each tank for a link of its own
		calendar: feed ? { url: `${url.origin}/cal/${feed.token}.ics`, lastFetchedAt: feed.lastFetchedAt } : null,
		calendarTanks: listTanks(locals.user!.id).map((t) => ({ id: t.id, name: t.name }))
	};
};

export const actions: Actions = {
	save: async ({ request, locals, cookies }) => {
		const user = locals.user!;
		const form = await request.formData();
		const displayName = str(form, 'displayName').slice(0, 80);
		if (!displayName) return refuse('profile', { displayName: 'Enter a display name.' });
		const theme = str(form, 'theme');
		updateUser(user.id, {
			displayName,
			unitSystem: str(form, 'unitSystem') === 'metric' ? 'metric' : 'imperial',
			hardnessUnit: str(form, 'hardnessUnit') === 'ppm' ? 'ppm' : 'dgh',
			// chosen on its own (#396); a form without it keeps what was there
			tempUnit: str(form, 'tempUnit') === 'f' ? 'f' : str(form, 'tempUnit') === 'c' ? 'c' : user.tempUnit,
			currency: isCurrency(str(form, 'currency')) ? str(form, 'currency') : user.currency,
			timeZone: parseTimeZone(str(form, 'timeZone'), user.timeZone),
			theme: theme === 'dark' || theme === 'light' ? theme : 'system'
		});
		cookies.set('wl_theme', theme, { path: '/', httpOnly: true, sameSite: 'lax', maxAge: 31536000 });
		setFlash(cookies, '✓ Settings saved');
		redirect(303, '/settings');
	},
	// Profile photo: one they upload, back to the Google one, or initials
	photo: async ({ request, locals, cookies }) => {
		const file = (await request.formData()).get('photo');
		const failed = await saveOwnAvatar(locals.user!.id, file instanceof File ? file : new File([], ''));
		if (failed) return refuse('photo', failed.error);
		setFlash(cookies, '✓ Photo saved');
		redirect(303, '/settings#profile');
	},
	googlePhoto: async ({ locals, cookies }) => {
		if (!locals.user!.avatarAt) return refuse('photo', "There's no Google photo for this account.");
		await setAvatarChoice(locals.user!.id, 'google');
		setFlash(cookies, '✓ Using your Google photo');
		redirect(303, '/settings#profile');
	},
	removePhoto: async ({ locals, cookies }) => {
		await setAvatarChoice(locals.user!.id, 'none');
		setFlash(cookies, '✓ Photo removed');
		redirect(303, '/settings#profile');
	},
	notifications: async ({ request, locals, cookies }) => {
		const user = locals.user!;
		const form = await request.formData();
		const notifyEmail = str(form, 'notifyEmail').slice(0, 200);
		if (notifyEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(notifyEmail)) {
			return refuse('notify', { notifyEmail: 'Enter a valid email address.' });
		}
		const delivery = str(form, 'delivery');
		const lead = Number(str(form, 'leadDays'));
		const sendTime = str(form, 'sendTime');
		// quiet hours (#180): both on the hour, and different, or off
		const hour = (k: string) => (SEND_TIMES.some((t) => t.value === str(form, k)) ? str(form, k) : null);
		const quietStart = hour('quietStart');
		const quietEnd = hour('quietEnd');
		const quiet = quietStart && quietEnd && quietStart !== quietEnd;
		const on = (k: string) => form.get(k) === 'on';
		const any = on('taskReminders') || on('overdueAlerts') || on('outOfRangeAlerts');
		prefsFor(user.id);
		db.update(notificationPrefs)
			.set({
				taskReminders: on('taskReminders'),
				overdueAlerts: on('overdueAlerts'),
				outOfRangeAlerts: on('outOfRangeAlerts'),
				delivery: delivery === 'daily' || delivery === 'weekly' ? delivery : 'individual',
				leadDays: LEAD_OPTIONS.some((o) => o.days === lead) ? lead : 1,
				sendTime: SEND_TIMES.some((t) => t.value === sendTime) ? sendTime : '08:00',
				notifyEmail: notifyEmail || null,
				pushTaskReminders: on('pushTaskReminders'),
				pushOverdueAlerts: on('pushOverdueAlerts'),
				pushOutOfRangeAlerts: on('pushOutOfRangeAlerts'),
				pushGrouped: on('pushGrouped'),
				quietStart: quiet ? quietStart : null,
				quietEnd: quiet ? quietEnd : null,
				// turning any email back on resubscribes
				...(any ? { unsubscribedAt: null } : {})
			})
			.where(eq(notificationPrefs.userId, user.id))
			.run();
		setFlash(cookies, '✓ Notification settings saved');
		redirect(303, '/settings#notifications');
	},
	// ntfy (#16): a topic's address, and its access token if the server needs one
	ntfy: async ({ request, locals, cookies }) => {
		const form = await request.formData();
		const url = str(form, 'ntfyUrl').slice(0, 300);
		const token = str(form, 'ntfyToken').slice(0, 200);
		if (!parseTopicUrl(url)) return refuse('ntfy', { ntfyUrl: "Enter the topic's full address, like https://ntfy.sh/your-topic." }, { ntfyUrl: url });
		prefsFor(locals.user!.id);
		db.update(notificationPrefs)
			.set({ ntfyUrl: url, ...(token ? { ntfyTokenEnc: encrypt(token) } : form.get('clearToken') === 'on' ? { ntfyTokenEnc: null } : {}) })
			.where(eq(notificationPrefs.userId, locals.user!.id))
			.run();
		setFlash(cookies, '✓ ntfy saved. Send a test to check it.');
		redirect(303, '/settings#push');
	},
	ntfyOff: ({ locals, cookies }) => {
		db.update(notificationPrefs).set({ ntfyUrl: null, ntfyTokenEnc: null }).where(eq(notificationPrefs.userId, locals.user!.id)).run();
		setFlash(cookies, 'ntfy removed');
		redirect(303, '/settings#push');
	},
	pushRemove: async ({ request, locals, cookies }) => {
		const id = str(await request.formData(), 'id');
		const device = listSubscriptions(locals.user!.id).find((d) => d.id === id);
		if (device) removeSubscription(locals.user!.id, device.id);
		setFlash(cookies, device ? `${device.label} won't get notifications any more` : 'Already removed');
		redirect(303, '/settings#push');
	},
	/** A test to every device and ntfy: it says where it got to. */
	pushTest: async ({ locals, cookies, url }) => {
		const user = locals.user!;
		const base = baseUrl() ?? url.origin;
		const result = await sendPush(user, prefsFor(user.id), {
			kind: 'test',
			title: 'Test from Waterline',
			body: 'Notifications reach you here. Reminders and alerts look like this.',
			url: `${base}/settings#push`,
			tag: 'test'
		}, base);
		if (!result.sent.length && !result.failed.length) return fail(400, { pushError: 'Turn on push for a device, or add an ntfy topic, first.' });
		if (result.failed.length) {
			return fail(502, {
				pushError: `✕ Didn't reach ${list(result.failed.map((f) => f.to))}: ${result.failed[0].error.replace(/\.$/, '')}.${result.sent.length ? ` Sent to ${list(result.sent)}.` : ''}`
			});
		}
		setFlash(cookies, `✓ Test sent to ${list(result.sent)}`);
		redirect(303, '/settings#push');
	},
	calendarOn: ({ locals, cookies }) => {
		makeFeed(locals.user!.id);
		setFlash(cookies, '✓ Calendar link made');
		redirect(303, '/settings#calendar');
	},
	calendarNew: ({ locals, cookies }) => {
		makeFeed(locals.user!.id);
		setFlash(cookies, '✓ New calendar link: the old one no longer works');
		redirect(303, '/settings#calendar');
	},
	calendarOff: ({ locals, cookies }) => {
		removeFeed(locals.user!.id);
		setFlash(cookies, 'Calendar link turned off');
		redirect(303, '/settings#calendar');
	},
	signout: (event) => signOut(event)
};
