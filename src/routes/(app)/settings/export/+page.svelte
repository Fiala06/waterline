<script lang="ts">
	// Import & export (redesign README § 15): scope, format, a build with its
	// progress, then the download; and a spreadsheet in, one kind at a time.
	import { enhance } from '$lib/enhance';
	import { keepValues, refusal } from '$lib/forms';
	import { invalidateAll } from '$app/navigation';
	import { untrack } from 'svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { HISTORY_FILES, IMPORTS } from '$lib/imports';

	let { data, form } = $props();

	let scope = $state<'tank' | 'account'>(untrack(() => (data.exportTanks.length > 1 && !data.pickedTank ? 'account' : 'tank')));
	let tankId = $state(untrack(() => data.pickedTank ?? data.defaultTank ?? ''));
	let format = $state<'zip' | 'csv'>('zip');
	// a backup being restored (#306): what's in it, until it's restored or cancelled
	const restore = $derived(form && 'restore' in form ? form.restore : null);
	const restoreRefused = $derived(refusal(form, 'restore'));
	const exportRefused = $derived(refusal(form, 'export'));
	let reading = $state(false);
	const n = (k: number, one: string, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;
	let restoring = $state(false);

	const latest = $derived(data.exports[0]);
	const building = $derived(latest?.status === 'building' ? latest : null);
	const tankName = $derived(data.exportTanks.find((t) => t.id === tankId)?.name ?? null);
	// A finished file for what's picked now: Download takes the place of Build.
	const ready = $derived(
		latest?.status === 'ready' && latest.format === format && latest.scope === scope && (scope === 'account' || latest.tankName === tankName)
			? latest
			: null
	);
	const older = $derived(data.exports.filter((e) => e.id !== (building ?? ready)?.id));

	// Poll while a build is running.
	const buildingId = $derived(building?.id);
	let live = $state<{ progress: number; progressText: string | null } | null>(null);
	$effect(() => {
		if (!buildingId) {
			live = null;
			return;
		}
		const id = buildingId;
		const t = setInterval(async () => {
			try {
				const r = await fetch(`/settings/export/${id}`);
				if (!r.ok) return;
				const s = await r.json();
				live = s;
				if (s.status !== 'building') {
					clearInterval(t);
					invalidateAll();
				}
			} catch {
				/* offline for a moment: try again on the next tick */
			}
		}, 700);
		return () => clearInterval(t);
	});

	const est = $derived(data.estimates[scope === 'account' ? 'account' : tankId] ?? 0);
	// "48.2 MB" never splits across lines
	const size = (b: number | null) =>
		b == null ? '' : b < 1_000_000 ? `${Math.max(1, Math.round(b / 1000))} KB` : `${(b / 1_000_000).toFixed(1)} MB`;
	const day = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: data.user.timeZone });
	const label = (e: (typeof data.exports)[number]) =>
		`${e.format === 'zip' ? 'Full backup' : 'Water tests CSV'} · ${e.scope === 'account' ? 'whole account' : (e.tankName ?? 'tank')}`;
</script>

<svelte:head><title>Import & export · Waterline</title></svelte:head>

