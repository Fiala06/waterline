import { expect, test } from './test';
import { newKeeperWithTank, open } from './helpers';

// #392: a long form asks before its unsaved changes are left.
test('leaving an edited tank form asks first; an untouched or saved one does not', async ({ page }, info) => {
	await newKeeperWithTank(page, `unsaved-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	const asked: string[] = [];
	let answer = false;
	page.on('dialog', (d) => {
		asked.push(d.message());
		void (answer ? d.accept() : d.dismiss());
	});

	// a link in the app (a full page load gets the browser's own question instead)
	const leave = () => page.getByRole('link', { name: 'History', exact: true }).first().click();

	// untouched: leaves without a question
	await open(page, `/tanks/${tankId}/settings`);
	await page.goto('/tanks');
	await expect(page).toHaveURL(/\/tanks$/);
	expect(asked).toEqual([]);

	// edited: asks, and staying keeps what was typed
	await open(page, `/tanks/${tankId}/settings`);
	await page.getByLabel('Name', { exact: true }).fill('Renamed 40');
	await leave();
	await expect.poll(() => asked).toEqual(['Leave without saving? Your changes will be lost.']);
	await expect(page).toHaveURL(/\/settings$/);
	await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Renamed 40');

	// saved: no question on the way out
	await page.getByRole('button', { name: 'Save changes' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Tank saved');
	await leave();
	await expect(page).toHaveURL(/\/history/);
	expect(asked).toHaveLength(1);

	// edited again, and choosing to leave goes
	await open(page, `/tanks/${tankId}/settings`);
	await page.getByLabel('Name', { exact: true }).fill('Never mind');
	answer = true;
	await leave();
	await expect(page).toHaveURL(/\/history/);
	expect(asked).toHaveLength(2);
});
