// Settings › Sensors & controllers (#19): tokens that let a probe, ESPHome,
// Node-RED or Home Assistant post readings to a tank, devices Waterline reads
// itself from their own web page (ESPHome's, or a Shelly's), and what has come in.
import { redirect } from '@sveltejs/kit';
import { appOrigin } from '$lib/server/origin';
import { setFlash } from '$lib/server/flash';
import { refuse, str } from '$lib/server/forms';
import { logger } from '$lib/server/log';
import { listAssistantTokens } from '$lib/server/assistant/tokens';
import { tokenActions } from '$lib/server/assistant/token-actions';
import { createDevicePoll, type DeviceAuth, discoverDevice, DISCOVER_MS, guessParameter, listDevicePolls, MAX_DEVICES, MAX_SENSORS, parseDeviceUrl, pollDevice, pollingOff, removeDevicePoll, sensorPath, uniqueSensors } from '$lib/server/devices';
import { decrypt, encrypt } from '$lib/server/secrets';
import { latestSamples, MIN_GAP_MS, sampleCounts } from '$lib/server/sensors';
import { listParams, listTanks } from '$lib/server/tanks';
import type { PolledSensor } from '$lib/server/db/schema';
import { fmtWhen } from '$lib/time';
import { fmtValue, paramUnit } from '$lib/params';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	const user = locals.user!;
	const tanks = listTanks(user.id, { own: true }).map((t) => ({ id: t.id, name: t.name }));
	const names = new Map(tanks.map((t) => [t.id, t.name]));
	// newest first
	const tokens = listAssistantTokens(user.id, 'sensor').map((t) => ({
		id: t.id,
		name: t.name,
		hint: t.hint,
		createdAt: t.createdAt,
		lastUsedAt: t.lastUsedAt,
		tankIds: t.tankIds.filter((id) => names.has(id)),
		tankNames: t.tankIds.flatMap((id) => names.get(id) ?? [])
	}));
	// the tank the examples carry: the one asked for (?for=), else the newest token's
	// first tank, else the first tank; the first in the list alone sent readings to the
	// wrong tank when the token was for another
	const asked = url.searchParams.get('for');
	const exampleTank = tanks.find((t) => t.id === asked)?.id ?? tokens.find((t) => t.tankIds.length)?.tankIds[0] ?? tanks[0]?.id ?? null;
	return {
		tanks,
		tokens,
		exampleTank,
		// devices Waterline reads itself, newest first, with how each is doing
		polling: !pollingOff(),
		devices: listDevicePolls(user.id).map((d) => {
			const byLabel = new Map(listParams(d.tankId, { all: true }).map((p) => [p.key === 'custom' ? p.name : p.key, p.name]));
			const when = d.lastPolledAt ? fmtWhen(d.lastPolledAt, user.timeZone) : null;
			return {
				id: d.id,
				name: d.name,
				url: d.url,
				tankName: names.get(d.tankId) ?? '',
				reads: d.sensors.map((s) => `${s.name} → ${byLabel.get(s.parameter) ?? s.parameter}`).join(' · '),
				status: d.lastError ? `✕ ${d.lastError}${when ? ` · tried ${when}` : ''}` : when ? `✓ OK · read ${when}` : '– Not read yet',
				level: d.lastError ? 'bad' : when ? 'ok' : 'muted'
			};
		}),
		// what each tank has heard from its sensors: the latest sample per parameter
		incoming: tanks.map((t) => {
			const latest = latestSamples(t.id);
			const params = listParams(t.id, { all: true });
			const c = sampleCounts(t.id);
			return {
				id: t.id,
				name: t.name,
				count: c.count,
				since: c.first ? fmtWhen(c.first, user.timeZone) : null,
				sources: c.sources,
				latest: params.flatMap((p) => {
					const s = latest.get(p.id);
					return s ? [{ name: p.name, key: p.key === 'custom' ? p.name : p.key, value: `${fmtValue(p, s.value, user)}${paramUnit(p, user) ? ` ${paramUnit(p, user)}` : ''}`, at: fmtWhen(s.at, user.timeZone), source: s.source }] : [];
				})
			};
		}),
		apiUrl: `${appOrigin(url)}/api/v1`,
		minGapSeconds: MIN_GAP_MS / 1000,
		edit: url.searchParams.get('edit')
	};
};

const paramLabel = (p: { key: string; name: string }) => (p.key === 'custom' ? p.name : p.key);

