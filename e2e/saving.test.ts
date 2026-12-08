import { expect, test } from './test';
import { newKeeperWithTank, open } from './helpers';

// #407: while a save is on its way its button says "Saving…", and goes back if the save is refused.
test('the button says "Saving…" while a save is on its way', async ({ page }, info) => {
	await newKeeperWithTank(page, `saving-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	await open(page, `/entries/event/new?tank=${tankId}&category=water_change`);
	let slow = true;
	await page.route('**/entries/event/new**', async (r) => {
		if (r.request().method() === 'POST' && slow) await new Promise((f) => setTimeout(f, 1500));
		await r.fallback();
	});
	// refused (no amount): "Saving…" while it's out, then the button as it was
	await page.getByLabel('Amount', { exact: true }).fill('');
	await page.locator('button.save').click();
	const saving = page.getByRole('button', { name: 'Saving…' });
	await expect(saving).toBeVisible();
	await expect(saving).toBeDisabled();
	await expect(saving).toHaveCSS('opacity', '1');
	await expect(page.getByRole('button', { name: 'Save water change' })).toBeEnabled();
	await expect(page.locator('button[data-saving]')).toHaveCount(0);

	// a quick save never flashes it
	slow = false;
	await page.getByLabel('Amount', { exact: true }).fill('25');
	await page.getByRole('button', { name: 'Save water change' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Water change logged');
});
