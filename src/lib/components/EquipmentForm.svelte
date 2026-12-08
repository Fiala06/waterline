<script lang="ts">
	import { page } from '$app/state';
	// T3 · Add / edit equipment. Fields adapt to the type.
	import { enhance } from '$lib/enhance';
	import { busyEnhance } from '$lib/forms';
	import ConfirmDelete from '$lib/components/ConfirmDelete.svelte';
	import DateField from '$lib/components/DateField.svelte';
	import { untrack } from 'svelte';
	import DayTimeline from '$lib/components/DayTimeline.svelte';
	import FormBar from '$lib/components/FormBar.svelte';
	import WeekdayPicker from '$lib/components/WeekdayPicker.svelte';
	import { deliveredMl, MAX_DOSES, rateText, runSeconds } from '$lib/dosers';
	import { DEFAULT_SERVICE, EQUIPMENT_TYPE_LABEL, EQUIPMENT_TYPES, hoursText, isCompletePeriod, MAX_PERIODS, RAMP_OPTIONS, SERVICE_CADENCES, SPEC_FIELDS, scheduleTotalHours, serviceVerb, specUnit, type EquipmentType } from '$lib/equipment';
	import { WEEKDAYS } from '$lib/tasks';
	import { isTime } from '$lib/time';
	import { parseNumber, type UnitPrefs } from '$lib/units';

	let {
		mode,
		values,
		errors = {},
		brands = [],
		products = [],
		prefs,
		cancelHref,
		today,
		about = null,
		scanned = null,
		paid = null
	}: {
		mode: 'new' | 'edit';
		values: {
			type: EquipmentType;
			brand: string;
			model: string;
			/** the product barcode it was scanned from (#147), kept with it */
			barcode: string;
			installedAt: string;
			notes: string;
			specs: Record<string, string>;
			/** the Service reminder: "off", a preset's days, or "custom" with serviceDays */
			serviceEvery: string;
			serviceDays: string;
			/** when it runs (#25): all day, or on a schedule of periods, with a ramp for lights */
			runs: string;
			periods: { on: string; off: string }[];
			rampMin: string;
			/** a doser's doses (#196): what it puts in, how much (mL), when and on which days */
			doses: { id: string; product: string; amount: string; at: string; seconds: string; weekdays: number[]; paused: boolean }[];
			/** a doser's pump rate (#371), mL a minute, once calibrated */
			rate?: number | null;
		};
		errors?: Record<string, string>;
		brands?: { brand: string; tankName: string }[];
		/** products to offer a doser's dose: dosed on this tank before, or saved under Settings › Products */
		products?: string[];
		prefs: UnitPrefs;
		cancelHref: string;
		/** YYYY-MM-DD in the user's time zone */
		today?: string;
		/** the detail page (edit): its kicker line, service history and linked task */
		about?: {
			kicker: string;
			serviced: string | null;
			history: { id: string; title: string; note: string | null; day: string }[];
			task: { id: string; name: string; line: string; due: { text: string; level: 'ok' | 'warn' | 'bad' } | null } | null;
			/** what it cost (#148): the expenses linked to it, and where to add one */
			cost: { total: string; rows: { id: string; what: string; day: string; amount: string; receipt: boolean }[]; addHref: string };
			/** a doser (#196): the doses it logged, newest first */
			doses?: { id: string; title: string; day: string }[] | null;
			/** a doser's pump (#371): its rate and when it was calibrated, or a prompt to, and the page it's done on */
			pump?: { href: string; rate: string | null; on: string | null } | null;
			/** a CO₂ cylinder (#368): its last refill and how long a fill lasts, and the page refills are logged on */
			refill?: { href: string; line: string | null; due: { text: string; level: 'ok' | 'warn' } | null } | null;
			/** its smart plug (#203): its state, or a link to tie one; the owner's */
			plug?: { href: string; name: string | null; status: { text: string; level: string } | null } | null;
		} | null;
		/** a new item from the scanner (#147): its barcode, and the listing the lookup found, if any */
		scanned?: { code: string; title: string | null; source: string | null } | null;
		/** a new item (#402): what it cost, to Spending; the currency's symbol and what was typed */
		paid?: { symbol: string; value: string } | null;
	} = $props();
	const tankId = $derived(cancelHref.split('/')[2] ?? '');
	// "Scanned 0015561104470: Fluval 407 Performance Canister Filter · UPCitemdb"
	const scannedLine = $derived(
		!scanned
			? ''
			: scanned.title
				? `Scanned ${scanned.code}: ${scanned.title}${scanned.source ? ` · ${scanned.source}` : ''}`
				: `Scanned ${scanned.code}: nothing found for it, so type its brand and model. The barcode stays with the item.`
	);
	// the maintenance form, with this item picked (#380)
	const serviceHref = $derived(`/entries/event/new?tank=${tankId}&category=maintenance${page.params.eid ? `&equipment=${page.params.eid}` : ''}&from=${encodeURIComponent(cancelHref)}`);

	let type = $state<EquipmentType>(untrack(() => values.type));
	let brand = $state(untrack(() => values.brand));
	let model = $state(untrack(() => values.model));
	let notes = $state(untrack(() => values.notes));
	let installedAt = $state(untrack(() => values.installedAt));
	const specs = $state<Record<string, string>>(untrack(() => ({ ...values.specs })));
	let busy = $state(false);
	let serviceEvery = $state(untrack(() => values.serviceEvery));
	let serviceDays = $state(untrack(() => values.serviceDays));
	// when it runs (#25)
	let runs = $state(untrack(() => values.runs));
	let periods = $state<{ on: string; off: string }[]>(untrack(() => (values.periods.length ? values.periods.map((p) => ({ ...p })) : [{ on: '08:00', off: '16:00' }])));
	let rampMin = $state(untrack(() => values.rampMin));
	// a doser's doses (#196): rows the keeper adds and removes; one to start with, blank and skipped if left so
	const blankDose = () => ({ id: '', product: '', amount: '', at: '', seconds: '', weekdays: WEEKDAYS.map((w) => w.day), paused: false, by: '' });
	const doses = $state(untrack(() => (values.doses.length ? values.doses.map((d) => ({ ...d, weekdays: [...d.weekdays], by: '' })) : [blankDose()])));
	// calibrated (#371): a dose's amount and run time are one thing; the one changed leads, the other follows
	const rate = $derived(type === 'doser' ? (values.rate ?? null) : null);
	type DoseRow = (typeof doses)[number];
	function amountTyped(d: DoseRow) {
		if (!rate) return;
		const ml = parseNumber(d.amount);
		d.by = 'amount';
		d.seconds = ml != null && ml > 0 ? String(runSeconds(ml, rate)) : '';
	}
	function secondsTyped(d: DoseRow) {
		if (!rate) return;
		const s = parseNumber(d.seconds);
		d.by = 'seconds';
		if (s != null && s >= 1) d.amount = String(deliveredMl(Math.round(s), rate));
	}
	/** Once the amount is left: what the whole-second run really delivers. */
	function amountSet(d: DoseRow) {
		const s = parseNumber(d.seconds);
		if (!(rate && d.by === 'amount' && s != null && s >= 1)) return;
		// from here the run is what's kept, so the amount shown is never worked back into another run
		d.amount = String(deliveredMl(s, rate));
		d.by = 'seconds';
	}
	/** "runs 14 s · delivers 0.51 mL", while the amount typed isn't what the run delivers yet */
	const delivers = (d: DoseRow) => {
		const s = parseNumber(d.seconds);
		const ml = parseNumber(d.amount);
		if (!rate || s == null || s < 1 || ml == null) return null;
		const real = deliveredMl(Math.round(s), rate);
		return real !== ml ? `A run is whole seconds: ${Math.round(s)} s delivers ${real} mL.` : null;
	};
	const doseMarks = $derived(type === 'doser' ? doses.filter((d) => isTime(d.at) && !d.paused).map((d) => d.at) : []);
	const complete = $derived(periods.filter(isCompletePeriod));
	const preview = $derived(runs === 'schedule' && complete.length ? { periods: complete, rampMin: type === 'light' ? Number(rampMin) || null : null } : null);
	const previewHours = $derived(scheduleTotalHours(preview));
	// a new item's reminder follows its type (a filter monthly) until it's chosen by hand
	let serviceChosen = $state(false);
	$effect(() => {
		const d = DEFAULT_SERVICE[type] ?? 'off';
		if (mode === 'new' && !untrack(() => serviceChosen)) serviceEvery = d;
	});
	const fields = $derived(SPEC_FIELDS[type]);
	const brandMatches = $derived(
		brand.length >= 2 ? brands.filter((b) => b.brand.toLowerCase().startsWith(brand.toLowerCase()) && b.brand !== brand).slice(0, 3) : []
	);
