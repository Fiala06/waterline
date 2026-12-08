import { redirect } from '@sveltejs/kit';
import { speciesWater } from '$lib/livestock';
import { isDate, todayInZone, zonedToUtc } from '$lib/time';
import { addLivestockRows, readLivestockRows, readPaid } from '$lib/server/add-livestock';
import { currencySymbol } from '$lib/server/expense-page';
import { setFlash } from '$lib/server/flash';
import { optStr, refuse, str } from '$lib/server/forms';
import { tankRole } from '$lib/server/members';
import { getTank } from '$lib/server/tanks';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => {
	const user = locals.user!;
	const t = getTank(user.id, params.id, 'log');
	return {
		tank: { id: t.id, name: t.name },
		// reef tanks search marine species, brackish both, everything else freshwater
		water: speciesWater(t.type),
		today: todayInZone(user.timeZone),
		// Paid (#402) goes in Spending, which is the owner's (#106)
		paid: tankRole(user.id, t) === 'owner' ? { symbol: currencySymbol(user.currency) } : null
	};
};

export const actions: Actions = {
	default: async ({ request, locals, params, cookies }) => {
		const user = locals.user!;
		const t = getTank(user.id, params.id, 'log');
		const form = await request.formData();
		// what was typed, for the page drawn again without scripts (one row then)
		const values = { name: str(form, 'name'), scientificName: str(form, 'scientificName'), count: str(form, 'count'), kind: str(form, 'kind.0') || str(form, 'kind'), paid: str(form, 'paid') };
		const read = readLivestockRows(form);
		if ('error' in read) return refuse('add', read.error, values);
		const owner = tankRole(user.id, t) === 'owner';
		const paid = owner ? readPaid(form) : { cents: null };
		if ('error' in paid) return refuse('add', { message: paid.error, errors: { paid: paid.error } }, values);
		const today = todayInZone(user.timeZone);
		const picked = optStr(form, 'addedAt');
		const addedAt = picked && isDate(picked) && picked <= today ? picked : today;
		const { message } = addLivestockRows(
			user,
			t.id,
			read.rows,
			{ addedAt, status: str(form, 'status') === 'quarantine' ? 'quarantine' : 'in_tank', source: optStr(form, 'source', 120) },
			// added on an earlier day: the History entry (and the timeline, #26) sit on that day
			{ at: addedAt < today ? zonedToUtc(addedAt, '12:00', user.timeZone).toISOString() : undefined },
			paid.cents
		);
		setFlash(cookies, message);
		redirect(303, `/tanks/${params.id}/livestock`);
	}
};
