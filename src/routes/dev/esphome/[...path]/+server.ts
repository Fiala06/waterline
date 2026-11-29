import { error, json, text } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';

// DEVELOPMENT ONLY (AUTH_DEV_LOGIN=true): an ESPHome device's web server as
// Waterline reads it when a device is polled: the event stream that lists its
// sensors on connecting, and a sensor's value on request, for the end-to-end
// tests. Shaped like an Apollo TEMP-1: a probe in the water, the board's own
// temperature and humidity, and a second probe with nothing plugged in.
//
// /dev/esphome is firmware up to ESPHome 2026.8: a sensor's id is
// "sensor-<object id>", and it's asked for by that object id.
// /dev/esphome/named is firmware since: the id is "sensor/<name>" (or
// "sensor/<sub-device>/<name>"), a sensor is asked for by its name alone,
// URL-encoded, and a sub-device's only behind its sub-device's name. It has
// one more sensor, on a sub-device, with a name that needs encoding.
const TITLE = 'Apollo TEMP-1 20f0ac';
type Sensor = { id: string; name: string; device?: string; value: number; uom: string };
const SENSORS: Sensor[] = [
	{ id: 'temperature_probe', name: 'Temperature Probe', value: 23.6, uom: '°C' },
	{ id: 'board_temperature', name: 'Board Temperature', value: 34.91, uom: '°C' },
	{ id: 'board_humidity', name: 'Board Humidity', value: 29.23, uom: '%' },
	{ id: 'food_probe', name: 'Food Probe', value: NaN, uom: '°C' }
];
const NAMED: Sensor[] = [...SENSORS, { id: 'sump_temperature', name: 'Température du bac', device: 'Sump', value: 25, uom: '°C' }];

// ESPHome writes a sensor without a value as "NaN" with the state "NA"
const sensorJson = (s: Sensor, all: boolean, named: boolean) => ({
	id: named ? `sensor/${s.device ? `${s.device}/` : ''}${s.name}` : `sensor-${s.id}`,
	value: Number.isNaN(s.value) ? 'NaN' : s.value,
	state: Number.isNaN(s.value) ? 'NA' : `${s.value} ${s.uom}`,
	...(all ? { ...(named ? { domain: 'sensor' } : {}), name: s.name, ...(named && s.device ? { device: s.device } : {}), icon: '', entity_category: 0, uom: s.uom } : {})
});

export const GET: RequestHandler = ({ params, url }) => {
	if (env.AUTH_DEV_LOGIN !== 'true') error(404);
	// the path arrives decoded, as the device decodes it
	const named = params.path === 'named' || params.path.startsWith('named/');
	const path = named ? params.path.slice('named/'.length) : params.path;
	const sensors = named ? NAMED : SENSORS;
	if (path === 'events') {
		const lines = [`event: ping\ndata: ${JSON.stringify({ title: TITLE, comment: '', ota: true, log: true, lang: 'en' })}\n`];
		for (const s of sensors) lines.push(`event: state\ndata: ${JSON.stringify(sensorJson(s, true, named))}\n`);
		return text(lines.join('\n') + '\n', { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' } });
	}
	const [domain, ...rest] = path.split('/');
	if (domain === 'sensor') {
		const s = named
			? // by name, exactly; a sub-device's sensor only with its sub-device before it
				sensors.find((x) => (x.device ? rest.length === 2 && rest[0] === x.device && rest[1] === x.name : rest.length === 1 && rest[0] === x.name))
			: sensors.find((x) => rest.length === 1 && x.id === rest[0]);
		if (!s) error(404, 'Not found');
		return json(sensorJson(s, url.searchParams.get('detail') === 'all', named), { headers: { 'cache-control': 'no-store' } });
	}
	error(404, 'Not found');
};
