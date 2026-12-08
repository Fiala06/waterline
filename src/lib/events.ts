// Event categories: labels, form options and one-line titles for feeds.
import type { EventCategory } from './types';
import { specChangeText } from './equipment';
import { healthTitle } from './livestock';
import { algaeTitle, plantHealthTitle } from './plants';
import { amountText } from './tasks';
import { formatNumber, toDisplay, unitLabel, type UnitPrefs } from './units';
import { reviewTitle } from './review';

export const CATEGORY_LABEL: Record<EventCategory, string> = {
	water_change: 'Water change',
	dosing: 'Dosing',
	maintenance: 'Maintenance',
	livestock: 'Livestock / plants',
	equipment: 'Equipment',
	observation: 'Observation',
	note: 'Note',
	feeding: 'Feeding',
	health: 'Health',
	top_off: 'Top off'
};

/** The log event form's fields that are sent once per row or choice, kept as lists when the form is shown again. */
export const EVENT_MULTI_FIELDS = ['actions', 'tags', 'reasons', 'additive_product', 'additive_amount', 'additive_unit', 'more_product', 'more_amount', 'more_unit'] as const;

/** The type row on the log event form: every kind as an equal chip, with its key. */
export const LOG_TYPES: { category: EventCategory; label: string; key?: string }[] = [
	{ category: 'water_change', label: 'Water change', key: 'W' },
	{ category: 'top_off', label: 'Top off' },
	{ category: 'dosing', label: 'Dose', key: 'D' },
	{ category: 'feeding', label: 'Feeding' },
	{ category: 'maintenance', label: 'Maintenance' },
	{ category: 'note', label: 'Note', key: 'N' },
	{ category: 'observation', label: 'Observation' },
	{ category: 'livestock', label: 'Livestock / plants' },
	{ category: 'equipment', label: 'Equipment' },
	{ category: 'health', label: 'Health' }
];

export const WATER_SOURCES = [
	{ value: 'tap', label: 'Tap' },
	{ value: 'rodi', label: 'RODI' },
	{ value: 'mix', label: 'Mix' }
] as const;
/** Where a tank's water comes from (Tank setup): a water change's sources, or a well. */
export const TANK_WATER_SOURCES = [...WATER_SOURCES, { value: 'well', label: 'Well' }] as const;
/** "RODI" for "rodi"; anything else as it was saved. */
export const waterSourceLabel = (v: string) => TANK_WATER_SOURCES.find((s) => s.value === v)?.label ?? v;

export const MAINTENANCE_ACTIONS = [
	'Cleaned filter',
	'Trimmed plants',
	'Scraped glass',
	'Replaced media',
	'Vacuumed substrate',
	'Cleaned lines'
];

export const LIVESTOCK_ACTIONS = [
	{ value: 'added', label: 'Added' },
	{ value: 'removed', label: 'Removed' },
	{ value: 'moved', label: 'Moved' }
] as const;

export const LIVESTOCK_STATUS = [
	{ value: 'in_tank', label: 'In tank' },
	{ value: 'quarantine', label: 'Quarantine' }
] as const;

export const EQUIPMENT_ACTIONS = [
	{ value: 'installed', label: 'Installed' },
	{ value: 'replaced', label: 'Replaced' },
	{ value: 'adjusted', label: 'Adjusted' },
	{ value: 'removed', label: 'Removed' }
] as const;

export const EQUIPMENT_REASONS = ['Algae', 'New plants', 'Heat', 'Schedule'];

export const OBSERVATION_TAGS = [
	'Cloudy water',
	'Algae',
	'Fish behavior',
	'Plant melt',
	'Pest snails',
	'Smell',
	'Sick fish'
];

export const RECHECK_OPTIONS = [
	{ value: '', label: 'No reminder' },
	{ value: '1', label: 'Tomorrow' },
	{ value: '3', label: 'In 3 days' },
	{ value: '7', label: 'In 1 week' }
];

export const DOSING_UNITS = ['mL', 'drops', 'g', 'tsp', 'pumps'];

/** What went into a water change: a conditioner or remineraliser and how much. */
export interface Additive {
	product: string;
	amount: number | null;
	unit: string | null;
}

