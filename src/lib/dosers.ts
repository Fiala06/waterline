// A doser's doses (#196): what a dosing pump puts in on its own, when, and
// whether one is due to be logged, so the equipment form, the Equipment tab
// and the scheduler agree. A dose is a product, an amount in mL, a time of
// day and the days it's made; Waterline logs each in History at its time.
import { amountText, parseWeekdays, WEEKDAYS, weekdayOf, weekdaysText } from './tasks';
import { addDays } from './time';

export interface DoseSpec {
	product: string;
	amountMl: number;
	/** "HH:MM" in the owner's time zone */
	at: string;
	/** how long the pump runs, when noted */
	seconds: number | null;
	/** "1,3,5" (0 Sunday … 6 Saturday); null or every day is every day */
	weekdays: string | null;
	paused: boolean;
}

/** Doses one doser can hold. */
export const MAX_DOSES = 8;
/** A pump runs this long at most, for the form. */
export const MAX_SECONDS = 3600;

/** The days a dose is made, or null for every day. */
export function doseDays(d: Pick<DoseSpec, 'weekdays'>): number[] | null {
	const days = parseWeekdays(d.weekdays);
	return days.length && days.length < 7 ? days : null;
}

/** Whether a dose is made on a day ('YYYY-MM-DD'). */
export const isDoseDay = (d: Pick<DoseSpec, 'weekdays'>, date: string) => {
	const days = doseDays(d);
	return !days || days.includes(weekdayOf(date));
};

/** "every day", "Mon, Wed, Fri" */
export const doseDaysText = (d: Pick<DoseSpec, 'weekdays'>) => weekdaysText(doseDays(d) ?? WEEKDAYS.map((w) => w.day));

/** "1 mL", "0.5 mL" */
export const doseAmountText = (ml: number) => amountText(ml, 'mL') ?? `${ml} mL`;

/** "Thrive+ 1 mL at 10:00 every day · runs 30 s", with "· paused" when it is. */
export function doseLabel(d: DoseSpec): string {
	return [`${d.product} ${doseAmountText(d.amountMl)} at ${d.at} ${doseDaysText(d)}`, d.seconds ? `runs ${d.seconds} s` : null, d.paused ? 'paused' : null]
		.filter(Boolean)
		.join(' · ');
}

/** Every dose in one line for History ("… ; …"), or "nothing" when there are none. */
export const dosesLabel = (list: DoseSpec[]) => (list.length ? list.map(doseLabel).join('; ') : 'nothing');

/** The wall clock where the owner is: the day and the time, as utcToZoned gives them. */
export interface LocalNow {
	date: string;
	time: string;
}

/**
 * Whether a dose is to be logged now: on one of its days, its time come, and
 * not logged yet today. The scheduler runs every few minutes, so a dose is
 * logged within minutes of its time, at its time; a day the server missed
 * entirely isn't made up (the doser dosed, but Waterline didn't see it).
 */
export function doseDue(d: DoseSpec & { lastLoggedOn: string | null }, local: LocalNow): boolean {
	return !d.paused && isDoseDay(d, local.date) && local.time >= d.at && (d.lastLoggedOn ?? '') < local.date;
}

/** Later than this, a dose's time can fall after the day's last run of the scheduler (every 5 minutes). */
const LAST_RUN = '23:55';

/**
 * The day whose dose is to be logged now, if any (#231): today's, as `doseDue`
 * says, or, in the first minutes after midnight, yesterday's when its time was
 * so late in the day that no run of the scheduler came after it.
 */
export function doseDueOn(d: DoseSpec & { lastLoggedOn: string | null }, local: LocalNow): string | null {
	if (d.paused) return null;
	const yesterday = addDays(local.date, -1);
	if (d.at > LAST_RUN && local.time < '00:15' && isDoseDay(d, yesterday) && (d.lastLoggedOn ?? '') < yesterday) return yesterday;
	return doseDue(d, local) ? local.date : null;
}

/**
 * The last-logged day a dose starts with when it's made, its time changed or
 * it's resumed: today when its time has passed (so it's logged from the next
 * time, not for a dose the doser may not have made), else what it had.
 */