</script>

<form
	method="POST"
	action="?/save"
	data-guard
	class="eqform"
	use:enhance={busyEnhance((b) => (busy = b))}
>
	<!-- phones; on desktop the header has the title -->
	<FormBar title={mode === 'edit' ? 'Edit equipment' : 'Add equipment'} {cancelHref} disabled={busy} />

	{#if about}
		<div class="about-head hide-phone">
			<span class="kicker">{about.kicker}{about.serviced ? ` · last serviced ${about.serviced}` : ''}</span>
			<a class="btn btn-primary" href={serviceHref}>Log service</a>
		</div>
	{/if}
	<div class="cols" class:with-side={!!about}>
	<div class="body">
		<input type="hidden" name="barcode" value={values.barcode} />
		<fieldset class="field">
			<legend class="label">Type</legend>
			<div class="chips">
				{#each EQUIPMENT_TYPES as t (t)}
					<label class="chip"><input type="radio" name="type" value={t} bind:group={type} />{EQUIPMENT_TYPE_LABEL[t]}</label>
				{/each}
			</div>
		</fieldset>

		<div class="brand">
			<div class="pair">
				<div class="field">
					<label class="label" for="eq-brand">Brand</label>
					<input class="input" id="eq-brand" name="brand" bind:value={brand} maxlength="60" autocomplete="off" aria-invalid={!!errors.brand} />
				</div>
				<div class="field">
					<label class="label" for="eq-model">Model</label>
					<input class="input" id="eq-model" name="model" bind:value={model} maxlength="60" autocomplete="off" />
				</div>
			</div>
			{#if brandMatches.length}
				<div class="suggest">
					{#each brandMatches as b (b.brand)}
						<button type="button" onclick={() => (brand = b.brand)}>
							<strong>{b.brand.slice(0, brand.length)}</strong>{b.brand.slice(brand.length)}<span class="muted">{' · used in ' + b.tankName}</span>
						</button>
					{/each}
				</div>
			{/if}
			{#if errors.brand}<span class="error-text">✕ {errors.brand}</span>{/if}
			{#if scanned}
				<p class="hint scanned">{scannedLine}</p>
			{:else if mode === 'new'}
				<p class="hint">Have the box? <a href="{cancelHref}/scan">Scan its barcode ›</a></p>
			{:else if values.barcode}
				<p class="hint">Barcode {values.barcode}</p>
			{/if}
		</div>

		{#if fields.length}
			<!-- in pairs (Filter type + Flow rate); an odd one out takes the full width -->
			<div class="specs">
				{#each fields as f, i (`${type}.${f.key}`)}
					<div class="field" class:wide={i === fields.length - 1 && i % 2 === 0}>
						<label class="label" for="spec-{f.key}">{f.label}</label>
						{#if f.kind === 'select'}
							<select class="input" id="spec-{f.key}" name="spec.{f.key}" bind:value={specs[`${type}.${f.key}`]}>
								<option value="">—</option>
								{#each f.options ?? [] as o (o)}<option value={o}>{o}</option>{/each}
							</select>
						{:else if f.kind === 'number'}
							<div class="unit-input">
								<input id="spec-{f.key}" name="spec.{f.key}" inputmode="decimal" bind:value={specs[`${type}.${f.key}`]} />
								<span class="unit">{specUnit(f, prefs)}</span>
							</div>
						{:else}
							<input class="input" id="spec-{f.key}" name="spec.{f.key}" bind:value={specs[`${type}.${f.key}`]} maxlength="80" placeholder={f.placeholder} />
						{/if}
						{#if errors[`spec.${f.key}`]}<span class="error-text">✕ {errors[`spec.${f.key}`]}</span>{/if}
					</div>
				{/each}
			</div>
		{/if}

		<div class:pair={!!paid}>
			<div class="field">
				<label class="label" for="eq-installed">Installed</label>
				<DateField name="installedAt" id="eq-installed" bind:value={installedAt} label="Installed" {today} max={today} invalid={!!errors.installedAt} />
				{#if errors.installedAt}<span class="error-text">✕ {errors.installedAt}</span>{/if}
			</div>
			{#if paid}
				<!-- what it cost (#402): an expense for the item, dated the day it went in -->
				<div class="field">
					<label class="label" for="eq-paid">Paid · optional</label>
					<div class="money">
						<span class="sym" aria-hidden="true">{paid.symbol}</span>
						<input
							class="input"
							id="eq-paid"
							name="paid"
							inputmode="decimal"
							autocomplete="off"
							placeholder="0.00"
							defaultValue={paid.value}
							aria-invalid={!!errors.paid}
							aria-describedby={errors.paid ? 'eq-paid-e' : 'eq-paid-hint'}
						/>
					</div>
					{#if errors.paid}<span class="error-text" id="eq-paid-e">✕ {errors.paid}</span>
					{:else}<span class="hint" id="eq-paid-hint">Goes in Spending</span>{/if}
				</div>
			{/if}
		</div>
		<div class="field">
			<label class="label" for="eq-notes">Notes</label>
			<textarea class="input" id="eq-notes" name="notes" rows="2" maxlength="2000" placeholder="Media, settings, where you bought it" bind:value={notes}></textarea>
		</div>

		{#if type === 'doser'}
			<!-- a doser's doses (#196): each a product, an amount, a time and its days; logged by Waterline at its time -->
			<input type="hidden" name="doses" value="1" />
			<fieldset class="field doses-set">
				<legend class="label">Doses</legend>
				<p class="hint">What it puts in on its own. Waterline logs each dose in History at its time, from the next one, and a dosing reminder for the same product is marked done by it.</p>
				{#if rate}
					<p class="hint">Calibrated at {rateText(rate)}: change the amount and the run time follows, or change the run time and the amount follows. The dose logged is what the run delivers.</p>
				{:else if mode === 'edit' && about?.pump}
					<p class="hint cal-prompt"><b class="status-warn">▲ Not calibrated</b> · The amount and the run time are typed apart, so the dose logged can differ from what the pump delivers. <a href={about.pump.href}>Calibrate the pump ›</a></p>
				{:else if mode === 'new'}
					<p class="hint">Once it's added, calibrate its pump from its page, and each dose's amount and run time stay in step.</p>
				{/if}
				{#each doses as d, i (i)}
					<div class="dose">
						<input type="hidden" name="dose.{i}.id" value={d.id} />
						{#if rate}<input type="hidden" name="dose.{i}.by" value={d.by} />{/if}
						<div class="dose-head">
							<span class="kicker">Dose {i + 1}</span>
							{#if doses.length > 1}
								<button type="button" class="btn-text x-dose" onclick={() => doses.splice(i, 1)}>Remove<span class="sr-only"> dose {i + 1}</span></button>
							{/if}
						</div>
						<div class="field">
							<label class="label" for="dose-{i}-product">Product</label>
							<input class="input" id="dose-{i}-product" name="dose.{i}.product" list="dose-products" bind:value={d.product} maxlength="80" autocomplete="off" placeholder="Thrive+" aria-invalid={!!errors[`dose.${i}.product`]} />
							{#if errors[`dose.${i}.product`]}<span class="error-text">✕ {errors[`dose.${i}.product`]}</span>{/if}
						</div>
						<div class="dose-row">
							<div class="field">
								<label class="label" for="dose-{i}-amount">Amount</label>
								<div class="unit-input">
									<input id="dose-{i}-amount" name="dose.{i}.amount" inputmode="decimal" bind:value={d.amount} oninput={() => amountTyped(d)} onchange={() => amountSet(d)} placeholder="1" aria-invalid={!!errors[`dose.${i}.amount`]} />
									<span class="unit">mL</span>
								</div>
								{#if errors[`dose.${i}.amount`]}<span class="error-text">✕ {errors[`dose.${i}.amount`]}</span>{/if}
							</div>
							<div class="field">
								<label class="label" for="dose-{i}-at">Time</label>
								<input class="input time" type="time" id="dose-{i}-at" name="dose.{i}.at" bind:value={d.at} aria-invalid={!!errors[`dose.${i}.at`]} />
								{#if errors[`dose.${i}.at`]}<span class="error-text">✕ {errors[`dose.${i}.at`]}</span>{/if}
							</div>
							<div class="field">
								<label class="label" for="dose-{i}-seconds">Runs for</label>
								<div class="unit-input">
									<input id="dose-{i}-seconds" name="dose.{i}.seconds" inputmode="numeric" bind:value={d.seconds} oninput={() => secondsTyped(d)} placeholder="30" aria-invalid={!!errors[`dose.${i}.seconds`]} />
									<span class="unit">s</span>
								</div>
								{#if errors[`dose.${i}.seconds`]}<span class="error-text">✕ {errors[`dose.${i}.seconds`]}</span>{/if}
							</div>
						</div>
						{#if delivers(d)}<span class="hint" aria-live="polite">{delivers(d)}</span>{/if}
						<!-- a group, not a fieldset: nested in one, a fieldset shrinks to its content and the chips pile up -->
						<div class="field" role="group" aria-labelledby="dose-{i}-days">
							<span class="label" id="dose-{i}-days">On these days</span>
							<WeekdayPicker name="dose.{i}.wd" bind:value={d.weekdays} invalid={!!errors[`dose.${i}.wd`]} labelSuffix="dose {i + 1}" />
							{#if errors[`dose.${i}.wd`]}<span class="error-text">✕ {errors[`dose.${i}.wd`]}</span>{/if}
						</div>
						<label class="check-row"><input type="checkbox" name="dose.{i}.paused" value="1" bind:checked={d.paused} />Paused · nothing is logged until it's on again</label>
					</div>
				{/each}
				{#if doses.length < MAX_DOSES}
					<button type="button" class="btn-text add-period" onclick={() => doses.push(blankDose())}>+ Add a dose{doses.length === 1 ? ' · another product, or a second time' : ''}</button>
				{/if}
				<datalist id="dose-products">{#each products as p, i (i)}<option value={p}></option>{/each}</datalist>
				{#if doseMarks.length}
					<div class="preview">
						<DayTimeline rows={[{ label: `${doseMarks.length} dose${doseMarks.length === 1 ? '' : 's'}`, schedule: { periods: [], rampMin: null }, marks: doseMarks }]} compact />
						<span class="hint">Each mark is a dose in the day. Changes are kept in History.</span>
					</div>
				{/if}
			</fieldset>
		{:else}
		<!-- when it runs (#25): all day, or periods in the day; lights can ramp -->
		<fieldset class="field runs">
			<legend class="label">Runs</legend>
			<div class="segmented">
				<label><input type="radio" name="runs" value="always" bind:group={runs} />All day</label>
				<label><input type="radio" name="runs" value="schedule" bind:group={runs} />On a schedule</label>
			</div>
			{#if runs === 'schedule'}
				<div class="periods">
					{#each periods as p, i (i)}
						<div class="period">
							<input class="input" type="time" name="periodOn" aria-label="Period {i + 1} on" bind:value={p.on} aria-invalid={!!errors.periods} />
							<span class="dash" aria-hidden="true">–</span>
							<input class="input" type="time" name="periodOff" aria-label="Period {i + 1} off" bind:value={p.off} aria-invalid={!!errors.periods} />
							{#if periods.length > 1}
								<button type="button" class="btn-icon x" aria-label="Remove period {i + 1}" onclick={() => (periods = periods.filter((_, j) => j !== i))}>✕</button>
							{/if}
						</div>
					{/each}
					{#if periods.length < MAX_PERIODS}
						<button type="button" class="btn-text add-period" onclick={() => (periods = [...periods, { on: '', off: '' }])}>+ Add a period{periods.length === 1 ? ' · a midday siesta, or a second run' : ''}</button>
					{/if}
				</div>
				{#if type === 'light'}
					<div class="ramp-row">
						<label class="label" for="eq-ramp">Ramp up and down</label>
						<select class="input" id="eq-ramp" name="rampMin" bind:value={rampMin}>
							{#each RAMP_OPTIONS as r (r)}<option value={String(r)}>{r === 0 ? 'None' : `${r} min`}</option>{/each}
						</select>
					</div>
				{/if}
				{#if errors.periods}<span class="error-text">✕ {errors.periods}</span>{/if}
				{#if preview}
					<div class="preview">
						<DayTimeline rows={[{ label: previewHours != null ? hoursText(previewHours) : '', schedule: preview }]} compact />
						<span class="hint">{type === 'light' ? `Photoperiod ${previewHours != null ? hoursText(previewHours) : '—'} a day; the tank's photoperiod follows it.` : `Runs ${previewHours != null ? hoursText(previewHours) : '—'} a day.`} Changes are kept in History.</span>
					</div>
				{/if}
			{:else}
				<span class="hint">{type === 'light' || type === 'co2' ? 'A timer? Set its periods here and the tank’s lights and CO₂ times follow.' : 'On a timer? Set its periods here.'}</span>
			{/if}
		</fieldset>
		{/if}

		<!-- the service reminder: a maintenance task for this item, kept in step by Save -->
		<div class="field service">
			<label class="label" for="eq-service">Service reminder</label>
			<div class="service-row">
				<select class="input" id="eq-service" name="serviceEvery" bind:value={serviceEvery} onchange={() => (serviceChosen = true)}>
					{#each SERVICE_CADENCES as c (c.value)}<option value={c.value}>{c.label}</option>{/each}
				</select>
				{#if serviceEvery === 'custom'}
					<div class="unit-input days">
						<input name="serviceDays" inputmode="numeric" bind:value={serviceDays} aria-label="Service every (days)" placeholder="28" aria-invalid={!!errors.serviceDays} />
						<span class="unit">days</span>
					</div>
				{/if}
			</div>
			{#if errors.serviceDays}<span class="error-text">✕ {errors.serviceDays}</span>{/if}
			<span class="hint">
				{#if serviceEvery === 'off'}No reminder. Log service still records the date.{:else}A task, “{serviceVerb(type)} {[brand, model].filter(Boolean).join(' ') || EQUIPMENT_TYPE_LABEL[type]}”, due again that long after each service you log.{/if}
			</span>
		</div>
		<p class="hint">Fields adapt to type: heaters get wattage, lights get photoperiod.</p>
	</div>
	{#if about}
		<aside class="side">
			{#if about.task}
				<div class="block">
					<span class="kicker">Linked task</span>
					<span class="task-name">{about.task.name}</span>
					{#if about.task.due}<span class="task-due status-{about.task.due.level}">{about.task.due.text}</span>{/if}
					<span class="task-line">{about.task.line}</span>
					<a class="ghost" href="/tasks?edit={about.task.id}">Open in Tasks ›</a>
				</div>
			{/if}
			{#if about.refill}
				<!-- a CO₂ cylinder (#368): refills are logged on their own page -->
				<div class="block">
					<span class="kicker">Cylinder</span>
					{#if about.refill.due}<span class="task-due status-{about.refill.due.level}">{about.refill.due.text}</span>{/if}
					<span class="task-line">{about.refill.line ?? 'Log each refill, and Waterline works out how long a fill lasts.'}</span>
					<a class="ghost" href={about.refill.href}>{about.refill.line ? 'Refills · log a refill ›' : 'Log a refill ›'}</a>
				</div>
			{/if}
			{#if about.plug}
				<!-- a smart plug (#203): off pauses the item, and Pause and Resume switch it -->
				<div class="block">
					<span class="kicker">Smart plug</span>
					{#if about.plug.status}
						<span class="task-name">{about.plug.name}</span>
						<span class="task-due status-{about.plug.status.level}">{about.plug.status.text}</span>
						<a class="ghost" href={about.plug.href}>Plug settings ›</a>
					{:else}
						<span class="task-line">Runs from a Shelly plug? Link it, and turning it off or on here switches the plug.</span>
						<a class="ghost" href={about.plug.href}>Link a smart plug ›</a>
					{/if}
				</div>
			{/if}
			{#if about.pump}
				<!-- a doser's pump (#371): its rate, or a prompt to calibrate it -->
				<div class="block">
					<span class="kicker">Pump</span>
					{#if about.pump.rate}
						<span class="task-name">{about.pump.rate}</span>
						<span class="task-line">{about.pump.on ? `Calibrated ${about.pump.on}. ` : ''}Each dose is logged as its run time at this rate.</span>
						<a class="ghost" href={about.pump.href}>Calibrate again · recalculate past doses ›</a>
					{:else}
						<span class="task-due status-warn">▲ Not calibrated</span>
						<span class="task-line">Time a run and measure what comes out, and the dose logged always matches what the pump delivers.</span>
						<a class="ghost" href={about.pump.href}>Calibrate the pump ›</a>
					{/if}
				</div>
			{/if}
			{#if about.doses}
				<!-- a doser (#196): what it logged -->
				<div class="log">
					<span class="kicker rule">Logged by the doser · {about.doses.length}</span>
					{#each about.doses as h (h.id)}
						<a class="log-row" href="/entries/event/{h.id}">
							<span class="log-top"><b>{h.title}</b><span class="log-day">{h.day}</span></span>
						</a>
					{/each}
					{#if !about.doses.length}<span class="none">Nothing logged yet. Each dose is logged at its time.</span>{/if}
				</div>
			{/if}
			<div class="log">
				<span class="kicker rule">Service history · {about.history.length}</span>
				{#each about.history as h (h.id)}
					<a class="log-row" href="/entries/event/{h.id}">
						<span class="log-top"><b>{h.title}</b><span class="log-day">{h.day}</span></span>
						{#if h.note}<span class="log-note">{h.note}</span>{/if}
					</a>
				{/each}
				{#if !about.history.length}<span class="none">No service logged yet.</span>{/if}
				<a class="ghost hide-desk" href={serviceHref}>Log service</a>
			</div>
			<!-- what it cost (#148): the expenses linked to this item -->
			<div class="log">
				<span class="kicker rule">Cost{about.cost.rows.length ? ` · ${about.cost.total}` : ''}</span>
				{#each about.cost.rows as x (x.id)}
					<a class="log-row" href="/tanks/{tankId}/spending/{x.id}">
						<span class="log-top"><b>{x.what}</b><span class="log-day num">{x.amount}</span></span>
						<span class="log-note">{x.day}{x.receipt ? ' · Receipt' : ''}</span>
					</a>
				{/each}
				{#if !about.cost.rows.length}<span class="none">No expense linked yet.</span>{/if}
				<a class="ghost" href={about.cost.addHref}>Add expense ›</a>
			</div>
		</aside>
	{/if}
	</div>

	<div class="foot">
		{#if mode === 'edit'}
			<button type="button" class="btn btn-danger remove" popovertarget="confirm-eq-remove">Remove</button>
		{/if}
		<a class="btn hide-phone" href={cancelHref}>Cancel</a>
		<button class="btn btn-primary save" disabled={busy}>Save</button>
	</div>
</form>

{#if mode === 'edit'}
	<ConfirmDelete
		id="confirm-eq-remove"
		trigger={false}
		title="Remove this equipment?"
		body={'It moves to past equipment and a "Removed" entry is added to History. A reminder made for it is removed too. Added by mistake? Then it goes altogether, with its History entries; anything in Spending stays.'}
		action="?/remove"
		label="Remove"
		also={{ action: '?/mistake', label: 'Added by mistake' }}
	/>
{/if}

<style>
	.eqform {
		max-width: 560px;
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
	}
	.about-head {
		display: none;
	}
	.cols {
		display: flex;
		flex-direction: column;
		gap: 20px;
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
	.brand {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.brand .hint {
		margin: 0;
		font-size: 13px;
		color: var(--text-muted);
	}
	.brand .hint a {
		color: var(--accent-text);
		text-decoration: underline;
	}
	.pair,
	.specs {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 18px 12px;
	}
	.wide {
		grid-column: 1 / -1;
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
	/* T3: brands used in other tanks, under both fields */
	.suggest {
		border: 1px solid var(--divider);
		display: flex;
		flex-direction: column;
	}
	.suggest button {
		min-height: 44px;
		padding: 10px 14px;
		text-align: left;
		font-size: 14px;
	}
	.suggest button + button {
		border-top: 1px solid var(--divider);
	}
	/* when it runs (#25) */
	.runs .segmented {
		max-width: 320px;
	}
	.periods {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin-top: 6px;
	}
	.period {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.period .input {
		width: auto;
		min-width: 0;
		flex: 1;
		max-width: 150px;
		min-height: 44px;
	}
	.dash {
		color: var(--text-muted);
	}
	.period .x {
		width: 44px;
		height: 44px;
		color: var(--text-muted);
	}
	.add-period {
		align-self: flex-start;
		min-height: 36px;
		padding: 0;
		font-size: 14px;
	}
	.ramp-row {
		display: flex;
		align-items: center;
		gap: 12px;
		margin-top: 8px;
	}
	.ramp-row .input {
		width: auto;
		min-height: 44px;
	}
	.preview {
		display: flex;
		flex-direction: column;
		gap: 6px;
		margin-top: 10px;
		padding-top: 8px;
		border-top: 1px solid var(--divider);
	}
	/* a doser's doses (#196): each under a 1px rule, its fields in a row of three, its days as chips */
	.doses-set {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.doses-set > .hint {
		margin-bottom: 2px;
	}
	.dose {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding-top: 10px;
		border-top: 1px solid var(--divider);
	}
	.dose-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 24px;
	}
	.x-dose {
		min-height: 44px;
		margin: -10px 0;
		padding: 0 4px;
		font-size: 13px;
		color: var(--text-muted);
	}
	/* amount and time side by side; how long it runs under them on a phone, beside them with room */
	.dose-row {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px;
	}
	.dose-row .time {
		min-height: 44px;
	}
	@media (min-width: 480px) {
		.dose-row {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
	.service-row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 10px;
	}
	.service-row .input {
		min-width: 0;
	}
	.days {
		width: 120px;
	}
	.service .hint {
		margin-top: 6px;
	}
	.task-due {
		font-size: 13px;
		font-weight: 800;
	}
	.hint {
		margin: 0;
		font-size: 13px;
		line-height: 1.5;
		color: var(--text-muted);
	}
	.ghost {
		align-self: flex-start;
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		padding: 0 4px;
		font-size: 14px;
		font-weight: 800;
		color: var(--accent-text);
	}
	/* the detail page's column: linked task, service history */
	.side {
		display: flex;
		flex-direction: column;
		gap: 24px;
		padding: 0 20px;
	}
	.block {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding-top: 10px;
		border-top: 2px solid var(--ink);
	}
	.task-name {
		font-size: 16px;
		font-weight: 800;
	}
	.task-line {
		font-size: 13px;
		color: var(--text-2);
	}
	.log {
		display: flex;
		flex-direction: column;
	}
	.rule {
		padding-bottom: 6px;
		border-bottom: 2px solid var(--ink);
		color: var(--text);
	}
	.log-row {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 9px 0;
		border-bottom: 1px solid var(--divider);
		font-size: 14px;
		color: var(--text);
	}
	.log-top {
		display: flex;
		justify-content: space-between;
		gap: 10px;
	}
	.log-top b {
		font-weight: 600;
	}
	.log-day {
		color: var(--text-muted);
		white-space: nowrap;
	}
	.log-note {
		font-size: 13px;
		color: var(--text-2);
	}
	.none {
		padding: 10px 0;
		font-size: 13px;
		color: var(--text-muted);
	}
	.foot {
		padding: 8px 20px calc(24px + env(safe-area-inset-bottom));
		display: flex;
		gap: 10px;
	}
	.foot .btn {
		height: 52px;
		font-size: 16px;
	}
	.save {
		flex: 1;
	}
	@media (hover: hover) {
		.suggest button:hover {
			background: var(--surface);
		}
		.ghost:hover {
			background: color-mix(in srgb, var(--accent) 10%, transparent);
		}
		.log-row:hover b {
			color: var(--accent-text);
		}
	}
	/* Desktop: a flat form under the shell's title; the detail page gets a 300px column */
	@media (min-width: 1024px) {
		.eqform {
			min-height: 0;
			max-width: 640px;
			padding: 24px 32px 40px;
		}
		.eqform:has(.with-side) {
			max-width: 1040px;
		}
		.about-head {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 16px;
			padding-bottom: 14px;
			margin-bottom: 20px;
			border-bottom: 2px solid var(--divider);
		}
		.cols.with-side {
			display: grid;
			grid-template-columns: minmax(0, 1fr) 300px;
			gap: 32px;
			align-items: start;
		}
		.body,
		.side {
			padding: 0;
		}
		.foot {
			margin-top: 20px;
			padding: 16px 0 0;
			border-top: 2px solid var(--divider);
			justify-content: flex-start;
			gap: 12px;
		}
		.foot .btn {
			height: 44px;
			font-size: 14px;
		}
		.foot .hide-phone {
			order: 2;
			border: none;
			color: var(--text-muted);
		}
		.remove {
			order: 3;
			margin-left: auto;
		}
		.save {
			order: 1;
			flex: none;
			padding: 0 22px;
		}
	}
</style>
