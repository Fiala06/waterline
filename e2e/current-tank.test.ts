import { expect, test } from './test';
import { newKeeperWithTank, open } from './helpers';

// #385: Tasks, More and the Tanks list keep to the tank you're on.
test("Tasks, More and the Tanks list keep to the tank you're on", async ({ page }, info) => {
	const phone = info.project.name === 'phone';
	await newKeeperWithTank(page, `current-${info.project.name}`);
	const first = new URL(page.url()).searchParams.get('tank')!;
	await open(page, '/tanks/new');
	await page.getByLabel('Tank name').fill('Shrimp 10');
	await page.locator('label', { hasText: 'Freshwater' }).click();
	await page.getByLabel('Volume').fill('10');
	await page.getByRole('button', { name: 'Create tank' }).click();
	await expect(page.getByRole('status')).toContainText('✓ Tank created');
	const second = new URL(page.url()).searchParams.get('tank')!;
	expect(second).not.toBe(first);

	// Tasks, all tanks: the plan and pause links are for the tank you're on (the second), by name
	await open(page, '/tasks');
	const plan = page.getByRole('link', { name: 'Start a treatment plan for Shrimp 10 ›' });
	await expect(plan).toHaveAttribute('href', new RegExp(`^/tanks/${second}/plans`));
	await expect(page.getByRole('link', { name: "Pause Shrimp 10's tasks for a while ›" })).toHaveAttribute('href', new RegExp(`^/tanks/${second}/pause`));

	// the page's filter picks the tank as Alerts' does, and the links follow
	const filter = page.getByRole('group', { name: 'Filter by tank' });
	await filter.getByRole('link', { name: 'Riverbed 40' }).click();
	await expect(page).toHaveURL(new RegExp(`/tasks\\?tank=${first}`));
	await expect(filter.getByRole('link', { name: 'Riverbed 40' })).toHaveAttribute('aria-current', 'true');
	await expect(page.getByRole('link', { name: 'Start a treatment plan for Riverbed 40 ›' })).toBeVisible();
	// the older address still filters
	await open(page, `/tasks?filter=${second}`);
	await expect(filter.getByRole('link', { name: 'Shrimp 10' })).toHaveAttribute('aria-current', 'true');

	// picking a tank in the sidebar filters Tasks and Alerts to it, and stays on the page
	if (!phone) {
		for (const path of ['/tasks', '/alerts']) {
			await open(page, path);
			await page.getByRole('navigation', { name: 'Tanks' }).getByRole('link', { name: /Riverbed 40/ }).first().click();
			await expect(page).toHaveURL(new RegExp(`${path}\\?tank=${first}`));
			await expect(page.getByRole('group', { name: 'Filter by tank' }).getByRole('link', { name: 'Riverbed 40' })).toHaveAttribute('aria-current', 'true');
		}
	}

	// More names the tank, and its heading opens the switcher
	if (phone) {
		await open(page, `/more?tank=${second}`);
		await page.getByRole('button', { name: 'Shrimp 10, switch tank' }).click();
		await page.getByRole('dialog').getByText('Riverbed 40').click();
		await expect(page.getByRole('button', { name: 'Riverbed 40, switch tank' })).toBeVisible();
		await expect(page).toHaveURL(new RegExp(`/more\\?tank=${first}`));
	}

	// a tank's card on Tanks opens its Overview, as every other link to a tank does
	await open(page, '/tanks');
	await page.locator('a.tank', { hasText: 'Shrimp 10' }).click();
	await expect(page).toHaveURL(new RegExp(`/\\?tank=${second}$`));
});
