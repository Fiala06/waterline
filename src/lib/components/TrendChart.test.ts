import { describe, expect, it } from 'vitest';
import { axisDate, axisTitle, dateTicks, keyIndex, nearestIndex, niceTicks, pickNearest, readoutStatus, readoutWhen, shortDate, tapWidths, timeScale, tipLeft, tipStyle, valueScale, zoneLabels } from './trend-chart';

describe('niceTicks', () => {
	it('picks round numbers near the count asked for', () => {
		expect(niceTicks(2, 33, 3)).toEqual([10, 20, 30]);
		expect(niceTicks(6.2, 7.8, 4)).toEqual([6.5, 7, 7.5]);
		expect(niceTicks(0, 0.3, 3)).toEqual([0, 0.1, 0.2, 0.3]);
		expect(niceTicks(1240, 1410, 3)).toEqual([1250, 1300, 1350, 1400]);
	});

	it('never leaves just one number up the side', () => {
		for (const [lo, hi] of [
			[2, 33],
			[5.1, 5.9],
			[70, 82]
		]) {
			expect(niceTicks(lo, hi, 2).length).toBeGreaterThanOrEqual(2);
		}
	});

	it('has nothing to show for an empty span', () => {
		expect(niceTicks(3, 3, 3)).toEqual([]);
	});
});

describe('nearestIndex', () => {
	it("finds the reading nearest the pointer, at either end and between", () => {
		const xs = [10, 50, 90, 200];
		expect(nearestIndex(xs, -5)).toBe(0);
		expect(nearestIndex(xs, 29)).toBe(0);
		expect(nearestIndex(xs, 31)).toBe(1);
		expect(nearestIndex(xs, 150)).toBe(3);
		expect(nearestIndex(xs, 999)).toBe(3);
		expect(nearestIndex([42], 0)).toBe(0);
	});
});

// the rest of the chart's arithmetic and words, apart from its drawing (#120)
describe('the chart’s words and places', () => {
	const at = { top: 22, bandTop: 60, bandBottom: 140, baseline: 200, zero: 190 };

	it('names the zones that have room', () => {
		expect(zoneLabels({ min: 5, max: 20 }, 0, at).map((z) => [z.title, z.sub])).toEqual([
			['✕ High', 'over 20'],
			['✓ Target', '5–20'],
			['✕ Low', 'under 5']
		]);
		// 0 is best: a trace up to the limit, and 0 marked
		expect(zoneLabels({ min: 0, max: 0.25 }, 2, at).map((z) => z.title)).toEqual(['✕ High', '▲ Trace', '✓ 0 is best']);
		expect(zoneLabels({ min: null, max: 40 }, 0, at).map((z) => z.sub)).toEqual(['over 40', 'up to 40']);
		expect(zoneLabels({ min: 6, max: null }, 0, { ...at, bandTop: at.top }).map((z) => z.sub)).toEqual(['6 or more', 'under 6']);
		// a zone under 14px tall goes unnamed
		expect(zoneLabels({ min: 5, max: 20 }, 0, { ...at, bandTop: 30 }).map((z) => z.title)).toEqual(['✓ Target', '✕ Low']);
	});

	it('says how far out a reading is, and when it was taken', () => {
		expect(readoutStatus(35, { min: 5, max: 20 }, 0)).toBe('✕ 15 over target');
		expect(readoutStatus(6.2, { min: 6.5, max: 7.5 }, 1)).toBe('✕ 0.3 under target');
		expect(readoutStatus(10, { min: 5, max: 20 }, 0)).toBe('✓ In range');
		expect(readoutStatus(19.6, { min: 5, max: 20 }, 0)).toBe('▲ Near high');
		expect(readoutStatus(10, { min: null, max: null }, 0)).toBe('');
		const now = Date.parse('2026-10-07T18:00:00Z');
		expect(readoutWhen(Date.parse('2026-10-07T16:05:00Z'), 'UTC', true, now)).toBe('Today · 4:05 PM');
		expect(readoutWhen(Date.parse('2026-10-03T09:00:00Z'), 'UTC', false, now)).toBe('Oct 3, 2026');
		expect(axisTitle('Nitrate', 'ppm', 200)).toBe('Nitrate (ppm)');
		expect(axisTitle('Nitrate', 'ppm', 40)).toBe('ppm');
	});

	it('moves through the readings with the keys', () => {
		expect(keyIndex('End', null, 4)).toBe(4);
		expect(keyIndex('ArrowLeft', null, 4)).toBe(4);
		expect(keyIndex('ArrowLeft', 0, 4)).toBe(0);
		expect(keyIndex('ArrowRight', null, 4)).toBe(0);
		expect(keyIndex('ArrowUp', 4, 4)).toBe(4);
		expect(keyIndex('Home', 3, 4)).toBe(0);
		expect(keyIndex('Escape', 3, 4)).toBeNull();
		expect(keyIndex('Enter', 3, 4)).toBeUndefined();
	});

	it('keeps markers’ tap areas apart and the tooltip inside the chart', () => {
		expect(tapWidths([10, 20, 100])).toEqual([14, 14, 44]);
		expect(tapWidths([0, 30])).toEqual([30, 30]);
		expect(tipStyle(50, 200, 800)).toBe('left:50px;top:200px;transform:translate(0,calc(-100% - 14px))');
		expect(tipStyle(700, 50, 800)).toBe('left:700px;top:50px;transform:translate(-100%,14px)');
		expect(tipStyle(400, 50, 800)).toContain('translate(-50%,14px)');
	});
});

