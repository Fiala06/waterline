<script lang="ts">
	// Tasks (README → Screens §10): Overdue / Due soon / Later across all tanks,
	// each row with its name, the when (✕/▲), tank · cadence, Done and Snooze ▾
	// (on tasks due within a day). On desktop the selected task edits in a pane.
	import { remindAtText } from '$lib/remind-time';
	import { enhance } from '$lib/enhance';
	import { markDone } from '$lib/splash';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { hscroll } from '$lib/actions';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import SnoozeSheet from '$lib/components/SnoozeSheet.svelte';
	import TaskDoneLog from '$lib/components/TaskDoneLog.svelte';
	import TaskForm from '$lib/components/TaskForm.svelte';
	import { cadenceText, dueInfo, formDoneLabel, isRoutine, routineLine } from '$lib/tasks';
	import { REVIEW_ABOUT } from '$lib/review';
	import { fmtDate, fmtWeekday } from '$lib/time';

	let { data } = $props();
	// a routine's line has its amount too: "1 pump · Mon, Wed, Fri"; a task's says how it repeats
	// and when it was last done (#164): "every 3 days after done · last Oct 13"
	// and a dose, the last one logged (#167): "3 mL · every 2 days · last 2 pumps · Oct 14"
	// a course leads with where it stands (#174): "Day 3 of 14 · every 2 days after done · 6 times left · ends Oct 30"
	const every = (t: (typeof data.tasks)[number]) =>
		[t.courseDay, isRoutine(t.kind) ? [routineLine(t), t.lastDose].filter(Boolean).join(' · ') : cadenceText(t, t.lastDone, data.today)].filter(Boolean).join(' · ');
	// The pane posts to /tasks/[id] or /tasks/new; TaskForm puts their errors in page.form.
	const paneForm = $derived(
		page.form as { values?: NonNullable<typeof data.pane>['values']; errors?: Record<string, string> } | null
	);

	const tankNames = $derived(Object.fromEntries(data.tanks.map((t) => [t.id, t.name])));
	type T = (typeof data.tasks)[number];
	const sections = $derived.by(() => {
		const by = { overdue: [] as T[], soon: [] as T[], later: [] as T[] };
		for (const t of data.tasks) by[dueInfo(t.due, data.today, t.graceDays).section].push(t);
		return by;
	});
	// 06: phones list the first few later tasks, then "Show all" (a link, so it works without JS).
	const LATER_LIMIT = 3;
	const showAllLater = $derived(page.url.searchParams.get('later') === 'all');
	// The task in the desktop pane (D5); phones never show a selection.
	const selectedId = $derived(data.pane?.mode === 'edit' ? data.pane.taskId : null);

	const from = $derived(page.url.pathname + page.url.search);
	// the plan and pause links' tank: the one filtered to, else the one you're on
	const linkTank = $derived(data.tanks.find((t) => t.id === (data.filter ?? data.currentTankId)) ?? data.tanks[0]);
	const q = (patch: Record<string, string | null>) => {
		const u = new URLSearchParams(page.url.searchParams);
		for (const [k, v] of Object.entries(patch)) (v == null ? u.delete(k) : u.set(k, v));
		const s = u.toString();
		return `/tasks${s ? `?${s}` : ''}`;
	};

	// Desktop edits in the right pane; phones open the task page.
	const isDesktop = () => matchMedia('(min-width: 1024px)').matches;
	function openEdit(e: MouseEvent, id: string | null) {
		if (e.metaKey || e.ctrlKey || e.shiftKey || !isDesktop()) return;
		e.preventDefault();
		goto(q(id ? { edit: id, new: null } : { new: '', edit: null }), { noScroll: true, keepFocus: true });
	}

	// Select several (#176): ?select=1 swaps each row's buttons for a checkbox in one form, the bar's
	const selecting = $derived(page.url.searchParams.get('select') === '1');
	let picked = $state(0);
	const countPicked = () => (picked = document.querySelectorAll('input[form="done-many"]:checked').length);
	const ownDone = (t: T) => t.kind === 'review' || (t.openFormOnDone && (t.kind === 'water_change' || t.kind === 'test'));
	const yesterday = $derived(new Date(Date.parse(data.today + 'T12:00:00Z') - 86_400_000).toISOString().slice(0, 10));

	let snoozing = $state<T | null>(null);
	let snoozeOpen = $state(false);
	// Snooze ▾, or the ▾ beside Mark done: done on another day (#400)
	let sheetMode = $state<'snooze' | 'done'>('snooze');
	// where the Snooze ▾ button is, so the desktop menu hangs under it
	let snoozeAnchor = $state<DOMRect | null>(null);
	function snooze(e: Event, t: T) {
		e.preventDefault();
		snoozing = t;
		snoozeAnchor = (e.currentTarget as HTMLElement).getBoundingClientRect();
		sheetMode = 'snooze';
		snoozeOpen = true;
	}
	function doneOn(e: Event, t: T) {
		snoozing = t;
		snoozeAnchor = (e.currentTarget as HTMLElement).getBoundingClientRect();
		sheetMode = 'done';
		snoozeOpen = true;
	}
	// the ▾ beside Mark done needs scripts to open its menu: drawn once they run
	let hydrated = $state(false);
	$effect(() => {
		hydrated = true;
	});

	const longDue = (d: string) => fmtWeekday(d);
	// "✕ Overdue 1 day", "▲ Due today", "▲ Sat, Sep 27", "Fri, Oct 3"
	const dueLabel = (t: T) => {
		const d = dueInfo(t.due, data.today, t.graceDays);
		// overdue, today, or a day or so late within its grace (#175): "▲ Due yesterday"
		if (d.section === 'overdue' || d.days <= 0) return d.text;
		return d.level === 'warn' ? `▲ ${longDue(t.due)}` : longDue(t.due);
	};
	const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
	const SECTIONS = $derived([
		{ key: 'overdue', label: `✕ Overdue · ${sections.overdue.length}`, cls: 'status-bad', items: sections.overdue },
		{ key: 'soon', label: `▲ Due soon · ${sections.soon.length}`, cls: 'status-warn', items: sections.soon },
		{ key: 'later', label: `Later · ${sections.later.length}`, cls: 'muted', items: sections.later }
	]);
