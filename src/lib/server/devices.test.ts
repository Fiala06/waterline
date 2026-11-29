import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

// Polled devices: an ESPHome web server read by Waterline itself, every 5
// minutes, with no token or Home Assistant in between.
const dir = mkdtempSync(join(tmpdir(), 'wl-devices-'));
vi.mock('$env/dynamic/private', () => ({ env: { DATA_DIR: dir } }));
const { db } = await import('./db');
const { users } = await import('./db/schema');
const { eq } = await import('drizzle-orm');
const { createDevicePoll, DeviceUnreachable, MAX_SENSORS, discoverDevice, discoverEsphome, guessParameter, listDevicePolls, parseDeviceUrl, parseEvents, pollAllDevices, pollDevice, readEsphomeSensor, removeDevicePoll, sensorFromJson, sensorPath, shellySensors } = await import('./devices');
const { digestAuthorization, parseDigestChallenge } = await import('./shelly');
const { latestSamples } = await import('./sensors');
const { createTank, listParams, setArchived } = await import('./tanks');
const { upsertUser } = await import('./users');

const user = upsertUser({ email: 'apollo@example.com', name: 'Apollo', googleSub: 'g-apollo' });
// an admin is told exactly what went wrong with a device; what everyone else is told is further down
db.update(users).set({ isAdmin: true }).where(eq(users.id, user.id)).run();
const tank = createTank(user, { name: 'Shrimp bowl', type: 'freshwater', nominalVolumeL: 10 });
const temp = listParams(tank.id).find((p) => p.key === 'temp')!;

/** An ESPHome web server: the event stream on connecting, and a sensor on request. */
const SENSORS: Record<string, { name: string; device?: string; value: number; uom: string }> = {
	temperature_probe: { name: 'Temperature Probe', value: 23.6, uom: '°C' },
	board_temperature: { name: 'Board Temperature', value: 34.91, uom: '°C' },
	food_probe: { name: 'Food Probe', value: NaN, uom: '°C' }
};
/** One more on firmware that has sub-devices, with a name that needs encoding. */
const SUMP = { sump_temperature: { name: 'Température du bac', device: 'Sump', value: 25, uom: '°C' } };
/**
 * How the firmware names its sensors: by object id (up to ESPHome 2026.1.3),
 * by object id with the name id beside it and both answering (to 2026.8), or
 * by name alone (since).
 */
type Firmware = 'legacy' | 'both' | 'named';
const sensorsOf = (fw: Firmware) => (fw === 'legacy' ? SENSORS : { ...SENSORS, ...SUMP });
const nameIdOf = (s: { name: string; device?: string }) => `${s.device ? `${s.device}/` : ''}${s.name}`;
const sensorJson = (id: string, all: boolean, fw: Firmware = 'legacy') => {
	const s = sensorsOf(fw)[id];
	return {
		id: fw === 'named' ? `sensor/${nameIdOf(s)}` : `sensor-${id}`,
		...(fw === 'both' ? { name_id: `sensor/${nameIdOf(s)}` } : {}),
		value: Number.isNaN(s.value) ? 'NaN' : s.value,
		state: Number.isNaN(s.value) ? 'NA' : `${s.value} ${s.uom}`,
		...(all ? { name: s.name, ...(s.device && fw !== 'legacy' ? { device: s.device } : {}), uom: s.uom } : {})
	};
};
const stream = (fw: Firmware = 'legacy') =>
	[`event: ping\ndata: ${JSON.stringify({ title: 'Apollo TEMP-1 20f0ac' })}\n`, ...Object.keys(sensorsOf(fw)).map((id) => `event: state\ndata: ${JSON.stringify(sensorJson(id, true, fw))}\n`)].join('\n') + '\n';

function device(opts: { auth?: string; hang?: boolean; status?: number; firmware?: Firmware } = {}) {
	const fw = opts.firmware ?? 'legacy';
	const calls: { url: string; auth: string | null }[] = [];
	const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
		const url = String(input);
		const h = new Headers(init?.headers);
		calls.push({ url, auth: h.get('authorization') });
		if (opts.auth && h.get('authorization') !== opts.auth) return new Response('', { status: 401 });
		if (opts.status) return new Response('', { status: opts.status });
		const u = new URL(url);
		if (u.pathname.endsWith('/events')) {
			if (opts.hang) {
				// a device that never closes the stream: the states come, then nothing
				const body = new ReadableStream({
					start(c) {
						c.enqueue(new TextEncoder().encode(stream()));
					}
				});
				return new Response(body, { headers: { 'content-type': 'text/event-stream' } });
			}
			return new Response(stream(fw), { headers: { 'content-type': 'text/event-stream' } });
		}
		const m = /^\/sensor\/(.+)$/.exec(u.pathname);
		// the device decodes each part of the address, then compares
		const asked = m ? m[1].split('/').map(decodeURIComponent).join('/') : '';
		const all = sensorsOf(fw);
		const id = Object.keys(all).find((k) => (fw !== 'named' && k === asked) || (fw !== 'legacy' && nameIdOf(all[k]) === asked));
		if (id) return Response.json(sensorJson(id, u.searchParams.get('detail') === 'all', fw));
		return new Response('Not found', { status: 404 });
	}) as typeof fetch;
	return { fetcher, calls };
}

