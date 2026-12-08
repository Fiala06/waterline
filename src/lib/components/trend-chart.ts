// The charts' arithmetic and words (#120, #264): ticks and scales, which reading
// is nearest, the zones' labels, the readout's status and place, the keys.
// Pure, so TrendChart, OverlayChart and EventLanes draw and wire, and
// TrendChart.test.ts covers these.
import { paramStatus, statusShort } from '$lib/status';
import { formatNumber } from '$lib/units';

export interface Band {
	min: number | null;
	max: number | null;
}

/** About `count` round values across lo…hi, for the side axis; never fewer than two. */
export function niceTicks(lo: number, hi: number, count: number): number[] {
	const span = hi - lo;
	if (!(span > 0) || count < 1) return [];
	const raw = span / count;
	const mag = 10 ** Math.floor(Math.log10(raw));
	const steps = [0.5, 1, 2, 2.5, 5, 10].map((m) => m * mag);
	const within = (step: number) => {
		const out: number[] = [];
		for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v * 1e6) / 1e6 || 0);
		return out;
	};
	// the round step nearest the ideal one, then a smaller one if that leaves just one number
	const i = steps.reduce((best, s, j) => (Math.abs(Math.log(s / raw)) < Math.abs(Math.log(steps[best] / raw)) ? j : best), 0);
	const out = within(steps[i]);
	return out.length >= 2 || i === 0 ? out : within(steps[i - 1]);
}

/** Which of the points (their x positions, left to right) is nearest to px. */
export function nearestIndex(xs: number[], px: number): number {
	let lo = 0;
	let hi = xs.length - 1;
	while (hi - lo > 1) {
		const mid = (lo + hi) >> 1;
		if (xs[mid] < px) lo = mid;
		else hi = mid;
	}
	return Math.abs(xs[hi] - px) < Math.abs(xs[lo] - px) ? hi : lo;
}

/** How near (px) the pointer must be to a test for it to win over a closer extra point. */
export const TEST_REACH = 12;

/** Which the pointer lands on: a test (by index), an extra point, or nothing. */
export function pickNearest(xs: number[], extra: number[], px: number): { test: number | null; extra: number | null } {
	const t = xs.length ? nearestIndex(xs, px) : null;
	const e = extra.length ? nearestIndex(extra, px) : null;
	if (e == null) return { test: t, extra: null };
	if (t == null) return { test: null, extra: e };
	const dt = Math.abs(xs[t] - px);
	const de = Math.abs(extra[e] - px);
	return dt <= Math.max(de, TEST_REACH) ? { test: t, extra: null } : { test: null, extra: e };
}

/** "Nitrate (ppm)" up the side; just the unit when a short chart has no room for the rest. */
export function axisTitle(name: string, unit: string, room: number): string {
	const long = name ? (unit ? `${name} (${unit})` : name) : unit;
	return long.length * 6.5 <= room ? long : unit || name;
}

/** "≤ 0.25": 0 is best, anything up to the limit a trace (the ▲ Near status). */
export const zeroIsBest = (band: Band) => band.min === 0 && band.max != null && band.max > 0;
/** A band that starts above 0 has a ✕ Low zone under it. */
export const hasLowZone = (band: Band) => band.min != null && band.min > 0;

export interface ZoneLabel {
	y: number;
	title: string;
	sub: string;
	bad: boolean;
	/** the height of its zone, for how much detail fits */
	room: number;
}

/**
 * The zones named in the right-hand gutter (#74), where they fit (14px):
 * ✕ High over the band, ✓ Target in it (or ▲ Trace and ✓ 0 is best when 0
 * is best), ✕ Low under a band that starts above 0. `at` are the y positions.
 */
export function zoneLabels(
	band: Band,
	decimals: number,
	at: { top: number; bandTop: number; bandBottom: number; baseline: number; zero: number }
): ZoneLabel[] {
	const f = (v: number) => formatNumber(v, decimals);
	const mid = (a: number, b: number) => (a + b) / 2;
	const out: ZoneLabel[] = [];
	if (band.max != null) out.push({ y: mid(at.top, at.bandTop), title: '✕ High', sub: `over ${f(band.max)}`, bad: true, room: at.bandTop - at.top });
	if (zeroIsBest(band)) {
		out.push({ y: mid(at.bandTop, at.zero), title: '▲ Trace', sub: `0–${f(band.max!)}`, bad: false, room: at.zero - at.bandTop });
		out.push({ y: at.zero, title: '✓ 0 is best', sub: '', bad: false, room: 99 });
	} else {
		const range = band.min != null && band.max != null ? `${f(band.min)}–${f(band.max)}` : band.max != null ? `up to ${f(band.max)}` : `${f(band.min!)} or more`;
		out.push({ y: mid(at.bandTop, at.bandBottom), title: '✓ Target', sub: range, bad: false, room: at.bandBottom - at.bandTop });
		if (hasLowZone(band)) out.push({ y: mid(at.bandBottom, at.baseline), title: '✕ Low', sub: `under ${f(band.min!)}`, bad: true, room: at.baseline - at.bandBottom });
	}
	return out.filter((z) => z.room >= 14);
}

/** "✕ 15 over target", "▲ Near high", "✓ In range"; "" without a target. */
export function readoutStatus(v: number, band: Band, decimals: number): string {
	if (band.min == null && band.max == null) return '';
	const st = paramStatus(v, band);
	if (st.level !== 'bad') return st.level === 'ok' ? '✓ In range' : statusShort(st);
	const over = band.max != null && v > band.max;
	const diff = over ? v - band.max! : band.min! - v;
	return `✕ ${formatNumber(diff, decimals)} ${over ? 'over' : 'under'} target`;
}

