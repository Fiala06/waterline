<script lang="ts">
	// Notes (Setup): Specs, Notes and Routines (TankDetailsSections, shared with
	// the end of Setup › Details), and Get help beside them; Equipment, Livestock
	// and Plants are their own tabs (#398). Each a section head over a 2px ink
	// rule with rows divided by 1px lines. The shell shows the cover and name.
	import TankDetailsSections from '$lib/components/TankDetailsSections.svelte';
	let { data } = $props();
	const base = $derived(`/tanks/${data.tankHead.id}`);
</script>

<svelte:head><title>Notes · {data.tankHead.name}</title></svelte:head>

<div class="body">
	<div class="col">
		<TankDetailsSections tankId={data.tankHead.id} tankName={data.tankHead.name} details={data} editHref="{base}/settings#specBrand" />
	</div>
	<div class="col side">
		<section>
			<div class="section-head"><h2>Get help</h2></div>
			<a class="ai" href="{base}/summary">
				<span class="ai-text">
					<span class="ai-t">Share summary</span>
					<span class="ai-s">Its readings, care log and stocking as text, for a forum post, a friend, your fish store or an AI chat.</span>
				</span>
				<span class="chev" aria-hidden="true">›</span>
			</a>
		</section>
	</div>
</div>

<style>
	.body {
		padding: 8px 20px 24px;
		display: flex;
		flex-direction: column;
	}
	.col {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	section {
		display: flex;
		flex-direction: column;
		padding: 18px 0 10px;
	}
	/* the "Get help" row */
	.ai {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 14px 0;
		border-bottom: 1px solid var(--divider);
		color: var(--text);
	}
	.ai-text {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 3px;
	}
	.ai-t {
		font-size: 15px;
		font-weight: 700;
	}
	.ai-s {
		font-size: 13px;
		line-height: 1.45;
		color: var(--text-muted);
	}
	.chev {
		font-size: 20px;
		color: var(--text-muted);
	}
	@media (hover: hover) {
		.ai:hover {
			background: var(--surface);
			box-shadow: -8px 0 0 var(--surface);
			color: var(--text);
		}
	}
	@media (min-width: 1024px) {
		.body {
			padding: 0 32px 32px;
			display: grid;
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			align-items: start;
			max-width: 1100px;
		}
		section {
			padding: 24px 0 16px;
		}
		/* the second column sits past a 2px rule */
		.col:first-child {
			padding-right: 28px;
			border-right: 2px solid var(--divider);
			align-self: stretch;
		}
		.col.side {
			padding-left: 28px;
		}
	}
</style>
