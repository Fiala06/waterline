import { expect, test } from './test';
import { newKeeperWithTank, open } from './helpers';

// #386: the year on long ranges, 44px targets and event rows that open the entry on phones, and Show all time.
test('charts: the year on a long range, phone tap targets, and Show all time', async ({ page }, info) => {
	const phone = info.project.name === 'phone';
	await newKeeperWithTank(page, `chart-phone-${info.project.name}`, 'Freshwater');
	const tankId = new URL(page.url()).searchParams.get('tank')!;
	const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
	await open(page, `/tanks/${tankId}/import/tests`);
	await page.locator('input[type=file][name=file]').setInputFiles({
		name: 'tests.csv',
		mimeType: 'text/csv',
		buffer: Buffer.from(`Date,Time,Nitrate\n${day(400)},09:00,10\n${day(200)},09:00,20\n`)
	});
	await page.getByRole('button', { name: 'Add 2 water tests' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Imported 2 water tests');
	const origin = new URL(page.url()).origin;
	const res = await page.request.post(`/entries/event/new?tank=${tankId}&category=water_change`, {
		headers: { origin, 'x-sveltekit-action': 'true' },
		multipart: { date: day(300), time: '10:00', amountMode: 'percent', amount: '30' }
	});
	expect((await res.json()).type).toBe('redirect');

	// nothing in the last 30 days: the empty state has the way out
	await open(page, `/charts?tank=${tankId}&r=1m`);
	await page.getByRole('link', { name: 'Show all time' }).first().click();
	await expect(page).toHaveURL(/r=all/);

	// over a year: the axis says which year
	await expect(page.locator('.chart-card text.axis').filter({ hasText: /^[A-Z][a-z]{2} \d{4}$/ }).first()).toBeVisible();

	// phones: 44px range buttons, and an event's row opens the entry
	if (phone) {
		for (const label of await page.locator('.ranges label').all()) expect((await label.boundingBox())!.height).toBeGreaterThanOrEqual(44);
		const row = page.locator('.events li a').first();
		expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
		await row.click();
		await expect(page).toHaveURL(/\/entries\/event\//);
	} else {
		// desktop: the row picks its marker on the chart beside it
		const row = page.locator('.events li button').first();
		await row.click();
		await expect(row).toHaveAttribute('aria-pressed', 'true');
	}
});
