// Polled devices: Waterline reads a device's own web page, ESPHome's web
// server, every 5 minutes, so a probe like an Apollo logs readings without a
// token, Home Assistant or a reflash. The device's sensors are found by
// listening to its event stream for a moment (it sends every entity's state on
// connecting); each run then asks /sensor/<id> for the ones mapped to a tank
// parameter and stores what they report as sensor readings, apart from tests.
// ESPHome names a sensor in one of two ways, and both are read: by its object
// id ("sensor-temperature_probe", /sensor/temperature_probe) up to 2026.8, and
// by its name as configured since ("sensor/Temperature Probe", or
// "sensor/<device>/<name>" on a sub-device, read at that path URL-encoded);
// 2026.1.3 to 2026.8 sent the first with the second beside it as name_id.
// A Shelly (Gen2 or later) with a temperature or humidity sensor on it is read
// the same way through its own RPC API: Shelly.GetStatus lists what it has,
// and Shelly.GetComponents the ones made as peripherals are set up (a Pill's probes).
// DEVICE_POLLING=off hides the feature and stops the reading.
import { and, desc, eq, isNull } from 'drizzle-orm';
import { env } from '$env/dynamic/private';
import { db } from './db';
import { BodyTooLarge, readCappedText } from './capped-body';
import { devicePolls, tanks, users, type DeviceKind, type DevicePoll, type PolledSensor } from './db/schema';
import { logger } from './log';
import { decrypt, encrypt } from './secrets';
import { recordSamples } from './sensors';
import { PlugError, shellyRpc } from './shelly';

export const pollingOff = () => env.DEVICE_POLLING === 'off';

/** How long to listen to the device's event stream for its sensors. */
export const DISCOVER_MS = 3_000;
/** How long a sensor has to answer when read. */
const READ_MS = 8_000;
const MAX_BYTES = 256 * 1024;
/** Devices one keeper may read. */
export const MAX_DEVICES = 20;
/** Sensors read from one device (#211): each is a request of its own, every run. */
export const MAX_SENSORS = 32;
/** How long one device gets for all its sensors in a run. */
const DEVICE_MS = 20_000;
/** How long a run spends on devices before leaving the rest for the next one, and how many it reads at once. */
const RUN_MS = 120_000;
const AT_ONCE = 4;

export interface FoundSensor {
	/** the device's id for it: the object id where it sends one, else the same as nameId */
	objectId: string;
	/** "<name>" or "<device>/<name>", where the device says so (ESPHome 2026.1.3 and later) */
	nameId?: string;
	name: string;
	/** null while the device has no value for it (ESPHome's "NA") */
	value: number | null;
	unit: string | null;
	/** as the device shows it: "23.6 °C", "NA" */
	state: string;
}
export interface DeviceAuth {
	username: string;
	password: string;
}

/** A device address as stored: http or https, a host, maybe a port and a path, nothing else. */
export function parseDeviceUrl(input: string): string | null {
	const s = input.trim();
	if (!s) return null;
	let u: URL;
	try {
		u = new URL(s.includes('://') ? s : `http://${s}`);
	} catch {
		return null;
	}
	if (!['http:', 'https:'].includes(u.protocol) || !u.hostname || u.username || u.password) return null;
	return `${u.origin}${u.pathname.replace(/\/+$/, '')}`;
}

/** The events in a stretch of an event stream, as { event, data }. */
export function parseEvents(stream: string): { event: string; data: string }[] {
	const out: { event: string; data: string }[] = [];
	for (const block of stream.split(/\r?\n\r?\n/)) {
		let event = 'message';
		const data: string[] = [];
		for (const line of block.split(/\r?\n/)) {
			if (line.startsWith('event:')) event = line.slice(6).trim();
			else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''));
		}
		if (data.length) out.push({ event, data: data.join('\n') });
	}
	return out;
}

