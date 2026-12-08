<script lang="ts">
	import { tankTypeLabel } from '$lib/types';
	import Tip from '$lib/components/Tip.svelte';
	import { enhance } from '$lib/enhance';
	import ConfirmDelete from '$lib/components/ConfirmDelete.svelte';
	import CustomParamSheet from '$lib/components/CustomParamSheet.svelte';
	import { TEST_CADENCES } from '$lib/status';
	import { LEVEL_LABEL, PARAM_GROUPS } from '$lib/params';
	import { keepValues, refusal } from '$lib/forms';

	let { data, form } = $props();
	const errors = $derived(refusal(form, 'targets').errors);

	// Derived (not an effect) so the server-rendered page shows the saved switches.
	let tracked = $derived<Record<string, boolean>>(Object.fromEntries(data.rows.map((r) => [r.id, r.tracked])));

	// G7 · custom parameter sheet
	let addOpen = $state(false);
	const custom = $derived(refusal(form, 'custom'));
	$effect(() => {
		if (custom.message) addOpen = true;
	});
</script>

<svelte:head><title>Parameters & targets · {data.tank.name}</title></svelte:head>

<div class="wrap">
	<div class="top">
		<!-- on desktop the header has "Tanks › {tank} › Parameters & targets" -->
		<a class="back hide-desk" href={data.returnTo ?? `/tanks/${data.tank.id}/settings`}>‹ {data.returnTo ? 'Back to the water test' : 'Tank setup'}</a>
		<h1 class="hide-desk">Parameters &amp; targets</h1>
		<div class="muted hide-desk">{data.tank.name} · {tankTypeLabel(data.tank.type)}</div>
		<p class="intro">
			Set your own range for each parameter. Readings outside it show
			<span class="status-bad strong">✕ out of range</span>; readings within 10% of a limit show
			<span class="status-warn strong">▲ near limit</span>. Untracked parameters are hidden from tests and charts. Test every says how often to test one: a reading older than that is due on Overview. Recommended ones are the tests for every tank of this kind; optional and advanced ones are for particular ways of keeping it.
		</p>
	</div>

	<form method="POST" action="?/save" data-guard use:enhance={keepValues}>
		{#if data.fromReview}<input type="hidden" name="from" value="review" />{:else if data.returnTo}<input type="hidden" name="from" value={data.returnTo} />{/if}
		<div class="rows">
			<!-- desktop: one table like D4 -->
			<div class="thead" aria-hidden="true"><span>Parameter</span><span>Min</span><span>Max</span><span>Unit</span><span>Test every</span><span>Track</span></div>
			{#each PARAM_GROUPS as g (g.key)}
			{@const rows = data.rows.filter((r) => r.group === g.key)}
			{#if rows.length}
			<!-- grouped by purpose (#83): Core, Water chemistry, Plant nutrients, CO₂, Custom -->
			<h2 class="ghead caps">{g.label}</h2>
			{#each rows as r (r.id)}
				<div class="prow" class:off={!tracked[r.id]}>
					<div class="p-head">
						<div class="p-name">
							<span class="nm-line"><span class="nm">{r.name}</span>{#if r.tip}<Tip text={r.tip} when={r.when?.text} label="About {r.name}" />{/if}</span>
							<span class="faint sm">{tracked[r.id] ? `${r.defaultText}${r.level ? ` · ${LEVEL_LABEL[r.level]}` : ''}` : 'Not tracked · hidden from tests'}</span>
						</div>
						<label class="switch" aria-label="Track {r.name}">
							<input
								type="checkbox"
								name="tracked_{r.id}"
								checked={tracked[r.id]}
								onchange={(e) => (tracked = { ...tracked, [r.id]: e.currentTarget.checked })}
							/>
							<span></span>
						</label>
					</div>
					<div class="range" hidden={!tracked[r.id]}>
						<label class="minmax lo">
							<span>Min</span>
							<input name="min_{r.id}" inputmode="decimal" defaultValue={r.min} aria-label="{r.name} minimum" />
						</label>
						<span class="dash" aria-hidden="true">–</span>
						<label class="minmax hi">
							<span>Max</span>
							<input name="max_{r.id}" inputmode="decimal" defaultValue={r.max} aria-label="{r.name} maximum" />
						</label>
						<span class="u">{r.unit || '—'}</span>
						<label class="every">
							<span>Test every</span>
							<select name="testEvery_{r.id}" aria-label="Test {r.name} every" value={r.testEvery}>
								{#each TEST_CADENCES as c (c.days ?? '')}<option value={c.days == null ? '' : String(c.days)}>{c.label}</option>{/each}
							</select>
						</label>
						{#if r.sensor}
							<!-- a sensor reports this parameter: its reading can be the reading of record -->
							<input type="hidden" name="sensor_{r.id}" value="1" />
							<label class="record">
								<input type="checkbox" name="record_{r.id}" checked={r.sensorRecord} />
								<span><strong>The sensor's reading is the reading.</strong> {r.sensor} reports {r.name}: its latest reading counts here as a test would, and an alert goes after 15 minutes out of range.</span>
							</label>
						{/if}
					</div>
					{#if errors[r.id]}<span class="error-text">✕ {errors[r.id]}</span>{/if}
					{#if r.isCustom}
						<button type="button" class="remove" popovertarget="confirm-rm-{r.id}">Remove {r.name}</button>
					{/if}
				</div>
			{/each}
			{/if}
			{/each}
		</div>

		<div class="foot">
			<button type="button" class="btn add" onclick={() => (addOpen = true)}>+ Add custom parameter</button>
			<button class="btn btn-primary save">Save targets</button>
			<button type="button" class="reset" popovertarget="confirm-reset">Reset to {tankTypeLabel(data.tank.type)} defaults</button>
		</div>
	</form>

	{#if data.shrimpable}
		<!-- a shrimp tank (#319): its readings tracked and in view; targets stay the keeper's to set -->
		<form class="shrimp" method="POST" action="?/shrimp">
			<div class="section-head"><h2>Shrimp tank</h2></div>
			{#if data.tank.shrimp}
				<p class="hint">✓ On: temperature, pH, GH, KH and TDS are tracked and kept in view on the water test. Turning it off only stops keeping them in view; nothing is removed.</p>
				<input type="hidden" name="on" value="0" />
				<button class="btn">Turn off</button>
			{:else}
				<p class="hint">
					Keeping shrimp? Track temperature, pH, GH, KH and TDS and keep them in view on the water test. Targets you've set stay as they are; any of these the tank hasn't got
					start without one, as Neocaridina and Caridina want different water.
				</p>
				<input type="hidden" name="on" value="1" />
				<button class="btn">Turn on shrimp readings</button>
			{/if}
		</form>
	{/if}
</div>

<ConfirmDelete
	id="confirm-reset"
	trigger={false}
	title="Reset to {tankTypeLabel(data.tank.type)} defaults?"
	body="Every target range goes back to the {tankTypeLabel(data.tank.type)} preset. Readings already logged stay as they are."
	action="?/reset"
	label="Reset"
	tone="warn"
/>

{#each data.rows.filter((r) => r.isCustom) as r (r.id)}
	<ConfirmDelete
		id="confirm-rm-{r.id}"
		trigger={false}
		title="Remove {r.name}?"
		body={r.readings
			? `Its ${r.readings} reading${r.readings === 1 ? '' : 's'} will be deleted from History. This can't be undone. To keep them, switch it off instead.`
			: 'It has no readings yet. This can\'t be undone.'}
		action="?/deleteCustom"
		fields={{ paramId: r.id }}
		label="Remove"
	/>
{/each}

<CustomParamSheet bind:open={addOpen} tankName={data.tank.name} error={custom.message || null} reusable={data.reusable} />

<style>
	.wrap {
		padding: 0 20px calc(24px + env(safe-area-inset-bottom));
	}
	.top {
		padding: 8px 0 4px;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	h1 {
		margin: 0;
		font-size: 28px;
	}
	.nm-line {
		display: inline-flex;
		align-items: center;
		gap: 7px;
	}
	.intro {
		margin: 8px 0 0;
		font-size: 14px;
		line-height: 1.5;
		max-width: 620px;
	}
	.strong {
		font-weight: 800;
	}
	.sm {
		font-size: 12px;
	}
	.rows {
		margin-top: 14px;
		display: flex;
		flex-direction: column;
		border-top: 2px solid var(--ink);
	}
	.prow {
		padding: 10px 0;
		display: flex;
		flex-direction: column;
		gap: 10px;
		border-bottom: 1px solid var(--divider);
	}
	/* a group: its name, then a 2px rule over its rows; the first sits on the list's own rule */
	.ghead {
		margin: 18px 0 0;
		padding: 0 0 6px;
		border-bottom: 2px solid var(--ink);
		font-size: 11px;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--text-muted);
	}
	.ghead:first-of-type {
		margin-top: 10px;
	}
	.prow.off .p-name,
	.prow.off .range {
		opacity: 0.55;
	}
	.p-head {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.p-name {
		flex: 1;
		display: flex;
		flex-direction: column;
	}
	.nm {
		font-size: 15px;
		font-weight: 600;
	}
	.range {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}
	/* "Test every": on phones its own line under the range */
	.every {
		flex-basis: 100%;
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 12px;
		color: var(--text-muted);
	}
	/* a sensor's reading as the reading of record: a plain checkbox with its explanation */
	.record {
		flex-basis: 100%;
		display: flex;
		align-items: flex-start;
		gap: 10px;
		font-size: 12px;
		color: var(--text-muted);
		cursor: pointer;
	}
	.record input {
		flex: none;
		width: 20px;
		height: 20px;
		margin: 1px 0 0;
		accent-color: var(--accent);
	}
	.record strong {
		color: var(--text);
	}
	.every select {
		flex: 1;
		min-width: 0;
		height: 44px;
		padding: 0 12px;
		background: var(--surface);
		border: 1px solid var(--divider);
		font-size: 15px;
		font-weight: 600;
		color: var(--text);
	}
	.every select:focus {
		outline: none;
		border-color: var(--accent);
	}
	.range[hidden] {
		display: none;
	}
	.minmax {
		flex: 1;
		min-width: 0;
		height: 44px;
		background: var(--surface);
		border: 1px solid var(--divider);
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 0 12px;
		font-size: 12px;
		color: var(--text-muted);
	}
	.minmax:focus-within {
		border-color: var(--accent);
	}
	.minmax input {
		flex: 1;
		align-self: stretch; /* the whole box is the tap target */
		min-width: 0;
		width: 100%;
		background: transparent;
		border: none;
		font-size: 16px;
		font-weight: 600;
		text-align: right;
		outline: none;
		font-variant-numeric: tabular-nums;
		color: var(--text);
	}
	.dash {
		color: var(--placeholder);
	}
	.u {
		width: 40px;
		font-size: 13px;
		color: var(--text-muted);
	}
	/* 44px to tap */
	.p-head .switch input {
		inset: -10px -4px;
	}
	.remove {
		align-self: flex-start;
		font-size: 14px;
		font-weight: 800;
		color: var(--bad);
		min-height: 44px;
		margin: -4px 0;
	}
	.foot {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding-top: 14px;
	}
	.add {
		border-style: dashed;
	}
	.shrimp {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 10px;
		margin-top: 24px;
	}
	.shrimp .hint {
		margin: 0;
		font-size: 14px;
		line-height: 1.5;
	}
	.shrimp .btn {
		min-height: 44px;
	}
	.reset {
		font-size: 14px;
		font-weight: 800;
		color: var(--text-muted);
		padding: 8px;
		min-height: 44px;
	}
	.thead {
		display: none;
	}
	/* Desktop: one table, Parameter · Min · Max · Unit · Track, beside the shell's Setup nav */
	@media (min-width: 1024px) {
		.wrap {
			max-width: 880px;
			padding: 24px 32px 48px;
		}
		.top {
			padding: 0;
		}
		.intro {
			margin: 0;
		}
		.rows {
			border-top: none;
		}
		.ghead {
			margin-top: 14px;
		}
		.thead,
		.prow {
			display: grid;
			grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr) 64px 120px 56px;
			column-gap: 12px;
			align-items: center;
		}
		.thead {
			padding: 8px 0;
			border-bottom: 2px solid var(--ink);
			font-size: 11px;
			letter-spacing: 0.08em;
			text-transform: uppercase;
			color: var(--text-muted);
		}
		.prow {
			row-gap: 6px;
			padding: 6px 0;
		}
		.p-head,
		.range {
			display: contents;
		}
		.p-name {
			grid-column: 1;
			grid-row: 1;
		}
		.lo {
			grid-column: 2;
			grid-row: 1;
		}
		.hi {
			grid-column: 3;
			grid-row: 1;
		}
		.u {
			grid-column: 4;
			grid-row: 1;
			width: auto;
		}
		.every {
			grid-column: 5;
			grid-row: 1;
			flex-basis: auto;
		}
		.every span {
			display: none;
		}
		.every select {
			width: 100%;
			font-size: 14px;
		}
		.p-head .switch {
			grid-column: 6;
			grid-row: 1;
		}
		/* the column headers say Min and Max */
		.dash,
		.minmax span {
			display: none;
		}
		.minmax input {
			font-size: 15px;
			text-align: left;
		}
		.error-text,
		.remove {
			grid-column: 1 / -1;
			justify-self: start;
		}
		.foot {
			flex-direction: row;
			align-items: center;
			gap: 12px;
			padding-top: 14px;
		}
		.add {
			margin-right: auto;
		}
		.reset {
			order: 1;
		}
		.save {
			order: 2;
		}
	}
</style>
