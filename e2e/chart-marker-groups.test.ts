import { expect, test } from './test';
import { newKeeperWithTank, open } from './helpers';

// #395: markers of one kind too close to tap apart are one marker with its
// count, "3 doses", which lists them, each a link to its entry
test('close markers on Charts are grouped, and the group lists its entries', async ({ page }, info) => {
	await newKeeperWithTank(page, `marker-groups-${info.project.name}`, 'Freshwater');
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
	await open(page, `/tanks/${tankId}/import/tests`);
	await page.locator('input[type=file][name=file]').setInputFiles({
		name: 'tests.csv',
		mimeType: 'text/csv',
		buffer: Buffer.from(`Date,Time,Nitrate\n${day(10)},09:00,10\n${day(1)},09:00,30\n`)
	});
	await page.getByRole('button', { name: 'Add 2 water tests' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Imported 2 water tests');
	const origin = new URL(page.url()).origin;
	for (const [time, product] of [['10:00', 'Macros'], ['11:00', 'Micros'], ['12:00', 'Excel']]) {
		const res = await page.request.post(`/entries/event/new?tank=${tankId}&category=dosing`, {
			headers: { origin, 'x-sveltekit-action': 'true' },
			multipart: { date: day(5), time, product, amount: '5', unit: 'ml' }
		});
		expect((await res.json()).type, product).toBe('redirect');
	}

	await open(page, `/charts?tank=${tankId}`);
	await page.locator('.legend').getByRole('button', { name: 'Dosing' }).click();
	const group = page.locator('.chart-card').first().getByRole('button', { name: /^3 doses, / });
	await expect(group).toBeVisible();
	await expect(group).toHaveAttribute('aria-expanded', 'false');
	await group.click();
	await expect(group).toHaveAttribute('aria-expanded', 'true');
	const list = page.locator('.chart-card .pop.list').first();
	await expect(list).toContainText('3 doses');
	await expect(list.getByRole('link')).toHaveCount(3);
	await page.keyboard.press('Escape');
	await expect(list).toHaveCount(0);
	await group.click();
	await list.getByRole('link', { name: /Micros/ }).click();
	await expect(page).toHaveURL(/\/entries\/event\//);
});