/** "23.6 °C" → "°C"; nothing from "NA" */
function unitOf(state: string, value: number | null): string | null {
	if (value == null) return null;
	const m = /^-?[\d.]+(?:e[-+]?\d+)?\s*(.+)$/i.exec(state.trim());
	return m ? m[1].trim() || null : null;
}

/**
 * Where a sensor is asked for under /sensor/, from its id: an object id as it
 * is, a name id ("Temperature Probe", "Sump/Temperature Probe") with each part
 * URL-encoded. Null for anything that couldn't be either, or that would lead
 * out of /sensor/: more than a device and a name, an empty part, "." or "..",
 * control characters. ESPHome allows no "/" in a name, and 120 bytes each.
 */
export function sensorPath(id: string): string | null {
	if (!id || id.length > 250 || /[\u0000-\u001f\u007f]/.test(id)) return null;
	const parts = id.split('/');
	if (parts.length > 2 || parts.some((p) => !p || p === '.' || p === '..')) return null;
	try {
		return parts.map(encodeURIComponent).join('/');
	} catch {
		// half a surrogate pair: not a name a device sent
		return null;
	}
}

const LEGACY_PREFIX = 'sensor-';
const NAMED_PREFIX = 'sensor/';

/**
 * ESPHome's JSON for a sensor, from its event stream or /sensor/<id>. The id
 * is "sensor-<object id>" up to ESPHome 2026.8 (with "sensor/<name>" beside it
 * as name_id from 2026.1.3), and "sensor/<name>" or "sensor/<device>/<name>"
 * since. The value is "NaN" and the state "NA" while it has none, and the name
 * and unit come only with the full detail.
 */
export function sensorFromJson(raw: unknown, known?: { name?: string; unit?: string | null }): FoundSensor | null {
	if (!raw || typeof raw !== 'object') return null;
	const j = raw as Record<string, unknown>;
	const id = typeof j.id === 'string' ? j.id : '';
	let objectId: string;
	let nameId: string | undefined;
	if (id.startsWith(NAMED_PREFIX)) {
		objectId = nameId = id.slice(NAMED_PREFIX.length);
		if (sensorPath(nameId) == null) return null;
	} else if (id.startsWith(LEGACY_PREFIX)) {
		objectId = id.slice(LEGACY_PREFIX.length);
		if (!/^[a-z0-9_]+$/i.test(objectId)) return null;
		const beside = typeof j.name_id === 'string' && j.name_id.startsWith(NAMED_PREFIX) ? j.name_id.slice(NAMED_PREFIX.length) : '';
		if (sensorPath(beside) != null) nameId = beside;
	} else return null;
	const value = typeof j.value === 'number' && Number.isFinite(j.value) ? j.value : null;
	const state = typeof j.state === 'string' ? j.state : value != null ? String(value) : 'NA';
	const name = (typeof j.name === 'string' && j.name) || known?.name || (nameId ? nameId.slice(nameId.indexOf('/') + 1) : objectId.replace(/_/g, ' '));
	const unit = (typeof j.uom === 'string' && j.uom) || unitOf(state, value) || known?.unit || null;
	return { objectId, ...(nameId ? { nameId } : {}), name, value, unit, state };
}

function headers(auth: DeviceAuth | null, accept: string): Record<string, string> {
	const h: Record<string, string> = { accept, 'user-agent': 'Waterline' };
	if (auth) h.authorization = `Basic ${Buffer.from(`${auth.username}:${auth.password}`).toString('base64')}`;
	return h;
}

/** The device couldn't be reached at all (as opposed to answering something unexpected): its other sensors won't answer either. */
export class DeviceUnreachable extends Error {}

/**
 * What everyone but an admin is told when a device can't be read (#212): the
 * same words whether nothing is there, something else answered, or it timed
 * out, so the messages can't be used to map the server's network.
 */
const general = (url: string, kind: DeviceKind | 'any' = 'esphome') =>
	kind === 'shelly'
		? `Waterline couldn't read a Shelly device at ${url}. Check the address, and its password if it has one.`
		: `Waterline couldn't read an ESPHome${kind === 'any' ? ' or Shelly' : ''} device at ${url}. Check the address, that its web server is on, and its username and password if it has them.`;