</script>

<svelte:head><title>Tasks · Waterline</title></svelte:head>

<div class="page" class:with-pane={!!data.pane}>
	<div class="list-col">
		<div class="head hide-desk">
			<div class="head-text">
				<span class="kicker">{data.overdueCount ? `${data.overdueCount} overdue` : 'Every tank'}</span>
				<h1>Tasks</h1>
			</div>
			<a class="btn btn-primary new" href={data.filter ? `/tasks/new?tank=${data.filter}` : '/tasks/new'}>New task</a>
		</div>
		{#if data.tanks.length > 1}
			<div class="seg-links hscroll tank-filter" role="group" aria-label="Filter by tank" use:hscroll={data.filter} data-sveltekit-noscroll data-sveltekit-keepfocus>
				<a class="seg-link" class:selected={!data.filter} aria-current={!data.filter ? 'true' : undefined} href={q({ tank: null, filter: null, edit: null })}>All tanks</a>
				{#each data.tanks as t (t.id)}
					<a
						class="seg-link"
						class:selected={data.filter === t.id}
						aria-current={data.filter === t.id ? 'true' : undefined}
						href={q({ tank: t.id, filter: null, edit: null })}>{t.name}</a
					>
				{/each}
			</div>
		{/if}

		{#if data.plans.length}
			<!-- treatment plans running (#177): where each stands -->
			<section>
				<div class="sec-head"><h2 class="sec">Plans · {data.plans.length}</h2></div>
				<div class="rows">
					{#each data.plans as p (p.id)}
						<a class="row plan t-link" href="/tanks/{p.tankId}/plans/{p.id}"
							><span class="name">{p.name}</span><span class="line"><span class="when plain">{p.status}</span><span class="meta">{p.tankName}</span></span></a
						>
					{/each}
				</div>
			</section>
		{/if}

		{#if data.tasks.length > 1}
			<a class="select-link" href={q({ select: selecting ? null : '1', edit: null })} data-sveltekit-noscroll>{selecting ? 'Cancel selecting' : 'Select several'}</a>
		{/if}

		{#if !data.tasks.length}
			<div class="empty">
				<EmptyState icon="maintenance" title="Nothing due" text="The fish approve. Set up reminders for water changes and upkeep.">
					<a class="btn" href={data.filter ? `/tasks/new?tank=${data.filter}` : '/tasks/new'} onclick={(e) => openEdit(e, null)}>New task</a>
				</EmptyState>
			</div>
		{/if}

		{#each SECTIONS as s (s.key)}
			{#if s.items.length}
				{@const folded = s.key === 'later' && s.items.length > LATER_LIMIT && !showAllLater}
				<section>
					<div class="sec-head">
						<h2 class="sec {s.cls}">{s.label}</h2>
						{#if folded}<a class="show-all hide-desk" href={q({ later: 'all' })} data-sveltekit-noscroll>Show all</a>{/if}
					</div>
					<div class="rows">
						{#each s.items as t, i (t.id)}
							{@const d = dueInfo(t.due, data.today, t.graceDays)}
							{@const log = formDoneLabel(t)}
							<div class="row {s.key}" class:selected={selectedId === t.id} class:extra={folded && i >= LATER_LIMIT}>
								<a class="rtext t-link" href="/tasks/{t.id}" onclick={(e) => openEdit(e, t.id)}>
									<span class="name">{t.name}</span>
									{#if t.kind === 'review'}<span class="about">{REVIEW_ABOUT}</span>{/if}
									<span class="line">
										<span class="when {d.level === 'ok' ? 'plain' : `status-${d.level}`}">{dueLabel(t)}</span>
										<span class="meta"
											>{tankNames[t.tankId]}{#if t.snoozedUntil && t.nextDue && t.snoozedUntil !== t.nextDue}{` · moved from ${longDue(t.nextDue)}`}{/if} · {every(t)}{#if remindAtText(t.remindAt)}{` · ${remindAtText(t.remindAt)!.replace(/^./, (c) => c.toLowerCase())}`}{/if}</span
										>
									</span>
								</a>
								{#if selecting}
									<div class="acts">
										{#if ownDone(t)}
											<span class="own">{t.kind === 'review' ? 'Review on its page' : 'Opens its form'}</span>
										{:else}
											<label class="check-row pick"><input type="checkbox" name="taskId" value={t.id} form="done-many" onchange={countPicked} aria-label="Select {t.name}" /></label>
										{/if}
									</div>
								{:else}
								<div class="acts buttons">
									<!-- Snooze on every task: one not due yet moves back from its due date -->
									<form method="POST" action="/tasks?/snooze" use:enhance>
										<input type="hidden" name="taskId" value={t.id} />
										<input type="hidden" name="from" value={from} />
										<button class="ghost snooze" aria-expanded={snoozeOpen && snoozing?.id === t.id} onclick={(e) => snooze(e, t)}
											>Snooze<span aria-hidden="true">&nbsp;▾</span></button
										>
									</form>
									<form method="POST" action="/tasks?/done" use:enhance={markDone}>
										<input type="hidden" name="taskId" value={t.id} />
										<input type="hidden" name="from" value={from} />
										{#if log}
											<!-- it opens its log form, so it says so (#271) -->
											<button class="btn mark" class:btn-primary={s.key === 'overdue' || d.days <= 0} aria-label="{log} for {t.name}">{log}</button>
										{:else if s.key === 'overdue'}
											<button class="btn btn-primary mark">{t.kind === 'review' ? 'Review' : 'Mark done'}</button>
										{:else}
											<button class="btn mark" class:btn-primary={d.days <= 0} aria-label={t.kind === 'review' ? t.name : `Mark ${t.name} done`}
												>{t.kind === 'review' ? 'Review' : 'Mark done'}</button
											>
										{/if}
									</form>
									{#if hydrated && t.kind !== 'review'}
										<!-- done on another day, or count what's logged (#400) -->
										<button
											type="button"
											class="btn more-done"
											class:btn-primary={s.key === 'overdue' || d.days <= 0}
											aria-label="Done on another day: {t.name}"
											aria-expanded={snoozeOpen && sheetMode === 'done' && snoozing?.id === t.id}
											onclick={(e) => doneOn(e, t)}><span aria-hidden="true">▾</span></button
										>
									{/if}
								</div>
								{/if}
							</div>
						{/each}
					</div>
				</section>
			{/if}
		{/each}
		{#if selecting}
			<!-- the selected rows' checkboxes belong to this form (form="done-many") -->
			<form id="done-many" class="many-bar" method="POST" action="/tasks?/doneMany">
				<input type="hidden" name="from" value={q({ select: null })} />
				<button class="btn btn-primary" name="doneOn" value="">Done{picked ? ` (${picked})` : ''}</button>
				<button class="btn" name="doneOn" value={yesterday}>Done yesterday{picked ? ` (${picked})` : ''}</button>
			</form>
		{/if}
		{#if data.waiting.length}
			<!-- after a log (#178): no date until the log they follow is -->
			<section>
				<div class="sec-head"><h2 class="sec muted">Waiting · {data.waiting.length}</h2></div>
				<div class="rows">
					{#each data.waiting as t (t.id)}
						<div class="row waiting" class:selected={selectedId === t.id}>
							<a class="rtext t-link" href="/tasks/{t.id}" onclick={(e) => openEdit(e, t.id)}
								><span class="name">{t.name}</span><span class="line"
									><span class="when plain">– {t.text}</span><span class="meta">{tankNames[t.tankId]} · {t.follow}</span></span
								></a
							>
						</div>
					{/each}
				</div>
			</section>
		{/if}
		{#if data.paused.length}
			<!-- paused (#172): not due, not notified, until their day; Resume picks one up now -->
			<section>
				<div class="sec-head"><h2 class="sec muted">Paused · {data.paused.length}</h2></div>
				<div class="rows">
					{#each data.paused as t (t.id)}
						<div class="row paused">
							<a class="rtext t-link" href="/tasks/{t.id}"
								><span class="name">{t.name}</span><span class="line"
									><span class="when plain">‖ Paused until {t.clears ?? fmtDate(t.until)}</span><span class="meta">{tankNames[t.tankId]}{t.clears ? ` · ${fmtDate(t.until)} at the latest` : ''}</span></span
								></a
							>
							<div class="acts">
								<form method="POST" action="/tasks?/resume" use:enhance>
									<input type="hidden" name="taskId" value={t.id} />
									<input type="hidden" name="from" value={from} />
									<button class="btn mark" aria-label="Resume {t.name}">Resume</button>
								</form>
							</div>
						</div>
					{/each}
				</div>
			</section>
		{/if}
		{#if data.tanks.length}
			<!-- for the tank filtered to, else the one you're on, by name when there's more than one (#385) -->
			<a class="cal-link" href="/tanks/{linkTank.id}/plans?from={encodeURIComponent(from)}">Start a treatment plan{data.tanks.length > 1 ? ` for ${linkTank.name}` : ''} ›</a>
			<a class="cal-link" href="/tanks/{linkTank.id}/pause?from={encodeURIComponent(from)}">Pause {data.tanks.length > 1 ? `${linkTank.name}'s tasks` : 'tasks'} for a while ›</a>
		{/if}
		<a class="cal-link" href="/settings#calendar">See your tasks in your calendar ›</a>
	</div>

	{#if data.pane}
		<aside class="pane" aria-label={data.pane.mode === 'edit' ? 'Edit task' : 'New task'}>
			<div class="pane-inner">
				{#key data.pane.taskId ?? 'new'}
					<TaskForm
						compact
						mode={data.pane.mode}
						tanks={data.formTanks}
						values={paneForm?.values ?? data.pane.values}
						errors={paneForm?.errors}
						products={data.products}
						action={data.pane.taskId ? `/tasks/${data.pane.taskId}` : '/tasks/new'}
						cancelHref={q({ edit: null, new: null })}
						afterSave={q(data.pane.taskId ? { edit: data.pane.taskId, new: null } : { edit: null, new: null })}
						today={data.today}
					/>
					{#if data.pane.mode === 'edit'}<TaskDoneLog done={data.done} course={data.course} taskId={data.pane.taskId ?? ''} />{/if}
				{/key}
			</div>
		</aside>
	{/if}
</div>

<SnoozeSheet bind:open={snoozeOpen} mode={sheetMode} task={snoozing} tankName={snoozing ? tankNames[snoozing.tankId] : ''} today={data.today} anchor={snoozeAnchor} />

<style>
	.page {
		padding: 8px 20px 24px;
	}
	.list-col {
		display: flex;
		flex-direction: column;
		gap: 18px;
		min-width: 0;
	}
	/* the phone head: kicker, Tasks 28/800, + New task */
	.head {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		gap: 12px;
		padding: 8px 0 4px;
	}
	.head-text {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	h1 {
		margin: 0;
		font-size: 28px;
	}
	/* the tank filter: one bordered row, the chosen part accent */
	.seg-links {
		display: flex;
		gap: 0;
		align-self: flex-start;
		max-width: 100%;
		border: 1px solid var(--divider);
	}
	.seg-link {
		display: flex;
		align-items: center;
		min-height: 42px;
		padding: 0 14px;
		font-size: 14px;
		font-weight: 600;
		color: var(--text);
		white-space: nowrap;
	}
	.seg-link + .seg-link {
		border-left: 1px solid var(--divider);
	}
	.seg-link.selected {
		background: var(--accent);
		color: var(--on-accent);
		font-weight: 800;
	}
	.tank-filter {
		margin-inline: -20px;
		padding-inline: 20px;
		border: none;
	}
	.tank-filter .seg-link {
		border: 1px solid var(--divider);
	}
	.tank-filter .seg-link + .seg-link {
		border-left: none;
	}
	.tank-filter .seg-link.selected {
		border-color: var(--accent);
	}
	section {
		display: flex;
		flex-direction: column;
	}
	.sec-head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 12px;
		padding-bottom: 6px;
		border-bottom: 2px solid var(--ink);
	}
	.sec {
		margin: 0;
		font-size: 12px;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	.sec.muted {
		color: var(--text-muted);
	}
	.show-all {
		display: inline-flex;
		align-items: center;
		font-size: 14px;
		font-weight: 800;
		/* 44px to tap without making the header taller */
		min-height: 44px;
		margin-block: -13px;
	}
	.rows {
		display: flex;
		flex-direction: column;
	}
	/* a row: name, then the when and tank · cadence; a 3px mark at the left for what's due */
	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 12px;
		align-items: center;
		padding: 10px 0 10px 8px;
		border-bottom: 1px solid var(--divider);
		border-left: 3px solid transparent;
	}
	.row.overdue {
		border-left-color: var(--accent);
	}
	.row.soon {
		border-left-color: var(--neutral-400);
	}
	/* the task in the desktop edit pane; phones have no pane, so no row looks picked there (#405) */
	@media (min-width: 1024px) {
		.row.selected {
			background: var(--surface);
		}
	}
	.t-link {
		display: flex;
		flex-direction: column;
		gap: 3px;
		color: var(--text);
		min-width: 0;
	}
	.name {
		font-size: 15px;
		font-weight: 600;
	}
	.about {
		font-size: 13px;
		color: var(--text-muted);
	}
	.line {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 2px 12px;
	}
	.when {
		font-size: 12px;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		white-space: nowrap;
	}
	.when.plain {
		color: var(--text-muted);
	}
	/* "Tank · every 3 days after done · last Oct 13" wraps beside the buttons rather than running under them */
	.meta {
		font-size: 13px;
		color: var(--text-2);
		min-width: 0;
	}
	.acts {
		display: flex;
		justify-content: flex-end;
		align-items: center;
		gap: 6px;
	}
	.ghost {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		padding: 0 8px;
		font-size: 14px;
		font-weight: 800;
		color: var(--text-2);
		white-space: nowrap;
	}
	.ghost[aria-expanded='true'] {
		background: var(--surface);
	}
	.mark {
		min-height: 40px;
		padding: 0 14px;
	}
	/* Mark done ▾: the menu's half of a split button */
	.acts:has(.more-done) .mark {
		border-right-width: 0;
	}
	.more-done {
		min-height: 40px;
		min-width: 36px;
		padding: 0;
		margin-left: -6px;
		border-left: 1px solid color-mix(in srgb, currentColor 35%, transparent);
	}
	.row.plan {
		display: flex;
		flex-direction: column;
		gap: 3px;
		padding: 10px 0 10px 8px;
		border-left: 3px solid var(--ink);
	}
	.select-link {
		align-self: flex-start;
		min-height: 44px;
		display: inline-flex;
		align-items: center;
		font-size: 14px;
		font-weight: 800;
		margin-block: -10px;
	}
	.own {
		font-size: 13px;
		color: var(--text-muted);
	}
	.pick {
		min-width: 44px;
		justify-content: center;
	}
	/* Done (N) · Done yesterday (N), kept in reach at the foot while selecting */
	.many-bar {
		position: sticky;
		/* phones: above the tab bar (78px) */
		bottom: calc(78px + env(safe-area-inset-bottom));
		display: flex;
		gap: 8px;
		padding: 12px 0;
		background: var(--bg);
		border-top: 2px solid var(--ink);
		z-index: 2;
	}
	.many-bar .btn {
		flex: 1;
		min-height: 48px;
	}
	@media (min-width: 1024px) {
		.many-bar {
			bottom: 0;
		}
		.many-bar .btn {
			flex: none;
		}
	}
	.cal-link {
		align-self: flex-start;
		min-height: 44px;
		display: inline-flex;
		align-items: center;
		font-size: 14px;
		font-weight: 800;
	}
	.pane {
		display: none;
	}
	@media (max-width: 1023px) {
		.row.extra {
			display: none;
		}
		.row {
			padding-left: 10px;
		}
		.mark {
			padding: 0 12px;
		}
	}
	/* a phone (#271): the name and schedule get the row's width, Snooze and Done under them */
	@media (max-width: 599px) {
		.row:has(> .acts.buttons) {
			grid-template-columns: minmax(0, 1fr);
			gap: 4px;
		}
	}
	@media (hover: hover) {
		.ghost:hover {
			background: var(--surface);
			color: var(--text);
		}
		.row:not(.selected):has(> .t-link:hover) {
			background: var(--surface);
		}
		.t-link:hover .name {
			color: var(--accent-text);
		}
	}

	/* ── Desktop: the list, then a 380px edit pane past a 2px rule ───────── */
	@media (min-width: 1024px) {
		.page {
			padding: 0;
			display: grid;
			grid-template-columns: minmax(0, 1fr);
		}
		.page.with-pane {
			grid-template-columns: minmax(0, 1fr) clamp(340px, 31.25vw, 400px);
		}
		.list-col {
			padding: 22px 32px 48px;
			gap: 22px;
			container: tasks / inline-size;
		}
		.tank-filter {
			margin: 0;
			padding-inline: 0;
			flex-wrap: wrap;
			overflow: visible;
		}
		.empty {
			max-width: 560px;
		}
		.row {
			gap: 16px;
		}
		.mark {
			min-width: 110px;
		}
		.pane {
			display: block;
			min-width: 0;
			background: var(--surface);
			border-left: 2px solid var(--divider);
		}
		/* scrolls with the page (not a box of its own), so the form's Save row can pin to the window's foot */
		.pane-inner {
			position: sticky;
			top: 0;
			padding: 28px 24px;
			display: flex;
			flex-direction: column;
		}
	}
</style>
