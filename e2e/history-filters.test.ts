import { expect, test } from './test';
import { newKeeperWithTank, open } from './helpers';

// #394: one parameter's tests in History, only the out-of-range ones,
// and Newer / Older on an entry's page
test('filter History to a parameter and what was out of range, then step through entries', async ({ page }, info) => {
	await newKeeperWithTank(page, `hist-filter-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
	const ph = async (value: string, date: string) => {
		await open(page, `/entries/test/new?tank=${tankId}&date=${date}&time=09:00`);
		await page.getByLabel('pH', { exact: true }).fill(value);
		await page.getByRole('button', { name: 'Save 1 reading' }).click();
		await expect(page.getByRole('status')).toContainText('Saved 1 reading');
	};
	await ph('7.0', daysAgo(3));
	await ph('9.4', daysAgo(2));
	await open(page, `/entries/event/new?tank=${tankId}&category=note&date=${daysAgo(1)}&time=09:00`);
	await page.locator('#note').fill('Topped up the water');
	await page.locator('button.save').click();
	await expect(page.getByRole('status')).toBeVisible();

	await open(page, '/history?range=all');
	const rows = page.locator('a.row');
	await expect(rows.filter({ hasText: 'Topped up the water' })).toHaveCount(1);
	await page.getByLabel('Parameter').selectOption({ label: 'pH' });
	await expect(page).toHaveURL(/param=/);
	await expect(rows).toHaveCount(2);
	await expect(rows.filter({ hasText: 'Topped up the water' })).toHaveCount(0);

	await page.getByRole('button', { name: '✕ Out of range' }).click();
	await expect(page).toHaveURL(/out=1/);
	await expect(rows).toHaveCount(1);
	await expect(rows.first()).toContainText('pH 9.4');

	// the entry's own page: Newer is the note, Older the first test
	const href = await rows.first().getAttribute('href');
	await open(page, href!);
	await expect(page.getByRole('link', { name: /‹ Newer/ })).toContainText('Topped up the water');
	await page.getByRole('link', { name: /Older ›/ }).click();
	await page.waitForURL((u) => u.pathname.startsWith('/entries/test/') && u.pathname !== href);
	await expect(page.getByRole('link', { name: /‹ Newer/ })).toContainText('Water test');
	await expect(page.getByRole('link', { name: /Older ›/ })).toHaveCount(0);
});