/** What went wrong reaching the device, in the keeper's words. */
function reason(e: unknown, url: string): string {
	if (e instanceof Error) {
		if (e instanceof TypeError && /redirect/i.test(String((e as Error & { cause?: unknown }).cause ?? e.message))) return `${url} sends Waterline somewhere else, which it doesn't follow.`;
		if (e.name === 'AbortError' || e.name === 'TimeoutError') return `${url} didn't answer in time.`;
		const cause = (e as Error & { cause?: { code?: string } }).cause;
		if (cause?.code === 'ECONNREFUSED') return `Nothing is listening at ${url}.`;
		if (cause?.code === 'ENOTFOUND' || cause?.code === 'EAI_AGAIN') return `${new URL(url).hostname} isn't a host this server can find.`;
		if (cause?.code === 'EHOSTUNREACH' || cause?.code === 'ETIMEDOUT' || cause?.code === 'ENETUNREACH') return `${url} can't be reached from this server: the two have to share a network.`;
		if (e.message === 'fetch failed' && cause && typeof cause === 'object' && 'message' in cause) return `${url}: ${String((cause as { message: unknown }).message)}`;
		return e.message;
	}
	return String(e);
}

function statusProblem(status: number, url: string): string {
	if (status === 401) return 'The device asks for a username and password.';
	if (status === 404) return `${url} isn't there: is this an ESPHome device with its web server on, or a Shelly (Gen2 or later)?`;
	return `${url} answered ${status}.`;
}

/**
 * The device's sensors, by listening to its event stream for a moment: an
 * ESPHome web server sends the title and every entity's current state on
 * connecting. Throws, in plain words, when it can't be read.
 */
export async function discoverEsphome(base: string, auth: DeviceAuth | null, fetcher: typeof fetch = fetch, waitMs = DISCOVER_MS, detail = true): Promise<{ title: string | null; sensors: FoundSensor[] }> {
	try {
		return await discover(base, auth, fetcher, waitMs);
	} catch (e) {
		if (detail) throw e;
		throw new Error(general(base));
	}
}

async function discover(base: string, auth: DeviceAuth | null, fetcher: typeof fetch, waitMs: number): Promise<{ title: string | null; sensors: FoundSensor[] }> {
	// the stream never ends on its own: the wait is the deadline for connecting and for reading
	const ctl = new AbortController();
	let timer: ReturnType<typeof setTimeout> | undefined;
	const deadline = new Promise<never>((_, reject) => {
		timer = setTimeout(() => {
			ctl.abort();
			reject(new Error('deadline'));
		}, waitMs);
	});
	deadline.catch(() => {});
	let stream = '';
	let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
	try {
		let res: Response;
		try {
			res = await Promise.race([fetcher(`${base}/events`, { headers: headers(auth?.username ? auth : null, 'text/event-stream'), signal: ctl.signal, redirect: 'error' }), deadline]);
		} catch (e) {
			throw new Error(reason(e instanceof Error && e.message === 'deadline' ? Object.assign(new Error(), { name: 'TimeoutError' }) : e, base));
		}
		if (!res.ok) throw new Error(statusProblem(res.status, `${base}/events`));
		if (!res.body) throw new Error(`${base} sent nothing.`);
		reader = res.body.getReader();
		const dec = new TextDecoder();
		try {
			while (stream.length < MAX_BYTES) {
				const { value, done } = await Promise.race([reader.read(), deadline]);
				if (done) break;
				stream += dec.decode(value, { stream: true });
			}
		} catch {
			// the wait is over: what came in is what the device has
		}
	} finally {
		clearTimeout(timer);
		reader?.cancel().catch(() => {});
		ctl.abort();
	}
	let title: string | null = null;
	const sensors = new Map<string, FoundSensor>();
	let events = 0;
	for (const ev of parseEvents(stream)) {
		let j: unknown;
		try {
			j = JSON.parse(ev.data);
		} catch {
			continue;
		}
		events++;
		if (ev.event === 'ping' && j && typeof j === 'object' && typeof (j as { title?: unknown }).title === 'string') title = (j as { title: string }).title;
		if (ev.event === 'state') {
			const s = sensorFromJson(j);
			if (s) sensors.set(s.objectId, s);
		}
	}
	if (!events) throw new Error(`${base} isn't an ESPHome web server, or it sent nothing in ${Math.round(waitMs / 1000)} seconds.`);
	return { title, sensors: [...sensors.values()] };
}