/** What the device's sensors look like on the page: what was found, each with the parameter guessed or chosen for it. */
type FoundSensor = { objectId: string; nameId?: string; name: string; state: string; value: number | null; unit: string | null; guess: string | null; checked: boolean };

// A sensor's id may be its name on the device, spaces, slashes and all, so the
// form's fields are named by the row's place in the list (id-0, name-0, ...)
// and the id rides along as a value.
const isRow = (s: string) => /^\d{1,3}$/.test(s);
/** The ids row i carried, untrimmed: null unless they could be a device's own. */
function idsFromForm(form: FormData, i: string): { objectId: string; nameId?: string } | null {
	const objectId = String(form.get(`id-${i}`) ?? '');
	if (sensorPath(objectId) == null) return null;
	const nameId = String(form.get(`nameid-${i}`) ?? '');
	return { objectId, ...(sensorPath(nameId) != null ? { nameId } : {}) };
}

/** The found list again from what the form carried, when adding fails, so nothing picked is lost. */
function foundFromForm(form: FormData, tank: { id: string; name: string }, url: string) {
	const ticked = new Set(form.getAll('sensor').map(String));
	const sensors: FoundSensor[] = form
		.getAll('all')
		.map(String)
		.filter(isRow)
		.flatMap((i) => {
			const ids = idsFromForm(form, i);
			if (!ids) return [];
			const state = str(form, `state-${i}`);
			const value = parseFloat(state);
			return {
				...ids,
				name: str(form, `name-${i}`) || ids.objectId,
				state,
				value: Number.isFinite(value) ? value : null,
				unit: str(form, `unit-${i}`) || null,
				guess: str(form, `param-${i}`) || null,
				checked: ticked.has(i)
			};
		});
	return {
		tankId: tank.id,
		tankName: tank.name,
		url,
		kind: str(form, 'kind') === 'shelly' ? ('shelly' as const) : ('esphome' as const),
		title: str(form, 'title') || null,
		auth: str(form, 'auth'),
		name: str(form, 'name'),
		params: listParams(tank.id).map((p) => ({ label: paramLabel(p), name: p.name })),
		sensors
	};
}

