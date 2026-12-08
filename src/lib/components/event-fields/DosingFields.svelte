<script lang="ts">
	// A dose (14): product, amount and unit, then what was dosed before and the product's Reorder link.
	// A new one can take more products (#389): a row each, saved as one entry per product.
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import { DOSING_UNITS } from '$lib/events';
	import { doseHint as hintFor, lastDoseOf, listOf, productChoices as choicesOf, valueOf, type FormValues, type RecentDose } from '../event-form';

	let {
		mode,
		product = $bindable(),
		values,
		errors,
		recentProducts,
		productLinks,
		timeZone
	}: {
		mode: 'new' | 'edit';
		/** the product typed (the offline queue and the dosing routine read it) */
		product: string;
		values: FormValues;
		errors: Record<string, string>;
		recentProducts: RecentDose[];
		/** Saved products (Settings → Products): dosing one shows its Reorder link */
		productLinks: { name: string; url: string }[];
		timeZone: string;
	} = $props();

	let amount = $state(untrack(() => valueOf(values, 'amount')));
	let dosingUnit = $state(untrack(() => valueOf(values, 'unit') || 'mL'));
	const lastDose = $derived(lastDoseOf(recentProducts, product));
	// what the Product field offers (#73): recently dosed first, then saved products not dosed yet
	const productChoices = $derived(choicesOf(recentProducts, productLinks));
	function pickProduct(name: string) {
		product = name;
		const r = recentProducts.find((x) => x.product === name);
		if (typeof r?.unit === 'string') dosingUnit = r.unit;
		// and the amount it was last dosed at, still to be changed (#379)
		if (r?.amount != null && r.amount !== '') amount = String(r.amount);
	}
	const savedLink = $derived(productLinks.find((l) => l.name.trim().toLowerCase() === product.trim().toLowerCase()));
	const doseHint = $derived(hintFor(recentProducts, product, productChoices.length, timeZone));

	// more products, dosed at the same time (#389); after an error, the rows as typed
	let more = $state(
		untrack(() => {
			const units = listOf(values, 'more_unit');
			const amounts = listOf(values, 'more_amount');
			return listOf(values, 'more_product').map((p, i) => ({ product: p, amount: amounts[i] ?? '', unit: units[i] || 'mL' }));
		})
	);
	const addMore = () => (more = [...more, { product: '', amount: '', unit: dosingUnit }]);
	const removeMore = (i: number) => (more = more.filter((_, j) => j !== i));
	function pickMore(i: number) {
		const r = recentProducts.find((x) => x.product.toLowerCase() === more[i].product.trim().toLowerCase());
		if (typeof r?.unit === 'string') more[i].unit = r.unit;
		if (r?.amount != null && r.amount !== '' && !more[i].amount) more[i].amount = String(r.amount);
	}
</script>