/** What's needed of a stored sensor to read it. */
type ReadableSensor = Pick<PolledSensor, 'objectId' | 'nameId' | 'name' | 'unit'>;

/**
 * Where to ask for a sensor, in order, the next only when the device has
 * nothing at the one before (404). By its name where the device has told it,
 * then by its object id, for firmware put back to an older ESPHome. A sensor
 * kept from older firmware has only its object id, which stops answering once
 * the device is updated to ESPHome 2026.8: its name as the device showed it is
 * tried then. That finds a sub-device's sensor only if its name id was learnt
 * before the update: its address needs the sub-device's name too.
 */
function sensorPaths(s: ReadableSensor): string[] {
	const ids = s.nameId ? [s.nameId, s.objectId] : [s.objectId, s.name];
	return [...new Set(ids.flatMap((id) => sensorPath(id) ?? []))];
}

/** One sensor's current value, from the device's web page. */
export async function readEsphomeSensor(base: string, s: ReadableSensor, auth: DeviceAuth | null, fetcher: typeof fetch = fetch, detail = true): Promise<FoundSensor> {
	try {
		return await readSensor(base, s, auth, fetcher);
	} catch (e) {
		if (detail) throw e;
		// the same words for everything, but still known as unreachable to whoever is counting
		throw e instanceof DeviceUnreachable ? new DeviceUnreachable(general(base)) : new Error(general(base));
	}
}

async function readSensor(base: string, s: ReadableSensor, auth: DeviceAuth | null, fetcher: typeof fetch): Promise<FoundSensor> {
	const gone = `The device has no sensor "${s.name}" any more.`;
	let url = '';
	let res: Response | undefined;
	for (const path of sensorPaths(s)) {
		url = `${base}/sensor/${path}`;
		try {
			res = await fetcher(`${url}?detail=all`, { headers: headers(auth, 'application/json'), signal: AbortSignal.timeout(READ_MS), redirect: 'error' });
		} catch (e) {
			throw new DeviceUnreachable(reason(e, base));
		}
		if (res.ok) break;
		await res.body?.cancel().catch(() => {});
		if (res.status !== 404) throw new Error(statusProblem(res.status, url));
	}
	if (!res?.ok) throw new Error(gone);
	let j: unknown;
	try {
		// a sensor's JSON is a few hundred bytes: anything long isn't one, and isn't read to its end
		j = JSON.parse(await readCappedText(res, MAX_BYTES));
	} catch (e) {
		if (e instanceof BodyTooLarge) throw new Error(`${url} sent far more than a sensor's JSON.`);
		// the connection dropped or timed out while it was answering
		if (!(e instanceof SyntaxError)) throw new DeviceUnreachable(reason(e, base));
		throw new Error(`${url} didn't answer with a sensor's JSON.`);
	}
	const found = sensorFromJson(j, { name: s.name, unit: s.unit });
	if (!found) throw new Error(`${url} didn't answer with a sensor's JSON.`);
	return found;
}

// ── Shelly ───────────────────────────────────────────────────────────────────

/** What a Shelly's status holds that a tank can use: the sensors on its add-on or pins, by component. */
const SHELLY_SENSORS: Record<string, { field: string; unit: string; label: string }> = {
	temperature: { field: 'tC', unit: '°C', label: 'Temperature' },
	humidity: { field: 'rh', unit: '%', label: 'Humidity' }
};

