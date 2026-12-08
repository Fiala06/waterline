import { expect, test } from './test';
import { newKeeperWithTank, open } from './helpers';

// One way to add livestock (#402): Add livestock takes a row per species, and what was paid goes in Spending.

test('add livestock: another row per species, and Paid logged in Spending', async ({ page }, info) => {
	await newKeeperWithTank(page, `add-livestock-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;

	// the empty tab offers the one form
	await open(page, `/tanks/${tankId}/livestock`);
	await expect(page.getByRole('link', { name: 'Add several at once' })).toHaveCount(0);
	await page.getByRole('link', { name: 'Add livestock', exact: true }).first().click();
	await expect(page).toHaveURL(`/tanks/${tankId}/livestock/new`);

	await page.getByLabel('Species').fill('neon tet');
	await page.getByRole('option', { name: /Neon tetra/ }).first().click();
	await page.getByLabel('Count', { exact: true }).fill('8');

	// a second and a third row; the third taken out again
	await page.getByRole('button', { name: '+ Add another row' }).click();
	await expect(page.getByLabel('Species 2')).toBeFocused();
	await page.getByRole('group', { name: 'Kind 2' }).getByText('Invert').click();
	await page.getByLabel('Species 2').fill('Bob the snail');
	await page.keyboard.press('Escape');
	await page.getByRole('button', { name: 'More 2' }).click();
	await page.getByRole('button', { name: 'More 2' }).click();
	await page.getByRole('button', { name: '+ Add another row' }).click();
	await page.getByLabel('Species 3').fill('Not this one');
	await page.getByRole('button', { name: 'Remove species 3' }).click();
	await expect(page.getByLabel('Species 3')).toHaveCount(0);

	// a price that isn't one is refused, keeping the rows
	await page.getByLabel('Paid · optional').fill('lots');
	await page.getByRole('button', { name: 'Add', exact: true }).last().click();
	await expect(page.getByRole('alert')).toContainText('Enter the price paid, like 12.50.');
	await expect(page.getByLabel('Species 2')).toHaveValue('Bob the snail');

	await page.getByLabel('Paid · optional').fill('24.50');
	await page.getByRole('button', { name: 'Add', exact: true }).last().click();
	await expect(page).toHaveURL(`/tanks/${tankId}/livestock`);
	await expect(page.getByRole('status')).toContainText('✓ Added 11 animals · 2 species · logged in Spending');
	await expect(page.getByText('11 animals · 2 species', { exact: true })).toBeVisible();

	// the snail is an invert; the purchase is one expense
	await page.getByRole('link', { name: 'Bob the snail', exact: true }).click();
	await expect(page.getByText('Invert').first()).toBeVisible();
	await open(page, `/tanks/${tankId}/spending`);
	await expect(page.getByText('8 Neon tetra, 3 Bob the snail')).toBeVisible();
	await expect(page.getByText('$24.50').first()).toBeVisible();

	// the old Add several address lands on the form
	await page.goto(`/tanks/${tankId}/livestock/several`);
	await expect(page).toHaveURL(`/tanks/${tankId}/livestock/new`);
});

test('add livestock works without scripts: one row', async ({ page, browser }, info) => {
	await newKeeperWithTank(page, `add-livestock-plain-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	const ctx = await browser.newContext({ storageState: await page.context().storageState(), javaScriptEnabled: false });
	const plain = await ctx.newPage();
	await plain.goto(`/tanks/${tankId}/livestock/new`);
	await expect(plain.getByRole('button', { name: '+ Add another row' })).toHaveCount(0);
	await plain.getByLabel('Species').fill('Otocinclus');
	await plain.getByLabel('Count', { exact: true }).fill('6');
	await plain.getByRole('button', { name: 'Add', exact: true }).last().click();
	await expect(plain).toHaveURL(`/tanks/${tankId}/livestock`);
	await expect(plain.getByText('6 animals · 1 species', { exact: true })).toBeVisible();
	await ctx.close();
});

test('add equipment with what it cost: an expense linked to the item', async ({ page }, info) => {
	await newKeeperWithTank(page, `equipment-paid-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	await open(page, `/tanks/${tankId}/equipment/new`);
	await page.getByLabel('Brand').fill('Eheim');
	await page.getByLabel('Model').fill('Jäger 100W');
	await page.getByLabel('Paid · optional').fill('29.99');
	await page.getByRole('button', { name: 'Save' }).last().click();
	await expect(page.getByRole('status')).toContainText('· logged in Spending');
	await open(page, `/tanks/${tankId}/spending`);
	await expect(page.getByText('$29.99').first()).toBeVisible();
	await expect(page.getByText(/Jäger 100W/).first()).toBeVisible();
});
