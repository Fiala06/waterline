import { rememberOptions, TANK_COOKIE } from '$lib/remember';
import { redirect, type RequestEvent } from '@sveltejs/kit';
import { setFlash } from './flash';
import { fahrenheit } from '$lib/units';
import { formValues, parseTankForm, refuse, str } from './forms';
import { updateUser } from './users';
import { createTank } from './tanks';

/** Shared action for setup step 2 and /tanks/new. */
export async function createTankAction({ request, locals, cookies }: RequestEvent, opts: { first?: boolean } = {}) {
	const user = locals.user!;
	const form = await request.formData();
	const { errors, values } = parseTankForm(form, user);
	if (Object.keys(errors).length) return refuse('tank', errors, formValues(form));
	// the first tank's volume in the other unit (#396): the account's volumes follow it, its temperature stays
	const picked = str(form, 'volumeUnit');
	const unitSystem = picked === 'L' ? 'metric' : picked === 'gal' ? 'imperial' : null;
	if (opts.first && unitSystem && unitSystem !== user.unitSystem) {
		Object.assign(user, updateUser(user.id, { unitSystem, tempUnit: user.tempUnit ?? (fahrenheit(user) ? 'f' : 'c') }));
	}
	const tank = createTank(user, values);
	cookies.set(TANK_COOKIE, tank.id, rememberOptions);
	setFlash(cookies, '✓ Tank created');
	redirect(303, `/?tank=${tank.id}`);
}
