import { describe, expect, it } from 'vitest';
import {
	fahrenheit,
	guessUnitSystem,
	cToF,
	dghToPpm,
	dropsAsPpm,
	formatNumber,
	fToC,
	galToL,
	lToGal,
	parseNumber,
	PPM_PER_DGH,
	toDisplay,
	toStored,
	unitLabel,
	type UnitPrefs
} from './units';

const imperialDgh: UnitPrefs = { unitSystem: 'imperial', hardnessUnit: 'dgh' };
const metricPpm: UnitPrefs = { unitSystem: 'metric', hardnessUnit: 'ppm' };

describe('conversions', () => {
	it('converts temperature both ways', () => {
		expect(cToF(0)).toBe(32);
		expect(cToF(100)).toBe(212);
		expect(fToC(77)).toBeCloseTo(25);
		expect(cToF(fToC(74))).toBeCloseTo(74, 10);
	});

	it('converts volume both ways', () => {
		expect(galToL(1)).toBeCloseTo(3.7854, 4);
		expect(lToGal(galToL(40))).toBeCloseTo(40, 10);
	});

	it('uses 1 dGH = 17.848 ppm', () => {
		expect(PPM_PER_DGH).toBe(17.848);
		expect(dghToPpm(4)).toBeCloseTo(71.392);
	});
});

describe('toDisplay / toStored', () => {
	it('shows imperial temperature and volume', () => {
		expect(toDisplay(25, 'temp', imperialDgh)).toBeCloseTo(77);
		expect(toDisplay(galToL(40), 'volume', imperialDgh)).toBeCloseTo(40);
		expect(toDisplay(2.54, 'length', imperialDgh)).toBeCloseTo(1);
	});

	it('leaves metric values unchanged', () => {
		expect(toDisplay(25, 'temp', metricPpm)).toBe(25);
		expect(toDisplay(151.4, 'volume', metricPpm)).toBe(151.4);
		expect(toDisplay(91, 'length', metricPpm)).toBe(91);
	});

	it('treats hardness independently of the unit system', () => {
		expect(toDisplay(4, 'hardness', imperialDgh)).toBe(4);
		expect(toDisplay(4, 'hardness', metricPpm)).toBeCloseTo(71.392);
		expect(toDisplay(4, 'hardness', { unitSystem: 'imperial', hardnessUnit: 'ppm' })).toBeCloseTo(
			71.392
		);
	});

	it('never converts chemistry (ppm) or pH', () => {
		expect(toDisplay(35, 'none', imperialDgh)).toBe(35);
		expect(toStored(35, 'none', metricPpm)).toBe(35);
	});

	it('round-trips every quantity', () => {
		for (const q of ['volume', 'temp', 'length', 'hardness', 'none'] as const) {
			for (const prefs of [imperialDgh, metricPpm]) {
				expect(toStored(toDisplay(12.3, q, prefs), q, prefs)).toBeCloseTo(12.3, 10);
			}
		}
	});
});

describe('unitLabel', () => {
	it('labels each quantity', () => {
		expect(unitLabel('volume', imperialDgh)).toBe('gal');
		expect(unitLabel('volume', metricPpm)).toBe('L');
		expect(unitLabel('temp', imperialDgh)).toBe('°F');
		expect(unitLabel('temp', metricPpm)).toBe('°C');
		expect(unitLabel('length', imperialDgh)).toBe('in');
		expect(unitLabel('hardness', imperialDgh)).toBe('dGH');
		expect(unitLabel('hardness', imperialDgh, 'kh')).toBe('dKH');
		expect(unitLabel('hardness', metricPpm, 'kh')).toBe('ppm');
		expect(unitLabel('none', imperialDgh)).toBe('');
	});
});

describe('formatNumber', () => {
	it('rounds and trims trailing zeros', () => {
		expect(formatNumber(6.8)).toBe('6.8');
		expect(formatNumber(35.0, 0)).toBe('35');
		expect(formatNumber(76.99999, 0)).toBe('77');
		expect(formatNumber(0.25, 2)).toBe('0.25');
		expect(formatNumber(0.1, 2)).toBe('0.1');
		expect(formatNumber(-0.0001, 1)).toBe('0');
	});
});