/**
 * The sensors in a Shelly's status (Shelly.GetStatus): each "temperature:100"
 * or "humidity:100", with the name it was given in the Shelly app when its
 * config (Shelly.GetConfig) has one. A probe that isn't answering reads null.
 */
export function shellySensors(status: Record<string, unknown>, config: Record<string, unknown> = {}): FoundSensor[] {
	const found: { type: string; n: string; value: number | null; named: string | null }[] = [];
	for (const [key, v] of Object.entries(status)) {
		const m = /^(temperature|humidity):(\d{1,5})$/.exec(key);
		if (!m || !v || typeof v !== 'object') continue;
		const raw = (v as Record<string, unknown>)[SHELLY_SENSORS[m[1]].field];
		const name = (config[key] as { name?: unknown } | null | undefined)?.name;
		found.push({ type: m[1], n: m[2], value: typeof raw === 'number' && Number.isFinite(raw) ? raw : null, named: typeof name === 'string' && name.trim() ? name.trim().slice(0, 80) : null });
	}
	return found.map((f) => {
		const k = SHELLY_SENSORS[f.type];
		const alone = found.filter((o) => o.type === f.type).length === 1;
		return { objectId: `${f.type}_${f.n}`, name: f.named ?? (alone ? k.label : `${k.label} ${f.n}`), value: f.value, unit: k.unit, state: f.value == null ? 'NA' : `${f.value} ${k.unit}` };
	});
}

/** shelly.ts speaks of plugs; here the same device is read for its sensors. */
const deviceWords = (s: string) => s.replace(/\bplug\b/g, 'device');

/** What went wrong with a Shelly: its own sign-in said to anyone, the rest spelled out for an admin only (#212). */
function shellyProblem(e: unknown, url: string, detail: boolean): Error {
	if (e instanceof PlugError && (detail || e.plain)) return new Error(deviceWords(e.message));
	if (detail) return new Error(e instanceof Error ? e.message : String(e));
	return new Error(general(url, 'shelly'));
}

/**
 * A Shelly's components that its status leaves out: the ones it makes as
 * peripherals are set up (ids from 200, like a Pill's DS18B20 probes,
 * "temperature:200") are listed by Shelly.GetComponents alone, a page at a
 * time. As { status, config } keyed like Shelly.GetStatus's. Nothing from
 * firmware without the method.
 */
async function shellyDynamic(base: string, password: string | null, fetcher: typeof fetch, include: ('status' | 'config')[]): Promise<{ status: Record<string, unknown>; config: Record<string, unknown> }> {
	const out = { status: {} as Record<string, unknown>, config: {} as Record<string, unknown> };
	let offset = 0;
	// a few pages hold far more sensors than a device is read for
	for (let page = 0; page < 8; page++) {
		const r = await shellyRpc(base, 'Shelly.GetComponents', { dynamic_only: true, include, offset }, password, fetcher).catch(() => null);
		const list = Array.isArray(r?.components) ? (r.components as unknown[]) : [];
		for (const c of list) {
			if (!c || typeof c !== 'object' || typeof (c as { key?: unknown }).key !== 'string') continue;
			const { key, status, config } = c as { key: string; status?: unknown; config?: unknown };
			if (status !== undefined) out.status[key] = status;
			if (config !== undefined) out.config[key] = config;
		}
		offset += list.length;
		if (!list.length || typeof r?.total !== 'number' || offset >= r.total) break;
	}
	return out;
}

/** A Shelly's name and sensors, from its RPC API. Throws shelly.ts's PlugError when it isn't one or can't be read. */
async function discoverShelly(base: string, auth: DeviceAuth | null, fetcher: typeof fetch): Promise<{ title: string | null; sensors: FoundSensor[] }> {
	const password = auth?.password || null;
	const info = await shellyRpc(base, 'Shelly.GetDeviceInfo', {}, password, fetcher);
	if (typeof info.id !== 'string' || !info.id) throw new PlugError("That address isn't a Shelly device (Gen2 or later)");
	const status = await shellyRpc(base, 'Shelly.GetStatus', {}, password, fetcher);
	// the names are a nicety: without them the sensors are still found
	const config = await shellyRpc(base, 'Shelly.GetConfig', {}, password, fetcher).catch(() => ({}));
	const dynamic = await shellyDynamic(base, password, fetcher, ['status', 'config']);
	const name = typeof info.name === 'string' && info.name.trim() ? info.name.trim() : info.id;
	return { title: name.slice(0, 60), sensors: shellySensors({ ...dynamic.status, ...status }, { ...dynamic.config, ...config }) };
}

