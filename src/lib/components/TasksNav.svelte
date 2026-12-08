<script lang="ts">
	// Tasks' tabs (#398): the task list, and a tank's maintenance routines,
	// treatment plans and pausing, each a tab of its own under Tasks rather
	// than a link at the foot of one page or deep in Tank setup.
	let {
		tankId,
		current
	}: {
		/** the tank the routines, plans and pausing are for */
		tankId: string;
		current: 'tasks' | 'routines' | 'plans' | 'pause';
	} = $props();

	const tabs = $derived([
		{ key: 'tasks', label: 'Tasks', href: '/tasks' },
		{ key: 'routines', label: 'Maintenance routines', href: `/tanks/${tankId}/routines` },
		{ key: 'plans', label: 'Treatment plans', href: `/tanks/${tankId}/plans` },
		{ key: 'pause', label: 'Pause tasks', href: `/tanks/${tankId}/pause` }
	]);
</script>

<nav class="tasks-nav hscroll" aria-label="Tasks">
	{#each tabs as t (t.key)}
		<a class="tab" class:selected={t.key === current} aria-current={t.key === current ? 'page' : undefined} href={t.href}>{t.label}</a>
	{/each}
</nav>

<style>
	/* tabs as the tank header's: words over a 2px rule, the one on screen in the accent */
	.tasks-nav {
		display: flex;
		gap: 24px;
		margin: 0 0 16px;
		border-bottom: 2px solid var(--ink);
		overflow-x: auto;
		scrollbar-width: none;
	}
	.tab {
		flex: none;
		display: flex;
		align-items: center;
		min-height: 44px;
		margin-bottom: -2px;
		border-bottom: 3px solid transparent;
		font-size: 15px;
		font-weight: 600;
		color: var(--text);
		white-space: nowrap;
	}
	.tab.selected {
		border-bottom-color: var(--accent);
		color: var(--accent-text);
		font-weight: 800;
	}
	@media (hover: hover) {
		.tab:not(.selected):hover {
			color: var(--accent-text);
		}
	}
</style>
