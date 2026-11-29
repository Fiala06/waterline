// Calibrate a doser's pump (#371): the keeper times a run and measures what
// came out, and the rate (mL a minute) ties each dose's amount to its run
// time. Past entries stay as they were logged, unless the keeper recalculates
// them here: a date range, a preview of what would change, then the change.
import { error, redirect } from '@sveltejs/kit';
import { doseAmountText, flowRate, MAX_FLOW, MAX_SECONDS, MIN_FLOW, rateText } from '$lib/dosers';
import { equipmentName } from '$lib/equipment';
import { runText } from '$lib/events';
import { calibrateDoser, listDoses, recalcPreview, recalculateDoses } from '$lib/server/dosers';
import { setFlash } from '$lib/server/flash';
import { num, refuse, str } from '$lib/server/forms';
import { getEquipment } from '$lib/server/specs';
import { requireRoleOn } from '$lib/server/members';
import { getTank, roleOn } from '$lib/server/tanks';
import { addDays, dateInZone, fmtDate, fmtDateLong, fmtTime, isDate, todayInZone } from '$lib/time';
import type { Actions, PageServerLoad } from './$types';

/** The doser, in this tank and still in it. */
function doserItem(userId: string, tankId: string, id: string) {
	const e = getEquipment(userId, id);
	if (e.tankId !== tankId || e.type !== 'doser') error(404, 'Equipment not found');
	return e;
}

/** The days to recalculate, from the address: both valid and in order; null otherwise. */
function range(url: URL): { from: string; to: string } | null {
	const from = url.searchParams.get('from') ?? '';
	const to = url.searchParams.get('to') ?? '';
	return isDate(from) && isDate(to) && from <= to ? { from, to } : null;
}

export const load: PageServerLoad = ({ locals, params, url }) => {
	const user = locals.user!;
	const e = doserItem(user.id, params.id, params.eid);
	const today = todayInZone(user.timeZone);
	const rate = e.flowMlPerMin;
	const asked = url.searchParams.has('from') || url.searchParams.has('to');
	const days = range(url);
	const rows = rate && days ? recalcPreview(e, user.timeZone, days.from, days.to) : null;
	return {
		item: { id: e.id, tankId: e.tankId, name: equipmentName(e), removed: !!e.removedAt },
		canChange: roleOn(user.id, getTank(user.id, e.tankId)) === 'owner' && !e.removedAt,
		today,
		rate: rate ? { text: rateText(rate), on: e.calibratedAt ? fmtDateLong(e.calibratedAt) : null } : null,
		// what it doses, both ways: the amount and the run that delivers it
		doses: listDoses(e.id).map((d) => ({
			id: d.id,
			product: d.product,
			line: `${doseAmountText(d.amountMl)} · ${d.seconds ? `runs ${runText(d.seconds)}` : 'no run time noted'}`
		})),
		recalc: {
			from: days?.from ?? url.searchParams.get('from') ?? (e.installedAt && e.installedAt <= today ? e.installedAt : addDays(today, -30)),
			to: days?.to ?? url.searchParams.get('to') ?? today,
			error: asked && !days ? 'Pick a first day and a last day, the first no later than the last.' : null,
			rows:
				rows?.map((r) => ({
					id: r.id,
					when: `${fmtDate(dateInZone(r.occurredAt, user.timeZone))}, ${fmtTime(r.occurredAt, user.timeZone)}`,
					product: r.product,
					ran: r.seconds != null ? `${runText(r.seconds)}${r.source === 'settings' ? ' · from its settings then' : ''}` : null,
					was: r.was != null ? doseAmountText(r.was) : 'no amount',
					becomes: r.becomes != null ? doseAmountText(r.becomes) : null,
					changes: r.changes
				})) ?? null,
			count: rows?.filter((r) => r.changes).length ?? 0,
			unknown: rows?.filter((r) => r.seconds == null).length ?? 0
		}
	};
};

const back = (p: { id: string; eid: string }) => `/tanks/${p.id}/equipment/${p.eid}`;

export const actions: Actions = {
	/** The rate from a timed run: so many seconds, so many mL measured. */
	calibrate: async ({ request, locals, params, cookies }) => {
		const user = locals.user!;
		const e = doserItem(user.id, params.id, params.eid);
		requireRoleOn(user.id, e.tankId, 'owner');
		if (e.removedAt) error(400, 'That equipment was removed');
		const form = await request.formData();
		const values = { seconds: str(form, 'seconds'), ml: str(form, 'ml') };
		const seconds = num(form, 'seconds');
		const ml = num(form, 'ml');
		const errors: Record<string, string> = {};
		if (seconds == null || seconds <= 0 || seconds > MAX_SECONDS) errors.seconds = `Enter how long it ran, 1–${MAX_SECONDS} seconds.`;
		if (ml == null || ml <= 0) errors.ml = 'Enter how much you measured, in mL.';
		const rate = seconds != null && ml != null ? flowRate(seconds, ml) : null;
		if (!Object.keys(errors).length && rate == null) errors.ml = `That's a rate outside ${MIN_FLOW}–${MAX_FLOW} mL/min. Check both numbers.`;
		if (Object.keys(errors).length || rate == null) return refuse('calibrate', errors, values);
		calibrateDoser(user, e, rate);
		setFlash(cookies, e.flowMlPerMin === rate ? `✓ Still ${rateText(rate)} · nothing changed` : `✓ Calibrated · ${rateText(rate)}`);
		redirect(303, `${back(params)}/calibrate`);
	},
	/** Past entries at the rate, for the days previewed: only on the keeper's say. */
	recalculate: async ({ request, locals, params, cookies }) => {
		const user = locals.user!;
		const e = doserItem(user.id, params.id, params.eid);
		requireRoleOn(user.id, e.tankId, 'owner');
		const form = await request.formData();
		const from = str(form, 'from');
		const to = str(form, 'to');
		if (!e.flowMlPerMin) error(400, 'Calibrate the pump first');
		if (!isDate(from) || !isDate(to) || from > to) error(400, 'Pick a first day and a last day');
		const n = recalculateDoses(e, user.timeZone, from, to);
		setFlash(cookies, n ? `✓ ${n} dose${n === 1 ? '' : 's'} recalculated at ${rateText(e.flowMlPerMin)}` : 'Nothing to change in those days');
		redirect(303, `${back(params)}/calibrate`);
	}
};
