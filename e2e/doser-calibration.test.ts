import { expect, test } from './test';
import { newKeeperWithTank, open } from './helpers';

// #371: a doser's pump calibrated from a timed run, so a dose's amount and its
// run time are one thing; the dose logged before can be recalculated, after a preview.
test("a doser's pump is calibrated, and its doses follow the rate", async ({ page, request }, info) => {
	await newKeeperWithTank(page, `calibrate-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	const base = `/tanks/${tankId}`;

	// A doser as before: 0.5 mL typed beside a run of 60 s
	await open(page, `${base}/equipment/new`);
	await page.locator('label', { hasText: /^Doser$/ }).click();
	await page.getByLabel('Brand').fill('Kamoer');
	await page.getByLabel('Model').fill('X1');
	await page.getByLabel('Product', { exact: true }).fill('Thrive+');
	await page.getByLabel('Amount', { exact: true }).fill('0.5');
	await page.locator('#dose-0-at').fill('00:05');
	await page.getByLabel('Runs for').fill('60');
	await page.getByRole('button', { name: 'Save' }).last().click();
	await expect(page.getByRole('status')).toContainText('✓ Kamoer X1 added');
	await expect(page.getByText('Thrive+ 0.5 mL at 00:05 every day · runs 60 s')).toBeVisible();

	// The scheduler, two days on: the amount typed is what's logged
	const at = new Date();
	const day = (n: number) => new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate() + n, 12)).toISOString();
	expect((await request.post(`/dev/tick?tank=${tankId}&now=${encodeURIComponent(day(2))}`)).ok()).toBe(true);
	await open(page, `/history?tank=${tankId}`);
	await expect(page.getByRole('link', { name: /Dosed Thrive\+ · 0\.5 mL/ }).first()).toBeVisible();

	// Not calibrated: the card says so, and leads to the page
	await open(page, `${base}/equipment`);
	await page.getByRole('link', { name: '▲ Not calibrated · Calibrate ›' }).click();
	await expect(page).toHaveURL(/\/calibrate$/);
	await expect(page.getByText('▲ Not calibrated')).toBeVisible();
	// a run that can't be a rate is turned down
	await page.getByLabel('Measured').fill('0');
	await page.getByRole('button', { name: 'Save calibration' }).click();
	await expect(page.getByText('✕ Enter how much you measured, in mL.')).toBeVisible();
	// 60 s and 2.2 mL: 2.2 mL/min
	await page.getByLabel('Ran for').fill('60');
	await page.getByLabel('Measured').fill('2.2');
	await expect(page.getByText("That's 2.2 mL/min")).toBeVisible();
	await page.getByRole('button', { name: 'Save calibration' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Calibrated · 2.2 mL/min');
	// the run it was set to is what the pump did: 2.2 mL, not 0.5
	await expect(page.getByText('2.2 mL · runs 1 min')).toBeVisible();

	// the same measurement again changes nothing, and History gets no second line
	await page.getByLabel('Measured').fill('2.2');
	await page.getByRole('button', { name: 'Save calibration' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Still 2.2 mL/min · nothing changed');

	// The dose logged before stays as it was, until it's recalculated: a preview first
	await expect(page.getByRole('heading', { name: 'Recalculate past doses' })).toBeVisible();
	// with the days it offers (since it was installed, to today): the dose two days on isn't among them
	await page.getByRole('button', { name: 'Preview' }).click();
	await expect(page.getByRole('heading', { name: 'Preview · 0 of 0 would change' })).toBeVisible();
	await expect(page.getByText('This doser logged no doses in those days.')).toBeVisible();
	await open(page, `${base}/equipment/${page.url().split('/equipment/')[1].split('/')[0]}/calibrate?from=${day(-1).slice(0, 10)}&to=${day(3).slice(0, 10)}`);
	await expect(page.getByRole('heading', { name: 'Preview · 1 of 1 would change' })).toBeVisible();
	// the Preview button keeps the days picked and shows the same
	await page.getByRole('button', { name: 'Preview' }).click();
	await expect(page).toHaveURL(/from=\d{4}-\d\d-\d\d&to=\d{4}-\d\d-\d\d/);
	await expect(page.getByRole('heading', { name: 'Preview · 1 of 1 would change' })).toBeVisible();
	await expect(page.getByText('0.5 mL → 2.2 mL · ran 1 min · from its settings then')).toBeVisible();
	await open(page, `/history?tank=${tankId}`);
	await expect(page.getByRole('link', { name: /Dosed Thrive\+ · 0\.5 mL/ }).first()).toBeVisible();
	await page.goBack();
	await page.getByRole('button', { name: 'Recalculate 1 dose' }).click();
	await expect(page.getByRole('status')).toContainText('✓ 1 dose recalculated at 2.2 mL/min');

	// History: the calibration, the recalculation, and the dose at what the pump delivered
	await open(page, `/history?tank=${tankId}`);
	await expect(page.getByText('Calibrated Kamoer X1 · 2.2 mL/min')).toHaveCount(1);
	await expect(page.getByText('Recalculated 1 dose of Kamoer X1 at 2.2 mL/min').first()).toBeVisible();
	const dose = page.getByRole('link', { name: /Dosed Thrive\+ · 2\.2 mL · ran 1 min/ }).first();
	await expect(dose).toBeVisible();
	await dose.click();
	await expect(page.getByText('was 0.5 mL')).toBeVisible();

	// The doser's page: the rate, and the amount and the run time follow each other
	await open(page, `${base}/equipment`);
	await expect(page.getByText(/^Pump 2\.2 mL\/min · calibrated /)).toBeVisible();
	await page.locator('a[href*="/equipment/"]').filter({ hasText: 'Kamoer X1' }).first().click();
	await expect(page).toHaveURL(/\/equipment\/[^/]+$/);
	await expect(page.getByText('Calibrated at 2.2 mL/min')).toBeVisible();
	const amount = page.getByLabel('Amount', { exact: true });
	const runs = page.getByLabel('Runs for');
	await expect(amount).toHaveValue('2.2');
	await expect(runs).toHaveValue('60');
	await runs.fill('30');
	await expect(amount).toHaveValue('1.1');
	await amount.fill('0.5');
	await expect(runs).toHaveValue('14');
	await expect(page.getByText('A run is whole seconds: 14 s delivers 0.51 mL.')).toBeVisible();
	await amount.blur();
	await expect(amount).toHaveValue('0.51');
	await page.getByRole('button', { name: 'Save' }).last().click();
	await expect(page.getByRole('status')).toContainText('✓ Equipment saved');
	await expect(page.getByText('Thrive+ 0.51 mL at 00:05 every day · runs 14 s')).toBeVisible();

	// From here a dose is logged as its run at the rate
	expect((await request.post(`/dev/tick?tank=${tankId}&now=${encodeURIComponent(day(4))}`)).ok()).toBe(true);
	await open(page, `/history?tank=${tankId}`);
	await expect(page.getByRole('link', { name: /Dosed Thrive\+ · 0\.51 mL · ran 14 s/ }).first()).toBeVisible();
});
