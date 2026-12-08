<script lang="ts">
	import { page } from '$app/state';
	import EventForm from '$lib/components/EventForm.svelte';
	import { cameFrom, ui } from '$lib/ui.svelte';
	import { refusal } from '$lib/forms';
	import type { FormValues } from '$lib/components/event-form';
	import type { EventCategory } from '$lib/types';
	let { data, form } = $props();
	const r = $derived(refusal(form, 'entry'));
	// Save and Cancel go back to the page the form was opened from (#390): the `from` in the
	// address, else the page before this one, on the tank the entry is for
	const back = $derived(data.returnTo ?? cameFrom(ui.prev, data.tank.id));

	function categoryHref(c: EventCategory) {
		const q = new URLSearchParams(page.url.searchParams);
		q.set('category', c);
		q.delete('task');
		return `/entries/event/new?${q}`;
	}
</script>

<svelte:head><title>Log event · {data.tank.name}</title></svelte:head>

{#key `${data.tank.id}-${data.category}-${JSON.stringify(data.prefill)}`}
	<EventForm
		category={data.category}
		{categoryHref}
		tankName={data.tank.name}
		volUnit={data.context.volUnit}
		tankVolume={data.context.tankVolume}
		tankVolumeIsActual={data.context.tankVolumeIsActual}
		lastAmountMode={data.context.lastAmountMode}
		lastAmount={data.context.lastAmount}
		values={r.form ? (r.values as FormValues) : data.prefill}
		initialNote={typeof r.values.note === 'string' ? r.values.note : ''}
		initialWhen={data.when}
		timeZone={data.user.timeZone}
		closeHref={back ?? `/?tank=${data.tank.id}`}
		returnTo={back}
		task={data.task}
		doseRoutines={data.doseRoutines}
		recentProducts={data.recentProducts}
		recentAdditives={data.recentAdditives}
		recentFoods={data.recentFoods}
		productLinks={data.productLinks}
		inventory={data.inventory}
		water={data.water}
		error={r.message || null}
		errors={r.errors}
		ontankclick={() => (ui.tankSwitcher = true)}
		draftKey="{data.user.id}:event:{data.tank.id}:{data.category}"
	/>
{/key}
