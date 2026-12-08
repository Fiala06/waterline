import { expect, test } from './test';
import { newKeeperWithTank, open } from './helpers';

// #19: a sensor token posts readings, which stay apart from tests and show as Live.
test('sensor readings over the API', async ({ page }, info) => {
	await newKeeperWithTank(page, `sensor-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;

	// a hand-logged test, so the chart has a line of its own
	await open(page, `/entries/test/new?tank=${tankId}`);
	await page.getByLabel('Temperature', { exact: true }).fill('78');
	await page.getByRole('button', { name: 'Save 1 reading' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Saved 1 reading');

	// a sensor token
	await open(page, '/settings/sensors');
	await expect(page.getByText('No sensor connected')).toBeVisible();
	await page.getByLabel('Device', { exact: true }).fill('ESPHome');
	await page.getByRole('button', { name: 'Create sensor token' }).click();
	await expect(page.getByText("Copy it now: it's shown only this once.")).toBeVisible();
	const token = (await page.locator('#made-token').textContent())!.trim();
	expect(token).toMatch(/^wls_[\w-]{40,}$/);
	// the examples carry this token's tank
	await expect(page.locator('#how-curl')).toContainText(tankId);

	// it may add readings, in °F too, and nothing else
	const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
	const one = await page.request.post(`/api/v1/tanks/${tankId}/readings`, { headers, data: { parameter: 'temp', value: 77, unit: '°F' } });
	expect(one.status()).toBe(200);
	expect((await one.json()).results[0]).toMatchObject({ ok: true, stored: true, parameter: 'temp' });
	const again = await page.request.post(`/api/v1/tanks/${tankId}/readings`, { headers, data: { readings: [{ parameter: 'temp', value: 25.2, unit: '°C' }, { parameter: 'salinity', value: 1.025 }] } });
	expect(again.status()).toBe(207);
	const r = (await again.json()).results;
	expect(r[0]).toMatchObject({ ok: true, stored: false }); // within a minute of the last one
	expect(r[1].ok).toBe(false);
	expect((await page.request.get('/api/v1/tanks', { headers: { authorization: `Bearer ${token}` } })).status()).toBe(401);
	expect((await page.request.post(`/api/v1/tanks/${tankId}/readings`, { headers: { 'content-type': 'application/json' }, data: { parameter: 'temp', value: 1 } })).status()).toBe(401);

	// Live on the tank and on Charts; the hand-logged test is still the reading
	await open(page, `/?tank=${tankId}`);
	await expect(page.getByText(/● Live 77 °F/).first()).toBeVisible();
	await open(page, `/charts?tank=${tankId}`);
	await expect(page.locator('.stat.live')).toContainText('● Live');
	await expect(page.locator('.stat.live')).toContainText('77 °F');
	await expect(page.locator('.stat.live')).toContainText('ESPHome');
	await expect(page.locator('.stat').filter({ hasText: 'Latest' })).toContainText('78');

	// the sensor as the reading of record (Parameters & targets): its 77 is the reading now, not the test's 78
	await open(page, `/tanks/${tankId}/targets`);
	const record = page.getByRole('checkbox', { name: /The sensor's reading is the reading/ });
	await expect(record).not.toBeChecked();
	await record.check();
	await page.getByRole('button', { name: 'Save targets' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Targets saved');
	await open(page, `/?tank=${tankId}`);
	await expect(page.getByRole('link', { name: /^Temp 77 ?°F ● Live · / })).toBeVisible();
	await expect(page.getByText(/● Live 77 °F/)).toHaveCount(0);
	// Charts keeps the tests' own Latest beside Live
	await open(page, `/charts?tank=${tankId}`);
	await expect(page.locator('.stat').filter({ hasText: 'Latest' })).toContainText('78');
	await expect(page.locator('.stat.live')).toContainText('77 °F');

	// Settings shows what came in; Revoke cuts it off
	await open(page, '/settings/sensors');
	await expect(page.getByText(/Riverbed 40 · 1 reading/)).toBeVisible();

	// A second hand-logged test, so the chart draws: the sensor's one reading is a dot on it, not yet a line
	const earlier = new Date(Date.now() - 5 * 86_400_000).toISOString().slice(0, 10);
	await open(page, `/entries/test/new?tank=${tankId}&date=${earlier}&time=18:00`);
	await page.getByLabel('Temperature', { exact: true }).fill('77');
	await page.getByRole('button', { name: 'Save 1 reading' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Saved 1 reading');
	await open(page, `/charts?tank=${tankId}`);
	await expect(page.locator('.chart-card svg rect.sensor-dot')).toHaveCount(1);
	await expect(page.locator('.chart-card svg polyline.sensor')).toHaveCount(0);
	await expect(page.locator('.legend')).toContainText('Sensor');

	// On the public page, the sensor's readings are the thin line under the tests (readings on)
	const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
	const more = await page.request.post(`/api/v1/tanks/${tankId}/readings`, { headers, data: { readings: [{ parameter: 'temp', value: 25.4, unit: '°C', at: hoursAgo(3) }, { parameter: 'temp', value: 25.6, unit: '°C', at: hoursAgo(2) }] } });
	expect(more.status()).toBe(200);
	const slug = `sensor-${info.project.name}-${Date.now().toString(36)}`;
	await open(page, `/tanks/${tankId}/public`);
	await page.getByLabel('Share this tank').check({ force: true });
	await page.getByLabel('URL').fill(slug);
	await page.getByRole('button', { name: 'Save' }).first().click();
	await expect(page.getByText('✓ Public page saved')).toBeVisible();
	await page.goto(`/t/${slug}`);
	const trends = page.locator('section#trends');
	await expect(trends.locator('svg polyline.sensor')).toHaveCount(1);
	await expect(trends.locator('.legend')).toContainText('Sensor');
	// its reading says Live, with when; the header's time stays the latest test's
	await expect(page.locator('#summary .tile').filter({ hasText: 'Temp' })).toContainText(/● Live · \d{1,2}:\d{2} [AP]M/);
	await expect(page.locator('.by')).toContainText(/Last water test today, \d{1,2}:\d{2} [AP]M/);

	await open(page, '/settings/sensors');
	await page.getByRole('button', { name: 'Revoke ESPHome' }).click();
	await page.getByRole('button', { name: 'Revoke', exact: true }).last().click();
	await expect(page.getByRole('status')).toContainText("ESPHome can't send readings any more");
	expect((await page.request.post(`/api/v1/tanks/${tankId}/readings`, { headers, data: { parameter: 'temp', value: 25 } })).status()).toBe(401);
});

// #130: a parameter only a probe reports still gets its chart; before, Charts
// waited for two hand-logged tests however many samples there were.
test('a sensor charts without a hand-logged test', async ({ page }, info) => {
	await newKeeperWithTank(page, `probe-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;

	await open(page, `/charts?tank=${tankId}`);
	await expect(page.getByText('Charts appear after your second test.')).toBeVisible();

	await open(page, '/settings/sensors');
	await page.getByLabel('Device', { exact: true }).fill('Probe');
	await page.getByRole('button', { name: 'Create sensor token' }).click();
	const token = (await page.locator('#made-token').textContent())!.trim();
	const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
	// a day of hourly samples, 20 days back: inside the 30-day range, outside 2 weeks
	const at = (h: number) => new Date(Date.now() - 20 * 86_400_000 + h * 3_600_000).toISOString();
	const day = await page.request.post(`/api/v1/tanks/${tankId}/readings`, {
		headers,
		data: { readings: Array.from({ length: 24 }, (_, i) => ({ parameter: 'temp', value: 25 + (i % 4) / 10, unit: '°C', at: at(i) })) }
	});
	expect(day.status()).toBe(200);

	// the sensor's line, its legend and the Live value, with no test stats to go with them
	await open(page, `/charts?tank=${tankId}`);
	const chart = page.locator('.chart-card');
	await expect(chart.locator('svg polyline.sensor')).toHaveCount(1);
	await expect(chart.locator('svg polyline.trace')).toHaveAttribute('points', '');
	await expect(page.locator('.legend')).toContainText('Sensor');
	// #369: hovering the sensor's line reads it out
	const box = (await chart.locator('svg polyline.sensor').boundingBox())!;
	await chart.locator('.plot').hover({ position: { x: box.x + box.width / 2 - (await chart.locator('.plot').boundingBox())!.x, y: 40 } });
	const readout = chart.locator('.readout');
	await expect(readout).toContainText('Sensor');
	await expect(readout).toContainText(/\d °F/);
	await expect(readout.locator('.r-link')).toHaveCount(0);
	await page.mouse.move(0, 0);
	await expect(readout).toHaveCount(0);
	await expect(page.locator('.stat.live')).toContainText('Probe');
	// twenty days of silence: Last, not Live
	await expect(page.locator('.stat.live')).toContainText('○ Last');
	await expect(page.locator('.stat').filter({ hasText: 'Latest' })).toHaveCount(0);
	await expect(page.getByText('Charts appear after your second test.')).toHaveCount(0);

	// #370: and on the all-parameters chart, in temperature's colour, read out on hover
	await open(page, `/charts?tank=${tankId}&p=all`);
	const all = page.locator('.chart-card');
	await expect(all.locator('svg polyline.sensor')).toHaveCount(1);
	const line = (await all.locator('svg polyline.sensor').boundingBox())!;
	const plot = (await all.locator('.plot').boundingBox())!;
	await all.locator('.plot').hover({ position: { x: line.x + line.width / 2 - plot.x, y: 40 } });
	const allReadout = all.locator('.readout');
	await expect(allReadout).toContainText('Sensor');
	await expect(allReadout).toContainText(/Temp\w*\s*\d+ °F/);
	await expect(allReadout.locator('.r-link')).toHaveCount(0);

	// the dashboard's trend draws from the sensor too
	await open(page, `/?tank=${tankId}`);
	await expect(page.locator('svg polyline.sensor')).toHaveCount(1);
	await expect(page.locator('.legend')).toContainText('Sensor');
	await expect(page.getByText('Charts appear after your second test.')).toHaveCount(0);

	// samples outside the range are the range's doing, not a missing test
	await open(page, `/charts?tank=${tankId}&r=2w`);
	await expect(page.getByText('Fewer than 2 readings in this range')).toBeVisible();
});

// The examples carry the tank a token writes to, not the first tank in the
// list, which sent readings to the wrong tank when the token was for another.
test('the examples are for the tank the token writes to', async ({ page }, info) => {
	await newKeeperWithTank(page, `example-${info.project.name}`);
	const first = new URL(page.url()).searchParams.get('tank')!;
	await open(page, '/tanks/new');
	await page.getByLabel('Tank name').fill('Shrimp 10');
	await page.locator('label', { hasText: 'Freshwater' }).click();
	await page.getByLabel('Volume', { exact: true }).fill('10');
	await page.getByRole('button', { name: 'Create tank' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Tank created');
	const second = new URL(page.url()).searchParams.get('tank')!;

	// no token yet: the first tank, and a chip per tank to switch
	await open(page, '/settings/sensors');
	const how = page.locator('.how');
	await expect(page.locator('#how-curl')).toContainText(first);
	await expect(how.getByRole('link', { name: 'Riverbed 40' })).toHaveAttribute('aria-current', 'true');

	// a token for the second tank alone: the examples follow it, now and on a later visit
	await page.getByLabel('Device', { exact: true }).fill('Apex');
	await page.getByRole('checkbox', { name: 'Riverbed 40' }).uncheck({ force: true });
	await page.getByRole('checkbox', { name: 'Shrimp 10' }).check({ force: true });
	await page.getByRole('button', { name: 'Create sensor token' }).click();
	await expect(page.getByText("Copy it now: it's shown only this once.")).toBeVisible();
	await expect(page.locator('#how-curl')).toContainText(second);
	await open(page, '/settings/sensors');
	await expect(page.locator('#how-curl')).toContainText(second);
	await expect(page.locator('#how-ha')).toContainText(second);
	await expect(how.getByRole('link', { name: 'Shrimp 10' })).toHaveAttribute('aria-current', 'true');

	// switching the chip switches every example
	await how.getByRole('link', { name: 'Riverbed 40' }).click();
	await expect(page.locator('#how-curl')).toContainText(first);
	await expect(page.locator('#how-ha')).toContainText(first);
	await expect(page.locator('#how-esp')).toContainText(first);
	await expect(page.locator('#how-curl')).not.toContainText(second);
});

// A device read straight from its own web page: an ESPHome web server (the
// stand-in at /dev/esphome, shaped like an Apollo probe), found, mapped to a
// parameter, read on the spot and then every 5 minutes, with no token.
test('a device is read from its own web page', async ({ page }, info) => {
	await newKeeperWithTank(page, `device-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	// a hand-logged test, so the tank lists its temperature, where Live shows
	await open(page, `/entries/test/new?tank=${tankId}`);
	await page.getByLabel('Temperature', { exact: true }).fill('78');
	await page.getByRole('button', { name: 'Save 1 reading' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Saved 1 reading');
	await open(page, '/settings/sensors');
	await expect(page.getByText('No device is read directly yet.')).toBeVisible();

	// nothing there: someone who isn't the admin is told the same thing whatever went wrong (#212)
	await page.getByLabel('Device address').fill('http://localhost:65530/');
	await page.getByRole('button', { name: 'Find sensors' }).click();
	const general = (url: string) => `✕ Waterline couldn't read an ESPHome or Shelly device at ${url}. Check the address, that its web server is on, and its username and password if it has them.`;
	await expect(page.getByText(general('http://localhost:65530'))).toBeVisible();
	// something answers there, but it's no device: the same words
	const notADevice = `${new URL(page.url()).origin}/signin`;
	await page.getByLabel('Device address').fill(notADevice);
	await page.getByRole('button', { name: 'Find sensors' }).click();
	await expect(page.getByText(general(notADevice))).toBeVisible();

	// the probe: its sensors, the one in the water ticked and read as the temperature
	await page.getByLabel('Device address').fill(`${new URL(page.url()).origin}/dev/esphome`);
	await page.getByRole('button', { name: 'Find sensors' }).click();
	await expect(page.getByRole('heading', { name: '✓ Found Apollo TEMP-1 20f0ac · 4 sensors' })).toBeVisible();
	await expect(page.getByRole('checkbox', { name: 'Temperature Probe 23.6 °C' })).toBeChecked();
	await expect(page.getByLabel('Parameter for Temperature Probe')).toHaveValue('temp');
	await expect(page.getByRole('checkbox', { name: 'Board Temperature 34.91 °C' })).not.toBeChecked();
	await expect(page.getByRole('checkbox', { name: 'Food Probe NA' })).not.toBeChecked();
	await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Apollo TEMP-1 20f0ac');

	// nothing ticked is a slip, and the list stays
	await page.getByRole('checkbox', { name: 'Temperature Probe 23.6 °C' }).uncheck({ force: true });
	await page.getByRole('button', { name: 'Start reading' }).click();
	await expect(page.getByText('✕ Tick at least one sensor.')).toBeVisible();
	await page.getByRole('checkbox', { name: 'Temperature Probe 23.6 °C' }).check({ force: true });
	await page.getByRole('button', { name: 'Start reading' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Apollo TEMP-1 20f0ac added · 1 reading in');
	await expect(page.getByText('Reads Temperature Probe → Temperature into Riverbed 40')).toBeVisible();
	await expect(page.getByText(/✓ OK · read/)).toBeVisible();
	await expect(page.getByText(/Riverbed 40 · 1 reading/)).toBeVisible();

	// Live on the tank, in the keeper's units
	await open(page, `/?tank=${tankId}`);
	await expect(page.getByText(/● Live 74 °F/).first()).toBeVisible();

	// read again by hand: within the minute, nothing new to store; then stop
	await open(page, '/settings/sensors');
	await page.getByRole('button', { name: 'Read now Apollo TEMP-1 20f0ac' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Apollo TEMP-1 20f0ac read · 0 readings in');
	await page.getByRole('button', { name: 'Remove Apollo TEMP-1 20f0ac' }).click();
	await page.getByRole('button', { name: 'Remove', exact: true }).last().click();
	await expect(page.getByRole('status')).toContainText("Apollo TEMP-1 20f0ac isn't read any more");
	await expect(page.getByText('No device is read directly yet.')).toBeVisible();
});

// The same probe on ESPHome 2026.8 or later (the stand-in at /dev/esphome/named):
// a sensor's id is its name as configured, spaces and accents included, behind
// its sub-device's name when it's on one, and it's read at that name.
test('a device that names its sensors is read by name', async ({ page }, info) => {
	await newKeeperWithTank(page, `named-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	await open(page, `/entries/test/new?tank=${tankId}`);
	await page.getByLabel('Temperature', { exact: true }).fill('78');
	await page.getByRole('button', { name: 'Save 1 reading' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Saved 1 reading');

	await open(page, '/settings/sensors');
	await page.getByLabel('Device address').fill(`${new URL(page.url()).origin}/dev/esphome/named`);
	await page.getByRole('button', { name: 'Find sensors' }).click();
	await expect(page.getByRole('heading', { name: '✓ Found Apollo TEMP-1 20f0ac · 5 sensors' })).toBeVisible();
	const probe = page.getByRole('checkbox', { name: 'Temperature Probe 23.6 °C' });
	const sump = page.getByRole('checkbox', { name: 'Température du bac 25 °C' });
	await expect(probe).toBeChecked();
	await expect(sump).toBeChecked();
	await expect(page.getByLabel('Parameter for Température du bac')).toHaveValue('temp');
	await expect(page.getByRole('checkbox', { name: 'Board Humidity 29.23 %' })).not.toBeChecked();

	// nothing ticked: the list comes back as it was, names and all
	await probe.uncheck({ force: true });
	await sump.uncheck({ force: true });
	await page.getByRole('button', { name: 'Start reading' }).click();
	await expect(page.getByText('✕ Tick at least one sensor.')).toBeVisible();
	await expect(page.getByRole('heading', { name: '✓ Found Apollo TEMP-1 20f0ac · 5 sensors' })).toBeVisible();
	await expect(page.getByLabel('Parameter for Température du bac')).toHaveValue('temp');

	// the sub-device's sensor alone: read at /sensor/Sump/Temp%C3%A9rature%20du%20bac
	await sump.check({ force: true });
	await page.getByRole('button', { name: 'Start reading' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Apollo TEMP-1 20f0ac added · 1 reading in');
	await expect(page.getByText('Reads Température du bac → Temperature into Riverbed 40')).toBeVisible();
	await expect(page.getByText(/✓ OK · read/)).toBeVisible();
	await open(page, `/?tank=${tankId}`);
	await expect(page.getByText(/● Live 77 °F/).first()).toBeVisible();

	await open(page, '/settings/sensors');
	await page.getByRole('button', { name: 'Read now Apollo TEMP-1 20f0ac' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Apollo TEMP-1 20f0ac read · 0 readings in');
});

// A Shelly (Gen2 or later) with a temperature probe on it isn't ESPHome: the
// same form finds it through its own API (the stand-in at /dev/shelly/probe-…).
test('a Shelly with a temperature probe is read like any other device', async ({ page }, info) => {
	await newKeeperWithTank(page, `shelly-probe-${info.project.name}`);
	await open(page, '/settings/sensors');
	const origin = new URL(page.url()).origin;
	const name = `shellyplugusg4-probe-${info.project.name}`;

	// a plain plug answers as a Shelly, but has nothing to read
	await page.getByLabel('Device address').fill(`${origin}/dev/shelly/bare-${info.project.name}`);
	await page.getByRole('button', { name: 'Find sensors' }).click();
	await expect(page.getByText(`✕ shellyplugusg4-bare-${info.project.name} answered, but reports no sensors.`)).toBeVisible();

	// a Pill's probe isn't in its status, only among its components: found all the same
	await page.getByLabel('Device address').fill(`${origin}/dev/shelly/pill-${info.project.name}`);
	await page.getByRole('button', { name: 'Find sensors' }).click();
	await expect(page.getByRole('heading', { name: `✓ Found shellyplugusg4-pill-${info.project.name} · 1 sensor` })).toBeVisible();
	await expect(page.getByRole('checkbox', { name: 'Temperature 23.2 °C' })).toBeChecked();

	await page.getByLabel('Device address').fill(`${origin}/dev/shelly/probe-${info.project.name}`);
	await page.getByRole('button', { name: 'Find sensors' }).click();
	await expect(page.getByRole('heading', { name: `✓ Found ${name} · 3 sensors` })).toBeVisible();
	await expect(page.getByRole('checkbox', { name: 'Tank probe 25.4 °C' })).toBeChecked();
	await expect(page.getByLabel('Parameter for Tank probe')).toHaveValue('temp');
	await expect(page.getByRole('checkbox', { name: 'Temperature 101 NA' })).not.toBeChecked();
	await expect(page.getByRole('checkbox', { name: 'Humidity 48.5 %' })).not.toBeChecked();

	await page.getByLabel('Name', { exact: true }).fill('Betta probe');
	await page.getByRole('button', { name: 'Start reading' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Betta probe added · 1 reading in');
	await expect(page.getByText('Reads Tank probe → Temperature into Riverbed 40')).toBeVisible();
	await expect(page.getByText(/✓ OK · read/)).toBeVisible();
	await page.getByRole('button', { name: 'Read now Betta probe' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Betta probe read · 0 readings in');
});
