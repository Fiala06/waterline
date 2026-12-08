import { redirect } from '@sveltejs/kit';
import { neighbourLinks, testView } from '$lib/server/entry-view';
import { restoreEntry } from '$lib/server/entry-trash';
import { setFlash } from '$lib/server/flash';
import { safeReturn } from '$lib/server/redirect';
import { deleteTest, getTest, latestTest } from '$lib/server/logs';
import { tankSuggestions } from '$lib/server/suggestions';
import { getTank } from '$lib/server/tanks';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => {
	const user = locals.user!;
	const entry = testView(user, params.id);
	// the steps its readings suggest (#179): only for the tank's latest test, while they still apply
	const { test, readings } = getTest(user.id, params.id);
	const suggestions = latestTest(test.tankId)?.id === test.id ? tankSuggestions(user, getTank(user.id, test.tankId), readings) : [];
	// Newer / Older (#394)
	const near = neighbourLinks(user, test.tankId, { at: test.takenAt, kind: 'test', id: test.id });
	return { entry, suggestions, ...near };
};

export const actions: Actions = {
	delete: async ({ request, locals, params, cookies }) => {
		const from = (await request.formData()).get('from');
		const test = deleteTest(locals.user!.id, params.id);
		// Undo puts it back, for a few minutes (#393)
		setFlash(cookies, 'Entry deleted', { undo: { action: `/entries/test/${params.id}?/restore`, name: 'id', value: params.id } });
		redirect(303, safeReturn(from, `/?tank=${test.tankId}`));
	},
	/** Undo of Delete entry: back where it was, while it's still kept. */
	restore: async ({ request, locals, params, cookies }) => {
		const from = (await request.formData()).get('from');
		const back = restoreEntry(locals.user!.id, params.id);
		// too late: it's gone for good, and the page says so
		setFlash(cookies, back ? '✓ Entry restored' : 'Too late to undo: the entry has gone');
		redirect(303, safeReturn(from, back ? `/entries/test/${params.id}` : '/'));
	}
};