/**
 * What's at an address, and its sensors: a Shelly is asked through its RPC
 * API while an ESPHome web server is listened to, and whichever it is answers.
 * When neither does, an admin is told why the ESPHome way failed; a Shelly's
 * own sign-in trouble is said to anyone.
 */
export async function discoverDevice(
	base: string,
	auth: DeviceAuth | null,
	fetcher: typeof fetch = fetch,
	waitMs = DISCOVER_MS,
	detail = true
): Promise<{ kind: DeviceKind; title: string | null; sensors: FoundSensor[] }> {
	const [shelly, esphome] = await Promise.allSettled([discoverShelly(base, auth, fetcher), discover(base, auth, fetcher, waitMs)]);
	if (shelly.status === 'fulfilled') return { kind: 'shelly', ...shelly.value };
	if (esphome.status === 'fulfilled') return { kind: 'esphome', ...esphome.value };
	if (shelly.reason instanceof PlugError && shelly.reason.plain) throw new Error(deviceWords(shelly.reason.message));
	if (detail) throw esphome.reason;
	throw new Error(general(base, 'any'));
}

/** One run's reading of a Shelly: its status once, and from it each mapped sensor. */
async function readShelly(row: DevicePoll, auth: DeviceAuth | null, fetcher: typeof fetch, detail: boolean): Promise<Reading> {
	const out: Reading = { samples: [], problems: [] };
	let found: Map<string, FoundSensor>;
	try {
		const password = auth?.password || null;
		found = new Map(shellySensors(await shellyRpc(row.url, 'Shelly.GetStatus', {}, password, fetcher)).map((s) => [s.objectId, s]));
		// a sensor the status leaves out is one made as a peripheral was set up: asked for apart
		if (row.sensors.some((s) => !found.has(s.objectId))) for (const s of shellySensors((await shellyDynamic(row.url, password, fetcher, ['status'])).status)) if (!found.has(s.objectId)) found.set(s.objectId, s);
	} catch (e) {
		out.problems.push(shellyProblem(e, row.url, detail).message);
		return out;
	}
	for (const s of row.sensors.slice(0, MAX_SENSORS)) {
		const f = found.get(s.objectId);
		if (!f) out.problems.push(`The device has no sensor "${s.name}" any more.`);
		else if (f.value != null) out.samples.push({ parameter: s.parameter, value: f.value, unit: f.unit });
	}
	return out;
}

/** What one run got from a device: the values to store, and what went wrong. */
interface Reading {
	samples: { parameter: string; value: number; unit: string | null }[];
	problems: string[];
	/** the device's sensors with a name id learnt from what it answered, when one was */
	learnt?: PolledSensor[];
}

/** One run's reading of an ESPHome device: each mapped sensor asked for in turn. */
async function readEsphome(row: DevicePoll, auth: DeviceAuth | null, fetcher: typeof fetch, detail: boolean): Promise<Reading> {
	const out: Reading = { samples: [], problems: [] };
	const started = Date.now();
	for (const [i, s] of row.sensors.slice(0, MAX_SENSORS).entries()) {
		if (Date.now() - started > DEVICE_MS) {
			out.problems.push(`${row.name} took too long to answer: not all of its sensors were read.`);
			break;
		}
		try {
			const found = await readEsphomeSensor(row.url, s, auth, fetcher, detail);
			// kept, so a sensor found by its object id is asked for by name from then on
			if (found.nameId && found.nameId !== s.nameId) (out.learnt ??= [...row.sensors])[i] = { ...s, nameId: found.nameId };
			if (found.value == null) continue;
			out.samples.push({ parameter: s.parameter, value: found.value, unit: found.unit ?? s.unit });
		} catch (e) {
			out.problems.push(e instanceof Error ? e.message : String(e));
			if (e instanceof DeviceUnreachable) break;
		}
	}
	return out;
}

