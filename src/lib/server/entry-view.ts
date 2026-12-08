// View data for one entry (water test or event): used by the entry pages
// and the desktop History detail pane.
import { equipmentName, specChangeText } from '$lib/equipment';
import {
	additivesOf,
	additiveText,
	CATEGORY_LABEL,
	EQUIPMENT_ACTIONS,
	eventTitle,
	LIVESTOCK_ACTIONS,
	LIVESTOCK_STATUS,
	runText,
	WATER_SOURCES
} from '$lib/events';
import { fmtValue, paramUnit, statusOf } from '$lib/params';
import { statusMedium } from '$lib/status';
import { amountText } from '$lib/tasks';
import { dateInZone, fmtDate, fmtDateLong, fmtTime, fmtWhen } from '$lib/time';
import { formatNumber, toDisplay, unitLabel } from '$lib/units';
import { and, eq } from 'drizzle-orm';
import { db } from './db';
import { equipment, type User } from './db/schema';
import { getEvent, getTest } from './logs';
import { entryPhotos } from './photos';
import { entryNeighbours, type Entry } from './history-page';
import { courseDay, coursesFrom } from './tasks';
import { getTank, listParams } from './tanks';
import { ALGAE_CHECKS, PLANT_SYMPTOM_CHECKS, resolveChecks, type Check } from '$lib/symptoms';
import { isAlgaeType, isPlantObservation, PLANT_OBSERVATIONS } from '$lib/plants';
import { symptomFacts } from './symptoms';

/**
 * Whether the event form can edit this entry. System notes and automatic
 * livestock entries (recounts, status changes) have no form fields to edit.
 */
export function eventEditable(e: { category: string; data: Record<string, unknown> }) {
	if (e.category === 'note') return !e.data.system;
	if (e.category === 'livestock') return LIVESTOCK_ACTIONS.some((a) => a.value === e.data.action);
	// a cylinder's refill (#368) is logged from its own page: the form has no such change
	if (e.category === 'equipment' && e.data.action === 'refilled') return false;
	return true;
}

export interface EntryView {
	kind: 'test' | 'event';
	id: string;
	tankId: string;
	title: string;
	kindLabel: string;
	when: string;
	day: string;
	edited: string | null;
	note: string | null;
	rows: { label: string; value: string; statusText?: string; level?: string; href?: string }[];
	photos: { id: string }[];
	/** a water test as plain text to paste into a message: the tank and when, then "pH 7.8" a line, no statuses */
	copy?: string;
	editable: boolean;
	href: string;
	/** Worth checking (#95): for an algae or plant-symptom observation, what the tank's records say */
	checks?: { title: string; lead: string; checks: Check[] } | null;
}

export function testView(user: User, id: string): EntryView {
	const { test, readings, previous } = getTest(user.id, id);
	const rows = listParams(test.tankId, { all: true })
		.filter((p) => readings.has(p.id))
		.map((p) => {
			const v = readings.get(p.id)!;
			const st = statusOf(p, v);
			const unit = paramUnit(p, user);
			const was = previous.get(p.id);
			return {
				label: p.name,
				value: `${fmtValue(p, v, user)}${unit ? ' ' + unit : ''}`,
				statusText: `${statusMedium(st)}${was != null ? ` · was ${fmtValue(p, was, user)}` : ''}`,
				level: st.level,
				// to its chart (#394)
				href: `/charts?tank=${test.tankId}&p=${p.id}`
			};
		});
	return {
		kind: 'test',
		id: test.id,
		tankId: test.tankId,
		title: `Water test · ${rows.length} reading${rows.length === 1 ? '' : 's'}`,
		kindLabel: 'Water test',
		when: fmtWhen(test.takenAt, user.timeZone),
		day: fmtDate(dateInZone(test.takenAt, user.timeZone)),
		edited: test.editedAt ? fmtTime(test.editedAt, user.timeZone) : null,
		note: test.note,
		rows,
		copy: [
			`${getTank(user.id, test.tankId).name} · water test · ${fmtDateLong(dateInZone(test.takenAt, user.timeZone))}, ${fmtTime(test.takenAt, user.timeZone)}`,
			...rows.map((r) => `${r.label} ${r.value}`)
		].join('\n'),
		photos: entryPhotos({ testId: test.id }).map((p) => ({ id: p.id })),
		editable: true,
		href: `/entries/test/${test.id}`
	};
}

