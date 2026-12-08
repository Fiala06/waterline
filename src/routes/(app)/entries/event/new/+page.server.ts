import { error, redirect } from '@sveltejs/kit';
import { EQUIPMENT_REASONS, EVENT_MULTI_FIELDS, RECHECK_OPTIONS, taskKindFor } from '$lib/events';
import { bySpecies, livestockLabel, speciesWater } from '$lib/livestock';
import { addDays, dateInZone, fmtDate } from '$lib/time';
import { setFlash } from '$lib/server/flash';
import { formValues, optStr, refuse, str } from '$lib/server/forms';
import {
	completableTask,
	eventFormContext,
	parseCategory,
	parseEventData,
	parseMoreDoses
} from '$lib/server/log-forms';
import { createEvent, eventByClientId, recentAdditives, recentDosingProducts, recentFoods } from '$lib/server/logs';
import { photoFiles, storePhotos, whenAndPhotos } from '$lib/server/photos';
import { listProducts } from '$lib/server/products';
import { getTank } from '$lib/server/tanks';
import { createTask, dosingRoutines } from '$lib/server/tasks';
import { logCompletes } from '$lib/tasks';
import { equipmentName } from '$lib/equipment';
import { handleLinkedLivestock } from '$lib/server/log-livestock';
import { getEquipment, listEquipment, listLivestock, listPlants, markServiced, removeEquipment } from '$lib/server/specs';
import { goBack, safeReturn } from '$lib/server/redirect';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, parent }) => {
	const user = locals.user!;
	const { currentTankId } = await parent();
	const tankId = url.searchParams.get('tank');
	if (!tankId) {
		if (!currentTankId) redirect(303, '/tanks/new');
		url.searchParams.set('tank', currentTankId);
		redirect(303, `${url.pathname}?${url.searchParams}`);
	}
	const tank = getTank(user.id, tankId, 'log');
	// Health has its own page, which opens on the day and time picked here (#387)
	if (url.searchParams.get('category') === 'health') {
		const q = new URLSearchParams();
		for (const k of ['date', 'time', 'from']) if (url.searchParams.get(k)) q.set(k, url.searchParams.get(k)!);
		redirect(303, `/tanks/${tank.id}/health${q.size ? `?${q}` : ''}`);
	}
	const category = parseCategory(url.searchParams.get('category'));
	const date = url.searchParams.get('date');
	const time = url.searchParams.get('time');
	// back to where it was opened from ("Add note" on a tank's Overview)
	const returnTo = safeReturn(url.searchParams.get('from'), '') || null;
	// a Quick log favorite (#93) opens the form filled in from the address; nothing is saved until Save
	const prefill: Record<string, string | string[]> = {};
	for (const k of ['amountMode', 'amount', 'source', 'product', 'unit', 'food']) {
		const v = url.searchParams.get(k);
		if (v) prefill[k] = v.slice(0, 80);
	}
	// Log service on a piece of equipment (#380): the maintenance form opens with it picked
	const equipmentId = url.searchParams.get('equipment');
	if (equipmentId && category === 'maintenance') prefill.equipmentId = equipmentId.slice(0, 80);
	const actions = url.searchParams.getAll('actions');
	if (actions.length) prefill.actions = actions.slice(0, 12).map((a) => a.slice(0, 80));
	return {
		returnTo,
		prefill,
		tank: { id: tank.id, name: tank.name },
		category,
		context: eventFormContext(tank, user),
		when: date && time ? { date, time } : null,
		task: completableTask(user, tank.id, taskKindFor(category), url.searchParams.get('task'), date),
		recentProducts: category === 'dosing' ? recentDosingProducts(tank.id) : [],
		// a dose completes its product's routine (#167)
		doseRoutines: category === 'dosing' ? dosingRoutines(user.id, tank.id, user.timeZone) : [],
		// a water change's conditioner / remineraliser rows: what was added before, then what's been dosed
		// then the keeper's saved products (Settings › Products), as the Dose form offers them (#169)
		recentAdditives:
			category === 'water_change'
				? dedupe([
						...recentAdditives(tank.id),
						...recentDosingProducts(tank.id),
						...listProducts(user.id).map((p) => ({ product: p.name.trim(), amount: null, unit: null, at: '' }))
					]).filter((r) => r.product)
				: [],
		recentFoods: category === 'feeding' ? recentFoods(tank.id) : [],
		// "Reorder" for a dosed product with a saved link
		productLinks: category === 'dosing' ? listProducts(user.id).map((p) => ({ name: p.name, url: p.url })) : [],
		inventory: ['livestock', 'equipment', 'maintenance'].includes(category)
			? {
					livestock: bySpecies(listLivestock(user.id, tank.id)).map((l) => ({
						id: l.id,
						name: livestockLabel(l),
						count: l.count,
						// for the "Livestock tab: Ember tetra 0 → 10" preview (G3)
						status: l.status,
						scientific: l.scientificName
					})),
					plants: listPlants(user.id, tank.id).map((p) => ({ id: p.id, name: p.name })),
					equipment: listEquipment(user.id, tank.id).map((e) => ({ id: e.id, name: equipmentName(e) }))
				}
			: null,
		water: speciesWater(tank.type)
	};
};

