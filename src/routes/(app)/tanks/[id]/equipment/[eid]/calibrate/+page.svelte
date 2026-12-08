<script lang="ts">
	// Calibrate a doser's pump (#371): the rate from a timed run, what it doses
	// at that rate, and past doses recalculated on the keeper's say, after a preview.
	import { untrack } from 'svelte';
	import { enhance } from '$lib/enhance';
	import DateField from '$lib/components/DateField.svelte';
	import { flowRate, rateText } from '$lib/dosers';
	import { busyEnhance, refusal } from '$lib/forms';
	import { parseNumber } from '$lib/units';
	let { data, form } = $props();
	let busy = $state(false);
	const refused = $derived(refusal(form, 'calibrate'));
	const back = $derived(`/tanks/${data.item.tankId}/equipment/${data.item.id}`);
	// the rate as it's typed
	let seconds = $state(untrack(() => String(refused.values.seconds ?? '60')));
	let ml = $state(untrack(() => String(refused.values.ml ?? '')));
	const typed = $derived.by(() => {
		const s = parseNumber(seconds);
		const m = parseNumber(ml);
		const r = s != null && m != null ? flowRate(s, m) : null;
		return r != null ? rateText(r) : null;
	});
</script>

<svelte:head><title>Calibrate the pump · {data.item.name}</title></svelte:head>

