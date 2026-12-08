import { expect, test } from './test';
import { newKeeperWithTank, open, pickDate, tankTitle } from './helpers';

test('dashboard (refresh 1c): the hero, and nothing needing attention when all is in range', async ({ page }, info) => {
	await newKeeperWithTank(page, `dash-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;

	// the tank's name (to switch tanks on a phone), and what it is
	await expect(tankTitle(page, 'Riverbed 40')).toBeVisible();
	await expect(page.getByText('Planted · 40 gal').first()).toBeVisible();

	await open(page, `/entries/test/new?tank=${tankId}`);
	await page.getByLabel('pH', { exact: true }).fill('7.0');
	await page.getByRole('button', { name: 'Save 1 reading' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Saved 1 reading');
	await expect(page.getByRole('region', { name: 'Needs attention' })).toHaveCount(0);
	const inRange = page.getByRole('region', { name: 'Tank parameters' });
	await expect(inRange).toContainText('✓ All 1 in range');
	await expect(inRange.getByRole('link', { name: /pH\s*7/ })).toBeVisible();
});

test("What's new links to each feature, and a tank's page opens for the tank you're on", async ({ page }, info) => {
	await newKeeperWithTank(page, `links-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	await open(page, '/settings/changelog');
	// older releases are folded away: open them all
	for (const fold of await page.locator('summary').all()) await fold.click();
	const link = page.getByRole('link', { name: 'Settings › Calendar' }).first();
	await expect(link).toHaveAttribute('href', '/settings#calendar');
	// /tanks/current/… is that page of the current tank
	await page.getByRole('link', { name: 'Spending tab' }).first().click();
	await expect(page).toHaveURL(`/tanks/${tankId}/spending`);
	await expect(page.getByText('No spending logged yet')).toBeVisible();
});

test('the dashboard opens the tank settings, and a 2.5 gal tank says 2.5 gal', async ({ page }, info) => {
	await newKeeperWithTank(page, `dash-settings-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	// the Tank setup tab on a computer; More › Tank setup & targets on a phone
	if (info.project.name === 'phone') {
		await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'More' }).click();
		await page.getByRole('link', { name: 'Tank setup & targets' }).click();
	} else {
		await page.getByRole('navigation', { name: 'Tank sections' }).getByRole('link', { name: 'Tank setup' }).click();
	}
	await expect(page).toHaveURL(`/tanks/${tankId}/settings`);
	await page.getByRole('textbox', { name: 'Nominal volume' }).fill('2.5');
	await page.getByRole('button', { name: 'Save changes' }).first().click();
	await expect(page.getByRole('status')).toContainText('saved');
	await open(page, `/?tank=${tankId}`);
	await expect(page.getByText('Planted · 2.5 gal').first()).toBeVisible();
});

// A water change that's due by the days since the last one is listed once (#271): in Needs
// attention, whose button says it logs one; Due lists the tank's other tasks as Tasks does
test('the water change is listed once, in Needs attention, with Log water change', async ({ page }, info) => {
	await newKeeperWithTank(page, `due-wc-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;

	// a water change 8 days ago; the reminder (every 7 days) isn't due until next week
	const ymd = (d: Date) => d.toISOString().slice(0, 10);
	const today = new Date(new Date().toISOString().slice(0, 10) + 'T12:00:00Z');
	const back = new Date(today.getTime() - 8 * 86_400_000);
	await open(page, `/entries/event/new?tank=${tankId}&category=water_change`);
	await page.getByRole('button', { name: /^When/ }).click();
	const sheet = page.getByRole('dialog', { name: 'When?' });
	if (ymd(back).slice(0, 7) !== ymd(today).slice(0, 7)) await sheet.getByRole('button', { name: 'Previous month' }).click();
	await sheet
		.getByRole('button', { name: back.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }), exact: true })
		.click();
	await sheet.getByRole('button', { name: /^Use / }).click();
	await page.getByLabel('Amount', { exact: true }).fill('25');
	await page.getByRole('button', { name: 'Save water change' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Water change logged');
	// Needs attention shows once there's a reading
	await open(page, `/entries/test/new?tank=${tankId}`);
	await page.getByLabel('pH', { exact: true }).fill('7.0');
	await page.getByRole('button', { name: 'Save 1 reading' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Saved 1 reading');

	await open(page, `/?tank=${tankId}`);
	const attention = page.getByRole('region', { name: 'Needs attention' });
	await expect(attention).toContainText('Water change');
	await expect(attention.getByRole('button', { name: 'Log water change' })).toBeVisible();
	const due = page.getByRole('region', { name: 'Due' });
	await expect(due.locator('.row').first()).toBeVisible();
	await expect(due.locator('.row', { hasText: 'Water change 25%' })).toHaveCount(0);

	// the desktop tank header leads with the last test, so a narrow window cuts off the static facts
	if (info.project.name === 'desktop') await expect(page.locator('.kicker').first()).toHaveText(/^Last test today.* · Planted · /i);

	// on a phone, Tasks puts Snooze and the button under the task's name, which gets the row's width
	if (info.project.name === 'phone') {
		await open(page, `/tasks?filter=${tankId}`);
		const row = page.locator('.row', { hasText: 'Water change 25%' });
		const text = (await row.locator('.t-link').boundingBox())!;
		const acts = (await row.locator('.acts').boundingBox())!;
		expect(acts.y).toBeGreaterThanOrEqual(text.y + text.height - 1);
		expect(text.width).toBeGreaterThan(300);
	}
});

// #381: an overdue task is a row in Needs attention, and Due doesn't repeat it; Mark all done still counts it.
test('an overdue task is listed once, in Needs attention', async ({ page }, info) => {
	await newKeeperWithTank(page, `due-once-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	const past = new Date(Date.now() - 5 * 86_400_000).toISOString().slice(0, 10);
	for (const [name, overdue] of [['Trim stems', true], ['Clean glass', false]] as const) {
		await open(page, `/tasks/new?tank=${tankId}`);
		await page.getByRole('textbox', { name: 'Task' }).fill(name);
		if (overdue) await pickDate(page, 'nextDue', past);
		await page.getByRole('button', { name: 'Save' }).last().click();
		await expect(page.getByRole('status')).toContainText(`✓ ${name} added`);
	}
	const due = page.getByRole('region', { name: 'Due' });

	// before the first reading there's no Needs attention list: Due has both
	await open(page, `/?tank=${tankId}`);
	await expect(due.locator('.row', { hasText: 'Trim stems' })).toHaveCount(1);

	await open(page, `/entries/test/new?tank=${tankId}`);
	await page.getByLabel('pH', { exact: true }).fill('7.0');
	await page.getByRole('button', { name: 'Save 1 reading' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Saved 1 reading');
	await open(page, `/?tank=${tankId}`);
	await expect(page.getByRole('region', { name: 'Needs attention' })).toContainText('Trim stems');
	await expect(due.locator('.row', { hasText: 'Clean glass' })).toHaveCount(1);
	await expect(due.locator('.row', { hasText: 'Trim stems' })).toHaveCount(0);
	await expect(due).toContainText('✕ 1 overdue, under Needs attention');

	// both are done in one tap, each once
	await due.getByRole('button', { name: 'Mark all done (2)' }).click();
	await expect(page.getByRole('status')).toContainText('✓ 2 done');
});