describe('polled devices', () => {
	it('keeps an address as scheme, host, port and path', () => {
		expect(parseDeviceUrl('192.168.1.33')).toBe('http://192.168.1.33');
		expect(parseDeviceUrl(' http://192.168.1.33/ ')).toBe('http://192.168.1.33');
		expect(parseDeviceUrl('https://probe.local:8080/esp/')).toBe('https://probe.local:8080/esp');
		expect(parseDeviceUrl('http://192.168.1.33/?x=1#y')).toBe('http://192.168.1.33');
		expect(parseDeviceUrl('ftp://192.168.1.33')).toBeNull();
		expect(parseDeviceUrl('http://user:pw@192.168.1.33')).toBeNull();
		expect(parseDeviceUrl('')).toBeNull();
		expect(parseDeviceUrl('not a host')).toBeNull();
	});

	it("reads ESPHome's event stream and sensor JSON, NA included", () => {
		const events = parseEvents('event: ping\ndata: {"title":"T"}\n\nevent: state\ndata: {"id":"sensor-t","value":1,"state":"1 °C"}\n\n');
		expect(events).toEqual([
			{ event: 'ping', data: '{"title":"T"}' },
			{ event: 'state', data: '{"id":"sensor-t","value":1,"state":"1 °C"}' }
		]);
		expect(sensorFromJson({ id: 'sensor-temperature_probe', value: 23.6, state: '23.6 °C' })).toEqual({ objectId: 'temperature_probe', name: 'temperature probe', value: 23.6, unit: '°C', state: '23.6 °C' });
		expect(sensorFromJson({ id: 'sensor-food_probe', value: 'NaN', state: 'NA', name: 'Food Probe', uom: '°C' })).toMatchObject({ value: null, unit: '°C', state: 'NA' });
		expect(sensorFromJson({ id: 'sensor-food_probe', value: 'NaN', state: 'NA' }, { name: 'Food Probe', unit: '°C' })).toMatchObject({ name: 'Food Probe', unit: '°C' });
		expect(sensorFromJson({ id: 'binary_sensor-door', value: true, state: 'ON' })).toBeNull();
		expect(sensorFromJson({ id: 'sensor-../x', value: 1, state: '1' })).toBeNull();
		expect(sensorFromJson('nope')).toBeNull();
	});

	it("reads a sensor named the way ESPHome 2026.8 does, by its name", () => {
		// the id is the name as configured, spaces and UTF-8 included; a sub-device's comes after its name
		expect(sensorFromJson({ id: 'sensor/Temperature Probe', value: 23.6, state: '23.6 °C' })).toEqual({ objectId: 'Temperature Probe', nameId: 'Temperature Probe', name: 'Temperature Probe', value: 23.6, unit: '°C', state: '23.6 °C' });
		expect(sensorFromJson({ id: 'sensor/Sump/Température du bac', value: 25, state: '25 °C', name: 'Température du bac', device: 'Sump', uom: '°C' })).toEqual({
			objectId: 'Sump/Température du bac',
			nameId: 'Sump/Température du bac',
			name: 'Température du bac',
			value: 25,
			unit: '°C',
			state: '25 °C'
		});
		expect(sensorFromJson({ id: 'sensor/Sump/Température du bac', value: 25, state: '25 °C' })).toMatchObject({ name: 'Température du bac' });
		// in between (2026.1.3 to 2026.8): the object id, with the name id beside it
		expect(sensorFromJson({ id: 'sensor-temperature_probe', name_id: 'sensor/Temperature Probe', value: 23.6, state: '23.6 °C' })).toMatchObject({ objectId: 'temperature_probe', nameId: 'Temperature Probe' });
		expect(sensorFromJson({ id: 'sensor-temperature_probe', name_id: 'sensor/../x', value: 1, state: '1' })).toEqual({ objectId: 'temperature_probe', name: 'temperature probe', value: 1, unit: null, state: '1' });
		// other kinds of entity, and ids that would lead somewhere else
		expect(sensorFromJson({ id: 'binary_sensor/Door', value: true, state: 'ON' })).toBeNull();
		expect(sensorFromJson({ id: 'text_sensor/Version', value: '1', state: '1' })).toBeNull();
		for (const id of ['sensor/', 'sensor/..', 'sensor/../events', 'sensor/Sump/..', 'sensor/a/b/c', 'sensor//x', 'sensor/x/', 'sensor/a\nb']) expect(sensorFromJson({ id, value: 1, state: '1' })).toBeNull();
	});

	it('asks for a sensor at its id, URL-encoded, and never outside /sensor/', () => {
		expect(sensorPath('temperature_probe')).toBe('temperature_probe');
		expect(sensorPath('Temperature Probe')).toBe('Temperature%20Probe');
		expect(sensorPath('Sump/Température du bac')).toBe('Sump/Temp%C3%A9rature%20du%20bac');
		expect(sensorPath('pH? #1 50% & more')).toBe('pH%3F%20%231%2050%25%20%26%20more');
		expect(sensorPath('a\\b')).toBe('a%5Cb');
		for (const id of ['', '.', '..', '../x', 'x/..', 'a/b/c', '/x', 'x/', 'a\tb', 'x'.repeat(251), '\ud800']) expect(sensorPath(id)).toBeNull();
	});

	it('guesses the parameter from the unit, then the name, and leaves the board alone', () => {
		const params = [
			{ key: 'temp', name: 'Temperature' },
			{ key: 'ph', name: 'pH' },
			{ key: 'custom', name: 'TDS' },
			{ key: 'no3', name: 'Nitrate' }
		];
		expect(guessParameter({ name: 'Temperature Probe', unit: '°C' }, params)).toBe('temp');
		expect(guessParameter({ name: 'Probe', unit: '°F' }, params)).toBe('temp');
		expect(guessParameter({ name: 'Board Temperature', unit: '°C' }, params)).toBeNull();
		expect(guessParameter({ name: 'ESP Temperature', unit: '°C' }, params)).toBeNull();
		expect(guessParameter({ name: 'Board Humidity', unit: '%' }, params)).toBeNull();
		expect(guessParameter({ name: 'Tank pH', unit: 'pH' }, params)).toBe('ph');
		expect(guessParameter({ name: 'Water TDS', unit: 'ppm' }, params)).toBe('TDS');
		expect(guessParameter({ name: 'NO3', unit: 'ppm' }, params)).toBe('no3');
		expect(guessParameter({ name: 'Conductivity', unit: 'µS/cm' }, params)).toBeNull();
		expect(guessParameter({ name: 'Temperature Probe', unit: '°C' }, [{ key: 'ph', name: 'pH' }])).toBeNull();
	});

	it("finds a device's sensors from its event stream, even one that never closes it", async () => {
		const d = device();
		const found = await discoverEsphome('http://probe', null, d.fetcher);
		expect(found.title).toBe('Apollo TEMP-1 20f0ac');
		expect(found.sensors.map((s) => [s.objectId, s.value, s.unit])).toEqual([
			['temperature_probe', 23.6, '°C'],
			['board_temperature', 34.91, '°C'],
			['food_probe', null, '°C']
		]);
		expect(d.calls[0].url).toBe('http://probe/events');
		const hanging = await discoverEsphome('http://probe', null, device({ hang: true }).fetcher, 200);
		expect(hanging.sensors).toHaveLength(3);
	});

	it('finds and reads the sensors of a device on ESPHome 2026.8, by name', async () => {
		const d = device({ firmware: 'named' });
		const found = await discoverEsphome('http://probe', null, d.fetcher);
		expect(found.sensors.map((s) => [s.objectId, s.nameId, s.name, s.value, s.unit])).toEqual([
			['Temperature Probe', 'Temperature Probe', 'Temperature Probe', 23.6, '°C'],
			['Board Temperature', 'Board Temperature', 'Board Temperature', 34.91, '°C'],
			['Food Probe', 'Food Probe', 'Food Probe', null, '°C'],
			['Sump/Température du bac', 'Sump/Température du bac', 'Température du bac', 25, '°C']
		]);
		// kept as found, and read at its name, encoded; a sub-device's behind its sub-device
		const row = createDevicePoll(user.id, { tankId: tank.id, name: 'Named', url: 'http://probe', sensors: [{ ...found.sensors[0], parameter: 'temp' }, { ...found.sensors[3], parameter: 'ph' }].map(({ objectId, nameId, name, parameter, unit }) => ({ objectId, nameId, name, parameter, unit })), auth: null });
		d.calls.length = 0;
		expect(await pollDevice(row.id, d.fetcher, Date.parse('2026-10-12T10:00:00Z'))).toMatchObject({ ok: true, error: null });
		expect(d.calls.map((c) => c.url)).toEqual(['http://probe/sensor/Temperature%20Probe?detail=all', 'http://probe/sensor/Sump/Temp%C3%A9rature%20du%20bac?detail=all']);
		// a sensor that's gone is asked for once, and never by its bare name: that could be another sub-device's
		d.calls.length = 0;
		await expect(readEsphomeSensor('http://probe', { objectId: 'Sump/Gone', nameId: 'Sump/Gone', name: 'Temperature Probe', unit: null }, null, d.fetcher)).rejects.toThrow('The device has no sensor "Temperature Probe" any more.');
		expect(d.calls).toHaveLength(1);
		removeDevicePoll(user.id, row.id);
	});

	it('keeps reading a device found by object id once its firmware names sensors', async () => {
		const sensors = [
			{ objectId: 'temperature_probe', name: 'Temperature Probe', parameter: 'temp', unit: '°C' },
			{ objectId: 'food_probe', name: 'Food Probe', parameter: 'temp', unit: '°C' }
		];
		const row = createDevicePoll(user.id, { tankId: tank.id, name: 'Updated', url: 'http://probe', sensors, auth: null });
		const t0 = Date.parse('2026-10-12T12:00:00Z');
		const stored = () => listDevicePolls(user.id).find((d) => d.id === row.id)!.sensors;

		// old firmware: the object id answers, and there's no name id to learn
		const old = device();
		expect(await pollDevice(row.id, old.fetcher, t0)).toMatchObject({ ok: true, stored: 1 });
		expect(stored()).toEqual(sensors);

		// updated to 2026.8: the object id is gone (404), the name it was kept with answers
		const updated = device({ firmware: 'named' });
		expect(await pollDevice(row.id, updated.fetcher, t0 + 300_000)).toEqual({ ok: true, stored: 1, error: null });
		expect(updated.calls.map((c) => c.url)).toEqual([
			'http://probe/sensor/temperature_probe?detail=all',
			'http://probe/sensor/Temperature%20Probe?detail=all',
			'http://probe/sensor/food_probe?detail=all',
			'http://probe/sensor/Food%20Probe?detail=all'
		]);
		// what answered is remembered, a sensor with no value included: by name straight away from then on
		expect(stored()).toEqual([
			{ ...sensors[0], nameId: 'Temperature Probe' },
			{ ...sensors[1], nameId: 'Food Probe' }
		]);
		updated.calls.length = 0;
		expect(await pollDevice(row.id, updated.fetcher, t0 + 600_000)).toMatchObject({ ok: true, stored: 1 });
		expect(updated.calls.map((c) => c.url)).toEqual(['http://probe/sensor/Temperature%20Probe?detail=all', 'http://probe/sensor/Food%20Probe?detail=all']);

		// put back to old firmware: no names there, so the object id again
		old.calls.length = 0;
		expect(await pollDevice(row.id, old.fetcher, t0 + 900_000)).toMatchObject({ ok: true, stored: 1 });
		expect(old.calls.map((c) => c.url)).toEqual([
			'http://probe/sensor/Temperature%20Probe?detail=all',
			'http://probe/sensor/temperature_probe?detail=all',
			'http://probe/sensor/Food%20Probe?detail=all',
			'http://probe/sensor/food_probe?detail=all'
		]);
		removeDevicePoll(user.id, row.id);
	});

	it('learns the name id from firmware that sends both, sub-devices included, before the object id goes', async () => {
		const both = device({ firmware: 'both' });
		const found = await discoverEsphome('http://probe', null, both.fetcher);
		expect(found.sensors.map((s) => [s.objectId, s.nameId])).toEqual([
			['temperature_probe', 'Temperature Probe'],
			['board_temperature', 'Board Temperature'],
			['food_probe', 'Food Probe'],
			['sump_temperature', 'Sump/Température du bac']
		]);
		// a device kept before Waterline knew of name ids: the first read on such firmware fills them in
		const row = createDevicePoll(user.id, { tankId: tank.id, name: 'Both', url: 'http://probe', sensors: [{ objectId: 'sump_temperature', name: 'Température du bac', parameter: 'temp', unit: '°C' }], auth: null });
		const t0 = Date.parse('2026-10-12T14:00:00Z');
		expect(await pollDevice(row.id, both.fetcher, t0)).toMatchObject({ ok: true, stored: 1 });
		expect(listDevicePolls(user.id).find((d) => d.id === row.id)!.sensors[0]).toMatchObject({ objectId: 'sump_temperature', nameId: 'Sump/Température du bac' });
		// so after the update to 2026.8 it's found behind its sub-device, where its bare name wouldn't be
		const updated = device({ firmware: 'named' });
		expect(await pollDevice(row.id, updated.fetcher, t0 + 300_000)).toMatchObject({ ok: true, stored: 1 });
		expect(updated.calls.map((c) => c.url)).toEqual(['http://probe/sensor/Sump/Temp%C3%A9rature%20du%20bac?detail=all']);
		removeDevicePoll(user.id, row.id);
	});

	it('says in plain words when a device can\'t be found or read', async () => {
		await expect(discoverEsphome('http://probe', null, device({ status: 404 }).fetcher)).rejects.toThrow(/isn't there: is this an ESPHome device/);
		await expect(discoverEsphome('http://probe', { username: 'a', password: 'b' }, device({ auth: 'Basic nope' }).fetcher)).rejects.toThrow('The device asks for a username and password.');
		const refused = (async () => {
			throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } });
		}) as unknown as typeof fetch;
		await expect(discoverEsphome('http://probe', null, refused)).rejects.toThrow('Nothing is listening at http://probe.');
		const html = (async () => new Response('<html>hi</html>', { status: 200 })) as unknown as typeof fetch;
		await expect(discoverEsphome('http://probe', null, html)).rejects.toThrow(/isn't an ESPHome web server/);
		await expect(readEsphomeSensor('http://probe', { objectId: 'gone', name: 'Gone', unit: null }, null, device().fetcher)).rejects.toThrow('The device has no sensor "Gone" any more.');
	});

	it('stores what the mapped sensors report, skips NA, and keeps the sign-in encrypted', async () => {
		const sensors = [
			{ objectId: 'temperature_probe', name: 'Temperature Probe', parameter: 'temp', unit: '°C' },
			{ objectId: 'food_probe', name: 'Food Probe', parameter: 'temp', unit: '°C' }
		];
		const row = createDevicePoll(user.id, { tankId: tank.id, name: 'Apollo', url: 'http://probe', sensors, auth: { username: 'cory', password: 'secret' } });
		expect(row.hasPassword).toBe(true);
		expect('passwordEnc' in row).toBe(false);
		expect(listDevicePolls(user.id).map((d) => d.id)).toEqual([row.id]);

		const d = device({ auth: `Basic ${Buffer.from('cory:secret').toString('base64')}` });
		const t0 = Date.parse('2026-10-13T22:00:00Z');
		expect(await pollDevice(row.id, d.fetcher, t0)).toEqual({ ok: true, stored: 1, error: null });
		expect(d.calls.map((c) => c.url)).toEqual(['http://probe/sensor/temperature_probe?detail=all', 'http://probe/sensor/food_probe?detail=all']);
		expect(d.calls[0].auth).toBe(`Basic ${Buffer.from('cory:secret').toString('base64')}`);
		expect(latestSamples(tank.id).get(temp.id)).toMatchObject({ value: 23.6, source: 'Apollo', at: '2026-10-13T22:00:00.000Z' });
		const after = listDevicePolls(user.id)[0];
		expect(after).toMatchObject({ lastPolledAt: '2026-10-13T22:00:00.000Z', lastOkAt: '2026-10-13T22:00:00.000Z', lastError: null });

		// a minute later, the same again: accepted, not stored twice
		expect(await pollDevice(row.id, d.fetcher, t0 + 30_000)).toEqual({ ok: true, stored: 0, error: null });

		// the device goes away: the problem is kept with the row, the last good time stays
		const gone = device({ status: 500 });
		expect(await pollDevice(row.id, gone.fetcher, t0 + 300_000)).toMatchObject({ ok: false, stored: 0, error: 'http://probe/sensor/temperature_probe answered 500.' });
		expect(listDevicePolls(user.id)[0]).toMatchObject({ lastPolledAt: '2026-10-13T22:05:00.000Z', lastOkAt: '2026-10-13T22:00:30.000Z', lastError: 'http://probe/sensor/temperature_probe answered 500.' });

		// the scheduler's run reads every device; removing one stops it
		await pollAllDevices(d.fetcher, t0 + 600_000);
		expect(listDevicePolls(user.id)[0]).toMatchObject({ lastError: null, lastOkAt: '2026-10-13T22:10:00.000Z' });
		expect(removeDevicePoll(user.id, row.id)?.id).toBe(row.id);
		expect(removeDevicePoll('someone-else', row.id)).toBeNull();
		expect(listDevicePolls(user.id)).toEqual([]);
		expect(await pollDevice(row.id, d.fetcher)).toMatchObject({ ok: false, error: 'Not found' });
	});
});