export function eventView(user: User, id: string): EntryView {
	const e = getEvent(user.id, id);
	const d = e.data;
	const rows: EntryView['rows'] = [];
	const add = (label: string, value: unknown) => {
		if (value != null && value !== '' && !(Array.isArray(value) && !value.length))
			rows.push({ label, value: Array.isArray(value) ? value.join(', ') : String(value) });
	};
	const labelOf = (opts: readonly { value: string; label: string }[], v: unknown) => opts.find((o) => o.value === v)?.label ?? v;

	switch (e.category) {
		case 'water_change':
			add('Amount', typeof d.percent === 'number' ? `${formatNumber(d.percent, 1)}%` : null);
			add(
				'Volume',
				typeof d.volume_l === 'number' ? `${formatNumber(toDisplay(d.volume_l, 'volume', user), 1)} ${unitLabel('volume', user)}` : null
			);
			add('Source water', labelOf(WATER_SOURCES, d.source));
			add('Added', additivesOf(d).map(additiveText));
			break;
		case 'top_off':
			add('Volume', typeof d.volume_l === 'number' ? `${formatNumber(toDisplay(d.volume_l, 'volume', user), 1)} ${unitLabel('volume', user)}` : null);
			add('Source water', labelOf(WATER_SOURCES, d.source));
			break;
		case 'dosing': {
			add('Product', d.product);
			add('Amount', typeof d.amount === 'number' ? `${formatNumber(d.amount, 2)} ${d.unit ?? ''}` : null);
			// made by a doser (#196): the item, leading to its page
			if (d.auto === true) {
				const item = typeof d.doser_id === 'string' ? db.select().from(equipment).where(eq(equipment.id, d.doser_id)).get() : undefined;
				rows.push({ label: 'By', value: item ? `${equipmentName(item)} · doser` : 'the doser', ...(item ? { href: `/tanks/${e.tankId}/equipment/${item.id}` } : {}) });
			}
			// a run its smart plug reported (#205): how long the pump ran
			add('Ran for', typeof d.seconds === 'number' ? `${runText(d.seconds)}${d.by === 'plug' ? ' · reported by its plug' : ''}` : null);
			// a calibrated doser (#371): the amount is that run at the pump's rate
			add('Pump rate', typeof d.rate === 'number' ? `${d.rate} mL/min` : null);
			add('Recalculated', typeof d.rate === 'number' && 'amount_was' in d ? `was ${typeof d.amount_was === 'number' ? `${formatNumber(d.amount_was, 2)} ${d.unit ?? ''}` : 'no amount'}` : null);
			break;
		}
		case 'feeding':
			add('Food', d.food);
			add('Amount', typeof d.amount === 'number' ? amountText(d.amount, typeof d.unit === 'string' ? d.unit : null) : null);
			break;
		case 'maintenance':
			add('Done', d.actions);
			break;
		case 'livestock':
			add('Change', labelOf(LIVESTOCK_ACTIONS, d.action));
			add('Species', d.name);
			add('Count', d.count);
			add('Status', labelOf(LIVESTOCK_STATUS, d.status));
			break;
		case 'equipment': {
			add('Change', d.action === 'refilled' ? 'Refilled' : d.action === 'calibrated' ? 'Calibrated' : d.action === 'recalculated' ? 'Past doses recalculated' : labelOf(EQUIPMENT_ACTIONS, d.action));
			add('Item', d.item);
			// what an adjustment changed: each setting, before → after
			if (d.changes && typeof d.changes === 'object')
				for (const [k, c] of Object.entries(d.changes as Record<string, unknown>)) {
					const t = specChangeText(k, c, user);
					if (t) add(t.label, t.text);
				}
			// the item's own page (#148), past equipment included, while the item is still there
			const eid = typeof d.equipment_id === 'string' ? d.equipment_id : '';
			const item = rows.find((r) => r.label === 'Item');
			if (eid && item && db.select({ id: equipment.id }).from(equipment).where(and(eq(equipment.id, eid), eq(equipment.tankId, e.tankId))).get())
				item.href = `/tanks/${e.tankId}/equipment/${eid}`;
			// a doser's past doses recalculated at its rate (#371)
			if (d.action === 'recalculated') {
				add('Entries', d.count);
				add('Pump rate', typeof d.rate === 'number' ? `${d.rate} mL/min` : null);
				add('Days', typeof d.from === 'string' && typeof d.to === 'string' ? `${fmtDate(d.from)} – ${fmtDate(d.to)}` : null);
			}
			add('Why', d.reasons);
			break;
		}
		case 'observation':
			add('Noticed', d.tags);
			add('Check again', typeof d.recheck_at === 'string' ? fmtDate(d.recheck_at) : null);
			break;
	}
	// the treatment course started from this entry (#174), where it stands
	for (const t of coursesFrom(e.id)) rows.push({ label: 'Course', value: `${t.name} · ${courseDay(t, user.timeZone) ?? 'finished'}`, href: `/tasks/${t.id}` });
	return {
		kind: 'event',
		id: e.id,
		tankId: e.tankId,
		title: eventTitle(e, user),
		kindLabel: CATEGORY_LABEL[e.category],
		when: fmtWhen(e.occurredAt, user.timeZone),
		day: fmtDate(dateInZone(e.occurredAt, user.timeZone)),
		edited: e.editedAt ? fmtTime(e.editedAt, user.timeZone) : null,
		note: e.note,
		rows,
		photos: entryPhotos({ eventId: e.id }).map((p) => ({ id: p.id })),
		editable: eventEditable(e),
		href: `/entries/event/${e.id}`,
		checks: observationChecks(user, e)
	};
}

