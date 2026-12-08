import { redirect } from '@sveltejs/kit';
import { eventView, neighbourLinks } from '$lib/server/entry-view';
import { restoreEntry } from '$lib/server/entry-trash';
import { setFlash } from '$lib/server/flash';
import { safeReturn } from '$lib/server/redirect';
import { deleteEvent, discardLoggedEvent } from '$lib/server/logs';
import { logAgainHref, pinInputs } from '$lib/server/favorite-log';
import { getEvent } from '$lib/server/logs';
import { tankRole } from '$lib/server/members';
import { getTank } from '$lib/server/tanks';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => {
	const user = locals.user!;
	const entry = eventView(user, params.id);
	// Log again and Pin as favorite (#388), for the kinds a favorite can be
	const e = getEvent(user.id, params.id);
	const role = tankRole(user.id, getTank(user.id, e.tankId));
	const canLog = role === 'owner' || role === 'log';
	// Newer / Older (#394)
	const near = neighbourLinks(user, e.tankId, { at: e.occurredAt, kind: 'event', id: e.id });
	return { entry, again: canLog ? logAgainHref(e, user) : null, pin: canLog ? pinInputs(e, user) : null, ...near };
};

export const actions: Actions = {
	delete: async ({ request, locals, params, cookies }) => {
		const from = (await request.formData()).get('from');
		const e = deleteEvent(locals.user!.id, params.id);
		// Undo puts it back, for a few minutes (#393)
		setFlash(cookies, 'Entry deleted', { undo: { action: `/entries/event/${params.id}?/restore`, name: 'id', value: params.id } });
		redirect(303, safeReturn(from, `/?tank=${e.tankId}`));
	},
	/** Undo of Delete entry: back where it was, while it's still kept. */
	restore: async ({ request, locals, params, cookies }) => {
		const from = (await request.formData()).get('from');
		const back = restoreEntry(locals.user!.id, params.id);
		// too late: it's gone for good, and the page says so
		setFlash(cookies, back ? '✓ Entry restored' : 'Too late to undo: the entry has gone');
		redirect(303, safeReturn(from, back ? `/entries/event/${params.id}` : '/'));
	},
	/** Undo of Log now (#388): the entry goes, and its reminder is as it was. */
	unlog: async ({ request, locals, params, cookies }) => {
		const from = (await request.formData()).get('from');
		const e = discardLoggedEvent(locals.user!.id, params.id);
		setFlash(cookies, 'Undone · not logged');
		redirect(303, safeReturn(from, `/?tank=${e.tankId}`));
	}
};