const dedupe = <T extends { product: string }>(rows: T[]) => {
	const seen = new Set<string>();
	return rows.filter((r) => !seen.has(r.product.toLowerCase()) && seen.add(r.product.toLowerCase()));
};

export const actions: Actions = {
	default: async ({ request, locals, url, cookies }) => {
		const user = locals.user!;
		const tankId = url.searchParams.get('tank');
		if (!tankId) error(400, 'No tank');
		const tank = getTank(user.id, tankId, 'log');
		const category = parseCategory(url.searchParams.get('category'));
		const form = await request.formData();
		const values = formValues(form, EVENT_MULTI_FIELDS);

		const files = photoFiles(form);

		// The offline queue can post the same entry twice; the first one stands.
		const clientId = optStr(form, 'clientId', 64);
		if (clientId && eventByClientId(tank.id, clientId)) redirect(303, `/?tank=${tank.id}`);

		// Linked livestock/plant changes update the tank's lists and write their own entry.
		if (category === 'livestock' && form.get('linked') === '1') {
			const w = await whenAndPhotos(form, user.timeZone, files);
			if ('error' in w) return refuse('entry', w.error, values);
			const r = handleLinkedLivestock(user, tank, form, w.at);
			if (r && 'errors' in r) return refuse('entry', r.errors, values);
			if (r) {
				if (r.eventId) await storePhotos(tank.id, w.prepared, { eventId: r.eventId, takenAt: w.at });
				setFlash(cookies, r.message, r.eventId ? { view: `/entries/event/${r.eventId}` } : {});
				redirect(303, `/?tank=${tank.id}`);
			}
		}

		// Equipment picked from the list: removing it updates the Equipment tab.
		const equipmentId = optStr(form, 'equipmentId', 64);
		const eqItem = equipmentId ? getEquipment(user.id, equipmentId) : null;
		if (eqItem && eqItem.tankId !== tank.id) error(400, 'Equipment belongs to another tank');
		if (eqItem && category === 'equipment') form.set('item', equipmentName(eqItem));
		if (eqItem && category === 'equipment' && str(form, 'action') === 'removed') {
			const w = await whenAndPhotos(form, user.timeZone, files);
			if ('error' in w) return refuse('entry', w.error, values);
			const reasons = form.getAll('reasons').map(String).filter((r) => EQUIPMENT_REASONS.includes(r));
			const r = removeEquipment(user.id, eqItem.id, { at: w.at, note: optStr(form, 'note'), clientId, reasons });
			await storePhotos(tank.id, w.prepared, { eventId: r.event.id, takenAt: w.at });
			setFlash(cookies, `${equipmentName(eqItem)} removed${r.tasksRemoved ? ' with its reminder' : ''}`);
			redirect(303, `/?tank=${tank.id}`);
		}

		const { data, errors } = parseEventData(category, form, tank, user);
		if (eqItem) data.equipment_id = eqItem.id;
		// more products dosed at the same time (#389): an entry each
		const moreDoses = category === 'dosing' ? parseMoreDoses(form, errors) : [];
		// A photo on its own is enough for a note.
		if (files.length) {
			delete errors.note;
			delete errors.tags;
			delete errors.actions;
		}
		if (Object.keys(errors).length) return refuse('entry', errors, values);
		const w = await whenAndPhotos(form, user.timeZone, files);
		if ('error' in w) return refuse('entry', { message: w.error, errors }, values);
		const { at, prepared } = w;

		const completeTaskId = optStr(form, 'completeTask', 64);

		// Observation: "Remind me to check again" creates a one-off task.
		// only the choices the form offers (#328: a huge number threw in addDays)
		const recheckPick = category === 'observation' ? String(form.get('recheck') ?? '') : '';
		const recheck = RECHECK_OPTIONS.some((o) => o.value && o.value === recheckPick) ? Number(recheckPick) : null;
		if (recheck) data.recheck_at = addDays(dateInZone(at, user.timeZone), recheck);

		const { event, duplicate, done } = createEvent(
			user.id,
			tank.id,
			{ category, occurredAt: at, note: optStr(form, 'note'), data, clientId },
			{ completeTaskId, timeZone: user.timeZone }
		);

		if (!duplicate) await storePhotos(tank.id, prepared, { eventId: event.id, takenAt: at });
		// each further product its own dose, at the same time, completing its own routine as the form would
		if (!duplicate && moreDoses.length) {
			const day = dateInZone(at, user.timeZone);
			const routines = dosingRoutines(user.id, tank.id, user.timeZone);
			moreDoses.forEach((d, i) => {
				const r = routines.find((x) => x.product.trim().toLowerCase() === d.product.toLowerCase());
				const also = r && r.id !== completeTaskId && logCompletes(r.schedule, r.lastDone, day) ? r.id : null;
				createEvent(
					user.id,
					tank.id,
					{ category, occurredAt: at, note: null, data: d, clientId: clientId ? `${clientId.slice(0, 60)}:${i + 2}` : null },
					{ completeTaskId: also, timeZone: user.timeZone }
				);
			});
		}
		if (!duplicate && eqItem && category === 'maintenance') markServiced(user.id, eqItem.id, at, { timeZone: user.timeZone, eventId: event.id, alreadyDone: done?.id });

		if (!duplicate && typeof data.recheck_at === 'string') {
			const tags = (data.tags as string[] | undefined) ?? [];
			createTask(user.id, tank.id, {
				name: `Check again: ${tags.length ? tags.join(', ').toLowerCase() : 'observation'}`,
				kind: 'other',
				recurring: false,
				intervalDays: null,
				scheduleMode: 'completion',
				nextDue: data.recheck_at,
				openFormOnDone: false
			}, 'log'); // a member who can log can ask to be reminded (#328)
		}

		let message = '✓ Saved';
		if (category === 'water_change') {
			const next = done?.nextDue ?? null;
			message = `✓ Water change logged${next ? ` · next due ${fmtDate(next)}` : ''}`;
		} else if (category === 'observation' && data.recheck_at) {
			message = `✓ Observation saved · check again ${fmtDate(data.recheck_at as string)}`;
		} else if (category === 'feeding') {
			message = '✓ Feeding logged';
		} else if (category === 'top_off') {
			message = `✓ Top-off logged${completeTaskId ? ' · task done' : ''}`;
		} else if (category === 'note') {
			message = files.length && !optStr(form, 'note') ? `✓ Photo${files.length === 1 ? '' : 's'} added` : '✓ Note saved';
		} else if (moreDoses.length) {
			message = `✓ Saved ${moreDoses.length + 1} doses`;
		} else if (completeTaskId) {
			message = `✓ Saved · task done`;
		}
		setFlash(cookies, message, { view: `/entries/event/${event.id}`, another: true });
		goBack(form, `/?tank=${tank.id}`);
	}
};
