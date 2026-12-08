<script lang="ts">
	import { enhance } from '$lib/enhance';
	import { refusal } from '$lib/forms';
	import { onMount, tick, untrack } from 'svelte';
	import DateField from '$lib/components/DateField.svelte';
	import FormBar from '$lib/components/FormBar.svelte';
	import LivestockRow from '$lib/components/LivestockRow.svelte';
	let { data, form } = $props();
	const r = $derived(refusal(form, 'add'));
	const v = (k: string) => String(r.values[k] ?? '');
	let addedAt = $state(untrack(() => data.today));

	// one row per species (#402); "Add another row" needs scripts, without them the form sends its one row
	let js = $state(false);
	onMount(() => (js = true));
	let next = 1;
	let rows = $state<{ key: string; initial: Record<string, string> }[]>(
		untrack(() => [{ key: '0', initial: { name: v('name'), scientificName: v('scientificName'), count: v('count'), kind: v('kind') } }])
	);
	async function addRow() {
		const key = String(next++);
		rows.push({ key, initial: {} });
		await tick();
		document.getElementById(`species-${key}`)?.focus();
	}
</script>

<svelte:head><title>Add livestock · {data.tank.name}</title></svelte:head>

<form method="POST" class="lform" use:enhance>
	<!-- phones; on desktop the header has the title -->
	<FormBar title="Add livestock" cancelHref="/tanks/{data.tank.id}/livestock" saveLabel="Add" />
	<div class="body">
		{#if r.message}<p class="banner banner-bad" role="alert">✕ {r.message}</p>{/if}
		{#each rows as row, i (row.key)}
			<LivestockRow
				key={row.key}
				n={i + 1}
				numbered={rows.length > 1}
				tankId={data.tank.id}
				water={data.water}
				initial={row.initial}
				invalid={!!r.message && !r.errors.paid}
				onremove={rows.length > 1 ? () => rows.splice(i, 1) : undefined}
			/>
		{/each}
		{#if js}
			<button type="button" class="btn another" onclick={addRow}>+ Add another row</button>
		{/if}

		<div class="pair">
			<div class="field">
				<label class="label" for="added">Added</label>
				<DateField name="addedAt" id="added" bind:value={addedAt} label="Added" today={data.today} max={data.today} required />
			</div>
			{#if data.paid}
				<div class="field">
					<label class="label" for="paid">Paid · optional</label>
					<div class="money">
						<span class="sym" aria-hidden="true">{data.paid.symbol}</span>
						<input
							class="input"
							id="paid"
							name="paid"
							inputmode="decimal"
							autocomplete="off"
							placeholder="0.00"
							defaultValue={v('paid')}
							aria-invalid={!!r.errors.paid}
							aria-describedby="paid-hint"
						/>
					</div>
				</div>
			{/if}
		</div>

		<fieldset class="field">
			<legend class="label">Status</legend>
			<div class="segmented">
				<label><input type="radio" name="status" value="in_tank" defaultChecked />In tank</label>
				<label><input type="radio" name="status" value="quarantine" />Quarantine</label>
			</div>
		</fieldset>

		<div class="field">
			<label class="label" for="source">Source · optional</label>
			<input class="input" id="source" name="source" maxlength="120" placeholder="Store, breeder" />
		</div>

		<p class="hint" id="paid-hint">
			Adds a "Livestock added" entry to History{#if data.paid}, and what you paid to Spending{/if}. The species list is bundled with the app and works offline; custom names are always
			allowed.
		</p>
	</div>
	<div class="foot">
		<a class="btn hide-phone" href="/tanks/{data.tank.id}/livestock">Cancel</a>
		<button class="btn btn-primary add">Add</button>
	</div>
</form>

<style>
	.lform {
		max-width: 560px;
		min-height: 100dvh;
		display: flex;
		flex-direction: column;
	}
	.body {
		flex: 1;
		padding: 8px 20px 12px;
		display: flex;
		flex-direction: column;
		gap: 18px;
	}
	legend {
		margin-bottom: 8px;
	}
	.pair {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 12px;
	}
	/* the currency before the amount, inside the field (as on Add expense) */
	.money {
		position: relative;
	}
	.money .sym {
		position: absolute;
		left: 14px;
		top: 50%;
		transform: translateY(-50%);
		color: var(--text-muted);
		font-weight: 600;
		pointer-events: none;
	}
	.money .input {
		padding-left: 34px;
	}
	.another {
		align-self: flex-start;
		min-height: 44px;
	}
	.hint {
		margin: 0;
		font-size: 13px;
		color: var(--text-faint);
		line-height: 1.5;
	}
	.foot {
		padding: 8px 20px calc(24px + env(safe-area-inset-bottom));
		display: flex;
		gap: 12px;
	}
	.add {
		flex: 1;
		height: 56px;
		border-radius: 0;
		font-size: 17px;
	}
	/* Desktop: a flat form under the shell's title, 2px rule above the footer */
	@media (min-width: 1024px) {
		.lform {
			min-height: 0;
			max-width: 640px;
			padding: 24px 32px 40px;
		}
		.body {
			padding: 0;
		}
		.foot {
			margin-top: 20px;
			padding: 16px 0 0;
			border-top: 2px solid var(--divider);
			justify-content: flex-start;
			flex-direction: row-reverse;
		}
		.foot .btn {
			height: 44px;
			font-size: 14px;
		}
		.add {
			flex: none;
			padding: 0 22px;
		}
		.foot .hide-phone {
			border: none;
			color: var(--text-muted);
		}
	}
</style>
