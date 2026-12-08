import { expect, test } from './test';
import { open } from './helpers';

// #396: gal or L on the first tank's form, temperature chosen apart from
// volume, and a calendar's month and year picked rather than stepped to
test('the first tank in litres, °F kept, and a date years back in two picks', async ({ page }, info) => {
	const email = `units-${info.project.name}-${Date.now()}@example.com`;
	await open(page, '/signin');
	await page.getByPlaceholder('Email').fill(email);
	await page.getByRole('button', { name: /Sign in with Google/ }).click();
	await page.getByRole('button', { name: 'Continue to first tank' }).click();
	await page.getByLabel('Tank name').fill('Cube 60');
	await page.locator('label', { hasText: 'Freshwater' }).click();
	await page.getByLabel('Volume', { exact: true }).fill('60');
	await page.getByLabel('Volume unit').selectOption('L');
	await page.getByRole('button', { name: 'Create tank' }).click();
	await expect(page.getByRole('heading', { name: 'No readings yet' })).toBeVisible();
	const tankId = new URL(page.url()).searchParams.get('tank')!;

	// the tank is 60 L, the account's volumes are litres now, and temperature stays °F
	await open(page, `/tanks/${tankId}/settings`);
	await expect(page.locator('#nominalVolume')).toHaveValue('60');
	await open(page, '/settings#units');
	await expect(page.locator('#unitSystem')).toHaveValue('metric');
	await expect(page.locator('#tempUnit')).toHaveValue('f');

	// °C with litres: the water test reads temperature in °C
	await page.locator('#tempUnit').selectOption('c');
	await expect(page.getByRole('status')).toContainText('Settings saved');
	await open(page, `/entries/test/new?tank=${tankId}`);
	await expect(page.getByText('°C', { exact: true }).first()).toBeVisible();

	// the calendar: a month and year three years back, then the day
	await open(page, `/tanks/${tankId}/settings`);
	const start = page.locator('input[type=hidden][name="startDate"] + button');
	await start.click();
	const sheet = page.getByRole('dialog');
	const year = String(new Date().getUTCFullYear() - 3);
	await sheet.getByRole('combobox', { name: 'Year', exact: true }).selectOption(year);
	await sheet.getByRole('combobox', { name: 'Month', exact: true }).selectOption({ label: 'March' });
	await expect(sheet.getByRole('group', { name: `March ${year}` })).toBeVisible();
	await sheet.getByRole('button', { name: new RegExp(`^\\w+, March 14, ${year}$`) }).click();
	await expect(page.locator('input[type=hidden][name="startDate"]')).toHaveValue(`${year}-03-14`);
});