describe('parseNumber', () => {
	it('parses user input', () => {
		expect(parseNumber('6.8')).toBe(6.8);
		expect(parseNumber(' 40 ')).toBe(40);
		expect(parseNumber('6,8')).toBe(6.8);
		expect(parseNumber('0')).toBe(0);
		expect(parseNumber(3)).toBe(3);
	});

	it('returns null for empty or invalid input', () => {
		expect(parseNumber('')).toBeNull();
		expect(parseNumber('   ')).toBeNull();
		expect(parseNumber('abc')).toBeNull();
		expect(parseNumber(null)).toBeNull();
		expect(parseNumber(undefined)).toBeNull();
	});

	it("refuses what it can't read rather than guess (#384)", () => {
		for (const bad of ['6..5', '1,000.5', '1.000,5', '1,2,3', '6,', '7 ppm', '1e3', '0x10', 'Infinity', '--5', '.'])
			expect(parseNumber(bad), bad).toBeNull();
		// a thousand, or one? Not guessed
		expect(parseNumber('1,000')).toBeNull();
		expect(parseNumber('12,500')).toBeNull();
		expect(parseNumber(NaN)).toBeNull();
	});

	it('still reads a decimal comma', () => {
		expect(parseNumber('0,125')).toBe(0.125);
		expect(parseNumber(',5')).toBe(0.5);
		expect(parseNumber('7,25')).toBe(7.25);
		expect(parseNumber('1,0255')).toBe(1.0255);
		expect(parseNumber('-1,5')).toBe(-1.5);
		expect(parseNumber('.5')).toBe(0.5);
		expect(parseNumber('5.')).toBe(5);
		// SG, where three decimals are the norm
		expect(parseNumber('1,025', { commaDecimal: true })).toBe(1.025);
		expect(parseNumber('1,2,3', { commaDecimal: true })).toBeNull();
	});
});

describe('dropsAsPpm (hardness typed in ppm that looks like drops)', () => {
	it('reads a small number as drops', () => {
		expect(dropsAsPpm(7)).toEqual({ drops: 7, ppm: 125, times10: false });
		expect(dropsAsPpm(1)).toEqual({ drops: 1, ppm: 18, times10: false });
		expect(dropsAsPpm(4.5)).toEqual({ drops: 4.5, ppm: 80, times10: false });
	});
	it('reads a round number as drops × 10', () => {
		expect(dropsAsPpm(80)).toEqual({ drops: 8, ppm: 143, times10: true });
		expect(dropsAsPpm(20)).toEqual({ drops: 2, ppm: 36, times10: true });
	});
	it('leaves what looks like ppm alone', () => {
		for (const v of [null, 0, 0.5, 7.3, 54, 143, 161, 400]) expect(dropsAsPpm(v), String(v)).toBeNull();
	});
});

// #396: temperature chosen on its own, and the units a device suggests
describe('temperature on its own', () => {
	it('follows the unit system until chosen', () => {
		expect(fahrenheit({ unitSystem: 'imperial', hardnessUnit: 'dgh' })).toBe(true);
		expect(fahrenheit({ unitSystem: 'metric', hardnessUnit: 'dgh', tempUnit: null })).toBe(false);
	});
	it('gallons with °C, and litres with °F', () => {
		const galC = { unitSystem: 'imperial', hardnessUnit: 'dgh', tempUnit: 'c' } as const;
		expect(unitLabel('volume', galC)).toBe('gal');
		expect(unitLabel('temp', galC)).toBe('°C');
		expect(toDisplay(25, 'temp', galC)).toBe(25);
		const litreF = { unitSystem: 'metric', hardnessUnit: 'dgh', tempUnit: 'f' } as const;
		expect(unitLabel('volume', litreF)).toBe('L');
		expect(toDisplay(25, 'temp', litreF)).toBe(77);
		expect(toStored(77, 'temp', litreF)).toBeCloseTo(25);
	});
	it('guesses gal or L from the language', () => {
		expect(guessUnitSystem('en-US')).toBe('imperial');
		expect(guessUnitSystem('en')).toBe('imperial');
		expect(guessUnitSystem('en-GB')).toBe('metric');
		expect(guessUnitSystem('de-DE')).toBe('metric');
		expect(guessUnitSystem('fr')).toBe('metric');
		expect(guessUnitSystem(undefined)).toBe('imperial');
	});
});