export function startFrom(d: Pick<DoseSpec, 'at'>, local: LocalNow, keep: string | null): string | null {
	if (local.time < d.at) return keep;
	return keep && keep > local.date ? keep : local.date;
}

/** "Next today at 10:00", "Next tomorrow at 10:00", "Next Wed at 10:00", or "Paused". */
export function nextDoseText(d: DoseSpec & { lastLoggedOn: string | null }, local: LocalNow): string {
	if (d.paused) return 'Paused';
	for (let k = 0; k <= 7; k++) {
		const date = addDays(local.date, k);
		if (!isDoseDay(d, date)) continue;
		if (k === 0 && (local.time >= d.at || d.lastLoggedOn === date)) continue;
		const day = k === 0 ? 'today' : k === 1 ? 'tomorrow' : WEEKDAYS.find((w) => w.day === weekdayOf(date))!.short;
		return `Next ${day} at ${d.at}`;
	}
	return 'No days picked';
}

/** The times of the doses that run, for the day timeline's ticks. */
export const doseMarks = (list: DoseSpec[]) => list.filter((d) => !d.paused).map((d) => d.at);

// Calibration (#371): a doser's pump delivers so many mL a minute, measured by
// the keeper from a timed run. Once it's known, a dose's amount and its run
// time are one thing: the run is whole seconds, and the amount is what that
// run really delivers.

/** A pump's rate is kept between these, in mL a minute. */
export const MIN_FLOW = 0.1;
export const MAX_FLOW = 5000;

const round = (n: number, places: number) => Math.round(n * 10 ** places) / 10 ** places;

/** The rate from a timed run: 2.2 mL in 60 s is 2.2 mL/min. Null when either isn't a measure, or the rate is out of range. */
export function flowRate(seconds: number, ml: number): number | null {
	if (!Number.isFinite(seconds) || !Number.isFinite(ml) || seconds <= 0 || ml <= 0) return null;
	const rate = round((ml / seconds) * 60, 3);
	return rate >= MIN_FLOW && rate <= MAX_FLOW ? rate : null;
}

/** What a run delivers, in mL: 14 s at 2.2 mL/min is 0.51 mL (a very small dose keeps a third decimal). */
export function deliveredMl(seconds: number, rate: number): number {
	const ml = (seconds * rate) / 60;
	return round(ml, 2) || round(ml, 3);
}

/** How long the pump runs for an amount, in whole seconds, 1 at least: 0.5 mL at 2.2 mL/min is 14 s. */
export const runSeconds = (ml: number, rate: number) => Math.max(1, Math.round((ml / rate) * 60));

/** A dose on a calibrated doser, from the amount asked for: the run rounded to a second, and what it delivers. */
export function doseFromAmount(ml: number, rate: number): { amountMl: number; seconds: number } {
	const seconds = runSeconds(ml, rate);
	return { amountMl: deliveredMl(seconds, rate), seconds };
}

/** A dose on a calibrated doser, from its run time. */
export function doseFromSeconds(seconds: number, rate: number): { amountMl: number; seconds: number } {
	const s = Math.max(1, Math.round(seconds));
	return { amountMl: deliveredMl(s, rate), seconds: s };
}

/** "2.2 mL/min" */
export const rateText = (rate: number) => `${round(rate, 3)} mL/min`;

/**
 * The doses a History line names ("Thrive+ 0.5 mL at 10:30 every day · runs
 * 60 s; …", as `dosesLabel` writes them), read back: what a doser was set to
 * at that time, for entries logged before a run time was kept with each (#371).
 */
export function parseDosesLabel(text: string): { product: string; amountMl: number; at: string; seconds: number | null }[] {
	return text
		.split('; ')
		.map((part) => /^(.+) (\d+(?:\.\d+)?) mL at (\d\d:\d\d) .*?(?: · runs (\d+) s)?(?: · paused)?$/.exec(part.trim()))
		.filter((m): m is RegExpExecArray => !!m)
		.map((m) => ({ product: m[1], amountMl: Number(m[2]), at: m[3], seconds: m[4] ? Number(m[4]) : null }));
}
