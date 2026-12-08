import { expect, test } from './test';
import { newKeeperWithTank, open } from './helpers';

// #383: deletes that happened in one tap ask first.
test('deleting a routine asks first', async ({ page }, info) => {
	await newKeeperWithTank(page, `del-asks-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	await open(page, `/tanks/${tankId}/routines`);
	await page.getByLabel('Name', { exact: true }).fill('Sunday maintenance');
	await page.getByRole('button', { name: 'Add routine' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Sunday maintenance added');

	const routine = page.getByRole('region', { name: /Sunday maintenance/ });
	await routine.getByRole('button', { name: 'Delete Sunday maintenance' }).click();
	const ask = page.getByRole('alertdialog', { name: 'Delete Sunday maintenance?' });
	await expect(ask).toBeVisible();
	// Cancel leaves it
	await ask.getByRole('button', { name: 'Cancel' }).click();
	await expect(ask).toBeHidden();
	await expect(routine).toBeVisible();
	await routine.getByRole('button', { name: 'Delete Sunday maintenance' }).click();
	await ask.getByRole('button', { name: 'Delete' }).click();
	await expect(page.getByRole('status')).toContainText('Sunday maintenance deleted');
	await expect(page.getByText('No routines yet')).toBeVisible();
});

test('discarding an entry that could not sync asks first', async ({ page }, info) => {
	await newKeeperWithTank(page, `discard-asks-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	await open(page, `/entries/test/new?tank=${tankId}`);
	let answer: 'dead' | 'refuse' = 'dead';
	let posts = 0;
	await page.route('**/entries/test/new**', (r) => {
		if (r.request().method() !== 'POST') return r.fallback();
		posts++;
		if (answer === 'dead') return r.abort('connectionfailed');
		return r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ type: 'failure', status: 400, data: '[{}]' }) });
	});
	await page.getByLabel('pH', { exact: true }).fill('6.9');
	await page.getByRole('button', { name: 'Save 1 reading' }).click();
	await expect(page.getByText('1 entry waiting')).toBeVisible();
	await expect.poll(() => posts).toBe(2);
	answer = 'refuse';
	await page.reload();
	const unsynced = page.getByRole('status', { name: "Entries that couldn't sync" });
	await expect(unsynced).toContainText("✕ 1 entry couldn't sync");

	await unsynced.getByRole('button', { name: /^Discard/ }).click();
	await expect(unsynced).toContainText("It's only on this device. Discard it?");
	await unsynced.getByRole('button', { name: 'Keep' }).click();
	await expect(unsynced).toContainText('Water test · 1 reading');
	await unsynced.getByRole('button', { name: /^Discard/ }).click();
	await unsynced.getByRole('button', { name: /^Discard .* for good$/ }).click();
	await expect(unsynced).toHaveCount(0);
});
