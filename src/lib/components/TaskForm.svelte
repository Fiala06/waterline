<script lang="ts">
	// 15 / D5 · Create or edit a task. Phones get the full-screen form (15), desktop a
	// centered card; `compact` is the docked edit pane on the Tasks page (D5). A
	// routine (#17) is a task that doses a product or feeds a food: marking it done
	// logs that in History.
	import { applyAction } from '$app/forms';
	import { enhance } from '$lib/enhance';
	import { busyEnhance } from '$lib/forms';
	import { goto } from '$app/navigation';
	import ConfirmDelete from '$lib/components/ConfirmDelete.svelte';
	import DateField from '$lib/components/DateField.svelte';
	import FormBar from '$lib/components/FormBar.svelte';
	import WeekdayPicker from '$lib/components/WeekdayPicker.svelte';
	import { untrack } from 'svelte';
	import { DOSING_UNITS } from '$lib/events';
	import { endsAfterTimes, FEED_UNITS, scheduleExamples, TRIGGER_KINDS, TRIGGER_OFFSETS, waitingText, type TriggerKind } from '$lib/tasks';
	import { addDays, fmtDate, fmtWeekday } from '$lib/time';
	import { parseNumber } from '$lib/units';

	interface Values {
		type: 'task' | 'dosing' | 'feeding';
		name: string;
		/** a course from an algae or health entry (#174) */
		fromEvent?: string;
		tankId: string;
		recurring: boolean;
		repeat: 'every' | 'days' | 'after' | 'no';
		every: string;
		unit: 'days' | 'weeks';
		weekdays: number[];
		nextDue: string;
		scheduleMode: 'completion' | 'fixed';
		onDone: 'none' | 'test' | 'water_change';
		product: string;
		amount: string;
		amountUnit: string;
		/** a course: runs until a date, or for N times */
		ends: 'never' | 'on' | 'times';
		endsOn: string;
		endsTimes: string;
		/** for a while (#171): every tempEvery days until tempUntil, then back to the usual */
		tempOn: boolean;
		tempEvery: string;
		tempUntil: string;
		/** or sooner, until a reading clears (#179): "ammonia reads 0" */
		tempClear?: string | null;
		/** days late before it's overdue (#175) */
		graceDays: string;
		/** after a log (#178): what it follows, how many days after, a dose's product */
		triggerKind: TriggerKind;
		triggerOffset: string;
		triggerProduct: string;
		/** not on water-change day (#178) */
		avoidWaterChange: boolean;
		/** a fixed or set-days task's next one moved (#173): the date it was on */
		movedFrom?: string | null;
		/** the scheduled date (next_due), to tell a moved date from a new schedule */
		scheduled?: string | null;
		/** when on its day it's pushed (#180): at the send time, around the lights, or at a time */
		remindChoice?: 'send' | 'before_lights' | 'lights_off' | 'time';
		remindTime?: string;
	}
	let {
		mode,
		tanks,
		values,
		errors = {},
		action = '',
		cancelHref,
		compact = false,
		afterSave,
		today,
		products = [],
		from = null
	}: {
		mode: 'new' | 'edit';
		/** `lights`: the tank has a light schedule, for "Before lights on" (#180) */
		tanks: { id: string; name: string; lights?: boolean }[];
		values: Values;
		errors?: Record<string, string>;
		action?: string;
		cancelHref: string;
		compact?: boolean;
		/** Where to go after a save instead of the server's redirect (the pane stays on its task). */
		afterSave?: string;
		/** YYYY-MM-DD in the user's time zone, for the date picker */
		today?: string;
		/** a dosing routine's product: saved reorder links and ones dosed before */
		products?: string[];
		/** a tank's page a new routine was started from, to go back to */
		from?: string | null;
	} = $props();

	let type = $state(untrack(() => values.type));
	let remindChoice = $state(untrack(() => values.remindChoice ?? 'send'));
	let repeat = $state(untrack(() => values.repeat));
	let weekdays = $state(untrack(() => values.weekdays));
	let every = $state(untrack(() => values.every));
	let unit = $state(untrack(() => values.unit));
	let nextDue = $state(untrack(() => values.nextDue));
	let scheduleMode = $state(untrack(() => values.scheduleMode));
	let tankId = $state(untrack(() => values.tankId));
	let onDone = $state(untrack(() => values.onDone));
	let ends = $state(untrack(() => values.ends));
	let endsOn = $state(untrack(() => values.endsOn));
	let endsTimes = $state(untrack(() => values.endsTimes));
	let tempOn = $state(untrack(() => values.tempOn));
	let tempUntil = $state(untrack(() => values.tempUntil));
	// More options starts open when anything in it isn't the default (#400)
	const moreSet = untrack(
		() =>
			(values.graceDays ?? '0') !== '0' ||
			(values.remindChoice ?? 'send') !== 'send' ||
			!!values.avoidWaterChange ||
			!!values.tempOn ||
			(values.ends ?? 'never') !== 'never' ||
			['remindTime', 'tempEvery', 'tempUntil', 'endsOn', 'endsTimes'].some((k) => !!errors[k])
	);
	// bound, so the form's other changes don't fold it back
	let moreOpen = $state(moreSet);
	let triggerKind = $state(untrack(() => values.triggerKind));
	let busy = $state(false);

	const days = $derived((parseNumber(every) ?? 0) * (unit === 'weeks' ? 7 : 1));
	// a fixed or set-days task's next date changed (#173): this one only, or the schedule
	const askScope = $derived(mode === 'edit' && !!values.scheduled && (repeat === 'days' || (repeat === 'every' && scheduleMode === 'fixed')) && nextDue !== values.scheduled);
	let scope = $state('one');
	// the examples follow the schedule that stays when only this one moves
	const examples = $derived(days > 0 && nextDue ? scheduleExamples(askScope && scope === 'one' ? values.scheduled! : nextDue, days) : null);
	const dayDate = (d: string) => fmtWeekday(d);
	const routine = $derived(type !== 'task');
	const title = $derived(
		mode === 'edit' ? (routine ? 'Edit routine' : 'Edit task') : type === 'dosing' ? 'New dosing routine' : type === 'feeding' ? 'New feeding routine' : 'New task'
	);
	const units = $derived(type === 'dosing' ? DOSING_UNITS : FEED_UNITS);
	// "After 5 times" → the day of the fifth: "ends Oct 9"
	const timesEnd = $derived.by(() => {
		const n = parseNumber(endsTimes);
		if (!n || !nextDue) return null;
		return endsAfterTimes(
			{ recurring: true, intervalDays: days || null, scheduleMode: repeat === 'days' ? 'weekdays' : scheduleMode, weekdays: weekdays.join(','), nextDue },
			n
		);
	});
	const times = $derived(type === 'dosing' ? 'doses' : type === 'feeding' ? 'feedings' : 'times');