// ── What a signed-in person who isn't the admin can do with it (#211, #212) ──

const keeper = upsertUser({ email: 'keeper@example.com', name: 'Keeper', googleSub: 'g-keeper' });
const bowl = createTank(keeper, { name: 'Bowl', type: 'freshwater', nominalVolumeL: 10 });
const sensorsNamed = (...ids: string[]) => ids.map((objectId) => ({ objectId, name: objectId, parameter: 'temp', unit: '°C' }));
/** A fetcher that fails as fetch does when nothing answers. */
const refused = () => {
	let calls = 0;
	const fetcher = (async () => {
		calls++;
		throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } });
	}) as unknown as typeof fetch;
	return { fetcher, calls: () => calls };
};
const GENERAL = "Waterline couldn't read an ESPHome device at http://probe. Check the address, that its web server is on, and its username and password if it has them.";

describe('a device is read without following it elsewhere or taking all it sends (#212)', () => {
	it('never follows a redirect, when finding a device or reading it', async () => {
		const seen: (string | undefined)[] = [];
		const d = device();
		const fetcher = ((input: string | URL | Request, init?: RequestInit) => {
			seen.push(init?.redirect);
			return d.fetcher(input, init);
		}) as typeof fetch;
		await discoverEsphome('http://probe', null, fetcher);
		await readEsphomeSensor('http://probe', { objectId: 'temperature_probe', name: 'T', unit: null }, null, fetcher);
		expect(seen).toEqual(['error', 'error']);
	});

	it('stops reading an answer far longer than a sensor’s JSON', async () => {
		let sent = 0;
		const fetcher = (async () =>
			new Response(
				new ReadableStream<Uint8Array>({
					pull(c) {
						sent++;
						c.enqueue(new Uint8Array(64 * 1024).fill(32));
					}
				})
			)) as unknown as typeof fetch;
		await expect(readEsphomeSensor('http://probe', { objectId: 'x', name: 'X', unit: null }, null, fetcher)).rejects.toThrow("sent far more than a sensor's JSON");
		expect(sent).toBeLessThan(10);
	});

	it('tells an admin what went wrong, and everyone else the same thing whatever it was', async () => {
		const s = { objectId: 'temperature_probe', name: 'T', unit: null };
		await expect(readEsphomeSensor('http://probe', s, null, refused().fetcher)).rejects.toThrow('Nothing is listening at http://probe.');
		const told: string[] = [];
		const why = (e: unknown) => told.push((e as Error).message);
		await readEsphomeSensor('http://probe', s, null, refused().fetcher, false).catch(why);
		await readEsphomeSensor('http://probe', s, null, device({ status: 500 }).fetcher, false).catch(why);
		await readEsphomeSensor('http://probe', { ...s, objectId: 'gone' }, null, device().fetcher, false).catch(why);
		await discoverEsphome('http://probe', null, refused().fetcher, 200, false).catch(why);
		await discoverEsphome('http://probe', null, device({ status: 404 }).fetcher, 200, false).catch(why);
		await discoverEsphome('http://probe', null, device({ auth: 'Basic nope' }).fetcher, 200, false).catch(why);
		await discoverEsphome('http://probe', null, (async () => new Response('<html>hello</html>')) as unknown as typeof fetch, 200, false).catch(why);
		expect(told).toEqual(Array(7).fill(GENERAL));
	});

	it('keeps that general message with the device of someone who isn’t an admin', async () => {
		const row = createDevicePoll(keeper.id, { tankId: bowl.id, name: 'Probe', url: 'http://probe', sensors: sensorsNamed('temperature_probe'), auth: null });
		expect(await pollDevice(row.id, device({ status: 500 }).fetcher)).toMatchObject({ ok: false, error: GENERAL });
		expect(listDevicePolls(keeper.id)[0].lastError).toBe(GENERAL);
		removeDevicePoll(keeper.id, row.id);
	});
});

