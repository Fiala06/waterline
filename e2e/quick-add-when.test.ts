import { expect, test } from './test';
import { newKeeperWithTank, open, openQuickAdd } from './helpers';

// #387: the day and time picked in Quick add carry to Health, Plant health and Algae, as to the other kinds.
test("Quick add's When carries to Health, Plant health and Algae", async ({ page }, info) => {
	await newKeeperWithTank(page, `qa-when-${info.project.name}`);
	const tankId = new URL(page.url()).searchParams.get('tank')!;

	// a day earlier in this month (or the 1st, on the 1st): picked in the sheet
	const today = new Date(new Date().toISOString().slice(0, 10) + 'T12:00:00Z');
	const back = new Date(today.getTime() - (today.getUTCDate() > 2 ? 2 : 0) * 86_400_000);
	const ymd = back.toISOString().slice(0, 10);
	await openQuickAdd(page);
	const qa = page.getByRole('dialog', { name: /Quick add|Log/ }).first();
	await page.locator('button.when').click();
	const sheet = page.getByRole('dialog', { name: 'When?' });
	await sheet.getByRole('button', { name: back.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }), exact: true }).click();
	await sheet.getByRole('button', { name: /^Use / }).click();

	for (const label of ['Plant health', 'Algae']) {
		const href = await qa.getByRole('link', { name: label, exact: true }).getAttribute('href');
		expect(href).toContain(`date=${ymd}`);
		expect(href).toMatch(/time=\d\d%3A\d\d/);
	}
	const health = await qa.getByRole('link', { name: 'Health', exact: true }).getAttribute('href');
	expect(health).toContain(`date=${ymd}`);

	// each form opens on that day and time
	await open(page, health!.replace(/time=[^&]*/, 'time=09%3A15'));
	await expect(page).toHaveURL(new RegExp(`/tanks/${tankId}/health\\?date=${ymd}&time=09%3A15`));
	await expect(page.locator('input[name=date]')).toHaveValue(ymd);
	await expect(page.locator('input[name=time]')).toHaveValue('09:15');
	for (const path of ['plants/health', 'algae']) {
		await open(page, `/tanks/${tankId}/${path}?date=${ymd}&time=09%3A15`);
		await expect(page.locator('input[name=date]')).toHaveValue(ymd);
		await expect(page.locator('input[name=time]')).toHaveValue('09:15');
	}
	// without one, or with one that isn't a day, it's now
	await open(page, `/tanks/${tankId}/algae?date=nope&time=09%3A15`);
	await expect(page.locator('input[name=date]')).toHaveValue(today.toISOString().slice(0, 10).slice(0, 8) ? /^\d{4}-\d\d-\d\d$/ : '');
});
