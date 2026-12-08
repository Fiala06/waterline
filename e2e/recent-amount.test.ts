import { expect, test } from './test';
import { newKeeperWithTank, open } from './helpers';

// #379: picking a recent product or food fills the amount from the last time, still editable.
test('a recent product or food fills its last amount', async ({ page }, info) => {
	await newKeeperWithTank(page, `recent-amount-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;

	await open(page, `/entries/event/new?tank=${tankId}&category=dosing`);
	await page.getByLabel('Product').fill('Thrive+');
	await page.getByLabel('Amount', { exact: true }).fill('2.5');
	await page.getByRole('button', { name: /^Save/ }).last().click();
	await expect(page.getByRole('status')).toBeVisible();
	await open(page, `/entries/event/new?tank=${tankId}&category=dosing`);
	await page.getByRole('button', { name: 'Thrive+', exact: true }).click();
	await expect(page.getByLabel('Product')).toHaveValue('Thrive+');
	await expect(page.getByLabel('Amount', { exact: true })).toHaveValue('2.5');
	await page.getByLabel('Amount', { exact: true }).fill('3');
	await expect(page.getByLabel('Amount', { exact: true })).toHaveValue('3');

	await open(page, `/entries/event/new?tank=${tankId}&category=feeding`);
	await page.getByLabel('Food').fill('Micro pellets');
	await page.getByLabel('Amount', { exact: true }).fill('2');
	await page.getByRole('button', { name: /^Save/ }).last().click();
	await expect(page.getByRole('status')).toBeVisible();
	await open(page, `/entries/event/new?tank=${tankId}&category=feeding`);
	await page.getByRole('button', { name: 'Micro pellets', exact: true }).click();
	await expect(page.getByLabel('Amount', { exact: true })).toHaveValue('2');
});
