import { expect, test } from './test';
import { newKeeperWithTank, open, openQuickAdd } from './helpers';

// #390: a log form goes back to the page it was opened from, and the saved toast offers another.
test('a log opened from History goes back there, and the toast offers Log another', async ({ page }, info) => {
	await newKeeperWithTank(page, `log-back-${info.project.name}`);
	await open(page, '/history');
	await openQuickAdd(page);
	await page.getByRole('dialog', { name: 'Quick add' }).getByRole('link', { name: 'Feeding', exact: true }).click();
	await expect(page).toHaveURL(/\/entries\/event\/new/);
	await page.getByLabel('Food').fill('Micro pellets');
	await page.getByRole('button', { name: /^Save/ }).last().click();
	await expect(page).toHaveURL(/\/history/);
	const toast = page.getByRole('status').filter({ hasText: '✓ Feeding logged' });
	await expect(toast).toBeVisible();

	// Log another opens Quick add again
	await toast.getByRole('button', { name: 'Log another' }).click();
	await page.getByRole('dialog', { name: 'Quick add' }).getByRole('link', { name: 'Feeding', exact: true }).click();
	await expect(page).toHaveURL(/\/entries\/event\/new/);
	// Cancel goes back there too
	await page.getByRole('link', { name: /^(Cancel|Close)/ }).first().click();
	await expect(page).toHaveURL(/\/history/);
});
