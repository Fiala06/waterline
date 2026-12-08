<script lang="ts">
	// The event markers along a chart's top (TrendChart, OverlayChart; #264): a
	// 44px tap target each, its own glyph per kind of event (#88), a button when
	// the chart picks one (with a popover for the chosen one), else a link.
	// The same kind too close to tap apart is one marker with its count (#395):
	// it opens a list of them, "3 doses", each a link to its entry.
	import type { Snippet } from 'svelte';
	import type { Marker } from './TrendChart.svelte';
	import { groupMarkers, markerGroupLabel, shortDate, tapWidths } from './trend-chart';

	let {
		markers,
		x,
		top,
		width,
		timeZone,
		selected = null,
		onselect,
		popover
	}: {
		markers: Marker[];
		x: (t: number) => number;
		/** the y of the plot's top edge: the markers sit just above it */
		top: number;
		/** the chart's width, to keep the popover inside it */
		width: number;
		timeZone?: string;
		selected?: string | null;
		onselect?: (m: Marker) => void;
		popover?: Snippet<[Marker]>;
	} = $props();

	const chosen = $derived(markers.find((m) => m.href === selected) ?? null);
	const groups = $derived(groupMarkers(markers, x));
	const tapWidth = $derived(tapWidths(groups.map((g) => g.x)));
	/** the group whose list is open, by its first entry */
	let opened = $state<string | null>(null);
	const openGroup = $derived(groups.find((g) => g.items.length > 1 && g.items[0].href === opened) ?? null);
	const span = (g: { items: Marker[] }) => {
		const a = shortDate(g.items[0].t, timeZone);
		const b = shortDate(g.items.at(-1)!.t, timeZone);
		return a === b ? a : `${a} – ${b}`;
	};
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && (opened = null)} />

{#each groups as g, i (g.items[0].href)}
	{@const m = g.items[0]}
	{#if g.items.length > 1}
		<button
			type="button"
			class="marker group {m.kind ?? ''}"
			class:chosen={g.items.some((it) => it.href === selected) || opened === m.href}
			style:left="{g.x}px"
			style:top="{top - 10}px"
			style:--tap="{tapWidth[i]}px"
			aria-label="{markerGroupLabel(m.kind, g.items.length)}, {span(g)}"
			aria-expanded={opened === m.href}
			onclick={() => (opened = opened === m.href ? null : m.href)}
		><span class="count" aria-hidden="true">{g.items.length}</span></button>
	{:else if onselect}
		<button
			type="button"
			class="marker {m.kind ?? ''}"
			class:chosen={m.href === selected}
			style:left="{g.x}px"
			style:top="{top - 10}px"
			style:--tap="{tapWidth[i]}px"
			aria-label="{m.label}, {shortDate(m.t, timeZone)}"
			aria-pressed={m.href === selected}
			onclick={() => onselect(m)}
		></button>
	{:else}
		<a class="marker {m.kind ?? ''}" href={m.href} style:left="{g.x}px" style:top="{top - 10}px" style:--tap="{tapWidth[i]}px" title={m.label} aria-label="{m.label}, {shortDate(m.t, timeZone)}"></a>
	{/if}
{/each}
{#if openGroup}
	<div class="pop list" style:left="{Math.min(Math.max(openGroup.x - 90, 0), width - 200)}px" style:top="{top + 4}px">
		<div class="pop-head">{markerGroupLabel(openGroup.items[0].kind, openGroup.items.length)} · {span(openGroup)}</div>
		<ul>
			{#each openGroup.items as it (it.href)}
				<li><a href={it.href}><span>{it.label}</span><span class="d">{shortDate(it.t, timeZone)} ›</span></a></li>
			{/each}
		</ul>
	</div>
{:else if chosen && popover}
	<div class="pop" style:left="{Math.min(Math.max(x(chosen.t) - 90, 0), width - 200)}px" style:top="{top + 4}px">
		{@render popover(chosen)}
	</div>
{/if}

<style>
	/* a 44px target, with the 10px square drawn in its middle */
	.marker {
		position: absolute;
		z-index: 1;
		width: var(--tap, 44px);
		height: 44px;
		margin: -22px 0 0 calc(var(--tap, 44px) / -2);
		padding: 0;
		border: none;
		background: none;
	}
	.marker::before {
		content: '';
		position: absolute;
		top: 17px;
		left: calc(50% - 5px);
		width: 10px;
		height: 10px;
		box-sizing: border-box;
		background: var(--ink);
	}
	/* each overlay its own glyph (#88): a dose is a diamond, CO₂ a bar, a light a triangle,
	   a trim a cross, other maintenance a hollow square, algae a hollow diamond;
	   all in the neutral, the water change in ink */
	.marker.dosing::before {
		transform: rotate(45deg) scale(0.8);
		background: var(--neutral-600);
	}
	.marker.co2::before {
		top: 20px;
		height: 4px;
		background: var(--neutral-600);
	}
	.marker.light::before {
		background: var(--neutral-600);
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
	}
	.marker.trim::before {
		background:
			linear-gradient(45deg, transparent 38%, var(--neutral-600) 38% 62%, transparent 62%),
			linear-gradient(-45deg, transparent 38%, var(--neutral-600) 38% 62%, transparent 62%);
	}
	.marker.maintenance::before {
		background: none;
		border: 2px solid var(--neutral-600);
	}
	.marker.algae::before {
		background: none;
		border: 2px solid var(--neutral-600);
		transform: rotate(45deg) scale(0.8);
	}
	.marker:hover::before,
	.marker:focus-visible::before,
	.marker.chosen::before {
		background: var(--accent);
	}
	.marker:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -8px;
	}
	/* a group: its count beside the glyph */
	.marker.group .count {
		position: absolute;
		top: 13px;
		left: calc(50% + 7px);
		font-size: 10px;
		font-weight: 800;
		line-height: 1;
		color: var(--text);
		pointer-events: none;
	}
	/* above the latest reading's pinned tooltip */
	.pop.list {
		z-index: 4;
		padding: 8px 0 4px;
	}
	.pop-head {
		padding: 0 12px 6px;
		font-size: 12px;
		font-weight: 800;
		border-bottom: 2px solid var(--ink);
	}
	.pop ul {
		list-style: none;
		margin: 0;
		padding: 0;
		max-height: 220px;
		overflow-y: auto;
	}
	.pop li + li {
		border-top: 1px solid var(--divider);
	}
	.pop li a {
		display: flex;
		justify-content: space-between;
		gap: 8px;
		min-height: 44px;
		align-items: center;
		padding: 0 12px;
		font-size: 13px;
		color: var(--text);
	}
	.pop li .d {
		flex: none;
		color: var(--text-muted);
	}
	.pop {
		position: absolute;
		width: 200px;
		z-index: 2;
		background: var(--bg);
		border: 2px solid var(--ink);
		padding: 10px 12px;
		box-shadow: var(--shadow-md);
	}
</style>