/** "Today · 9:00 AM", "Oct 3, 2026": when a reading was taken, for the readout. */
export function readoutWhen(t: number, timeZone: string | undefined, withTime: boolean, now = Date.now()): string {
	const d = new Date(t);
	const dayOf = (ms: number) => new Date(ms).toLocaleDateString('en-CA', { timeZone });
	const day = dayOf(t) === dayOf(now) ? 'Today' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone });
	return withTime ? `${day} · ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone })}` : day;
}

/** The reading a key moves to (the chart is a slider): null puts the readout away, undefined isn't a chart key. */
export function keyIndex(key: string, active: number | null, end: number): number | null | undefined {
	if (key === 'ArrowRight' || key === 'ArrowUp') return Math.min(end, (active ?? -1) + 1);
	if (key === 'ArrowLeft' || key === 'ArrowDown') return Math.max(0, (active ?? end + 1) - 1);
	if (key === 'Home') return 0;
	if (key === 'End') return end;
	if (key === 'Escape') return null;
	return undefined;
}

/** Each marker's tap width: 44px, narrower where the next one is closer, so no tap area covers another's dot. */
export function tapWidths(xs: number[]): number[] {
	return xs.map((at, i) => Math.max(14, Math.min(44, ...xs.map((o, j) => (j === i ? 44 : Math.abs(o - at))))));
}

/** The tooltip's place: beside the reading at (px, py), flipped inside the chart's edges. */
export function tipStyle(px: number, py: number, width: number): string {
	const side = px < 200 ? '0' : px > width - 200 ? '-100%' : '-50%';
	const below = py < 110;
	return `left:${px}px;top:${py}px;transform:translate(${side},${below ? '14px' : 'calc(-100% - 14px)'})`;
}

/** A time axis: t → x across the plot, from `left` to `width - right` (#264). */
export function timeScale(from: number, to: number, left: number, right: number, width: number): (t: number) => number {
	return (t) => left + ((t - from) / Math.max(1, to - from)) * (width - left - right);
}

/** A value axis: v → y, `top` for d.hi down to `top + span` for d.lo (SVG's y grows downwards). */
export function valueScale(d: { lo: number; hi: number }, top: number, span: number): (v: number) => number {
	return (v) => top + (1 - (v - d.lo) / (d.hi - d.lo || 1)) * span;
}

/** The dates along the bottom: from `from` to `to`, about 90px apart in `room`, two to five of them. */
export function dateTicks(from: number, to: number, room: number): number[] {
	const n = Math.max(2, Math.min(5, Math.floor(room / 90)));
	return Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1));
}

/** "Oct 3": a date on the axis and in a marker's name. */
export function shortDate(t: number, timeZone: string | undefined): string {
	return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone });
}

/** Past this, a date on the axis needs its year: "Oct 3" could be either autumn (#386). */
export const YEAR_ON_AXIS_MS = 300 * 86_400_000;

/** A date on the axis: "Oct 3", or "Oct 2025" on a range of about a year or more. */
export function axisDate(t: number, timeZone: string | undefined, span: number): string {
	return span > YEAR_ON_AXIS_MS ? new Date(t).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone }) : shortDate(t, timeZone);
}

/** A readout's left edge beside the crosshair at px: to its right where it fits, else to its left, never past the chart's edges. */
export function tipLeft(px: number, tipWidth: number, width: number): number {
	const left = px + 14 + tipWidth <= width ? px + 14 : px - 14 - tipWidth;
	return Math.max(0, Math.min(left, width - tipWidth));
}

/** Markers too close to tap apart (#395): under this many px, the same kind of event shares one marker. */
export const MARKER_GROUP_PX = 14;

/**
 * Event markers as they're drawn: each on its own, or with the ones of the
 * same kind beside it (closer than MARKER_GROUP_PX) as one, "3 doses" (#395).
 * In time order; `x` is where the group sits (its middle).
 */
export function groupMarkers<M extends { t: number; kind?: string }>(markers: M[], x: (t: number) => number, gap = MARKER_GROUP_PX): { x: number; items: M[] }[] {
	const groups: { x: number; items: M[]; last: number }[] = [];
	const open = new Map<string, (typeof groups)[number]>();
	for (const m of [...markers].sort((a, b) => a.t - b.t)) {
		const at = x(m.t);
		const kind = m.kind ?? 'other';
		const g = open.get(kind);
		if (g && at - g.last < gap) {
			g.items.push(m);
			g.last = at;
			continue;
		}
		const ng = { x: at, items: [m], last: at };
		groups.push(ng);
		open.set(kind, ng);
	}
	return groups.map((g) => ({ x: (x(g.items[0].t) + g.last) / 2, items: g.items }));
}

const GROUP_NOUN: Record<string, [string, string]> = {
	water_change: ['water change', 'water changes'],
	dosing: ['dose', 'doses'],
	co2: ['CO₂ change', 'CO₂ changes'],
	light: ['light change', 'light changes'],
	trim: ['plant trim', 'plant trims'],
	maintenance: ['maintenance entry', 'maintenance entries'],
	algae: ['algae entry', 'algae entries']
};

/** "3 doses", "2 water changes", "4 entries". */
export function markerGroupLabel(kind: string | undefined, n: number): string {
	const [one, many] = GROUP_NOUN[kind ?? ''] ?? ['entry', 'entries'];
	return `${n} ${n === 1 ? one : many}`;
}
