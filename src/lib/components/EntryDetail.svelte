<script lang="ts">
	// One entry on its own page (phones, and desktop links straight to an
	// entry): the title and when, then the readings under a 2px ink rule with
	// 1px dividers, the note, the photos, and Edit / Delete.
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { photoUrl } from '$lib/media';
	import { ui } from '$lib/ui.svelte';
	interface Row {
		label: string;
		value: string;
		statusText?: string;
		level?: string;
		/** where the value leads, like an equipment item's page */
		href?: string;
	}
	let {
		title,
		when,
		edited = null,
		rows = [],
		note = null,
		photos = [],
		backHref,
		editHref,
		actions,
		extra,
		newer = null,
		older = null
	}: {
		title: string;
		when: string;
		edited?: string | null;
		rows?: Row[];
		note?: string | null;
		photos?: { id: string }[];
		backHref: string;
		editHref: string;
		actions: Snippet;
		/** anything under the photos, before Edit / Delete (Worth checking on an observation, #95) */
		extra?: Snippet;
		/** the entries either side of it in History (#394) */
		newer?: { href: string; title: string; day: string } | null;
		older?: { href: string; title: string; day: string } | null;
	} = $props();

	// "‹ History", "‹ Overview": the back link names where it goes.
	const PLACES: Record<string, string> = {
		history: 'History',
		charts: 'Charts',
		photos: 'Photos',
		tasks: 'Tasks',
		tanks: 'Tanks',
		settings: 'Settings'
	};
	const back = $derived.by(() => {
		const href = ui.prev ?? backHref;
		const path = href.split(/[?#]/)[0];
		if (path === '/') return { href, label: 'Overview' };
		const tankId = path.match(/^\/tanks\/([^/]+)/)?.[1];
		const tanks = (page.data.tanks ?? []) as { id: string; name: string }[];
		const tankName = tankId && tanks.find((t) => t.id === tankId)?.name;
		return { href, label: tankName || PLACES[path.split('/')[1]] || 'Back' };
	});
</script>

<div class="wrap">
	<a class="back hide-desk" href={back.href}>‹ {back.label}</a>
	<div class="head">
		<h1>{title}</h1>
		<div class="when">{when}{edited ? ` · edited ${edited}` : ''}</div>
	</div>
	{#if rows.length}
		<div class="rows">
			{#each rows as r, i (i)}
				<div class="row" class:bad={r.level === 'bad'}>
					<span class="label">{r.label}</span>
					{#if r.href}<a class="value num" href={r.href}>{r.value} ›</a>{:else}<span class="value num">{r.value}</span>{/if}
					{#if r.statusText}<span class="st status-{r.level}">{r.statusText}</span>{/if}
				</div>
			{/each}
		</div>
	{/if}
	{#if note}
		<div class="note">
			<span class="kicker">Note</span>
			<p>{note}</p>
		</div>
	{/if}
	{#if photos.length}
		<div class="photos">
			{#each photos as p (p.id)}
				<a href="/photos/{p.id}"><img src={photoUrl(p.id)} alt="From this entry" loading="lazy" /></a>
			{/each}
		</div>
	{/if}
	{#if extra}{@render extra()}{/if}
	<div class="actions">
		{#if editHref}<a class="btn edit" href={editHref}>Edit</a>{/if}
		{@render actions()}
	</div>
	{#if newer || older}
		<!-- the entries either side of it, as History lists them (#394) -->
		<nav class="sibling" aria-label="Other entries">
			{#if newer}
				<a class="newer" href={newer.href} rel="prev">
					<span class="dir">‹ Newer</span><span class="what">{newer.title}</span><span class="day">{newer.day}</span>
				</a>
			{:else}<span></span>{/if}
			{#if older}
				<a class="older" href={older.href} rel="next">
					<span class="dir">Older ›</span><span class="what">{older.title}</span><span class="day">{older.day}</span>
				</a>
			{/if}
		</nav>
	{/if}
</div>

<style>
	.wrap {
		max-width: 560px;
		padding: 8px 20px calc(24px + env(safe-area-inset-bottom));
		display: flex;
		flex-direction: column;
		gap: 18px;
	}
	.head {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	h1 {
		margin: 0;
		font-size: 22px;
	}
	.when {
		font-size: 14px;
		color: var(--text-muted);
	}
	.rows {
		border-top: 2px solid var(--ink);
	}
	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto 104px;
		gap: 12px;
		align-items: baseline;
		padding: 10px 8px;
		border-bottom: 1px solid var(--divider);
		font-size: 15px;
	}
	.row.bad {
		background: var(--surface);
	}
	.label {
		min-width: 0;
		color: var(--text-2);
	}
	.row.bad .label {
		color: var(--bad);
	}
	.value {
		font-size: 16px;
		font-weight: 800;
		white-space: nowrap;
	}
	a.value {
		color: var(--accent-text);
		min-height: 44px;
		display: inline-flex;
		align-items: center;
	}
	.st {
		text-align: right;
		font-size: 12px;
		font-weight: 800;
	}
	.note {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.note p {
		margin: 0;
		font-size: 15px;
		line-height: 1.5;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.photos {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 6px;
	}
	.photos img {
		width: 100%;
		aspect-ratio: 1;
		object-fit: cover;
		display: block;
	}
	.sibling {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
		margin-top: 8px;
		border-top: 1px solid var(--divider);
		padding-top: 12px;
	}
	.sibling a {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-height: 44px;
		min-width: 0;
		color: var(--text);
	}
	.sibling .older {
		text-align: right;
		grid-column: 2;
	}
	.sibling .dir {
		font-size: 13px;
		font-weight: 800;
		color: var(--accent-text);
	}
	.sibling .what {
		font-size: 14px;
		font-weight: 700;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.sibling .day {
		font-size: 12px;
		color: var(--text-muted);
	}
	.actions {
		display: flex;
		gap: 10px;
		padding-top: 6px;
	}
	/* Only the row's own buttons (Edit, Copy, Delete…), all one size: the confirm
	   dialog inside keeps its 44px buttons (7.10). */
	.actions > :global(.btn) {
		flex: 1;
		height: 50px;
		font-size: 15px;
	}
	@media (min-width: 1024px) {
		/* the shell's sub-head already says "Water test": the entry sits under it */
		.wrap {
			max-width: 640px;
			padding: 20px 32px 32px;
		}
		.actions > :global(.btn) {
			height: 44px;
			font-size: 14px;
		}
	}
</style>
