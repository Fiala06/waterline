import { expect, test } from './test';
import { newKeeperWithTank, open } from './helpers';

// #397: on phones what needs doing comes before a new tank's panels.
test('Needs attention and Due sit above Getting started on phones', async ({ page }, info) => {
	await newKeeperWithTank(page, `dash-order-${info.project.name}`);
	await open(page, '/');
	const y = async (name: string) => (await page.getByRole('heading', { name, exact: true }).first().boundingBox())!.y;
	const [attention, due, start] = [await y('Needs attention'), await y('Due'), await y('Getting started')];
	if (info.project.name === 'phone') {
		expect(attention).toBeLessThan(start);
		expect(due).toBeLessThan(start);
	} else expect(start).toBeLessThan(attention);
});
