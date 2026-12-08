import { expect, test } from '@playwright/test';
import { newKeeperWithTank, open } from './helpers';

// #384: text that isn't a number is refused on its field, not saved as empty.
test('a mistyped target or volume is refused, and nothing is cleared', async ({ page }) => {
	await newKeeperWithTank(page, 'numbers', 'Freshwater');
	const tankId = new URL(page.url()).searchParams.get('tank')!;

	await open(page, `/tanks/${tankId}/targets`);
	const min = page.getByLabel('pH minimum');
	const was = await min.inputValue();
	expect(was).not.toBe('');
	await min.fill('6..5');
	await page.getByRole('button', { name: 'Save targets' }).click();
	await expect(page.getByText('✕ Enter a number.')).toBeVisible();
	await expect(min).toHaveValue('6..5'); // what was typed is still there to fix
	await open(page, `/tanks/${tankId}/targets`);
	await expect(page.getByLabel('pH minimum')).toHaveValue(was);

	// a thousands comma isn't guessed at
	await page.getByLabel('pH minimum').fill('1,000');
	await page.getByRole('button', { name: 'Save targets' }).click();
	await expect(page.getByText('✕ Enter a number.')).toBeVisible();

	// a decimal comma is fine
	await page.getByLabel('pH minimum').fill('6,4');
	await page.getByRole('button', { name: 'Save targets' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Targets saved');
	await open(page, `/tanks/${tankId}/targets`);
	await expect(page.getByLabel('pH minimum')).toHaveValue('6.4');

	// the tank's volume
	await open(page, `/tanks/${tankId}/settings`);
	const volume = page.locator('#nominalVolume');
	const volumeWas = await volume.inputValue();
	await volume.fill('4o');
	await page.getByRole('button', { name: /^Save/ }).first().click();
	await expect(page.getByText('✕ Enter a number.')).toBeVisible();
	await open(page, `/tanks/${tankId}/settings`);
	await expect(page.locator('#nominalVolume')).toHaveValue(volumeWas);
});