</script>

<form
	method="POST"
	action="{action}?/save"
	data-guard
	class="tform"
	class:compact
	use:enhance={busyEnhance((b) => (busy = b), {
		after: async (result) => {
			if (result.type === 'redirect' && afterSave) await goto(afterSave, { invalidateAll: true, noScroll: true, keepFocus: true });
			// the pane posts to /tasks/[id], which `update` won't apply on /tasks: show its errors here
			else if (result.type === 'failure') await applyAction(result);
			else return false;
			return true;
		}
	})}
>
	{#if compact}
		<div class="phead">
			<div class="phead-text">
				<span class="kicker">{mode === 'edit' ? (routine ? 'Routine' : 'Task') : 'New'}</span>
				<h2>{title}</h2>
			</div>
			<a class="close" href={cancelHref} data-sveltekit-noscroll>Close ✕</a>
		</div>
	{:else}
		<FormBar {title} {cancelHref} disabled={busy} variant="log" />
	{/if}

	<div class="body">
		{#if from}<input type="hidden" name="from" value={from} />{/if}
		{#if values.fromEvent}<input type="hidden" name="fromEvent" value={values.fromEvent} />{/if}
		{#if mode === 'new'}
			<fieldset class="field">
				<legend class="sr-only">What it is</legend>
				<div class="segmented kind">
					<label><input type="radio" name="type" value="task" bind:group={type} />Task</label>
					<label><input type="radio" name="type" value="dosing" bind:group={type} />Dosing</label>
					<label><input type="radio" name="type" value="feeding" bind:group={type} />Feeding</label>
				</div>
			</fieldset>
		{/if}

		{#if routine}
			<div class="dose">
				<div class="field product">
					<label class="label" for="t-product">{type === 'dosing' ? 'Product' : 'Food'}</label>
					<input
						class="input"
						id="t-product"
						name="product"
						defaultValue={values.product}
						required
						maxlength="80"
						autocomplete="off"
						list={type === 'dosing' ? 't-products' : undefined}
						placeholder={type === 'dosing' ? 'e.g. Thrive S' : 'e.g. Micro pellets'}
						aria-invalid={!!errors.product}
					/>
					{#if type === 'dosing'}
						<datalist id="t-products">{#each products as p, i (i)}<option value={p}></option>{/each}</datalist>
					{/if}
					{#if errors.product}<span class="error-text">✕ {errors.product}</span>{/if}
				</div>
				<div class="field">
					<label class="label" for="t-amount">Amount</label>
					<input class="input" id="t-amount" name="amount" inputmode="decimal" autocomplete="off" defaultValue={values.amount} placeholder="Optional" aria-invalid={!!errors.amount} />
					{#if errors.amount}<span class="error-text">✕ {errors.amount}</span>{/if}
				</div>
				<div class="field">
					<label class="label" for="t-unit">Unit</label>
					{#key type}
						<select class="input" id="t-unit" name="amountUnit" value={values.amountUnit || (type === 'dosing' ? 'mL' : '')}>
							{#if type === 'feeding'}<option value="">—</option>{/if}
							{#each units as u (u)}<option value={u}>{u}</option>{/each}
						</select>
					{/key}
				</div>
			</div>
		{:else}
			<div class="field">
				<label class="label" for="t-name">Task</label>
				<input class="input" id="t-name" name="name" defaultValue={values.name} required maxlength="80" placeholder="e.g. Clean canister filter" aria-invalid={!!errors.name} />
				{#if errors.name}<span class="error-text">✕ {errors.name}</span>{/if}
			</div>
		{/if}

		<div class="field">
			<label class="label" for="t-tank">Tank</label>
			<select class="input" id="t-tank" name="tankId" bind:value={tankId}>
				{#each tanks as t (t.id)}<option value={t.id}>{t.name}</option>{/each}
			</select>
		</div>

		<fieldset class="field">
			<legend class="sr-only">Repeat</legend>
			<div class="segmented repeat">
				<label><input type="radio" name="recurring" value="yes" defaultChecked={repeat === 'every'} onchange={() => (repeat = 'every')} />Recurring</label>
				<label><input type="radio" name="recurring" value="days" defaultChecked={repeat === 'days'} onchange={() => (repeat = 'days')} />On days</label>
				<label><input type="radio" name="recurring" value="after" defaultChecked={repeat === 'after'} onchange={() => (repeat = 'after')} />After a log</label>
				<label><input type="radio" name="recurring" value="no" defaultChecked={repeat === 'no'} onchange={() => (repeat = 'no')} />One-off</label>
			</div>
		</fieldset>

		{#if repeat === 'days'}
			<fieldset class="field">
				<legend class="label">On these days</legend>
				<WeekdayPicker name="weekday" bind:value={weekdays} invalid={!!errors.weekdays} />
				{#if errors.weekdays}<span class="error-text">✕ {errors.weekdays}</span>{/if}
			</fieldset>
		{/if}

		{#if repeat === 'after'}
			<!-- after a log (#178): due a day or so after a water change, a dose, maintenance or a test -->
			<fieldset class="field">
				<legend class="label">Due</legend>
				<div class="follow">
					<select class="input" name="triggerOffset" value={values.triggerOffset} aria-label="How many days after" aria-invalid={!!errors.triggerOffset}>
						{#each TRIGGER_OFFSETS as n (n)}<option value={String(n)}>{n === 0 ? 'The day of' : `${n} day${n === 1 ? '' : 's'} after`}</option>{/each}
					</select>
					<select class="input" name="triggerKind" bind:value={triggerKind} aria-label="What it follows" aria-invalid={!!errors.triggerKind}>
						{#each TRIGGER_KINDS as k (k.value)}<option value={k.value}>{k.value === 'maintenance' ? 'maintenance' : `a ${k.word}`}</option>{/each}
					</select>
				</div>
				{#if triggerKind === 'dosing'}
					<div class="follow-of">
						<label class="times-word" for="t-trigger-product">of</label>
						<input class="input" id="t-trigger-product" name="triggerProduct" defaultValue={values.triggerProduct} maxlength="80" autocomplete="off" list="t-trigger-products" placeholder="Any product" />
						<datalist id="t-trigger-products">{#each products as p, i (i)}<option value={p}></option>{/each}</datalist>
					</div>
				{/if}
				{#if errors.triggerOffset}<span class="error-text">✕ {errors.triggerOffset}</span>{/if}
				{#if errors.triggerKind}<span class="error-text">✕ {errors.triggerKind}</span>{/if}
				<small class="muted">
					{#if mode === 'edit' && values.repeat === 'after'}{values.scheduled ? `Next due ${dayDate(values.scheduled)}. ` : `${waitingText(values)}. `}{/if}Logging one, from any form or a task’s Done, sets the date; until then it waits.
				</small>
			</fieldset>
		{:else if compact}
			<!-- D5: "Every" and "Next due" side by side -->
			<div class="pair">
				{#if repeat === 'every'}
					<div class="field">
						<label class="label" for="t-every">Every</label>
						<div class="unit-input every-box" class:invalid={!!errors.every}>
							<input id="t-every" name="every" inputmode="numeric" bind:value={every} aria-invalid={!!errors.every} />
							<select name="unit" bind:value={unit} aria-label="Days or weeks">
								<option value="days">days</option>
								<option value="weeks">weeks</option>
							</select>
						</div>
					</div>
				{/if}
				<div class="field">
					<label class="label" for="t-due">Next due</label>
					<DateField name="nextDue" id="t-due" bind:value={nextDue} required label="Next due" format="weekday" {today} invalid={!!errors.nextDue} />
				</div>
			</div>
			{#if repeat === 'every' && errors.every}<span class="error-text">✕ {errors.every}</span>{/if}
			{#if errors.nextDue}<span class="error-text">✕ {errors.nextDue}</span>{/if}
			{#if values.movedFrom}<small class="muted">Moved from {fmtDate(values.movedFrom)}; the schedule after it stays.</small>{/if}
		{:else}
			{#if repeat === 'every'}
				<fieldset class="field">
					<legend class="label">Repeat every</legend>
					<div class="every">
						<input class="input num-in" name="every" inputmode="numeric" bind:value={every} aria-label="Number" aria-invalid={!!errors.every} />
						<div class="segmented">
							<label><input type="radio" name="unit" value="days" bind:group={unit} />days</label>
							<label><input type="radio" name="unit" value="weeks" bind:group={unit} />weeks</label>
						</div>
					</div>
					{#if errors.every}<span class="error-text">✕ {errors.every}</span>{/if}
				</fieldset>
			{/if}

			<div class="field">
				<label class="label" for="t-due">Next due</label>
				<DateField name="nextDue" id="t-due" bind:value={nextDue} required label="Next due" format="weekday" {today} invalid={!!errors.nextDue} />
				{#if errors.nextDue}<span class="error-text">✕ {errors.nextDue}</span>{/if}
				{#if values.movedFrom}<small class="muted">Moved from {fmtDate(values.movedFrom)}; the schedule after it stays.</small>{/if}
			</div>
		{/if}

		{#if repeat === 'every'}
			<fieldset class="field">
				<legend class="label">Schedule counts from</legend>
				<div class="choices">
					<label class="choice">
						<input class="radio" type="radio" name="scheduleMode" value="completion" bind:group={scheduleMode} />
						<span class="c-text"><strong>When I complete it</strong><small>{examples?.completion ?? "Next due counts from the day it's done"}</small></span>
					</label>
					<label class="choice">
						<input class="radio" type="radio" name="scheduleMode" value="fixed" bind:group={scheduleMode} />
						<span class="c-text"><strong>Fixed calendar</strong><small>{examples?.fixed ?? 'Stays on the same schedule'}</small></span>
					</label>
				</div>
			</fieldset>
		{/if}

		{#if askScope && values.scheduled}
			<!-- a fixed or set-days task's next date changed (#173): this one, or the schedule -->
			<fieldset class="field">
				<legend class="label">Change</legend>
				<div class="choices">
					<label class="choice">
						<input class="radio" type="radio" name="moveScope" value="one" bind:group={scope} />
						<span class="c-text"><strong>Just this one</strong><small>Only this one moves; the schedule stays on {dayDate(values.scheduled)}</small></span>
					</label>
					<label class="choice">
						<input class="radio" type="radio" name="moveScope" value="all" bind:group={scope} />
						<span class="c-text"><strong>From now on</strong><small>The schedule moves to {nextDue ? dayDate(nextDue) : 'the new date'}</small></span>
					</label>
				</div>
			</fieldset>
		{/if}

		<!-- the rest, folded (#400): open when one of them is set, or has an error -->
		<details class="more" bind:open={moreOpen}>
			<summary>More options</summary>
			<div class="field">
				<label class="label" for="t-grace">Late is fine for</label>
				<select class="input" id="t-grace" name="graceDays" value={values.graceDays}>
					<option value="0">No days: overdue the day after</option>
					<option value="1">1 day</option>
					<option value="2">2 days</option>
					<option value="3">3 days</option>
				</select>
				<small class="muted">Within it a late task reads ▲ Due, with no overdue alert.</small>
			</div>

			<!-- #180: when on its day it's pushed; the time field shows for "At a set time", by CSS, so it works without scripts -->
			<div class="field">
				<label class="label" for="t-remind">Push it</label>
				<div class="remind-row">
					<select class="input" id="t-remind" name="remindChoice" bind:value={remindChoice}>
						<option value="send">At my send time</option>
						{#if tanks.find((t) => t.id === tankId)?.lights || remindChoice === 'before_lights' || remindChoice === 'lights_off'}
							<option value="before_lights">Before lights on</option>
							<option value="lights_off">At lights off</option>
						{/if}
						<option value="time">At a set time</option>
					</select>
					<input class="input remind-time" type="time" name="remindTime" aria-label="Push it at" value={values.remindTime ?? ''} aria-invalid={!!errors.remindTime} />
				</div>
				{#if errors.remindTime}<span class="error-text">✕ {errors.remindTime}</span>{/if}
				<small class="muted">On its day{remindChoice === 'before_lights' ? ', 30 minutes before the lights come on' : ''}, and at that time in the calendar feed. Quiet hours hold it back.</small>
			</div>

			{#if repeat === 'every' && mode === 'edit'}
				<!-- for a while (#171): tighter during an outbreak, then back by itself; the inputs show
				     with the box ticked, by CSS, so it works without scripts too -->
				<fieldset class="field temp">
					<legend class="label">For a while</legend>
					<label class="check-row"><input type="checkbox" name="tempOn" bind:checked={tempOn} onchange={() => { if (tempOn && !tempUntil && today) tempUntil = addDays(today, 14); }} />More often until a date, then back to this</label>
					<div class="temp-in">
						<div class="every">
							<span class="times-word">Every</span>
							<input class="input num-in" name="tempEvery" inputmode="numeric" value={values.tempEvery} aria-label="Every how many days for a while" aria-invalid={!!errors.tempEvery} />
							<span class="times-word">days until</span>
						</div>
						<DateField name="tempUntil" id="t-temp-until" bind:value={tempUntil} label="Until" format="weekday" min={today} {today} invalid={!!errors.tempUntil} />
						{#if errors.tempEvery}<span class="error-text">✕ {errors.tempEvery}</span>{/if}
						{#if errors.tempUntil}<span class="error-text">✕ {errors.tempUntil}</span>{/if}
						{#if values.tempClear}<small class="muted">Or sooner, once {values.tempClear}: a test that reads it ends it.</small>{/if}
						<small class="muted">History notes when it starts and when it's back to every {days > 1 ? `${days} days` : 'day'}.</small>
					</div>
				</fieldset>
			{/if}

			{#if repeat === 'every' || repeat === 'days'}
				<!-- not on water-change day (#178): due the day one's logged, it moves on a day -->
				<div class="field">
					<label class="check-row"><input type="checkbox" name="avoidWaterChange" defaultChecked={values.avoidWaterChange} />Not on water-change day</label>
					<small class="muted">If a water change is logged the day it’s due, it moves to the next day.</small>
				</div>
			{/if}

			{#if repeat !== 'no' && repeat !== 'after'}
				<!-- a course (a treatment, a round of doses) stops: on a date, or after N times -->
				<fieldset class="field">
					<legend class="label">Ends</legend>
					<div class="segmented ends-seg">
						<label><input type="radio" name="ends" value="never" bind:group={ends} />Never</label>
						<label><input type="radio" name="ends" value="on" bind:group={ends} />On a date</label>
						<label><input type="radio" name="ends" value="times" bind:group={ends} />After</label>
					</div>
					{#if ends === 'on'}
						<div class="ends-in">
							<DateField name="endsOn" id="t-ends" bind:value={endsOn} required label="Last day" format="weekday" min={nextDue || today} {today} invalid={!!errors.endsOn} />
							{#if errors.endsOn}<span class="error-text">✕ {errors.endsOn}</span>{/if}
						</div>
					{:else if ends === 'times'}
						<div class="ends-in">
							<div class="every">
								<input class="input num-in" name="endsTimes" inputmode="numeric" bind:value={endsTimes} aria-label="How many times" aria-invalid={!!errors.endsTimes} />
								<span class="times-word">{times}{#if timesEnd}<span class="muted">{` · ends ${fmtDate(timesEnd)}`}</span>{/if}</span>
							</div>
							{#if errors.endsTimes}<span class="error-text">✕ {errors.endsTimes}</span>{/if}
						</div>
					{/if}
				</fieldset>
			{/if}
		</details>

		{#if routine}
			<p class="hint">{type === 'dosing' ? 'Marking it done logs the dose in History.' : 'Marking it done logs the feeding in History.'}</p>
		{:else}
			<div class="field">
				<label class="label" for="t-done">When marked done</label>
				<select class="input" id="t-done" name="onDone" bind:value={onDone}>
					<option value="none">Just mark it done</option>
					<option value="water_change">Open the water change form</option>
					<option value="test">Open the water test form</option>
				</select>
			</div>
		{/if}
	</div>

	<div class="foot">
		{#if mode === 'edit'}
			<button type="button" class="delete" popovertarget="confirm-task-delete">{routine ? 'Delete routine' : 'Delete task'}</button>
		{/if}
		{#if !compact}<a class="btn cancel-btn hide-phone" href={cancelHref}>Cancel</a>{/if}
		<button class="btn btn-primary save" disabled={busy}>Save</button>
	</div>
</form>

{#if mode === 'edit'}
	<ConfirmDelete
		id="confirm-task-delete"
		trigger={false}
		title="Delete “{values.name}”?"
		body={routine ? 'The routine is removed. The doses and feedings it logged stay in the history.' : 'The reminder is removed. Entries you logged stay in the history.'}
		action="{action}?/delete"
	/>
{/if}

<style>
	/* "Push it" (#180): the choice, and the time beside it only for "At a set time" */
	.remind-row {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.remind-row select {
		flex: 1 1 200px;
	}
	.remind-time {
		flex: 0 1 140px;
		display: none;
	}
	.remind-row:has(option[value='time']:checked) .remind-time {
		display: block;
	}
	.tform {
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
		max-width: 560px;
		margin-inline: auto;
	}
	.body {
		padding: 8px 20px 12px;
		display: flex;
		flex-direction: column;
		gap: 20px;
		flex: 1;
	}
	.field :global(.input[aria-invalid='true']) {
		border-color: var(--bad);
	}
	legend {
		margin-bottom: 8px;
	}
	.every {
		display: flex;
		gap: 8px;
	}
	/* a routine: what, how much, the unit */
	.dose {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 10px 8px;
	}
	.dose .product {
		grid-column: 1 / -1;
	}
	.hint {
		margin: 0;
		font-size: 14px;
		color: var(--text-muted);
	}
	.num-in {
		width: 96px;
		flex-shrink: 0;
		text-align: center;
		font-size: 20px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.every .segmented {
		flex: 1;
	}
	.ends-in {
		margin-top: 8px;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.times-word {
		align-self: center;
		font-size: 15px;
	}
	.times-word .muted {
		color: var(--text-muted);
	}
	.compact .num-in {
		height: 44px;
		font-size: 15px;
	}
	.compact .times-word {
		font-size: 14px;
	}
	/* 15: the two schedule modes as one list */
	.choices {
		display: flex;
		flex-direction: column;
		border: 1px solid var(--divider);
	}
	.choice {
		display: flex;
		gap: 12px;
		align-items: flex-start;
		padding: 14px;
		cursor: pointer;
	}
	.choice + .choice {
		border-top: 1px solid var(--border);
	}
	.choice:has(.radio:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
		border-radius: 0;
	}
	.radio:focus-visible {
		outline: none;
	}
	.c-text {
		display: flex;
		flex-direction: column;
		gap: 3px;
		min-width: 0;
	}
	.c-text strong {
		font-size: 15px;
		font-weight: 600;
	}
	.c-text small {
		font-size: 13px;
		line-height: 1.4;
		color: var(--text-muted);
	}
	/* Save, then "Delete task" centered below it (15) */
	.foot {
		padding: 8px 20px calc(24px + env(safe-area-inset-bottom));
		display: flex;
		flex-direction: column-reverse;
		gap: 12px;
	}
	.save {
		height: 56px;
		border-radius: 0;
		font-size: 17px;
	}
	.delete {
		align-self: center;
		min-height: 44px;
		padding: 0 16px;
		border-radius: 0;
		font-size: 16px;
		font-weight: 600;
		color: var(--bad);
	}
	@media (hover: hover) {
		.delete:hover {
			background: var(--bad-bg);
		}
	}

	/* ── D5 edit pane ─────────────────────────────────────────────── */
	.compact {
		min-height: 0;
		max-width: none;
		margin: 0;
		flex: 1 0 auto;
		gap: 16px;
	}
	.phead {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 12px;
	}
	.phead-text {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.phead h2 {
		margin: 0;
		font-size: 22px;
	}
	.close {
		min-height: 36px;
		margin: -6px -8px 0 0;
		padding: 0 8px;
		display: flex;
		align-items: center;
		font-size: 14px;
		font-weight: 800;
		color: var(--accent-text);
	}
	.close:hover {
		background: color-mix(in srgb, var(--accent) 10%, transparent);
	}
	.compact .body {
		padding: 0;
		gap: 16px;
		flex: none;
	}
	.compact legend {
		margin-bottom: 6px;
	}
	.compact .field {
		gap: 6px;
	}
	.compact .label {
		font-size: 13px;
	}
	.compact .field :global(.input) {
		height: 44px;
		border-radius: 0;
		padding: 0 12px;
		font-size: 15px;
	}
	.compact .field select.input {
		padding-right: 36px;
		background-position:
			calc(100% - 19px) 52%,
			calc(100% - 14px) 52%;
	}
	.compact .segmented {
		border-radius: 0;
	}
	.compact .segmented label {
		min-height: 36px;
		border-radius: 0;
		font-size: 14px;
	}
	.pair {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: minmax(0, 1fr);
		gap: 10px;
	}
	.every-box {
		height: 44px;
		border-radius: 0;
		padding: 0 4px 0 12px;
		gap: 4px;
	}
	.every-box.invalid {
		border-color: var(--bad);
	}
	.every-box input {
		font-size: 15px;
		font-variant-numeric: tabular-nums;
	}
	.every-box select {
		appearance: none;
		-webkit-appearance: none;
		background-color: transparent;
		border: none;
		border-radius: 0;
		align-self: stretch;
		padding: 0 22px 0 6px;
		font-size: 13px;
		color: var(--text-muted);
		cursor: pointer;
		background-image:
			linear-gradient(45deg, transparent 50%, var(--text-muted) 50%),
			linear-gradient(135deg, var(--text-muted) 50%, transparent 50%);
		background-position:
			calc(100% - 13px) 52%,
			calc(100% - 9px) 52%;
		background-size: 4px 4px;
		background-repeat: no-repeat;
	}
	.every-box select:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	.compact .choices {
		border: none;
		background: none;
		border-radius: 0;
		gap: 10px;
	}
	.compact .choice {
		padding: 0;
		gap: 10px;
	}
	.compact .choice + .choice {
		border-top: none;
	}
	.compact .choice:has(.radio:focus-visible) {
		outline-offset: 2px;
		border-radius: 0;
	}
	.compact .c-text {
		gap: 2px;
		padding-top: 1px;
	}
	.compact .c-text strong {
		font-size: 14px;
	}
	.compact .c-text small {
		font-size: 12px;
	}
	/* Save and Delete stay in view at the foot of the pane, however long the form scrolls */
	.compact .foot {
		position: sticky;
		bottom: 0;
		z-index: 1;
		margin: auto -24px -28px;
		padding: 14px 24px 20px;
		background: var(--surface);
		border-top: 2px solid var(--divider);
		flex-direction: row;
		align-items: center;
		gap: 10px;
	}
	.compact .delete {
		align-self: auto;
		padding: 0 14px;
		font-size: 14px;
		border: 1px solid var(--divider);
	}
	.compact .save {
		flex: 1;
		height: 44px;
		padding: 0 18px;
		font-size: 14px;
	}

	/* ── Desktop: a flat form under the shell's title, 2px rule above the footer ── */
	@media (min-width: 1024px) {
		.tform:not(.compact) {
			min-height: 0;
			max-width: 640px;
			margin: 0;
			padding: 24px 32px 40px;
		}
		.tform:not(.compact) .body {
			padding: 0;
		}
		.tform:not(.compact) .foot {
			margin-top: 20px;
			padding: 16px 0 0;
			border-top: 2px solid var(--divider);
			flex-direction: row;
			justify-content: flex-start;
			align-items: center;
		}
		.tform:not(.compact) .delete {
			align-self: auto;
			margin-left: auto;
			font-size: 14px;
			font-weight: 800;
		}
		.tform:not(.compact) .save {
			order: -1;
			height: 44px;
			padding: 0 22px;
			font-size: 14px;
		}
		.cancel-btn {
			border: none;
			color: var(--text-muted);
		}
	}
	/* after a log (#178): "1 day after" "a water change", then a dose's product */
	.follow {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
		gap: 8px;
	}
	.follow-of {
		margin-top: 8px;
		display: flex;
		gap: 8px;
	}
	.follow-of .input {
		flex: 1;
		min-width: 0;
	}
	.temp-in {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.temp:not(:has(input[name='tempOn']:checked)) .temp-in {
		display: none;
	}
	/* More options: a quiet line that opens the rest */
	.more {
		display: flex;
		flex-direction: column;
	}
	.more > summary {
		display: flex;
		align-items: center;
		gap: 6px;
		min-height: 44px;
		font-weight: 800;
		cursor: pointer;
		list-style: none;
		border-top: 1px solid var(--divider);
	}
	.more > summary::-webkit-details-marker {
		display: none;
	}
	.more > summary::after {
		content: '▾';
		font-size: 12px;
		color: var(--text-muted);
	}
	.more[open] > summary::after {
		content: '▴';
	}
	.more[open] {
		gap: inherit;
	}
</style>
