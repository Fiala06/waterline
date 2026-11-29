import { describe, expect, it } from 'vitest';
import { doseDue, doseDueOn, doseLabel, dosesLabel, doseMarks, isDoseDay, nextDoseText, startFrom, type DoseSpec } from './dosers';

const thrive: DoseSpec = { product: 'Thrive+', amountMl: 1, at: '10:00', seconds: 30, weekdays: null, paused: false };
const mwf: DoseSpec = { ...thrive, product: 'Excel', amountMl: 2.5, seconds: null, weekdays: '1,3,5' };

describe("a doser's doses (#196)", () => {
	it('writes the dose in words', () => {
		expect(doseLabel(thrive)).toBe('Thrive+ 1 mL at 10:00 every day · runs 30 s');
		expect(doseLabel(mwf)).toBe('Excel 2.5 mL at 10:00 Mon, Wed, Fri');
		expect(doseLabel({ ...mwf, weekdays: '1,2,3,4,5', paused: true })).toBe('Excel 2.5 mL at 10:00 Mon–Fri · paused');
		// every day written out is every day
		expect(doseLabel({ ...thrive, weekdays: '0,1,2,3,4,5,6', seconds: null })).toBe('Thrive+ 1 mL at 10:00 every day');
		expect(dosesLabel([thrive, mwf])).toBe('Thrive+ 1 mL at 10:00 every day · runs 30 s; Excel 2.5 mL at 10:00 Mon, Wed, Fri');
		expect(dosesLabel([])).toBe('nothing');
	});

	it('knows its days', () => {
		// 2026-10-19 is a Monday
		expect(isDoseDay(thrive, '2026-10-19')).toBe(true);
		expect(isDoseDay(mwf, '2026-10-19')).toBe(true);
		expect(isDoseDay(mwf, '2026-10-20')).toBe(false);
		expect(isDoseDay(mwf, '2026-10-21')).toBe(true);
	});

	it('is due once its time comes, once a day, on its days, unless paused', () => {
		const d = { ...thrive, lastLoggedOn: '2026-10-18' };
		expect(doseDue(d, { date: '2026-10-19', time: '09:55' })).toBe(false);
		expect(doseDue(d, { date: '2026-10-19', time: '10:00' })).toBe(true);
		expect(doseDue(d, { date: '2026-10-19', time: '15:30' })).toBe(true);
		expect(doseDue({ ...d, lastLoggedOn: '2026-10-19' }, { date: '2026-10-19', time: '15:30' })).toBe(false);
		expect(doseDue({ ...d, lastLoggedOn: null }, { date: '2026-10-19', time: '10:00' })).toBe(true);
		expect(doseDue({ ...d, paused: true }, { date: '2026-10-19', time: '10:00' })).toBe(false);
		// not a Tuesday
		expect(doseDue({ ...mwf, lastLoggedOn: null }, { date: '2026-10-20', time: '12:00' })).toBe(false);
		expect(doseDue({ ...mwf, lastLoggedOn: null }, { date: '2026-10-21', time: '12:00' })).toBe(true);
	});

	it("logs a dose set for the day's last minutes just after midnight (#231)", () => {
		const late = { ...thrive, at: '23:58', lastLoggedOn: '2026-10-18' };
		// the last run of the 19th came at 23:56: nothing then
		expect(doseDueOn(late, { date: '2026-10-19', time: '23:56' })).toBeNull();
		// the first run of the 20th logs the 19th's
		expect(doseDueOn(late, { date: '2026-10-20', time: '00:01' })).toBe('2026-10-19');
		expect(doseDueOn({ ...late, lastLoggedOn: '2026-10-19' }, { date: '2026-10-20', time: '00:06' })).toBeNull();
		// a run that did come after it logged it on the day
		expect(doseDueOn(late, { date: '2026-10-19', time: '23:59' })).toBe('2026-10-19');
		// a day the server missed entirely, or a dose at an ordinary time, isn't made up
		expect(doseDueOn(late, { date: '2026-10-20', time: '09:00' })).toBeNull();
		expect(doseDueOn({ ...thrive, lastLoggedOn: '2026-10-18' }, { date: '2026-10-20', time: '00:01' })).toBeNull();
		// not on a day it isn't made
		expect(doseDueOn({ ...mwf, at: '23:58', lastLoggedOn: null }, { date: '2026-10-21', time: '00:01' })).toBeNull();
		expect(doseDueOn({ ...late, paused: true }, { date: '2026-10-20', time: '00:01' })).toBeNull();
	});

	it('starts from the next time: a dose set up after its time is not logged for today', () => {
		expect(startFrom(thrive, { date: '2026-10-19', time: '15:00' }, null)).toBe('2026-10-19');
		expect(startFrom(thrive, { date: '2026-10-19', time: '09:00' }, null)).toBe(null);
		// one logged today, moved later: still logged for today
		expect(startFrom({ at: '16:00' }, { date: '2026-10-19', time: '12:00' }, '2026-10-19')).toBe('2026-10-19');
		expect(startFrom(thrive, { date: '2026-10-19', time: '12:00' }, '2026-10-18')).toBe('2026-10-19');
	});

	it('says when the next one is', () => {
		expect(nextDoseText({ ...thrive, lastLoggedOn: null }, { date: '2026-10-19', time: '08:00' })).toBe('Next today at 10:00');
		expect(nextDoseText({ ...thrive, lastLoggedOn: '2026-10-19' }, { date: '2026-10-19', time: '12:00' })).toBe('Next tomorrow at 10:00');
		// a Tuesday: the Mon, Wed, Fri dose is next on Wednesday
		expect(nextDoseText({ ...mwf, lastLoggedOn: null }, { date: '2026-10-20', time: '12:00' })).toBe('Next tomorrow at 10:00');
		expect(nextDoseText({ ...mwf, lastLoggedOn: null }, { date: '2026-10-21', time: '12:00' })).toBe('Next Fri at 10:00');
		expect(nextDoseText({ ...mwf, lastLoggedOn: null }, { date: '2026-10-23', time: '12:00' })).toBe('Next Mon at 10:00');
		expect(nextDoseText({ ...thrive, paused: true, lastLoggedOn: null }, { date: '2026-10-19', time: '08:00' })).toBe('Paused');
	});

	it('marks the day with the doses that run', () => {
		expect(doseMarks([thrive, { ...mwf, at: '10:05', paused: true }])).toEqual(['10:00']);
	});
});

