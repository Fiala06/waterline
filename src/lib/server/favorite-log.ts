// Favorites in one tap (#388): Log now saves a favorite that has everything
// its form needs, as Save on that form would (the reminder it completes
// included), with Undo on the toast; and an entry's page can log the same
// again or be pinned as a favorite.
import { error } from '@sveltejs/kit';
import { cleanFields, favoriteHref, favoriteReady, isFavoriteEventKind, type FavoriteFields } from '$lib/favorites';
import { taskKindFor } from '$lib/events';
import { dateInZone } from '$lib/time';
import type { Event, User } from './db/schema';
import { getFavorite } from './favorites';
import { parseWhen } from './forms';
import { completableTask, eventFormValues, parseEventData } from './log-forms';
import { createEvent } from './logs';
import { getTank } from './tanks';

/** Log now: the favorite saved on the tank at once, or why it can't be. */
export function logFavoriteNow(user: User, favoriteId: string, tankId: string, when: { date: string; time: string }) {
	const f = getFavorite(user.id, favoriteId);
	if (f.tankId && f.tankId !== tankId) error(400, 'That favorite is for another tank');
	if (!favoriteReady(f) || !isFavoriteEventKind(f.kind)) return { error: 'Open it to fill in the rest.' };
	const tank = getTank(user.id, tankId, 'log');
	const form = new FormData();
	for (const [k, v] of Object.entries(cleanFields(f.kind, f.fields))) {
		if (Array.isArray(v)) for (const a of v) form.append(k, a);
		else form.set(k, v);
	}
	const { data, errors } = parseEventData(f.kind, form, tank, user);
	const first = Object.values(errors)[0];
	if (first) return { error: typeof first === 'string' ? first : 'Open it to fill in the rest.' };
	const whenForm = new FormData();
	if (when.date && when.time) {
		whenForm.set('date', when.date);
		whenForm.set('time', when.time);
	}
	const at = parseWhen(whenForm, user.timeZone);
	if ('error' in at) return { error: at.error };
	// the reminder its form would tick by default is done too, as Save would
	const task = completableTask(user, tank.id, taskKindFor(f.kind), null, dateInZone(at.at, user.timeZone));
	const { event, done } = createEvent(
		user.id,
		tank.id,
		{ category: f.kind, occurredAt: at.at, note: null, data },
		{ completeTaskId: task?.checked ? task.id : null, timeZone: user.timeZone }
	);
	return { event, label: f.label, tankName: tank.name, taskDone: !!done };
}

/** What an entry would be as a favorite's fields, for an entry that can be one. */
function entryFields(event: Event, user: User): FavoriteFields | null {
	if (!isFavoriteEventKind(event.category)) return null;
	return cleanFields(event.category, eventFormValues(event.category, event.data, user));
}

/** Log again (#388): its form, filled in as this entry was, on its tank, now. */
export function logAgainHref(event: Event, user: User): string | null {
	const fields = entryFields(event, user);
	if (!fields || !isFavoriteEventKind(event.category)) return null;
	return favoriteHref({ kind: event.category, fields }, event.tankId);
}

/**
 * Pin as favorite (#388): the fields Settings › Quick log favorites' add form
 * takes, for this entry on its tank (the form names a name when none is given).
 */
export function pinInputs(event: Event, user: User): Record<string, string | string[]> | null {
	const fields = entryFields(event, user);
	if (!fields || !isFavoriteEventKind(event.category)) return null;
	const kind = event.category;
	const s = (k: string) => (typeof fields[k] === 'string' ? (fields[k] as string) : '');
	const out: Record<string, string | string[]> = { kind, tank: event.tankId };
	if (kind === 'water_change') {
		out.amountMode = s('amountMode') || 'percent';
		if (s('amount')) out.wcAmount = s('amount');
		if (s('source')) out.source = s('source');
	} else if (kind === 'dosing') {
		out.product = s('product');
		if (s('amount')) out.doseAmount = s('amount');
		if (s('unit')) out.doseUnit = s('unit');
	} else if (kind === 'feeding') {
		out.food = s('food');
		if (s('amount')) out.feedAmount = s('amount');
		if (s('unit')) out.feedUnit = s('unit');
	} else if (Array.isArray(fields.actions)) {
		out.actions = fields.actions;
	}
	return out;
}
