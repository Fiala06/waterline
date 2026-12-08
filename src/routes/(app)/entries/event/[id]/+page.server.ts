import { redirect } from '@sveltejs/kit';
import { eventView } from '$lib/server/entry-view';
import { restoreEntry } from '$lib/server/entry-trash';
import { setFlash } from '$lib/server/flash';
import { safeReturn } from '$lib/server/redirect';
import { deleteEvent } from '$lib/server/logs';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => ({ entry: eventView(locals.user!, params.id) });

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
	}
};
