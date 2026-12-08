<script lang="ts">
	// Overview › Due rows with Mark done (redesign README → Screens §2): the
	// name, then the when as an 11px uppercase line (✕ / ▲), under a 2px ink
	// rule with 1px dividers. A water-change or test task that opens its log form
	// says so ("Log water change", #271), and the setup review (#30) is a Review
	// that opens its page.
	import { enhance } from '$lib/enhance';
	import { markDone } from '$lib/splash';
	import { page } from '$app/state';
	import { amountText, cadenceText, dueInfo, formDoneLabel, intervalText } from '$lib/tasks';
	import { REVIEW_ABOUT } from '$lib/review';
	import { fmtDate } from '$lib/time';

	interface TaskRow {
		id: string;
		name: string;
		due: string;
		recurring: boolean;
		intervalDays: number | null;
		scheduleMode?: string;
		weekdays?: string | null;
		tankId?: string;
		kind?: string;
		/** a routine's amount (#17): "1 pump" */
		amount?: number | null;
		amountUnit?: string | null;
		/** for a while (#171) */
		tempIntervalDays?: number | null;
		tempUntil?: string | null;
		/** days late before it's overdue (#175) */
		graceDays?: number;
		/** Done opens its log form (#176) */
		openFormOnDone?: boolean;
	}
	let { tasks, today }: { tasks: TaskRow[]; today: string } = $props();

	const from = $derived(page.url.pathname + page.url.search);
</script>

<div class="list">
	{#each tasks as t, i (t.id)}
		{@const d = dueInfo(t.due, today, t.graceDays ?? 0)}
		<!-- "✕ 1 day over", "▲ Today", how soon ("In 2 days"), or a date further off;
		     the primary button only on the most urgent, and "Done early" for one that isn't due -->
		{@const when =
			d.section === 'overdue'
				? `✕ ${-d.days} day${d.days === -1 ? '' : 's'} over`
				: d.days < 0
					? d.text
					: d.days === 0
					? '▲ Today'
					: `${d.days === 1 ? 'Tomorrow' : d.days <= 7 ? `In ${d.days} days` : fmtDate(t.due)} · ${t.tempUntil && t.tempUntil > today ? cadenceText(t, null, today) : intervalText(t)}`}
		{@const dose = amountText(t.amount, t.amountUnit)}
		{@const log = formDoneLabel(t)}
		<!-- a task not due yet steps back, so what is due or over stands out -->
		<div class="row" class:later={d.days > 0}>
			<div class="text">
				<div class="name">{t.name}</div>
				{#if t.kind === 'review'}<div class="about">{REVIEW_ABOUT}</div>{/if}
				<div class="due {d.days > 0 ? 'plain' : `status-${d.level}`}">{when}{#if dose}<span class="plain">{` · ${dose}`}</span>{/if}</div>
			</div>
			<form method="POST" action="/tasks?/done" use:enhance={markDone}>
				<input type="hidden" name="taskId" value={t.id} />
				<input type="hidden" name="from" value={from} />
				{#if t.kind === 'review'}
					<button class="btn" class:early={d.days > 0} class:btn-primary={d.days <= 0 && i === 0}>Review</button>
				{:else if log}
					<button class="btn" class:early={d.days > 0} class:btn-primary={d.days <= 0 && i === 0} aria-label="{log} for {t.name}">{log}</button>
				{:else if d.days > 0}
					<button class="btn early" title="Due {fmtDate(t.due)}" aria-label="Mark {t.name} done early">Done early</button>
				{:else}
					<button class="btn" class:btn-primary={i === 0}>Mark done</button>
				{/if}
			</form>
		</div>
	{/each}
</div>

<style>
	.list {
		display: flex;
		flex-direction: column;
	}
	.row {
		min-height: 60px;
		padding: 10px 0;
		display: flex;
		align-items: center;
		gap: 12px;
		border-bottom: 1px solid var(--divider);
	}
	.text {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.name {
		font-size: 15px;
		font-weight: 600;
	}
	.about {
		font-size: 13px;
		color: var(--text-muted);
	}
	.due {
		font-size: 11px;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.due .plain,
	.due.plain {
		color: var(--text-muted);
		font-weight: 800;
	}
	.due .plain {
		font-weight: 400;
	}
	/* not due yet: the name in neutral and regular weight, and the design's ghost of a button, muted
	   until hovered: there if it's needed but not asking to be pressed */
	.row.later .name {
		color: var(--text-2);
		font-weight: 400;
	}
	.early {
		border-color: transparent;
		/* the accent, as the design draws it: muted grey read as switched off (#406) */
		color: var(--accent-text);
	}
	@media (hover: hover) {
		.early:hover {
			border-color: var(--divider);
			color: var(--accent-text);
		}
	}
	.early:focus-visible {
		color: var(--accent-text);
	}
	@media (min-width: 1024px) {
		.row {
			padding: 12px 0;
			min-height: 0;
		}
		.row .btn {
			padding: 0 14px;
		}
	}
</style>
