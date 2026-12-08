<script lang="ts">
	// The calendars' month heading (#396): tap the month or the year to jump to
	// it, so a tank started three years ago is two picks, not 36 taps of ‹.
	// Native selects: the phone's own wheel or list, and the keyboard's.
	let {
		month = $bindable(),
		min = '',
		max = ''
	}: {
		/** YYYY-MM shown */
		month: string;
		/** YYYY-MM, either or both: the months that can be picked */
		min?: string;
		max?: string;
	} = $props();

	const NAMES = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2000, i, 15)).toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' }));
	const y = $derived(Number(month.slice(0, 4)));
	const m = $derived(Number(month.slice(5, 7)));
	const thisYear = new Date().getUTCFullYear();
	const years = $derived.by(() => {
		const lo = min ? Number(min.slice(0, 4)) : Math.min(y, thisYear) - 30;
		const hi = max ? Number(max.slice(0, 4)) : Math.max(y, thisYear) + 5;
		const out: number[] = [];
		for (let i = hi; i >= Math.min(lo, y); i--) out.push(i);
		return out;
	});
	const key = (yy: number, mm: number) => `${yy}-${String(mm).padStart(2, '0')}`;
	const outside = (k: string) => (!!min && k < min.slice(0, 7)) || (!!max && k > max.slice(0, 7));
	// a year whose same month is out of bounds lands on the nearest month in bounds
	function go(yy: number, mm: number) {
		let k = key(yy, mm);
		if (min && k < min.slice(0, 7)) k = min.slice(0, 7);
		if (max && k > max.slice(0, 7)) k = max.slice(0, 7);
		month = k;
	}
</script>

<div class="month-pick">
	<label>
		<span class="sr-only">Month</span>
		<select value={m} onchange={(e) => go(y, Number(e.currentTarget.value))}>
			{#each NAMES as name, i (name)}<option value={i + 1} disabled={outside(key(y, i + 1))}>{name}</option>{/each}
		</select>
	</label>
	<label>
		<span class="sr-only">Year</span>
		<select value={y} onchange={(e) => go(Number(e.currentTarget.value), m)}>
			{#each years as yy (yy)}<option value={yy}>{yy}</option>{/each}
		</select>
	</label>
</div>

<style>
	.month-pick {
		display: flex;
		align-items: center;
	}
	/* "December ▾ 2026 ▾": the heading's own words, each a menu */
	select {
		appearance: none;
		-webkit-appearance: none;
		min-height: 44px;
		padding: 0 16px 0 4px;
		border: none;
		background-color: transparent;
		background-image:
			linear-gradient(45deg, transparent 50%, var(--text-muted) 50%),
			linear-gradient(135deg, var(--text-muted) 50%, transparent 50%);
		background-position:
			calc(100% - 9px) 54%,
			calc(100% - 5px) 54%;
		background-size: 4px 4px;
		background-repeat: no-repeat;
		font: inherit;
		font-size: 16px;
		font-weight: 800;
		color: var(--text);
		cursor: pointer;
		field-sizing: content;
	}
	select:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
</style>
