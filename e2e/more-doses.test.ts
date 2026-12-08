import { expect, test } from './test';
import { newKeeperWithTank, open } from './helpers';

// #389: a dose takes several products in one go, saved as an entry each.
test('Log a dose with several products saves one entry per product', async ({ page }, info) => {
	await newKeeperWithTank(page, `more-doses-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	await open(page, `/entries/event/new?tank=${tankId}&category=dosing`);
	await page.getByLabel('Product', { exact: true }).fill('Thrive');
	await page.getByLabel('Amount', { exact: true }).fill('5');

	await page.getByRole('button', { name: '+ Add another product' }).click();
	await page.getByLabel('Product 2', { exact: true }).fill('Easy Carbo');
	await page.getByLabel('Amount of product 2').fill('2');
	await page.getByRole('button', { name: '+ Add another product' }).click();
	await page.getByLabel('Product 3', { exact: true }).fill('Iron');
	await page.getByLabel('Unit of product 3').selectOption('drops');
	// a row taken out isn't saved
	await page.getByRole('button', { name: '+ Add another product' }).click();
	await page.getByRole('button', { name: 'Remove product 4' }).click();
	await expect(page.getByLabel('Product 4', { exact: true })).toHaveCount(0);

	await page.getByRole('button', { name: 'Save dosing' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Saved 3 doses');

	await open(page, `/history?tank=${tankId}&range=all`);
	await expect(page.getByRole('link', { name: /Dosed Thrive · 5 mL/ })).toBeVisible();
	await expect(page.getByRole('link', { name: /Dosed Easy Carbo · 2 mL/ })).toBeVisible();
	await expect(page.getByRole('link', { name: /Dosed Iron/ })).toBeVisible();
});

test('a row with an amount and no product is refused, keeping what was typed', async ({ page }, info) => {
	await newKeeperWithTank(page, `more-doses-err-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	await open(page, `/entries/event/new?tank=${tankId}&category=dosing`);
	await page.getByLabel('Product', { exact: true }).fill('Thrive');
	await page.getByRole('button', { name: '+ Add another product' }).click();
	await page.getByLabel('Amount of product 2').fill('3');
	await page.getByRole('button', { name: 'Save dosing' }).click();
	await expect(page.getByText('✕ Name the product.')).toBeVisible();
	await expect(page.getByLabel('Amount of product 2')).toHaveValue('3');
	await expect(page.getByLabel('Product', { exact: true })).toHaveValue('Thrive');
});