export function additivesOf(data: Record<string, unknown>): Additive[] {
	if (!Array.isArray(data.additives)) return [];
	return data.additives
		.filter((a): a is Record<string, unknown> => !!a && typeof a === 'object')
		.map((a) => ({
			product: typeof a.product === 'string' ? a.product : '',
			amount: typeof a.amount === 'number' ? a.amount : null,
			unit: typeof a.unit === 'string' && a.unit ? a.unit : null
		}))
		.filter((a) => a.product);
}

/** "Prime 2.5 mL", or just the product when no amount was given. */
export function additiveText(a: Additive): string {
	const amount = amountText(a.amount, a.unit);
	return amount ? `${a.product} ${amount}` : a.product;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** How long a run lasted: "30 s", "2 min", "2 min 5 s" */
export function runText(seconds: number): string {
	const s = Math.max(0, Math.round(seconds));
	if (s < 60) return `${s} s`;
	const m = Math.floor(s / 60);
	return s % 60 ? `${m} min ${s % 60} s` : `${m} min`;
}

const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));

interface EventLike {
	category: EventCategory;
	note: string | null;
	data: Record<string, unknown>;
}

/** One-line title for feeds and history, e.g. "Water change · 30% · RODI". */
export function eventTitle(e: EventLike, prefs: UnitPrefs): string {
	const d = e.data;
	switch (e.category) {
		case 'water_change': {
			const parts = ['Water change'];
			if (typeof d.percent === 'number') parts.push(`${formatNumber(d.percent, 0)}%`);
			else if (typeof d.volume_l === 'number')
				parts.push(`${formatNumber(toDisplay(d.volume_l, 'volume', prefs), 1)} ${unitLabel('volume', prefs)}`);
			const src = WATER_SOURCES.find((s) => s.value === d.source);
			if (src) parts.push(src.label);
			for (const a of additivesOf(d)) parts.push(additiveText(a));
			return parts.join(' · ');
		}
		case 'top_off': {
			// "Top off · 2 L · RODI": never a percentage, it isn't a change (#316)
			const parts = ['Top off'];
			if (typeof d.volume_l === 'number') parts.push(`${formatNumber(toDisplay(d.volume_l, 'volume', prefs), 1)} ${unitLabel('volume', prefs)}`);
			const src = WATER_SOURCES.find((s) => s.value === d.source);
			if (src) parts.push(src.label);
			return parts.join(' · ');
		}
		case 'dosing': {
			const product = str(d.product) || 'product';
			const amount = typeof d.amount === 'number' ? amountText(d.amount, str(d.unit) || null) : null;
			// a run its smart plug reported (#205): "Dosed Thrive+ · 2.5 mL · ran 30 s"
			const ran = typeof d.seconds === 'number' ? ` · ran ${runText(d.seconds)}` : '';
			return `Dosed ${product}${amount ? ` · ${amount}` : ''}${ran}`;
		}
		case 'feeding': {
			// "Fed 2 pinches of flakes"; a bare count reads "Fed Algae wafer · 1"; no amount, "Fed flakes"
			const unit = str(d.unit);
			const amount = typeof d.amount === 'number' ? amountText(d.amount, unit || null) : null;
			const food = str(d.food) || 'food';
			if (!amount) return `Fed ${food}`;
			return unit ? `Fed ${amount} of ${food}` : `Fed ${food} · ${amount}`;
		}
		case 'health':
			// "Health · Betta · White spots · treating" (the free text is the note)
			return healthTitle(d);
		case 'maintenance': {
			const actions = Array.isArray(d.actions) ? (d.actions as string[]) : [];
			const plants = Array.isArray(d.plants) ? (d.plants as string[]) : [];
			if (plants.length && actions.length === 1 && actions[0] === 'Trimmed plants') return `Trimmed ${plants.join(', ')}`;
			return actions.length ? actions.join(', ') : 'Maintenance';
		}
		case 'livestock': {
			const name = str(d.name) || (d.kind === 'plant' ? 'plant' : 'livestock');
			const n = typeof d.count === 'number' && d.count > 0 ? d.count : null;
			if (d.kind === 'plant') {
				// renamed on its sheet (#265): "Renamed Java fern to Java fern 'Windelov'"
				if (d.action === 'renamed') return str(d.previous) ? `Renamed ${str(d.previous)} to ${name}` : `Renamed ${name}`;
				return d.action === 'removed' ? `Removed ${name}` : `Planted ${name}`;
			}
			const pet = str(d.nickname);
			if (d.action === 'named') {
				const before = str(d.previous);
				if (pet) return before ? `Renamed ${before} to ${pet} · ${name}` : `Named ${pet} · ${name}`;
				return before ? `Removed the name ${before} · ${name}` : `Named a ${name}`;
			}
			// a pet is one animal: "Captain moved into the tank", "Removed Captain · Betta · loss"
			if (pet && d.action === 'status') return `${pet} ${d.status === 'quarantine' ? 'to quarantine' : 'moved into the tank'}`;
			if (pet && d.action === 'removed') return `Removed ${pet} · ${name}${d.reason ? ` · ${d.reason}` : ''}`;
			if (pet && d.action === 'added') return `${pet} is back · ${name}`;
			// moved between the keeper's tanks (#317): never a loss or a purchase
			if (d.action === 'moved_out') return pet ? `${pet} moved to ${str(d.to_tank) || 'another tank'} · ${name}` : `Moved ${n ?? 1} ${name} to ${str(d.to_tank) || 'another tank'}`;
			if (d.action === 'moved_in') return pet ? `${pet} moved in from ${str(d.from_tank) || 'another tank'} · ${name}` : `${n ?? 1} ${name} moved in from ${str(d.from_tank) || 'another tank'}`;
			if (d.action === 'recount') return `Recount · ${name} ${d.from} → ${d.to}`;
			if (d.action === 'status') return `${name} ${d.status === 'quarantine' ? 'to quarantine' : 'moved into the tank'}`;
			if (d.action === 'added') return `+${n ?? 1} ${name}${d.status === 'quarantine' ? ' · quarantine' : ''}`;
			if (d.action === 'removed') return `−${n ?? 1} ${name}${d.reason ? ` · ${d.reason}` : ''}`;
			const action = LIVESTOCK_ACTIONS.find((a) => a.value === d.action)?.label ?? 'Changed';
			return `${action} ${n ? `${n} ` : ''}${name}`;
		}
		case 'equipment': {
			// a tank that goes without a filter, heater, light or CO₂ on purpose
			if (d.action === 'without') return `${str(d.item) || 'No equipment'} in this tank`;
			if (d.action === 'without_off') return `${str(d.item) || 'Equipment'}: no longer marked as none`;
			// a schedule set or changed (#25): "Lumora Pro 90 runs 08:00–12:00, 14:00–18:00 · 8 h"
			if (d.action === 'schedule') return `${str(d.item) || 'Equipment'} runs ${str(d.schedule) || 'all day'}`;
			// a doser's doses set or changed (#196): "Kamoer X1 doses Thrive+ 1 mL at 10:00 every day"
			if (d.action === 'doses') return `${str(d.item) || 'Doser'} doses ${str(d.doses) || 'nothing'}`;
			// a CO₂ cylinder refilled (#368)
			if (d.action === 'refilled') return `Refilled ${str(d.item) || 'CO₂ cylinder'}`;
			// a doser's pump calibrated (#371): "Calibrated Kamoer X1 · 2 → 2.2 mL/min", and its past doses recalculated at that rate
			if (d.action === 'calibrated') {
				const rate = typeof d.rate === 'number' ? `${d.rate} mL/min` : '';
				return `Calibrated ${str(d.item) || 'doser'}${rate ? ` · ${typeof d.rate_was === 'number' && d.rate_was !== d.rate ? `${d.rate_was} → ` : ''}${rate}` : ''}`;
			}
			if (d.action === 'recalculated') {
				const n = typeof d.count === 'number' ? d.count : 0;
				return `Recalculated ${n} dose${n === 1 ? '' : 's'} of ${str(d.item) || 'doser'}${typeof d.rate === 'number' ? ` at ${d.rate} mL/min` : ''}`;
			}
			if (d.action === 'ran') return `${str(d.item) || 'Equipment'} ran${typeof d.seconds === 'number' ? ` ${runText(d.seconds)}` : ''}`;
						if (d.action === 'par') return `PAR ${str(d.value)} at ${str(d.spot) || 'a spot'}`;
			// switched off for a while on purpose, and back on
			// switched at its smart plug (#203): "Paused Jebao Doser · its plug was switched off"
			if (d.action === 'paused') return `Paused ${str(d.item) || 'equipment'}${d.by === 'plug' ? ' · its plug was switched off' : ''}`;
			if (d.action === 'resumed') return `Resumed ${str(d.item) || 'equipment'}${d.by === 'plug' ? ' · its plug was switched on' : ''}`;
			const action = EQUIPMENT_ACTIONS.find((a) => a.value === d.action)?.label ?? 'Changed';
			const base = `${action} ${str(d.item) || 'equipment'}`;
			// an adjustment says what changed: "Adjusted Twinstar 300S V · Intensity 60% → 80%"
			if (d.action === 'adjusted' && d.changes && typeof d.changes === 'object') {
				const parts = Object.entries(d.changes as Record<string, unknown>)
					.map(([k, c]) => specChangeText(k, c, prefs))
					.filter((t): t is { label: string; text: string } => !!t)
					.map((t) => `${t.label} ${t.text}`);
				if (parts.length > 2) return `${base} · ${parts.length} settings`;
				if (parts.length) return `${base} · ${parts.join(', ')}`;
			}
			return base;
		}
		case 'observation': {
			// a plant's health (#85) or algae on the tank (#86): their own titles
			if (d.kind === 'plant') return plantHealthTitle(d);
			if (d.kind === 'algae') return algaeTitle(d);
			const tags = Array.isArray(d.tags) ? (d.tags as string[]) : [];
			return tags.length ? tags.join(', ') : firstLine(e.note) || 'Observation';
		}
		case 'note': {
			if (d.system === 'tank_created') return `Tank created${d.type ? ` · ${cap(str(d.type))}` : ''}`;
			if (d.system === 'tank_archived') return 'Tank archived';
			if (d.system === 'tank_restored') return 'Tank restored';
			if (d.system === 'shrimp_on') return 'Shrimp readings turned on';
			if (d.system === 'shrimp_off') return 'Shrimp readings turned off';
			if (d.system === 'setup_reviewed') return reviewTitle(d);
			if (d.system === 'volume_set' && typeof d.volumeL === 'number') return `Water volume set · ${formatNumber(toDisplay(d.volumeL, 'volume', prefs), 1)} ${unitLabel('volume', prefs)}`;
			return firstLine(e.note) || 'Note';
		}
	}
}

