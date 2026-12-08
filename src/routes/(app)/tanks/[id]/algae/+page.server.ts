import { redirect } from '@sveltejs/kit';
import { ALGAE_SEVERITY, ALGAE_TYPES } from '$lib/plants';
import { todayInZone } from '$lib/time';
import { setFlash } from '$lib/server/flash';
import { refuse, str, openedWhen } from '$lib/server/forms';
import { logAlgae } from '$lib/server/log-plants';
import { photoFiles, photoHints, storePhotos, whenAndPhotos } from '$lib/server/photos';
import { safeReturn } from '$lib/server/redirect';
import { algaeCourseHref } from '$lib/server/task-form';
import { getTank } from '$lib/server/tanks';
import type { Actions, PageServerLoad } from './$types';

// Log algae (#86): which kind, how much, where, a note and photos. An observation
// event tagged Algae, in History, and a mark on Charts when its overlay is on.

export const load: PageServerLoad = ({ locals, params, url }) => {
	const user = locals.user!;
	const tank = getTank(user.id, params.id, 'log');
	return {
		tank: { id: tank.id, name: tank.name },
		types: ALGAE_TYPES,
		severities: ALGAE_SEVERITY,
		today: todayInZone(user.timeZone),
		// now, or the day and time picked in Quick add (#387)
		now: openedWhen(url, user.timeZone),
		from: safeReturn(url.searchParams.get('from'), `/?tank=${tank.id}`),
		// "How does it look now?" after a course (#174): the same algae, picked
		algae: ALGAE_TYPES.find((t) => t === url.searchParams.get('algae')) ?? null
	};
};

export const actions: Actions = {
	save: async ({ request, locals, params, cookies }) => {
		const user = locals.user!;
		const tank = getTank(user.id, params.id, 'log');
		const form = await request.formData();
		const values = { algae: str(form, 'algae'), severity: str(form, 'severity'), area: str(form, 'area'), note: str(form, 'note'), date: str(form, 'date'), time: str(form, 'time') };
		const w = await whenAndPhotos(form, user.timeZone, photoFiles(form), photoHints(form));
		if ('error' in w) return refuse('algae', { [w.field]: w.error }, values);
		const r = logAlgae(user, tank, form, w.at);
		if ('errors' in r) return refuse('algae', r.errors, values);
		await storePhotos(tank.id, w.prepared, { eventId: r.eventId, takenAt: w.at });
		const from = safeReturn(form.get('from'), `/?tank=${tank.id}`);
		// "Save and start a treatment course" (#174): a task every other day for two weeks, linked to the entry
		// "Save and start a plan" (#177): the starters, with this entry
		if (str(form, 'then') === 'plan') {
			setFlash(cookies, '✓ Algae logged');
			redirect(303, `/tanks/${tank.id}/plans?${new URLSearchParams({ entry: r.eventId, from })}`);
		}
		if (str(form, 'then') === 'course') {
			setFlash(cookies, '✓ Algae logged');
			redirect(303, algaeCourseHref(tank.id, str(form, 'algae'), todayInZone(user.timeZone), from, r.eventId));
		}
		setFlash(cookies, '✓ Algae logged', { view: `/entries/event/${r.eventId}` });
		redirect(303, from);
	}
};
