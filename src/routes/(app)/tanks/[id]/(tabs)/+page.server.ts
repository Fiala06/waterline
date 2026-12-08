import { getTank } from '$lib/server/tanks';
import { tankDetails } from '$lib/server/tank-details';
import type { PageServerLoad } from './$types';

// Notes (#398): the specs, notes and routines; the tank's equipment, livestock and plants are on their tabs
export const load: PageServerLoad = ({ locals, params }) => {
	const user = locals.user!;
	return tankDetails(user, getTank(user.id, params.id));
};