describe('one device can’t hold a run up (#211)', () => {
	it('keeps each sensor once, and 32 at most', () => {
		const many = sensorsNamed('a', 'b', 'a', ...Array.from({ length: 50 }, (_, i) => `s${i}`));
		const row = createDevicePoll(keeper.id, { tankId: bowl.id, name: 'Many', url: 'http://probe', sensors: many, auth: null });
		expect(row.sensors).toHaveLength(MAX_SENSORS);
		expect(row.sensors.slice(0, 3).map((s) => s.objectId)).toEqual(['a', 'b', 's0']);
		removeDevicePoll(keeper.id, row.id);
	});

	it('gives up on a device that can’t be reached at its first sensor', async () => {
		const row = createDevicePoll(keeper.id, { tankId: bowl.id, name: 'Dead', url: 'http://probe', sensors: sensorsNamed('a', 'b', 'c', 'd', 'e'), auth: null });
		const dead = refused();
		expect(await pollDevice(row.id, dead.fetcher)).toMatchObject({ ok: false, stored: 0 });
		expect(dead.calls()).toBe(1);
		await expect(readEsphomeSensor('http://probe', { objectId: 'a', name: 'A', unit: null }, null, dead.fetcher, false)).rejects.toBeInstanceOf(DeviceUnreachable);
		// one that answers, just not with a sensor, is asked for each: the others may be fine
		const odd = device({ status: 500 });
		await pollDevice(row.id, odd.fetcher);
		expect(odd.calls).toHaveLength(5);
		removeDevicePoll(keeper.id, row.id);
	});

	it('reads a few devices at a time, stamps each when it was read, and leaves an archived tank’s alone', async () => {
		const shelf = createTank(keeper, { name: 'Shelf', type: 'freshwater', nominalVolumeL: 10 });
		const rows = Array.from({ length: 9 }, (_, i) => createDevicePoll(keeper.id, { tankId: bowl.id, name: `Probe ${i}`, url: `http://probe-${i}`, sensors: sensorsNamed('temperature_probe'), auth: null }));
		const archived = createDevicePoll(keeper.id, { tankId: shelf.id, name: 'Shelved', url: 'http://shelved', sensors: sensorsNamed('temperature_probe'), auth: null });
		setArchived(keeper.id, shelf.id, true);
		let inFlight = 0;
		let most = 0;
		const hosts: string[] = [];
		const d = device();
		const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
			hosts.push(new URL(String(input)).hostname);
			most = Math.max(most, ++inFlight);
			await new Promise((r) => setTimeout(r, 15));
			inFlight--;
			return d.fetcher(input, init);
		}) as typeof fetch;
		const before = Date.now();
		await pollAllDevices(fetcher);
		expect(hosts.toSorted()).toEqual(rows.map((_, i) => `probe-${i}`));
		expect(most).toBeGreaterThan(1);
		expect(most).toBeLessThanOrEqual(4);
		const polled = listDevicePolls(keeper.id);
		expect(polled.find((p) => p.id === archived.id)?.lastPolledAt).toBeNull();
		const times = polled.filter((p) => p.id !== archived.id).map((p) => Date.parse(p.lastPolledAt!));
		expect(Math.min(...times)).toBeGreaterThanOrEqual(before);
		// not one time for the whole run: the last was read after the first
		expect(Math.max(...times)).toBeGreaterThan(Math.min(...times));

		// out of time: none is started, and they wait for the next run
		hosts.length = 0;
		await pollAllDevices(fetcher, undefined, 0);
		expect(hosts).toEqual([]);
		for (const r of [...rows, archived]) removeDevicePoll(keeper.id, r.id);
	});
});