describe("a doser's calibration (#371)", () => {
	it('works out the rate from a timed run', async () => {
		const { flowRate, rateText } = await import('./dosers');
		expect(flowRate(60, 2.2)).toBe(2.2);
		expect(flowRate(30, 2.5)).toBe(5);
		expect(flowRate(37, 5)).toBe(8.108);
		expect(rateText(flowRate(60, 2.2)!)).toBe('2.2 mL/min');
		// not a measure, or a rate no pump has
		expect(flowRate(0, 2)).toBeNull();
		expect(flowRate(60, 0)).toBeNull();
		expect(flowRate(-5, 2)).toBeNull();
		expect(flowRate(NaN, 2)).toBeNull();
		expect(flowRate(3600, 0.001)).toBeNull();
		expect(flowRate(1, 5000)).toBeNull();
	});

	it('turns a dose into a run time and a run time into a dose', async () => {
		const { deliveredMl, runSeconds } = await import('./dosers');
		// 0.5 mL at 2.2 mL/min is 13.6 s: a run of 14 s
		expect(runSeconds(0.5, 2.2)).toBe(14);
		expect(runSeconds(2.2, 2.2)).toBe(60);
		expect(runSeconds(1, 5)).toBe(12);
		expect(deliveredMl(60, 2.2)).toBe(2.2);
		expect(deliveredMl(120, 2.2)).toBe(4.4);
		expect(deliveredMl(150, 2.2)).toBe(5.5);
		expect(deliveredMl(30, 5)).toBe(2.5);
	});

	it('rounds the run to whole seconds and says what that run really delivers', async () => {
		const { deliveredMl, doseFromAmount, doseFromSeconds, runSeconds } = await import('./dosers');
		expect(doseFromAmount(0.5, 2.2)).toEqual({ seconds: 14, amountMl: 0.51 });
		expect(doseFromSeconds(14, 2.2)).toEqual({ seconds: 14, amountMl: 0.51 });
		// a run typed with a fraction is a whole second too
		expect(doseFromSeconds(13.6, 2.2)).toEqual({ seconds: 14, amountMl: 0.51 });
		// never less than a second, and a very small dose keeps a third decimal rather than reading 0
		expect(runSeconds(0.001, 2.2)).toBe(1);
		expect(doseFromAmount(0.001, 0.2)).toEqual({ seconds: 1, amountMl: 0.003 });
		expect(deliveredMl(1, 2.2)).toBe(0.04);
		// what's shown comes back to the same run
		for (const rate of [0.5, 2.2, 7.3, 60]) for (const s of [1, 7, 14, 59, 600]) expect(runSeconds(deliveredMl(s, rate), rate)).toBe(s);
	});

	it("reads back what a doser was set to from its History line", async () => {
		const { parseDosesLabel } = await import('./dosers');
		expect(parseDosesLabel(dosesLabel([thrive, mwf]))).toEqual([
			{ product: 'Thrive+', amountMl: 1, at: '10:00', seconds: 30 },
			{ product: 'Excel', amountMl: 2.5, at: '10:00', seconds: null }
		]);
		expect(parseDosesLabel('NiolcG Thrive+ 0.5 mL at 10:30 every day · runs 150 s · paused')).toEqual([{ product: 'NiolcG Thrive+', amountMl: 0.5, at: '10:30', seconds: 150 }]);
		expect(parseDosesLabel('nothing')).toEqual([]);
	});
});
