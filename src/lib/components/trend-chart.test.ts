import { describe, expect, it } from 'vitest';
import { groupMarkers, markerGroupLabel } from './trend-chart';

// Close markers grouped (#395): the same kind of event too close to tap apart is one marker.
describe('groupMarkers', () => {
	const x = (t: number) => t; // 1 ms = 1 px
	it('groups the same kind closer than 14px, in time order', () => {
		const m = (t: number, kind: string) => ({ t, kind, href: `${kind}${t}` });
		const groups = groupMarkers([m(30, 'dosing'), m(0, 'dosing'), m(10, 'dosing'), m(5, 'water_change'), m(50, 'dosing')], x);
		expect(groups.map((g) => g.items.map((i) => i.href))).toEqual([['dosing0', 'dosing10'], ['water_change5'], ['dosing30'], ['dosing50']]);
		expect(groups[0].x).toBe(5);
	});
	it('chains: each within 14px of the one before', () => {
		const groups = groupMarkers([0, 10, 20, 30].map((t) => ({ t, kind: 'dosing' })), x);
		expect(groups).toHaveLength(1);
		expect(groups[0].items).toHaveLength(4);
	});
	it('names a group', () => {
		expect(markerGroupLabel('dosing', 3)).toBe('3 doses');
		expect(markerGroupLabel('water_change', 2)).toBe('2 water changes');
		expect(markerGroupLabel(undefined, 2)).toBe('2 entries');
	});
});
