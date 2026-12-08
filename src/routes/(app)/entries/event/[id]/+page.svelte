<script lang="ts">
	import ConfirmDelete from '$lib/components/ConfirmDelete.svelte';
	import EntryDetail from '$lib/components/EntryDetail.svelte';
	import WorthChecking from '$lib/components/WorthChecking.svelte';
	import { ui } from '$lib/ui.svelte';
	import { enhance } from '$lib/enhance';
	import { page } from '$app/state';
	let { data } = $props();
	const e = $derived(data.entry);
</script>

<svelte:head><title>{e.title} · Waterline</title></svelte:head>

<EntryDetail
	title={e.title}
	newer={data.newer}
	older={data.older}
	when="{e.when} · {e.kindLabel}"
	edited={e.edited}
	rows={e.rows}
	note={e.note}
	photos={e.photos}
	backHref="/?tank={e.tankId}"
	editHref={e.editable ? `/entries/event/${e.id}/edit` : ''}
>
	{#snippet extra()}
		{#if e.checks}<WorthChecking title={e.checks.title} lead={e.checks.lead} checks={e.checks.checks} />{/if}
		{#if data.again || data.pin}
			<!-- the same again, or pinned for one tap from Log (#388) -->
			<div class="again">
				{#if data.again}<a class="btn" href={data.again}>Log again</a>{/if}
				{#if data.pin}
					<form method="POST" action="/settings/favorites?/pin" use:enhance>
						{#each Object.entries(data.pin) as [name, value] (name)}
							{#if Array.isArray(value)}
								{#each value as v (v)}<input type="hidden" {name} value={v} />{/each}
							{:else}
								<input type="hidden" {name} {value} />
							{/if}
						{/each}
						<input type="hidden" name="from" value={page.url.pathname} />
						<button class="btn">Pin as favorite</button>
					</form>
				{/if}
			</div>
		{/if}
	{/snippet}
	{#snippet actions()}
		<ConfirmDelete
			fields={{ from: ui.prev ?? '' }}
			id="confirm-delete"
			title="Delete this entry?"
			body="“{e.title}” from {e.day} will be removed. Undo on the toast brings it back for a few minutes."
		/>
	{/snippet}
</EntryDetail>

<style>
	.again {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
		gap: 10px;
		margin-top: 16px;
	}
	/* the same size as Edit and Delete under them */
	.again .btn {
		width: 100%;
		height: 50px;
		font-size: 15px;
	}
	@media (min-width: 1024px) {
		.again .btn {
			height: 44px;
			font-size: 14px;
		}
	}
</style>