<div class="dose">
	<div class="field product">
		<label class="label" for="product">Product</label>
		<input class="input" id="product" name="product" bind:value={product} list="recent-products" maxlength="80" autocomplete="off" placeholder="e.g. All-in-one fertilizer" aria-invalid={!!errors.product} />
		<datalist id="recent-products">
			{#each productChoices as name, i (i)}<option value={name}></option>{/each}
		</datalist>
		{#if productChoices.length && !product}
			<div class="chips">
				{#each productChoices.slice(0, 8) as name, i (i)}
					<button type="button" class="chip" onclick={() => pickProduct(name)}>{name}</button>
				{/each}
			</div>
		{/if}
		{#if errors.product}<span class="error-text">✕ {errors.product}</span>{/if}
	</div>
	<div class="field">
		<label class="label" for="amount">Amount</label>
		<input class="input" id="amount" name="amount" inputmode="decimal" autocomplete="off" bind:value={amount} aria-invalid={!!errors.amount} />
		{#if errors.amount}<span class="error-text">✕ {errors.amount}</span>{/if}
	</div>
	<div class="field">
		<label class="label" for="unit">Unit</label>
		<select class="input" id="unit" name="unit" bind:value={dosingUnit}>
			{#each DOSING_UNITS as u (u)}<option value={u}>{u}</option>{/each}
		</select>
	</div>
</div>
{#if doseHint}<span class="hint">{doseHint}</span>{/if}
{#if mode === 'new'}
	{#if more.length}
		<div class="more">
			{#each more as row, i (i)}
				<div class="more-row">
					<label class="sr-only" for="more-product-{i}">Product {i + 2}</label>
					<input class="input" id="more-product-{i}" name="more_product" list="recent-products" maxlength="80" autocomplete="off" placeholder="Product" bind:value={row.product} onchange={() => pickMore(i)} aria-invalid={!!errors[`more_${i}`]} />
					<label class="sr-only" for="more-amount-{i}">Amount of product {i + 2}</label>
					<input class="input" id="more-amount-{i}" name="more_amount" inputmode="decimal" autocomplete="off" placeholder="Amount" bind:value={row.amount} />
					<label class="sr-only" for="more-unit-{i}">Unit of product {i + 2}</label>
					<select class="input" id="more-unit-{i}" name="more_unit" bind:value={row.unit}>
						{#each DOSING_UNITS as u (u)}<option value={u}>{u}</option>{/each}
					</select>
					<button type="button" class="btn-icon" aria-label="Remove {row.product || `product ${i + 2}`}" onclick={() => removeMore(i)}>✕</button>
					{#if errors[`more_${i}`]}<span class="error-text">✕ {errors[`more_${i}`]}</span>{/if}
				</div>
			{/each}
		</div>
	{/if}
	<button type="button" class="btn-text add-more" onclick={addMore}>+ Add another product</button>
{/if}
{#if mode === 'new'}<a class="hint calc-link" href="/calculators?tank={page.url.searchParams.get('tank') ?? ''}#dose">What does this dose add? Dose → ppm ›</a>{/if}
{#if mode === 'new'}<a class="hint calc-link" href="/settings/products">Manage products ›</a>{/if}
{#if mode === 'new' && savedLink}
	<a class="reorder" href={savedLink.url} target="_blank" rel="noopener noreferrer"
		>Reorder {savedLink.name}<span aria-hidden="true"> ↗</span><span class="sr-only"> (opens in a new tab)</span></a
	>
{:else if mode === 'new' && lastDose}
	<!-- a product dosed before is one worth a link -->
	<a class="reorder" href="/settings/products?name={encodeURIComponent(product.trim())}#add">Save a reorder link</a>
{/if}

<style>
	.hint {
		margin: 0;
		font-size: 13px;
		color: var(--text-muted);
	}
	/* "Reorder Seachem Prime ↗" under the dosing fields */
	.reorder {
		align-self: flex-start;
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		margin: -12px 0 -8px;
		font-size: 14px;
		font-weight: 800;
	}

	/* more products (#389): product wide, amount and unit small, ✕ to take a row out */
	.more {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.more-row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 84px 88px 44px;
		gap: 6px;
		align-items: center;
	}
	.more-row .error-text {
		grid-column: 1 / -1;
	}
	.more-row .btn-icon {
		width: 44px;
		height: 44px;
		color: var(--text-muted);
	}
	.add-more {
		align-self: flex-start;
		min-height: 44px;
		margin-top: -8px;
		padding: 0;
		font-size: 14px;
		font-weight: 800;
	}

	/* ── Product, amount, unit (one row on desktop) ── */
	.dose {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 18px 12px;
		align-items: start;
	}
	.product {
		grid-column: 1 / -1;
	}

	@media (min-width: 1024px) {
		.dose {
			grid-template-columns: minmax(0, 1fr) 120px 110px;
			gap: 12px;
		}
		.product {
			grid-column: auto;
		}
	}
</style>