describe('timeScale and valueScale (#264)', () => {
	it('maps a time range across the plot between its margins', () => {
		const x = timeScale(1000, 2000, 40, 10, 350);
		expect(x(1000)).toBe(40);
		expect(x(2000)).toBe(340);
		expect(x(1500)).toBe(190);
	});

	it('copes with a range of no length', () => {
		expect(timeScale(1000, 1000, 8, 8, 100)(1000)).toBe(8);
	});

	it('puts the highest value at the top and the lowest at the bottom', () => {
		const y = valueScale({ lo: 0, hi: 20 }, 22, 100);
		expect(y(20)).toBe(22);
		expect(y(0)).toBe(122);
		expect(y(5)).toBe(97);
		// a flat domain doesn't divide by zero
		expect(valueScale({ lo: 3, hi: 3 }, 6, 52)(3)).toBe(58);
	});
});

describe('dateTicks', () => {
	it('spreads two to five dates from the start to the end, about 90px apart', () => {
		expect(dateTicks(0, 100, 100)).toEqual([0, 100]);
		expect(dateTicks(0, 100, 300)).toEqual([0, 50, 100]);
		expect(dateTicks(0, 400, 2000)).toEqual([0, 100, 200, 300, 400]);
	});
});

describe('shortDate', () => {
	it('names the day in the keeper’s time zone', () => {
		const t = Date.UTC(2026, 9, 3, 2, 0);
		expect(shortDate(t, 'UTC')).toBe('Oct 3');
		expect(shortDate(t, 'America/Los_Angeles')).toBe('Oct 2');
	});
});

describe('tipLeft', () => {
	it('sits right of the crosshair where it fits, else left of it', () => {
		expect(tipLeft(100, 200, 600)).toBe(114);
		expect(tipLeft(500, 200, 600)).toBe(286);
	});

	it('never goes past the chart’s edges', () => {
		expect(tipLeft(150, 280, 320)).toBe(0);
		expect(tipLeft(10, 400, 320)).toBe(0);
	});
});

describe('pickNearest (#369)', () => {
	const tests = [100, 300];
	const sensor = [250, 260, 270, 280, 290, 310, 320];

	it('reads a sensor sample when no test is near', () => {
		expect(pickNearest(tests, sensor, 262)).toEqual({ test: null, extra: 1 });
	});

	it('keeps to a test within reach, even with a sample closer', () => {
		expect(pickNearest(tests, sensor, 291)).toEqual({ test: 1, extra: null });
		expect(pickNearest(tests, sensor, 305)).toEqual({ test: 1, extra: null });
	});

	it('reads the nearest test away from the sensor, and works with either alone', () => {
		expect(pickNearest(tests, sensor, 120)).toEqual({ test: 0, extra: null });
		expect(pickNearest([], sensor, 300)).toEqual({ test: null, extra: 4 });
		expect(pickNearest(tests, [], 260)).toEqual({ test: 1, extra: null });
		expect(pickNearest([], [], 10)).toEqual({ test: null, extra: null });
	});
});

describe('axisDate (#386)', () => {
	const t = Date.UTC(2025, 9, 3, 12);
	const day = 86_400_000;
	it('is the month and day on a short range', () => {
		expect(axisDate(t, 'UTC', 90 * day)).toBe('Oct 3');
		expect(axisDate(t, 'UTC', 300 * day)).toBe('Oct 3');
	});
	it('says the year on a range of about a year or more', () => {
		expect(axisDate(t, 'UTC', 365 * day)).toBe('Oct 2025');
		expect(axisDate(t, 'UTC', 3 * 365 * day)).toBe('Oct 2025');
	});
});
