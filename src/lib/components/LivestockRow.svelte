<script lang="ts">
	// One species on Add livestock (#402): its kind, the species (with its care
	// hints, #20) and how many. The form has one of these per species; the
	// date, status, source and Paid below them are shared.
	import { untrack } from 'svelte';
	import SpeciesInput from './SpeciesInput.svelte';

	type Kind = 'fish' | 'invert' | 'coral';
	let {
		key,
		n,
		numbered = false,
		tankId,
		water,
		initial = {},
		invalid = false,
		onremove
	}: {
		/** stable for the row's life: its kind radios are `kind.<key>` */
		key: string;
		/** its place, from 1 */
		n: number;
		/** more than one row: labels say which */
		numbered?: boolean;
		tankId: string;
		water: 'fresh' | 'marine' | null;
		initial?: { name?: string; scientificName?: string; count?: string; kind?: string };
		invalid?: boolean;
		onremove?: () => void;
	} = $props();

	const start = untrack(() => initial);
	let kind = $state<Kind>(start.kind === 'invert' || start.kind === 'coral' ? start.kind : 'fish');
	let count = $state<number | string>(start.count ? start.count : 1);
	const suffix = $derived(numbered ? ` ${n}` : '');

	// Care (#20): once a species is picked, its ranges and what to check against this tank, from FishBase when the server has it
	let picked = $state<{ s: string; name: string } | null>(null);
	let care = $state<{ care: { line: string; source: { name: string; url: string; license: string; licenseUrl: string } } | null; warnings: string[] } | null>(null);
	let seq = 0;
	$effect(() => {
		const p = picked;
		const c = Number(count) || 1;
		if (!p) {
			care = null;
			return;
		}
		const my = ++seq;
		const t = setTimeout(async () => {
			try {
				const r = await fetch(`/api/species/care?${new URLSearchParams({ s: p.s, name: p.name, count: String(c), tank: tankId })}`);
				if (my === seq && r.ok) care = await r.json();
			} catch {
				/* offline: no hints */
			}
		}, 150);
		return () => clearTimeout(t);
	});
</script>

<div class="lrow" class:numbered>
	<input type="hidden" name="row" value={key} />
	{#if numbered}
		<div class="row-head">
			<span class="row-n">Species {n}</span>
			{#if onremove}<button type="button" class="btn-text remove" onclick={onremove}>Remove<span class="sr-only"> species {n}</span></button>{/if}
		</div>
	{/if}
	<div class="segmented" role="group" aria-label="Kind{suffix}">
		<label><input type="radio" name="kind.{key}" value="fish" bind:group={kind} />Fish</label>
		<label><input type="radio" name="kind.{key}" value="invert" bind:group={kind} />Invert</label>
		<label><input type="radio" name="kind.{key}" value="coral" bind:group={kind} />Coral</label>
	</div>

	{#key kind}<SpeciesInput
			id="species-{key}"
			label="Species{suffix}"
			{kind}
			{water}
			initialName={start.name ?? ''}
			initialScientific={start.scientificName ?? ''}
			{invalid}
			onpick={(p) => (picked = p)}
		/>{/key}
	{#if care && (care.care || care.warnings.length)}
		<div class="care" aria-live="polite">
			{#if care.care}
				<p class="care-line"><b>{picked?.name}</b> · {care.care.line}</p>
			{/if}
			{#each care.warnings as w (w)}<p class="care-warn">{w}</p>{/each}
			{#if care.care}
				<p class="care-src">Care ranges from <a href={care.care.source.url} target="_blank" rel="noopener noreferrer">{care.care.source.name}</a> · <a href={care.care.source.licenseUrl} target="_blank" rel="noopener noreferrer">{care.care.source.license}</a></p>
			{/if}
		</div>
	{/if}

	<div class="field count-field">
		<label class="label" for="count-{key}">Count{suffix}</label>
		<div class="count-stepper">
			<!-- typing makes it a string, hence Number() -->
			<button type="button" aria-label="Fewer{suffix}" disabled={Number(count) <= 1} onclick={() => (count = Math.max(1, Number(count) - 1))}>−</button>
			<input id="count-{key}" name="count" inputmode="numeric" bind:value={count} />
			<button type="button" aria-label="More{suffix}" onclick={() => (count = (Number(count) || 0) + 1)}>+</button>
		</div>
	</div>
</div>

<style>
	.lrow {
		display: flex;
		flex-direction: column;
		gap: 18px;
	}
	/* rows after the first: a 1px divider, like a section's rows */
	.lrow.numbered + :global(.lrow.numbered) {
		padding-top: 18px;
		border-top: 1px solid var(--divider);
	}
	.row-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-height: 44px;
		margin-bottom: -10px;
	}
	.row-n {
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.remove {
		min-height: 44px;
		color: var(--text-muted);
	}
	/* Count takes half the width, as it did beside Added */
	.count-field {
		width: calc(50% - 6px);
	}
	/* T5: the stepper fills its field, as tall as the inputs */
	.count-stepper {
		display: flex;
		width: 100%;
		height: 52px;
		padding: 0 4px;
		background: var(--surface);
		border-color: var(--border);
	}
	.count-stepper input {
		flex: 1;
		align-self: stretch;
		width: 0;
		font-size: 18px;
		font-weight: 700;
	}
	.count-stepper button {
		font-size: 22px;
		color: var(--text-2);
		border-radius: 0;
	}
	.count-stepper button:disabled {
		color: var(--placeholder);
	}
	/* care (#20): a plain block under the species, warnings in bold with their ▲ */
	.care {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 10px 12px;
		border-left: 2px solid var(--ink);
		background: var(--surface);
	}
	.care p {
		margin: 0;
		font-size: 13px;
		line-height: 1.5;
	}
	.care-warn {
		font-weight: 700;
	}
	.care-src {
		color: var(--text-muted);
		font-size: 12px;
	}
	.care-src a {
		color: inherit;
		text-decoration: underline;
	}
	@media (min-width: 1024px) {
		.count-stepper {
			height: 44px;
		}
	}
</style>