export const actions: Actions = {
	...tokenActions({
		kind: 'sensor',
		page: '/settings/sensors',
		label: 'Sensor token',
		nameRequired: 'Name the device, e.g. Apex or ESPHome.',
		revoked: (name) => `${name} can't send readings any more`
	}),

	// ── Devices read from their own web page ──────────────────────────────
	/** Step one: listen to the device for its sensors, and show them with a parameter guessed for each. */
	find: async ({ request, locals }) => {
		const user = locals.user!;
		if (pollingOff()) redirect(303, '/settings/sensors');
		const form = await request.formData();
		const raw = str(form, 'url').slice(0, 200);
		const tankId = str(form, 'tank');
		const username = str(form, 'username').slice(0, 100);
		const password = String(form.get('password') ?? '').slice(0, 200);
		const back = { url: raw, tankId, username };
		const errors: Record<string, string> = {};
		const url = parseDeviceUrl(raw);
		const tank = listTanks(user.id, { own: true }).find((t) => t.id === tankId);
		if (!url) errors.url = raw ? 'An address like 192.168.1.33 or http://probe.local, nothing more.' : "The device's address, like 192.168.1.33.";
		if (!tank) errors.tank = 'Pick the tank it reads into.';
		if (listDevicePolls(user.id).length >= MAX_DEVICES) errors.url = `That's ${MAX_DEVICES} devices already: remove one you don't read first.`;
		if (Object.keys(errors).length || !url || !tank) return refuse('find', errors, back);
		let found: Awaited<ReturnType<typeof discoverDevice>>;
		try {
			found = await discoverDevice(url, username || password ? { username, password } : null, fetch, DISCOVER_MS, user.isAdmin);
		} catch (e) {
			return refuse('find', { url: e instanceof Error ? e.message : String(e) }, back);
		}
		if (!found.sensors.length) return refuse('find', { url: `${found.title ?? 'The device'} answered, but reports no sensors.` }, back);
		// a Shelly signs in as admin, with its password alone; an ESPHome device by its username
		const auth: DeviceAuth | null = found.kind === 'shelly' ? (password ? { username: 'admin', password } : null) : username ? { username, password } : null;
		const params = listParams(tank.id);
		logger.info('sensors', `Found ${found.sensors.length} sensor${found.sensors.length === 1 ? '' : 's'} on ${url}`, { userId: user.id, tankId });
		return {
			found: {
				tankId,
				tankName: tank.name,
				url,
				kind: found.kind,
				title: found.title,
				// the sign-in rides along sealed, never in the page in clear
				auth: auth ? encrypt(JSON.stringify(auth)) : '',
				name: found.title ?? new URL(url).hostname,
				params: params.map((p) => ({ label: paramLabel(p), name: p.name })),
				sensors: found.sensors.map((s): FoundSensor => {
					const guess = guessParameter(s, params);
					return { ...s, guess, checked: !!guess && s.value != null };
				})
			}
		};
	},
	/** Step two: keep the device with the sensors ticked, and read it once straight away. */
	addDevice: async ({ request, locals, cookies }) => {
		const user = locals.user!;
		if (pollingOff()) redirect(303, '/settings/sensors');
		const form = await request.formData();
		const tankId = str(form, 'tank');
		const url = parseDeviceUrl(str(form, 'url'));
		const name = str(form, 'name').slice(0, 60);
		const tank = listTanks(user.id, { own: true }).find((t) => t.id === tankId);
		if (!tank || !url) return refuse('find', { url: 'Find the device again.' }, { url: '', tankId, username: '' });
		let auth: DeviceAuth | null = null;
		const sealed = str(form, 'auth');
		if (sealed) {
			try {
				const j = JSON.parse(decrypt(sealed) ?? 'null');
				if (j && typeof j.username === 'string' && typeof j.password === 'string') auth = { username: j.username, password: j.password };
			} catch {
				auth = null;
			}
		}
		const sensors: PolledSensor[] = uniqueSensors(
			[...new Set(form.getAll('sensor').map(String).filter(isRow))].flatMap((i) => {
				const ids = idsFromForm(form, i);
				// a name on the device is 120 bytes at most
				return ids ? { ...ids, name: (str(form, `name-${i}`) || ids.objectId).slice(0, 120), parameter: str(form, `param-${i}`).slice(0, 80), unit: str(form, `unit-${i}`).slice(0, 20) || null } : [];
			})
		)
			// a few past the limit is enough to say so
			.slice(0, MAX_SENSORS + 1);
		const errors: Record<string, string> = {};
		const labels = new Set(listParams(tank.id, { all: true }).map(paramLabel));
		if (!name) errors.name = "Name the device: it's shown as the readings' source.";
		if (!sensors.length) errors.sensors = 'Tick at least one sensor.';
		else if (sensors.length > MAX_SENSORS) errors.sensors = `That's more than ${MAX_SENSORS} sensors: tick the ones this tank needs.`;
		else if (sensors.some((s) => !labels.has(s.parameter))) errors.sensors = 'Pick which parameter each ticked sensor is.';
		if (listDevicePolls(user.id).length >= MAX_DEVICES) errors.sensors = `That's ${MAX_DEVICES} devices already: remove one you don't read first.`;
		if (Object.keys(errors).length) return refuse('add', errors, { found: foundFromForm(form, tank, url) });
		const row = createDevicePoll(user.id, { tankId, name, url, kind: str(form, 'kind') === 'shelly' ? 'shelly' : 'esphome', sensors, auth });
		const first = await pollDevice(row.id);
		logger.info('sensors', `Reading ${row.name} at ${url}: ${sensors.length} sensor${sensors.length === 1 ? '' : 's'}`, { userId: user.id, tankId });
		setFlash(cookies, first.ok ? `✓ ${row.name} added · ${first.stored} reading${first.stored === 1 ? '' : 's'} in` : `▲ ${row.name} added, but it couldn't be read: ${first.error}`);
		redirect(303, '/settings/sensors');
	},
	pollNow: async ({ request, locals, cookies }) => {
		if (pollingOff()) redirect(303, '/settings/sensors');
		const form = await request.formData();
		const id = str(form, 'id');
		const row = listDevicePolls(locals.user!.id).find((d) => d.id === id);
		if (row) {
			const r = await pollDevice(row.id);
			setFlash(cookies, r.ok ? `✓ ${row.name} read · ${r.stored} reading${r.stored === 1 ? '' : 's'} in` : `✕ ${row.name}: ${r.error}`);
		}
		redirect(303, '/settings/sensors');
	},
	removeDevice: async ({ request, locals, cookies }) => {
		const form = await request.formData();
		const row = removeDevicePoll(locals.user!.id, str(form, 'id'));
		if (row) {
			logger.info('sensors', `Stopped reading ${row.name}`, { userId: locals.user!.id });
			setFlash(cookies, `${row.name} isn't read any more`);
		}
		redirect(303, '/settings/sensors');
	}
};
