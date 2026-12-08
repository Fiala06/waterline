import { expect, test } from './test';
import { newKeeperWithTank, open } from './helpers';

// #393: a deleted entry comes back with Undo on the toast, and livestock added
// by mistake goes altogether, without a loss in History.
test('Undo brings a deleted entry back', async ({ page }, info) => {
	await newKeeperWithTank(page, `undo-del-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	await open(page, `/entries/test/new?tank=${tankId}`);
	await page.getByLabel('pH', { exact: true }).fill('6.8');
	await page.getByRole('button', { name: 'Save 1 reading' }).click();
	await expect(page.getByRole('status')).toContainText('Saved 1 reading');

	await open(page, '/history');
	const entry = page.getByRole('link', { name: /Water test · 1 reading/ });
	await entry.click();
	await page.getByRole('button', { name: 'Delete', exact: true }).first().click();
	await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
	await expect(page).toHaveURL(/\/history/);
	const toast = page.getByRole('status');
	await expect(toast).toContainText('Entry deleted');
	await expect(entry).toHaveCount(0);

	await toast.getByRole('button', { name: 'Undo' }).click();
	await expect(toast).toContainText('✓ Entry restored');
	await expect(page).toHaveURL(/\/history/);
	await expect(entry).toBeVisible();
	await expect(entry).toContainText('pH 6.8');
});

test('livestock added by mistake goes without a loss', async ({ page }, info) => {
	await newKeeperWithTank(page, `mistake-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	const base = `/tanks/${tankId}`;
	await open(page, `${base}/livestock/new`);
	await page.getByLabel('Species').fill('Cardinal tetra');
	await page.keyboard.press('Escape');
	await page.getByLabel('Count', { exact: true }).fill('8');
	await page.getByRole('button', { name: 'Add' }).last().click();
	await expect(page.getByRole('status')).toContainText('✓ Added 8 Cardinal tetra');

	await page.getByRole('link', { name: 'Cardinal tetra', exact: true }).click();
	await page.getByText('Remove from tank').click();
	await page.getByRole('button', { name: 'Added by mistake' }).click();
	const ask = page.getByRole('alertdialog', { name: 'Added by mistake?' });
	await expect(ask).toContainText('All 8 Cardinal tetra go altogether');
	await ask.getByRole('button', { name: 'Delete' }).click();
	await expect(page.getByRole('status')).toContainText('Cardinal tetra deleted · added by mistake');
	await expect(page).toHaveURL(new RegExp(`${base}/livestock$`));
	await expect(page.getByText(/Show past livestock/)).toHaveCount(0);

	await open(page, `/history?tank=${tankId}&range=all`);
	await expect(page.getByRole('link', { name: /Cardinal tetra/ })).toHaveCount(0);
});

test('equipment added by mistake goes, not to past equipment', async ({ page }, info) => {
	await newKeeperWithTank(page, `eq-mistake-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	await open(page, `/tanks/${tankId}/equipment/new`);
	await page.locator('label', { hasText: /^Other$/ }).click();
	await page.getByLabel('Brand').fill('Jebao');
	await page.getByLabel('Model').fill('Wavemaker');
	await page.getByRole('button', { name: 'Save' }).last().click();
	await expect(page.getByRole('status')).toContainText('✓ Jebao Wavemaker added');

	await page.getByRole('link', { name: /Jebao Wavemaker/ }).first().click();
	await page.locator('html[data-ready="true"]').waitFor();
	await page.getByRole('button', { name: 'Remove', exact: true }).click();
	const ask = page.getByRole('alertdialog', { name: 'Remove this equipment?' });
	await ask.getByRole('button', { name: 'Added by mistake' }).click();
	await expect(page.getByRole('status')).toContainText('Jebao Wavemaker deleted · added by mistake');
	await expect(page.getByText(/Past equipment/)).toHaveCount(0);

	await open(page, `/history?tank=${tankId}&range=all`);
	await expect(page.getByRole('link', { name: /Wavemaker/ })).toHaveCount(0);
});