/** For an algae entry, or a plant symptom: the checks for that kind, with what the tank's records say. */
function observationChecks(user: User, e: { tankId: string; category: string; data: Record<string, unknown> }) {
	if (e.category !== 'observation') return null;
	const d = e.data;
	let spec: { lead: string; checks: Parameters<typeof resolveChecks>[0] } | undefined;
	let title = '';
	if (d.kind === 'algae' && isAlgaeType(d.algae)) {
		spec = ALGAE_CHECKS[d.algae];
		title = `${d.algae} algae noted.`;
	} else if (d.kind === 'plant' && isPlantObservation(d.observation)) {
		spec = PLANT_SYMPTOM_CHECKS[d.observation];
		const names = Array.isArray(d.plants) ? (d.plants as string[]) : [];
		title = `${names.length ? names.join(', ') : 'Plants'}: ${PLANT_OBSERVATIONS.find((o) => o.value === d.observation)?.label.toLowerCase()} noted.`;
	}
	if (!spec) return null;
	const facts = symptomFacts(user, getTank(user.id, e.tankId));
	return { title, lead: spec.lead, checks: resolveChecks(spec.checks, facts) };
}

/** A link to the entry beside one in History (#394): where it goes, what it is, and its day. */
export interface EntryLink {
	href: string;
	title: string;
	day: string;
}

/**
 * The entries either side of one, in History's order (#394): `newer` above
 * it, `older` below, each with a short title, so an entry isn't a dead end.
 */
export function neighbourLinks(user: User, tankId: string, c: { at: string; kind: 'test' | 'event'; id: string }): { newer: EntryLink | null; older: EntryLink | null } {
	const { newer, older } = entryNeighbours(tankId, c);
	const link = (e: Entry | null): EntryLink | null =>
		e && {
			href: `/entries/${e.kind}/${e.row.id}`,
			title: e.kind === 'test' ? 'Water test' : eventTitle(e.row, user),
			day: fmtDate(dateInZone(e.at, user.timeZone))
		};
	return { newer: link(newer), older: link(older) };
}