// ── A Shelly with a sensor on it, read through its own RPC API ──────────────

/** A Shelly (Gen2 or later): POST /rpc, with its password when one is set. */
function shelly(opts: { password?: string; status?: Record<string, unknown>; down?: boolean; dynamic?: { key: string; status?: unknown; config?: unknown }[] } = {}) {
	const calls: string[] = [];
	const status = opts.status ?? { sys: {}, 'temperature:100': { id: 100, tC: 25.4, tF: 77.7 }, 'temperature:101': { id: 101, tC: null, tF: null }, 'humidity:100': { id: 100, rh: 48.5 } };
	const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
		const u = new URL(String(input));
		if (opts.down) throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } });
		if (u.pathname !== '/rpc' || init?.method !== 'POST') return new Response('Not found', { status: 404 });
		if (opts.password) {
			const auth = new Headers(init.headers).get('authorization');
			const c = auth ? parseDigestChallenge(auth) : null;
			const want = c && digestAuthorization({ realm: 'shellypill-1', nonce: 'n1' }, { username: 'admin', password: opts.password, method: 'POST', uri: '/rpc', cnonce: c.cnonce, nc: c.nc });
			if (!auth || auth !== want) return new Response('', { status: 401, headers: { 'www-authenticate': 'Digest qop="auth", realm="shellypill-1", nonce="n1", algorithm=SHA-256' } });
		}
		const { method, params } = JSON.parse(String(init.body)) as { method: string; params: { offset?: number; include?: string[]; dynamic_only?: boolean } };
		calls.push(method);
		if (method === 'Shelly.GetComponents' && opts.dynamic && params.dynamic_only) {
			// two to a page, as a device with many would page them
			const offset = params.offset ?? 0;
			const components = opts.dynamic.slice(offset, offset + 2).map((c) => ({ key: c.key, ...(params.include?.includes('status') ? { status: c.status } : {}), ...(params.include?.includes('config') ? { config: c.config } : {}) }));
			return Response.json({ id: 1, result: { components, cfg_rev: 30, offset, total: opts.dynamic.length } });
		}
		const result = method === 'Shelly.GetDeviceInfo' ? { id: 'shellypill-1', name: null, gen: 3 } : method === 'Shelly.GetStatus' ? status : method === 'Shelly.GetConfig' ? { 'temperature:100': { id: 100, name: 'Tank probe' } } : null;
		return result ? Response.json({ id: 1, result }) : Response.json({ id: 1, error: { code: 404, message: 'No handler' } }, { status: 404 });
	}) as typeof fetch;
	return { fetcher, calls };
}
const SHELLY_GENERAL = "Waterline couldn't read a Shelly device at http://pill. Check the address, and its password if it has one.";

