import { error, redirect } from '@sveltejs/kit';
import { and, desc, eq, or, sql } from 'drizzle-orm';
import { eventTitle } from '$lib/events';
import { outcomeOpen, outcomeText } from '$lib/livestock';
import { healthEvents } from '$lib/server/log-livestock';
import { dateInZone, fmtDate, fmtDateLong } from '$lib/time';
import { db } from '$lib/server/db';
import { events, tanks } from '$lib/server/db/schema';
import { visibleTo } from '$lib/server/members';
import { setFlash } from '$lib/server/flash';
import { optStr, refuse } from '$lib/server/forms';
import { storeOnePhoto } from '$lib/server/photos';
import { speciesPhotos } from '$lib/server/stock-photos';
import { changeCount, deleteLivestockAddedByMistake, getLivestock, moveLivestock, nameLivestock, petPhotos, updateLivestockDetails } from '$lib/server/specs';
import { getTank, listTanks, roleOn } from '$lib/server/tanks';
import { careLine, groupWarning, tankTargets, targetWarnings } from '$lib/care';
import { CARE_SOURCE, careFor, speciesCareOn } from '$lib/server/species-care';
import { listParams } from '$lib/server/tanks';
import type { Actions, PageServerLoad } from './$types';

/** The species' ranges in the keeper's units and the warnings for this tank, or null without data. */
function careBlock(l: { scientificName: string | null; commonName: string; count: number; removedAt: string | null }, tankId: string, user: { unitSystem: 'metric' | 'imperial'; hardnessUnit: 'dgh' | 'ppm' }) {
	if (!speciesCareOn() || !l.scientificName) return null;
	const care = careFor(l.scientificName);
	const warnings = l.removedAt ? [] : [...(care ? targetWarnings(l.commonName, care, tankTargets(listParams(tankId)), user) : []), groupWarning({ s: l.scientificName, name: l.commonName, count: l.count }, care) ?? []].flat();
	if (!care && !warnings.length) return null;
	return { line: care ? careLine(care, user) : null, fb: care?.fb ?? null, warnings, source: care ? CARE_SOURCE : null };
}

// A page per livestock entry: a pet ("Captain · Betta") or a species' group.
// Its photo, notes and its own History; naming one of a group gives it a page of its own.

function entry(userId: string, tankId: string, id: string) {
	const l = getLivestock(userId, id);
	if (l.tankId !== tankId) error(404, 'Livestock not found');
	return l;
}

export const load: PageServerLoad = ({ locals, params }) => {
	const user = locals.user!;
	const l = entry(user.id, params.id, params.lid);
	// its History follows it between tanks (#317), in the tanks this person can see
	const history = db
		.select({ e: events })
		.from(events)
		.innerJoin(tanks, eq(tanks.id, events.tankId))
		.where(
			and(
				visibleTo(user.id),
				eq(events.category, 'livestock'),
				or(
					sql`json_extract(${events.data}, '$.livestock_id') = ${l.id}`,
					sql`json_extract(${events.data}, '$.from_id') = ${l.id}`,
					sql`json_extract(${events.data}, '$.to_livestock_id') = ${l.id}`
				)
			)
		)
		.orderBy(desc(events.occurredAt))
		.limit(50)
		.all()
		.map((r) => r.e)
		.map((e) => ({ id: e.id, title: eventTitle(e, user), day: fmtDate(dateInZone(e.occurredAt, user.timeZone)) }));
	const tank = getTank(user.id, l.tankId);
	// its health entries, newest first; "▲ Under treatment" while the latest is still open
	const health = healthEvents(l.tankId, l.id).map((e) => ({
		id: e.id,
		day: fmtDate(dateInZone(e.occurredAt, user.timeZone)),
		symptoms: Array.isArray(e.data.symptoms) ? (e.data.symptoms as string[]) : [],
		treatment: typeof e.data.treatment === 'string' ? e.data.treatment : null,
		outcome: outcomeText(e.data.outcome),
		open: outcomeOpen(e.data.outcome),
		note: e.note
	}));
	return {
		health,
		underTreatment: !l.removedAt && !!health[0]?.open,
		tank: { id: tank.id, name: tank.name },
		animal: {
			id: l.id,
			nickname: l.nickname,
			commonName: l.commonName,
			scientificName: l.scientificName,
			kind: l.kind,
			count: l.count,
			status: l.status,
			added: l.addedAt ? fmtDateLong(l.addedAt.slice(0, 10)) : null,
			left: l.removedAt ? fmtDateLong(dateInZone(l.removedAt, user.timeZone)) : null,
			source: l.source,
			notes: l.notes ?? '',
			photoId: l.photoId
		},
		// care (#20): its ranges from FishBase, and what to check against this tank
		care: careBlock(l, tank.id, user),
		// no photo of its own: the species photo from Wikimedia Commons, with its credit
		stock: l.photoId ? null : speciesPhotos([{ photoId: null, scientific: l.scientificName, common: l.commonName }]).list[0],
		history,
		// Move (#317): to another tank of the keeper's own, from a tank they own
		moveTo:
			!l.removedAt && roleOn(user.id, tank) === 'owner'
				? listTanks(user.id, { own: true })
						.filter((t) => t.id !== tank.id)
						.map((t) => ({ id: t.id, name: t.name }))
				: [],
		moveKey: crypto.randomUUID(),
		// photos it's tagged in (the profile photo too), newest first
		photos: petPhotos(user.id, l.id).map((p) => p.id)
	};
};