const paramLabel = (p: { key: string; name: string }) => (p.key === 'custom' ? p.name : p.key);
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Which of the tank's parameters a device's sensor most likely feeds, as the
 * parameter's key or custom name: by its unit (°C or °F is the temperature,
 * pH is pH), else by a parameter named in the sensor's name ("Tank TDS");
 * nothing for the board's own sensors and anything unclear.
 */
export function guessParameter(sensor: { name: string; unit: string | null }, params: { key: string; name: string }[]): string | null {
	const name = sensor.name.toLowerCase();
	const unit = (sensor.unit ?? '').toLowerCase().replace(/\s+/g, '');
	if (/(^|[^a-z])(board|esp|wifi|rssi|uptime|humidity|battery|signal|cpu)([^a-z]|$)/.test(name)) return null;
	const by = (f: (p: { key: string; name: string }) => boolean) => {
		const p = params.find(f);
		return p ? paramLabel(p) : null;
	};
	if (['°c', '°f', 'c', 'f', 'degc', 'degf', 'celsius', 'fahrenheit'].includes(unit)) return by((p) => p.key === 'temp');
	if (unit === 'ph' || /(^|[^a-z])ph([^a-z]|$)/.test(name)) return by((p) => p.key === 'ph');
	for (const p of params) {
		const words = [p.name, p.key === 'custom' ? '' : p.key].filter((w) => w.length >= 2).map((w) => w.toLowerCase());
		if (words.some((w) => new RegExp(`(^|[^a-z0-9])${escapeRe(w)}([^a-z0-9]|$)`).test(name))) return paramLabel(p);
	}
	return null;
}

// ── Stored devices ───────────────────────────────────────────────────────────

/** A polled device as the page sees it: never the password, only whether there is one. */
export type DevicePollView = Omit<DevicePoll, 'passwordEnc'> & { hasPassword: boolean };
const view = (r: DevicePoll): DevicePollView => {
	const { passwordEnc, ...rest } = r;
	return { ...rest, hasPassword: !!passwordEnc };
};
const authOf = (r: DevicePoll): DeviceAuth | null => (r.username ? { username: r.username, password: decrypt(r.passwordEnc) ?? '' } : null);

export function listDevicePolls(userId: string): DevicePollView[] {
	return db.select().from(devicePolls).where(eq(devicePolls.userId, userId)).orderBy(desc(devicePolls.createdAt)).all().map(view);
}

/** Each sensor once, the first time it's named. */
export function uniqueSensors<T extends { objectId: string }>(sensors: T[]): T[] {
	const seen = new Set<string>();
	return sensors.filter((s) => !seen.has(s.objectId) && seen.add(s.objectId));
}

export function createDevicePoll(userId: string, input: { tankId: string; name: string; url: string; kind?: DeviceKind; sensors: PolledSensor[]; auth: DeviceAuth | null }): DevicePollView {
	const row = db
		.insert(devicePolls)
		.values({
			userId,
			tankId: input.tankId,
			name: input.name.trim().slice(0, 60),
			url: input.url,
			kind: input.kind ?? 'esphome',
			username: input.auth?.username || null,
			passwordEnc: input.auth ? encrypt(input.auth.password) : null,
			sensors: uniqueSensors(input.sensors).slice(0, MAX_SENSORS)
		})
		.returning()
		.get();
	return view(row);
}

export function removeDevicePoll(userId: string, id: string): DevicePollView | null {
	const row = db
		.delete(devicePolls)
		.where(and(eq(devicePolls.id, id), eq(devicePolls.userId, userId)))
		.returning()
		.get();
	return row ? view(row) : null;
}