<div class="page sub-page">
	<div class="head">
		<a class="back sub-back" href="/settings">‹ Settings</a>
		<h1>Import & export</h1>
		<p class="lede">Take everything with you, and bring it back. Nothing is deleted.</p>
	</div>

	{#if !data.exportTanks.length}
		<EmptyState icon="tank" title="No tanks yet" text="Add a tank to have something to export." href="/tanks/new" label="Add tank" primary />
	{:else}
		<section class="block" aria-labelledby="export-h">
			<h2 class="kicker" id="export-h">Export</h2>
			<form id="export-form" method="POST" action="?/build" use:enhance={keepValues} class="stack">
				<fieldset class="scope-row">
					<legend class="sr-only">Scope</legend>
					<div class="segmented scope">
						<label><input type="radio" name="scope" value="tank" bind:group={scope} />One tank</label>
						<label>
							<input type="radio" name="scope" value="account" bind:group={scope} />Whole account
							{#if data.exportTanks.length > 1}<small>{data.exportTanks.length} tanks</small>{/if}
						</label>
					</div>
					{#if scope === 'tank'}
						<select class="input tank" name="tankId" bind:value={tankId} aria-label="Tank">
							{#each data.exportTanks as t (t.id)}<option value={t.id}>{t.name}</option>{/each}
						</select>
					{/if}
				</fieldset>

				<fieldset>
					<legend class="sr-only">Format</legend>
					<div class="formats">
						<label class="choice">
							<input class="sr-only" type="radio" name="format" value="zip" bind:group={format} />
							<span class="ctext"><strong>Full backup</strong><small>ZIP with JSON data and all photos{est ? ` · about ${size(est)}` : ''}</small></span>
						</label>
						<label class="choice">
							<input class="sr-only" type="radio" name="format" value="csv" bind:group={format} />
							<span class="ctext"><strong>Water tests (CSV)</strong><small>One row per test, for spreadsheets</small></span>
						</label>
						<!-- straight away, not built (#314): the tank's spending, or every expense on your own tanks, archived ones too -->
						<a class="choice link" href={scope === 'tank' ? `/tanks/${tankId}/spending.csv` : '/settings/export/spending.csv'} download>
							<span class="ctext"
								><strong>Spending (CSV)</strong><small
									>{scope === 'tank' && tankName ? `${tankName}'s expenses` : 'Every expense on your own tanks, archived ones too'}, one row each in its own currency, straight away.</small
								></span
							>
						</a>
						<!-- not a file to build: the tank's summary page, to copy from -->
						<a class="choice link" href="/tanks/{tankId}/summary">
							<span class="ctext"
								><strong>Summary to share</strong><small
									>{scope === 'tank' && tankName ? `${tankName}'s` : "A tank's"} readings and care as text. Summary for an AI assistant, a forum post or your fish store.</small
								></span
							>
						</a>
					</div>
				</fieldset>
				{#if exportRefused.message}<p class="error-text">✕ {exportRefused.message}</p>{/if}
			</form>
			<!-- exactly what a backup holds and what Restore puts back (#306) -->
			<details class="manifest">
				<summary>What's in a full backup</summary>
				<h3>Restored</h3>
				<ul>{#each data.manifest.includes as x (x)}<li>✓ {x}</li>{/each}</ul>
				<h3>In the backup, not restored</h3>
				<ul>{#each data.manifest.notRestored as x (x)}<li>– {x}</li>{/each}</ul>
				<h3>Left out on purpose</h3>
				<ul>{#each data.manifest.excludes as x (x)}<li>– {x}</li>{/each}</ul>
			</details>

			{#if building}
				{@const pct = live?.progress ?? building.progress}
				<div class="progress" role="status">
					<div class="row"><strong>Building {building.format === 'zip' ? 'backup' : 'CSV'}…</strong><strong class="num">{pct}%</strong></div>
					<div class="bar" aria-hidden="true"><i style:width="{pct}%"></i></div>
					<span class="sm">{live?.progressText ?? building.progressText ?? ''}</span>
				</div>
			{:else if ready}
				<div class="ready" role="status">
					<div class="ready-text">
						<span class="ready-title">✓ {ready.format === 'zip' ? 'Backup' : 'CSV'} ready</span>
						<span class="ready-meta">{ready.fileName}{' · '}{size(ready.size)}{ready.summary ? ` · ${ready.summary}` : ''}</span>
						<span class="ready-note">Link expires in 24 hours</span>
					</div>
					<a class="btn btn-primary" href="/settings/export/{ready.id}/download" download>Download</a>
					<button class="btn-text again" form="export-form">Build again</button>
				</div>
			{:else}
				<div class="action">
					<button class="btn btn-primary build" form="export-form">{format === 'zip' ? 'Build backup' : 'Build CSV'}</button>
				</div>
			{/if}

			{#if older.length}
				<div class="recent">
					<h3 class="recent-h">Recent exports</h3>
					<ul class="list">
						{#each older as e (e.id)}
							<li>
								<span>{label(e)}</span>
								<span class="meta">
									{day(e.createdAt)}{' · '}{#if e.status === 'ready'}<a href="/settings/export/{e.id}/download" download>Download</a
										>{:else if e.status === 'failed'}<span class="status-bad">✕ Failed</span>{:else}{e.status}{/if}
								</span>
							</li>
						{/each}
					</ul>
				</div>
			{/if}
		</section>

		<!-- one plain form: the tank, then the kind, on to its import (works without scripts) -->
		<section class="block imports" aria-labelledby="imports-h">
			<h2 class="kicker" id="imports-h">Import from a spreadsheet</h2>
			<form method="GET" action="/import" class="imp">
				<p class="lede">Past entries or a list from another app or spreadsheet, one kind at a time. Each has a template to fill in, and you see every row before anything is added.</p>
				{#if data.exportTanks.length > 1}
					<div class="field into">
						<label class="label" for="imp-tank">Into</label>
						<select class="input" id="imp-tank" name="tank" value={data.defaultTank}>
							{#each data.exportTanks as t (t.id)}<option value={t.id}>{t.name}</option>{/each}
						</select>
					</div>
				{:else}
					<input type="hidden" name="tank" value={data.exportTanks[0].id} />
				{/if}
				<div class="kinds">
					<span class="k-head">History</span>
					<div class="k-list">
						{#each HISTORY_FILES as k (k)}<button class="btn sm-btn" name="kind" value={IMPORTS[k].slug}>{IMPORTS[k].label}</button>{/each}
					</div>
					<span class="k-head">The tank's lists</span>
					<div class="k-list">
						{#each ['livestock', 'plants', 'equipment', 'expenses'] as const as k (k)}<button class="btn sm-btn" name="kind" value={IMPORTS[k].slug}>{IMPORTS[k].label}</button>{/each}
					</div>
				</div>
			</form>
		</section>
	{/if}

	<!-- Restore a backup (#306): into new, private tanks, after a look at what's in it -->
	<section class="block" aria-labelledby="restore-h">
		<h2 class="kicker" id="restore-h">Restore a backup</h2>
		{#if restore}
			<form method="POST" action="?/restore" class="stack" use:enhance={() => {
				restoring = true;
				return async ({ update }) => {
					await update();
					restoring = false;
				};
			}}>
				<input type="hidden" name="token" value={restore.token} />
				<p class="lede">
					A backup{restore.exportedAt ? ` from ${day(restore.exportedAt)}` : ''}. Each tank you tick is added as a new, private tank of yours; nothing you have now changes.
				</p>
				<ul class="list restore-tanks">
					{#each restore.tanks as t (t.id)}
						<li>
							<label class="pick">
								<input type="checkbox" name="tank" value={t.id} checked={!t.already} />
								<span class="ptext">
									<strong>{t.name}{t.archived ? ' · archived' : ''}</strong>
									<small
										>{[
											n(t.counts.tests, 'test'),
											n(t.counts.entries, 'entry', 'entries'),
											n(t.counts.photos, 'photo'),
											n(t.counts.tasks, 'task'),
											`${t.counts.livestock} livestock`,
											n(t.counts.plants, 'plant'),
											`${t.counts.equipment} equipment`,
											n(t.counts.expenses, 'expense')
										].join(' · ')}</small
									>
									{#if t.already}<small class="status-warn">▲ You already have this tank: ticking it adds a second copy</small>{/if}
									{#if t.missingFiles}<small class="status-warn">▲ {t.missingFiles} photo or receipt file{t.missingFiles === 1 ? ' is' : 's are'} missing from the ZIP and won't be restored</small>{/if}
								</span>
							</label>
						</li>
					{/each}
				</ul>
				{#if restoreRefused.message}<p class="error-text" role="alert">✕ {restoreRefused.message}</p>{/if}
				<div class="action">
					<button class="btn btn-primary" disabled={restoring}>{restoring ? 'Restoring…' : 'Restore'}</button>
					<button class="btn-text" formaction="?/restoreCancel">Cancel</button>
				</div>
			</form>
		{:else}
			<form method="POST" action="?/restorePreview" enctype="multipart/form-data" class="stack" use:enhance={() => {
				reading = true;
				return async ({ update }) => {
					await update({ reset: false });
					reading = false;
				};
			}}>
				<p class="lede">
					A full backup from Waterline, from this server or another. You see what's in it first; its tanks are added as new, private tanks, and
					nothing you have now is changed or removed.
				</p>
				<label class="label" for="restore-file">Backup ZIP</label>
				<input class="input" id="restore-file" name="backup" type="file" accept=".zip,application/zip" />
				{#if restoreRefused.message}<p class="error-text" role="alert">✕ {restoreRefused.message}</p>{/if}
				<div class="action"><button class="btn" disabled={reading}>{reading ? 'Reading…' : 'Look inside'}</button></div>
			</form>
		{/if}
	</section>
</div>

<style>
	.page {
		padding: 8px 20px calc(24px + env(safe-area-inset-bottom));
		display: flex;
		flex-direction: column;
		gap: 22px;
		max-width: 820px;
	}
	.head {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	h1 {
		margin: 0;
		font-size: 28px;
	}
	.lede {
		margin: 0;
		font-size: 14px;
		line-height: 1.5;
		max-width: 620px;
	}
	/* a kicker over a 2px ink rule, then the block */
	.block {
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding-top: 14px;
		border-top: 2px solid var(--ink);
	}
	.manifest {
		font-size: 14px;
	}
	.manifest summary {
		cursor: pointer;
		min-height: 44px;
		display: flex;
		align-items: center;
		font-weight: 700;
	}
	.manifest h3 {
		margin: 12px 0 4px;
		font-size: 13px;
	}
	.manifest ul {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.pick {
		display: flex;
		gap: 12px;
		align-items: flex-start;
		padding: 10px 0;
		min-height: 44px;
	}
	.pick input {
		margin-top: 3px;
		width: 20px;
		height: 20px;
		flex-shrink: 0;
	}
	.ptext {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.ptext small {
		font-size: 12px;
		color: var(--text-muted);
	}
	.ptext small.status-warn {
		color: inherit;
	}
	.block h2 {
		margin: 0;
		font-weight: 400;
	}
	.stack {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	fieldset {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.scope-row {
		flex-direction: row;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
	}
	.segmented.scope label {
		min-width: 120px;
		padding: 0 12px;
	}
	select.tank {
		width: 220px;
	}
	.formats {
		display: grid;
		gap: 10px;
	}
	/* format tiles: a 2px border, ink when picked */
	.choice {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 14px;
		border: 2px solid var(--divider);
		background: var(--bg);
		cursor: pointer;
		color: var(--text);
	}
	.choice:has(input:checked) {
		border-color: var(--ink);
	}
	.choice:has(input:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.ctext {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.ctext strong {
		font-size: 15px;
		font-weight: 800;
	}
	.ctext small,
	.sm {
		font-size: 12px;
		line-height: 1.4;
		color: var(--text-2);
	}
	@media (hover: hover) {
		.choice:hover {
			border-color: var(--ink);
		}
	}

	.build {
		padding: 0 20px;
	}
	.progress {
		padding: 14px;
		background: var(--surface);
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.row {
		display: flex;
		justify-content: space-between;
		font-size: 15px;
	}
	.bar {
		height: 8px;
		background: var(--neutral-300);
		overflow: hidden;
	}
	.bar i {
		display: block;
		height: 100%;
		background: var(--accent);
		transition: width 0.3s;
	}
	/* ready: a 2px ink box with Download */
	.ready {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px 16px;
		padding: 14px 16px;
		border: 2px solid var(--ink);
	}
	.ready-text {
		flex: 1;
		min-width: 200px;
		display: flex;
		flex-direction: column;
		gap: 2px;
		font-size: 13px;
	}
	.ready-title {
		font-size: 15px;
		font-weight: 800;
	}
	.ready-meta {
		color: var(--text-2);
		overflow-wrap: anywhere;
	}
	.ready-note {
		font-size: 12px;
		color: var(--text-muted);
	}
	.recent {
		display: flex;
		flex-direction: column;
	}
	.recent-h {
		margin: 0;
		font-weight: 400;
		font-size: 12px;
		color: var(--text-muted);
		padding-bottom: 4px;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.list li {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		padding: 8px 0;
		border-top: 1px solid var(--divider);
		font-size: 14px;
	}
	.meta {
		color: var(--text-muted);
		text-align: right;
	}
	.meta a {
		position: relative;
		font-weight: 800;
	}
	/* a 44px target without making the row taller */
	.meta a::after {
		content: '';
		position: absolute;
		inset: -12px -8px;
	}

	/* Import from a spreadsheet */
	.imp {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.into .input {
		max-width: 260px;
	}
	.kinds {
		display: grid;
		grid-template-columns: 110px minmax(0, 1fr);
		gap: 10px 16px;
		align-items: start;
	}
	.k-head {
		font-size: 13px;
		font-weight: 700;
		padding-top: 6px;
	}
	.k-list {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.sm-btn {
		min-height: 36px;
		padding: 0 12px;
		font-size: 13px;
	}
	@media (max-width: 1023px) {
		.kinds {
			grid-template-columns: 1fr;
		}
		.k-head {
			padding-top: 0;
		}
		.ready .btn-primary {
			flex: 1;
		}
	}
	@media (min-width: 1024px) {
		h1 {
			font-size: 22px;
		}
		.formats {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
		.action .btn {
			padding: 0 20px;
		}
	}
</style>