const back = (tankId: string, id: string) => `/tanks/${tankId}/livestock/${id}`;

export const actions: Actions = {
	/** The name (for one animal), where it came from and the notes. */
	save: async ({ request, locals, params, cookies }) => {
		const user = locals.user!;
		const l = entry(user.id, params.id, params.lid);
		const form = await request.formData();
		if (l.count === 1 && !l.removedAt && form.has('nickname')) nameLivestock(user.id, l.id, optStr(form, 'nickname', 60));
		updateLivestockDetails(user.id, l.id, { notes: optStr(form, 'notes', 4000), ...(form.has('source') ? { source: optStr(form, 'source', 120) } : {}) });
		setFlash(cookies, '✓ Saved');
		redirect(303, back(params.id, l.id));
	},
	/** Name one of a group: it moves out into its own entry, and its page opens. */
	nameOne: async ({ request, locals, params, cookies }) => {
		const user = locals.user!;
		const l = entry(user.id, params.id, params.lid);
		const nickname = optStr(await request.formData(), 'nickname', 60);
		if (!nickname) return refuse('name', 'Enter a name.');
		if (l.removedAt) return refuse('name', 'These have left the tank.');
		const pet = nameLivestock(user.id, l.id, nickname);
		setFlash(cookies, `✓ Named ${nickname}`);
		redirect(303, back(params.id, pet.id));
	},
	photo: async ({ request, locals, params, cookies }) => {
		const user = locals.user!;
		const l = entry(user.id, params.id, params.lid);
		getTank(user.id, l.tankId, 'log');
		// one of the tank's photos, so it's in Photos and the backup too
		const stored = await storeOnePhoto(await request.formData(), l.tankId, user.timeZone);
		if ('error' in stored) return refuse('photo', stored.error);
		updateLivestockDetails(user.id, l.id, { photoId: stored.photo.id });
		setFlash(cookies, '✓ Photo saved');
		redirect(303, back(params.id, l.id));
	},
	/** Out of the tank (#265): a loss or rehomed, the whole entry, as − to 0 on the list does. */
	remove: async ({ request, locals, params, cookies }) => {
		const user = locals.user!;
		const l = entry(user.id, params.id, params.lid);
		const reason = (await request.formData()).get('reason');
		if (reason !== 'loss' && reason !== 'rehomed') return refuse('remove', 'Choose Loss or Rehomed.');
		if (l.removedAt || l.count === 0) return refuse('remove', 'Already out of the tank.');
		changeCount(user.id, l.id, 0, reason);
		setFlash(cookies, `✓ ${l.nickname ?? l.commonName} removed · ${reason === 'loss' ? 'loss' : 'rehomed'}`);
		redirect(303, `/tanks/${params.id}/livestock`);
	},
	/** Added by mistake (#393): gone altogether, with its History entries, not a loss. */
	mistake: ({ locals, params, cookies }) => {
		const user = locals.user!;
		const l = entry(user.id, params.id, params.lid);
		deleteLivestockAddedByMistake(user.id, l.id);
		setFlash(cookies, `${l.nickname ?? l.commonName} deleted · added by mistake`);
		redirect(303, `/tanks/${params.id}/livestock`);
	},
	/**
	 * Move to another of the keeper's tanks (#317), confirmed: the first post
	 * says what will happen, the second (confirm=1) does it. Not a loss or a purchase.
	 */
	move: async ({ request, locals, params, cookies }) => {
		const user = locals.user!;
		const l = entry(user.id, params.id, params.lid);
		const form = await request.formData();
		const toId = String(form.get('to') ?? '');
		const to = listTanks(user.id, { own: true }).find((t) => t.id === toId && t.id !== l.tankId);
		if (!to) return refuse('move', 'Pick another of your tanks.');
		const n = l.nickname ? 1 : Number(String(form.get('count') ?? '').trim());
		if (!Number.isInteger(n) || n < 1 || n > l.count) return refuse('move', `Move from 1 to ${l.count}.`);
		const status = form.get('status') === 'quarantine' ? 'quarantine' : 'in_tank';
		const what = l.nickname ?? `${n} ${l.commonName}`;
		if (form.get('confirm') !== '1') return { confirmMove: { to: to.id, toName: to.name, count: n, status, what, key: String(form.get('key') ?? '') } };
		const moved = moveLivestock(user.id, l.id, to.id, n, { status, clientId: optStr(form, 'key', 64) });
		setFlash(cookies, `✓ Moved ${what} to ${to.name}`);
		redirect(303, `/tanks/${to.id}/livestock/${moved.id}`);
	},
	/** Stops using the photo here; it stays in Photos. */
	removePhoto: ({ locals, params, cookies }) => {
		const user = locals.user!;
		const l = entry(user.id, params.id, params.lid);
		updateLivestockDetails(user.id, l.id, { photoId: null });
		setFlash(cookies, '✓ Photo removed · still in Photos');
		redirect(303, back(params.id, l.id));
	}
};
