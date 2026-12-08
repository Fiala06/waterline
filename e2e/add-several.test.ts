import { expect, test } from './test';
import { newKeeperWithTank, open } from './helpers';

// Add several plants at once, from the species list (livestock: Add livestock's rows, add-livestock.test.ts).

test('add several plants, each with its place', async ({ page }, info) => {
	await newKeeperWithTank(page, `several-plants-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	await open(page, `/tanks/${tankId}/plants/several`);
	const search = page.getByLabel('Search plants');
	await search.fill('java fern');
	await page.getByRole('button', { name: /^Java fern/ }).click();
	await search.fill('monte carlo');
	await page.getByRole('button', { name: /^Monte Carlo/ }).first().click();
	await page.getByLabel('Where Java fern goes').selectOption('epiphyte');
	await page.getByLabel(/^Where Monte Carlo/).selectOption('foreground');
	await page.getByRole('button', { name: 'Add 2 plants' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Added 2 plants');
	await expect(page.getByRole('heading', { name: 'Epiphyte', exact: false }).first()).toBeVisible();
	await expect(page.getByText('Java fern').first()).toBeVisible();
});