export interface PollResult {
	/** every mapped sensor was read and what it had stored */
	ok: boolean;
	/** readings stored this run (one a minute per parameter, like a token's) */
	stored: number;
	/** the first thing that went wrong, in the keeper's words */
	error: string | null;
}

/**
 * One run for a device: read each mapped sensor and store what it reports as
 * the tank's sensor readings, with the device's name as the source. A sensor
 * with no value (ESPHome's NA, a Shelly's null) stores nothing and isn't a
 * problem. A Shelly gives all its sensors in one answer. A device
 * that can't be reached is given up on at its first sensor, and one that
 * answers slowly gets 20 seconds in all (#211), so a dead device costs a run
 * one wait, not one per sensor. Readings are stamped when they were read
 * (`when` sets the time in tests).
 */
export async function pollDevice(id: string, fetcher: typeof fetch = fetch, when?: number): Promise<PollResult> {
	const row = db.select().from(devicePolls).where(eq(devicePolls.id, id)).get();
	if (!row) return { ok: false, stored: 0, error: 'Not found' };
	const auth = authOf(row);
	// what went wrong is spelled out for an admin; everyone else gets one general message (#212)
	const detail = !!db.select({ isAdmin: users.isAdmin }).from(users).where(eq(users.id, row.userId)).get()?.isAdmin;
	const { samples, problems, learnt } = row.kind === 'shelly' ? await readShelly(row, auth, fetcher, detail) : await readEsphome(row, auth, fetcher, detail);
	const now = when ?? Date.now();
	let stored = 0;
	if (samples.length) {
		for (const r of recordSamples(row.tankId, samples, row.name, null, now)) {
			if (!r.ok) problems.push(r.error);
			else if (r.stored) stored++;
		}
	}
	const at = new Date(now).toISOString();
	const ok = !problems.length;
	db.update(devicePolls)
		.set({ lastPolledAt: at, lastOkAt: ok ? at : row.lastOkAt, lastError: ok ? null : problems[0], ...(learnt ? { sensors: learnt } : {}) })
		.where(eq(devicePolls.id, id))
		.run();
	return { ok, stored, error: ok ? null : problems[0] };
}

/**
 * Every polled device of a tank that isn't archived: the scheduler's run. A
 * few at a time, each stamped when it was read, and for two minutes at most:
 * what's left then waits for the next run, the ones read longest ago first
 * (#211). Logged once when a device stops answering.
 */
export async function pollAllDevices(fetcher: typeof fetch = fetch, when?: number, budgetMs = RUN_MS): Promise<void> {
	if (pollingOff()) return;
	const rows = db
		.select({ id: devicePolls.id, name: devicePolls.name, userId: devicePolls.userId, tankId: devicePolls.tankId, lastError: devicePolls.lastError })
		.from(devicePolls)
		.innerJoin(tanks, eq(tanks.id, devicePolls.tankId))
		.where(isNull(tanks.archivedAt))
		.orderBy(devicePolls.lastPolledAt)
		.all();
	const started = Date.now();
	let next = 0;
	const worker = async () => {
		while (next < rows.length && Date.now() - started < budgetMs) {
			const row = rows[next++];
			try {
				const r = await pollDevice(row.id, fetcher, when);
				if (!r.ok && !row.lastError) logger.warn('sensors', `Couldn't read ${row.name}: ${r.error}`, { userId: row.userId, tankId: row.tankId });
				else if (r.ok && row.lastError) logger.info('sensors', `${row.name} answers again`, { userId: row.userId, tankId: row.tankId });
			} catch (e) {
				logger.error('sensors', `Reading ${row.name} failed`, { userId: row.userId, tankId: row.tankId, error: e });
			}
		}
	};
	await Promise.all(Array.from({ length: Math.min(AT_ONCE, rows.length) }, worker));
	if (next < rows.length) logger.warn('sensors', `Reading devices took over ${Math.round(budgetMs / 60_000)} minutes: ${rows.length - next} wait for the next run`);
}