function firstLine(s: string | null) {
	const line = (s ?? '').split('\n')[0].trim();
	return line.length > 60 ? line.slice(0, 57) + '…' : line;
}

/** The category icon for an entry: plant changes are logged as livestock, but show a plant. */
export function eventIcon(e: EventLike) {
	if (e.data.kind === 'plant' && (e.category === 'livestock' || e.category === 'observation')) return 'plant' as const;
	return e.category;
}

/** Category word shown under a feed title ("Sep 17 · Water change"). */
export function eventKindLabel(e: EventLike): string {
	if (e.category === 'livestock') return e.data.kind === 'plant' ? 'Plant change' : 'Livestock change';
	if (e.category === 'observation') return e.data.kind === 'plant' ? 'Plant health' : e.data.kind === 'algae' ? 'Algae' : 'Observation';
	if (e.category === 'note' && e.data.system) return 'Tank';
	return CATEGORY_LABEL[e.category] ?? cap(e.category);
}

/** Which task kind an event category can complete. */
export function taskKindFor(category: EventCategory): 'water_change' | 'maintenance' | 'top_off' | null {
	if (category === 'water_change') return 'water_change';
	// a top-off completes a top-off reminder, never the water change's (#316)
	if (category === 'top_off') return 'top_off';
	if (category === 'maintenance') return 'maintenance';
	return null;
}