<div class="page">
	<!-- phones; on desktop the header has the title -->
	<div class="bar hide-desk">
		<a class="cancel" href={back}>Back</a>
		<h1>Calibrate the pump</h1>
		<span aria-hidden="true"></span>
	</div>
	<div class="body">
		<p class="lede">{data.item.name}</p>

		<section aria-labelledby="pump-h">
			<h2 class="kicker" id="pump-h">Pump</h2>
			{#if data.rate}
				<div class="row"><span class="k">Rate</span><span class="v">{data.rate.text}</span></div>
				{#if data.rate.on}<div class="row"><span class="k">Calibrated</span><span class="v">{data.rate.on}</span></div>{/if}
			{:else}
				<p class="hint pad"><b class="status-warn">▲ Not calibrated</b> · A dose's amount and its run time are typed apart, so the amount logged can differ from what the pump delivers.</p>
			{/if}
			{#each data.doses as d (d.id)}
				<div class="row"><span class="k">{d.product}</span><span class="v">{d.line}</span></div>
			{/each}
		</section>

		{#if data.canChange}
			<form method="POST" action="?/calibrate" use:enhance={busyEnhance((b) => (busy = b))}>
				<h2 class="kicker">{data.rate ? 'Calibrate again' : 'Calibrate'}</h2>
				<p class="hint">Run the pump into a measuring cylinder or syringe for a set time, then enter how long it ran and how much came out.</p>
				<div class="pair">
					<div class="field">
						<label class="label" for="cal-seconds">Ran for</label>
						<div class="unit-input">
							<input id="cal-seconds" name="seconds" inputmode="decimal" autocomplete="off" required bind:value={seconds} aria-invalid={!!refused.errors.seconds} />
							<span class="unit">s</span>
						</div>
					</div>
					<div class="field">
						<label class="label" for="cal-ml">Measured</label>
						<div class="unit-input">
							<input id="cal-ml" name="ml" inputmode="decimal" autocomplete="off" required placeholder="2.2" bind:value={ml} aria-invalid={!!refused.errors.ml} />
							<span class="unit">mL</span>
						</div>
					</div>
				</div>
				{#if refused.errors.seconds}<span class="error-text" role="alert">✕ {refused.errors.seconds}</span>{/if}
				{#if refused.errors.ml}<span class="error-text" role="alert">✕ {refused.errors.ml}</span>{/if}
				{#if typed}<p class="rate" aria-live="polite">That's <b>{typed}</b></p>{/if}
				<span class="hint">Each dose keeps its run time, and its amount becomes what that run delivers. The change is kept in History. Doses already logged stay as they are.</span>
				<button class="btn btn-primary btn-lg" disabled={busy}>Save calibration</button>
			</form>
		{/if}

		{#if data.rate}
			<section aria-labelledby="recalc-h" id="recalculate">
				<h2 class="kicker" id="recalc-h">Recalculate past doses</h2>
				<p class="hint pad">Doses logged before the calibration keep the amount they were logged with. To restate them at {data.rate.text}, from each one's run time, pick the days and preview what would change.</p>
				<form method="GET" action="#recalculate" class="range">
					<div class="pair">
						<div class="field">
							<label class="label" for="recalc-from">From</label>
							<DateField name="from" id="recalc-from" value={data.recalc.from} label="From" today={data.today} max={data.today} invalid={!!data.recalc.error} />
						</div>
						<div class="field">
							<label class="label" for="recalc-to">To</label>
							<DateField name="to" id="recalc-to" value={data.recalc.to} label="To" today={data.today} max={data.today} invalid={!!data.recalc.error} />
						</div>
					</div>
					{#if data.recalc.error}<span class="error-text" role="alert">✕ {data.recalc.error}</span>{/if}
					<button class="btn">Preview what would change</button>
					{#if !data.recalc.rows}<span class="hint">Nothing changes until you confirm: the preview lists each dose, with a button to recalculate them.</span>{/if}
				</form>
				{#if data.recalc.rows}
					<h3 class="kicker sub">Preview · {data.recalc.count} of {data.recalc.rows.length} would change</h3>
					{#if data.canChange && data.recalc.count}
						<form method="POST" action="?/recalculate" class="apply" use:enhance={busyEnhance((b) => (busy = b))}>
							<input type="hidden" name="from" value={data.recalc.from} />
							<input type="hidden" name="to" value={data.recalc.to} />
							<span class="hint"><b>Nothing has changed yet.</b> Check the list below, then confirm. Each entry keeps its old amount beside the new one, and History gets a line for the change. Stock worked out from doses follows.</span>
							<button class="btn btn-primary btn-lg" disabled={busy}>Recalculate {data.recalc.count} dose{data.recalc.count === 1 ? '' : 's'}</button>
						</form>
					{/if}
					{#each data.recalc.rows as r (r.id)}
						<a class="entry" href="/entries/event/{r.id}">
							<span class="top"><b>{r.product}</b><span class="when">{r.when}</span></span>
							<span class="change" class:same={!r.changes}>
								{#if r.becomes == null}{r.was} · no run time known, left as it is
								{:else if r.changes}{r.was} → <b>{r.becomes}</b> · ran {r.ran}
								{:else}{r.was} · already right · ran {r.ran}{/if}
							</span>
						</a>
					{/each}
					{#if !data.recalc.rows.length}<p class="hint pad">This doser logged no doses in those days.</p>{/if}
				{/if}
			</section>
		{/if}
	</div>
</div>

<style>
	.page {
		max-width: 560px;
	}
	.bar {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		padding: 8px 20px;
	}
	.cancel {
		font-size: 15px;
		color: var(--text-muted);
		min-height: 44px;
		display: flex;
		align-items: center;
		justify-self: start;
	}
	h1 {
		margin: 0;
		font-size: 17px;
		font-weight: 800;
	}
	.body {
		padding: 8px 20px 24px;
		display: flex;
		flex-direction: column;
		gap: 28px;
	}
	.lede {
		margin: 0;
		font-size: 20px;
		font-weight: 800;
	}
	section,
	form {
		display: flex;
		flex-direction: column;
	}
	form {
		gap: 16px;
	}
	.kicker {
		margin: 0;
		padding-bottom: 8px;
		border-bottom: 2px solid var(--ink);
		color: var(--text);
	}
	form .kicker {
		margin-bottom: -4px;
	}
	.sub {
		margin-top: 24px;
	}
	.row {
		display: grid;
		grid-template-columns: 104px minmax(0, 1fr);
		gap: 12px;
		min-height: 44px;
		padding: 8px 0;
		align-items: center;
		border-bottom: 1px solid var(--divider);
		font-size: 15px;
	}
	.k {
		font-size: 13px;
		color: var(--text-muted);
		overflow-wrap: anywhere;
	}
	.v {
		font-weight: 700;
		overflow-wrap: anywhere;
	}
	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
	}
	.field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
	}
	.hint {
		margin: 0;
		font-size: 13px;
		line-height: 1.5;
		color: var(--text-muted);
	}
	.pad {
		padding: 10px 0;
	}
	.rate {
		margin: 0;
		font-size: 15px;
	}
	.range .btn {
		align-self: flex-start;
	}
	.apply {
		margin: 12px 0 8px;
	}
	.entry {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 2px;
		min-height: 44px;
		padding: 9px 0;
		border-bottom: 1px solid var(--divider);
		font-size: 15px;
		color: var(--text);
	}
	.top {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 12px;
	}
	.top b {
		font-weight: 700;
	}
	.when {
		font-size: 13px;
		color: var(--text-2);
		text-align: right;
	}
	.change {
		font-size: 13px;
		color: var(--text-2);
	}
	.change.same {
		color: var(--text-muted);
	}
	@media (min-width: 1024px) {
		.page {
			max-width: 880px;
			padding: 24px 32px 48px;
		}
		.body {
			padding: 0;
			max-width: 560px;
		}
	}
</style>
