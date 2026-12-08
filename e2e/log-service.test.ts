import { expect, test } from './test';
import { newKeeperWithTank, open } from './helpers';

// #380: "Log service" on a piece of equipment opens the maintenance form with that item picked.
test('Log service opens the maintenance form with the item picked', async ({ page }, info) => {
	await newKeeperWithTank(page, `log-service-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	for (const [type, brand] of [['Light', 'Twinstar'], ['Heater', 'Tidewell']] as const) {
		await open(page, `/tanks/${tankId}/equipment/new`);
		await page.locator('label', { hasText: new RegExp(`^${type}$`) }).click();
		await page.getByLabel('Brand').fill(brand);
		await page.getByRole('button', { name: 'Save' }).last().click();
		await expect(page.getByRole('status')).toBeVisible();
	}

	// from its row on the Equipment tab
	await open(page, `/tanks/${tankId}/equipment`);
	await page.locator('.eq-card', { hasText: 'Tidewell' }).getByRole('link', { name: 'Log service' }).click();
	const picker = page.getByLabel('Equipment · optional');
	await expect(picker.locator('option:checked')).toContainText('Tidewell');
	await page.locator('label.chip', { hasText: /./ }).first().click();
	await page.getByRole('button', { name: /^Save/ }).last().click();
	await expect(page).toHaveURL(new RegExp(`/tanks/${tankId}/equipment`));
	await expect(page.locator('.eq-card', { hasText: 'Tidewell' })).toContainText(/Last serviced/i);
	await expect(page.locator('.eq-card', { hasText: 'Twinstar' })).not.toContainText(/Last serviced/i);

	// and from the item's own page
	await page.locator('.eq-card', { hasText: 'Twinstar' }).locator('a.name').click();
	await page.getByRole('link', { name: 'Log service' }).first().click();
	await expect(page.getByLabel('Equipment · optional').locator('option:checked')).toContainText('Twinstar');
});
