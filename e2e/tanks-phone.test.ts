import { expect, test } from './test';
import { newKeeperWithTank, open } from './helpers';

// #410: on phones a tank is a row (thumbnail, name, status), not a tall cover.
test('Tanks shows each tank as a compact row on phones, and a card on desktop', async ({ page }, info) => {
	await newKeeperWithTank(page, `tanks-rows-${info.project.name}`);
	await open(page, '/tanks');
	const card = page.locator('.card').first();
	await expect(card.locator('.status-tag').first()).toBeVisible();
	const box = (await card.boundingBox())!;
	if (info.project.name === 'phone') expect(box.height).toBeLessThan(140);
	else expect(box.height).toBeGreaterThan(250);
});