describe('a Shelly with sensors on it', () => {
	it("lists the temperature and humidity sensors in its status, named as in the Shelly app", () => {
		expect(shellySensors({ sys: {}, 'switch:0': { temperature: { tC: 40 } }, 'temperature:100': { tC: 25.4 }, 'temperature:101': { tC: null }, 'humidity:100': { rh: 48.5 } }, { 'temperature:100': { name: ' Tank probe ' } })).toEqual([
			{ objectId: 'temperature_100', name: 'Tank probe', value: 25.4, unit: '°C', state: '25.4 °C' },
			{ objectId: 'temperature_101', name: 'Temperature 101', value: null, unit: '°C', state: 'NA' },
			{ objectId: 'humidity_100', name: 'Humidity', value: 48.5, unit: '%', state: '48.5 %' }
		]);
		expect(shellySensors({ 'temperature:100': { tC: 24 } })[0].name).toBe('Temperature');
		expect(shellySensors({ 'temperature:x': { tC: 24 }, 'temperature:100': 'nope' })).toEqual([]);
	});

	it('is found at an address as a Shelly, and an ESPHome device as itself', async () => {
		const found = await discoverDevice('http://pill', null, shelly().fetcher, 200);
		expect(found).toMatchObject({ kind: 'shelly', title: 'shellypill-1' });
		expect(found.sensors.map((s) => [s.objectId, s.name, s.value])).toEqual([
			['temperature_100', 'Tank probe', 25.4],
			['temperature_101', 'Temperature 101', null],
			['humidity_100', 'Humidity', 48.5]
		]);
		const temp100 = found.sensors[0];
		expect(guessParameter(temp100, [{ key: 'temp', name: 'Temperature' }])).toBe('temp');
		expect(guessParameter(found.sensors[2], [{ key: 'temp', name: 'Temperature' }])).toBeNull();
		expect(await discoverDevice('http://probe', null, device().fetcher, 200)).toMatchObject({ kind: 'esphome', title: 'Apollo TEMP-1 20f0ac' });
	});

	it('signs in with its password, and says so to anyone when it is missing or wrong', async () => {
		const locked = shelly({ password: 'pill-pass' });
		expect(await discoverDevice('http://pill', { username: '', password: 'pill-pass' }, locked.fetcher, 200)).toMatchObject({ kind: 'shelly' });
		await expect(discoverDevice('http://pill', null, locked.fetcher, 200, false)).rejects.toThrow('The device asks for its password');
		await expect(discoverDevice('http://pill', { username: '', password: 'nope' }, locked.fetcher, 200, false)).rejects.toThrow("The device's password isn't right");
	});

	it('tells an admin why nothing was found, and everyone else one thing', async () => {
		await expect(discoverDevice('http://pill', null, shelly({ down: true }).fetcher, 200)).rejects.toThrow('Nothing is listening at http://pill.');
		await expect(discoverDevice('http://pill', null, device({ status: 404 }).fetcher, 200)).rejects.toThrow(/or a Shelly \(Gen2 or later\)\?/);
		await expect(discoverDevice('http://pill', null, shelly({ down: true }).fetcher, 200, false)).rejects.toThrow(
			"Waterline couldn't read an ESPHome or Shelly device at http://pill. Check the address, that its web server is on, and its username and password if it has them."
		);
	});

	it("finds and reads a Pill's probes, which its status leaves out", async () => {
		// as a Pill set to Temperature (5x DS18B20) answers: nothing of the probe in Shelly.GetStatus, "temperature:200" in Shelly.GetComponents
		const status = { ble: {}, bthome: {}, pill: {}, sys: { uptime: 2218 }, wifi: { sta_ip: '192.168.1.170' } };
		const dynamic = [
			{ key: 'bthomedevice:200', status: { id: 200 }, config: { id: 200, name: null } },
			{ key: 'temperature:200', status: { id: 200, tC: 23.2, tF: 73.8 }, config: { id: 200, name: null } },
			{ key: 'temperature:201', status: { id: 201, tC: 24.5, tF: 76.1 }, config: { id: 201, name: 'Sump' } }
		];
		const pill = shelly({ status, dynamic });
		const found = await discoverDevice('http://pill', null, pill.fetcher, 200);
		expect(found.sensors).toEqual([
			{ objectId: 'temperature_200', name: 'Temperature 200', value: 23.2, unit: '°C', state: '23.2 °C' },
			{ objectId: 'temperature_201', name: 'Sump', value: 24.5, unit: '°C', state: '24.5 °C' }
		]);
		// older firmware has no Shelly.GetComponents: what the status lists is still found
		expect((await discoverDevice('http://pill', null, shelly().fetcher, 200)).sensors).toHaveLength(3);

		const row = createDevicePoll(user.id, { tankId: tank.id, name: 'Pill 200', url: 'http://pill', kind: 'shelly', sensors: [{ objectId: 'temperature_201', name: 'Sump', parameter: 'temp', unit: '°C' }], auth: null });
		pill.calls.length = 0;
		expect(await pollDevice(row.id, pill.fetcher, Date.parse('2026-11-29T18:00:00Z'))).toEqual({ ok: true, stored: 1, error: null });
		expect(pill.calls).toEqual(['Shelly.GetStatus', 'Shelly.GetComponents', 'Shelly.GetComponents']);
		expect(latestSamples(tank.id).get(temp.id)).toMatchObject({ value: 24.5, source: 'Pill 200' });
		// the probe unplugged and taken off the Pill
		expect(await pollDevice(row.id, shelly({ status, dynamic: dynamic.slice(0, 2) }).fetcher, Date.parse('2026-11-29T18:05:00Z'))).toMatchObject({ ok: false, error: 'The device has no sensor "Sump" any more.' });
		removeDevicePoll(user.id, row.id);
	});

	it('stores what its mapped sensors report from one answer, and skips a probe with no value', async () => {
		const sensors = [
			{ objectId: 'temperature_100', name: 'Tank probe', parameter: 'temp', unit: '°C' },
			{ objectId: 'temperature_101', name: 'Temperature 101', parameter: 'temp', unit: '°C' }
		];
		const row = createDevicePoll(user.id, { tankId: tank.id, name: 'Pill', url: 'http://pill', kind: 'shelly', sensors, auth: { username: 'admin', password: 'pill-pass' } });
		expect(row.kind).toBe('shelly');
		const d = shelly({ password: 'pill-pass' });
		const t0 = Date.parse('2026-11-29T20:00:00Z');
		expect(await pollDevice(row.id, d.fetcher, t0)).toEqual({ ok: true, stored: 1, error: null });
		expect(d.calls).toEqual(['Shelly.GetStatus']);
		expect(latestSamples(tank.id).get(temp.id)).toMatchObject({ value: 25.4, source: 'Pill', at: '2026-11-29T20:00:00.000Z' });

		// the probe is taken off the device: said, and the last good time stays
		const bare = shelly({ password: 'pill-pass', status: { sys: {}, 'temperature:101': { tC: null } } });
		expect(await pollDevice(row.id, bare.fetcher, t0 + 300_000)).toEqual({ ok: false, stored: 0, error: 'The device has no sensor "Tank probe" any more.' });
		expect(listDevicePolls(user.id)[0]).toMatchObject({ lastOkAt: '2026-11-29T20:00:00.000Z' });
		// the wrong password is said plainly; an admin is told when it can't be reached
		expect(await pollDevice(row.id, shelly({ password: 'changed' }).fetcher, t0 + 600_000)).toMatchObject({ ok: false, error: "The device's password isn't right" });
		expect(await pollDevice(row.id, shelly({ down: true }).fetcher, t0 + 900_000)).toMatchObject({ ok: false, error: "The device couldn't be reached" });
		removeDevicePoll(user.id, row.id);

		// someone who isn't an admin gets the general words
		const theirs = createDevicePoll(keeper.id, { tankId: bowl.id, name: 'Pill', url: 'http://pill', kind: 'shelly', sensors, auth: null });
		expect(await pollDevice(theirs.id, shelly({ down: true }).fetcher)).toMatchObject({ ok: false, error: SHELLY_GENERAL });
		removeDevicePoll(keeper.id, theirs.id);
	});
});
