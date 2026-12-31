<script lang="ts">
	import ControlRodBankMaster from '#lib/components/diagrams/ControlRodBankMaster.svelte';
	import CoreIsotopeGauge from '#lib/components/diagrams/CoreIsotopeGauge.svelte';
	import CoreIsotopeSparkline from '#lib/components/diagrams/CoreIsotopeSparkline.svelte';
	import CoreStatusGauges from '#lib/components/diagrams/CoreStatusGauges.svelte';
	import CoreVesselStatus from '#lib/components/diagrams/CoreVesselStatus.svelte';
</script>

<main class="flex h-full min-h-0 flex-col overflow-hidden bg-neutral-950 text-neutral-100">
	<h1 class="px-4 py-3 text-left text-2xl font-semibold tracking-[0.2em]">
		Core Status
	</h1>

	<div class="core-status-layout">
		<div class="vessel-panel">
			<CoreVesselStatus />
		</div>
		<div class="isotope-panel">
			<CoreIsotopeGauge
				label="Xenon-135"
				activityVariable="CORE_XENON_GENERATION"
				buildupVariable="CORE_XENON_CUMULATIVE"
			/>
			<CoreIsotopeGauge
				label="Iodine-135"
				activityVariable="CORE_IODINE_GENERATION"
				buildupVariable="CORE_IODINE_CUMULATIVE"
			/>
		</div>
		<div class="sparkline-panel">
			<CoreIsotopeSparkline />
		</div>
		<div class="gauge-panel">
			<CoreStatusGauges />
		</div>
		<div class="bank-panel">
			<h2>Control Rods</h2>
			<div class="bank-grid">
				<ControlRodBankMaster />
			</div>
		</div>
	</div>
</main>

<style>
	.core-status-layout {
		--core-size: min(calc(100vh - 9rem), calc(75vw - 1.5rem));
		--panel-title-height: 2.5rem;

		display: flex;
		width: 100%;
		min-height: 0;
		height: var(--core-size);
		flex: 1 1 auto;
		align-items: center;
		justify-content: center;
		overflow: hidden;
		padding: 0 1rem 1rem;
	}

	.gauge-panel {
		height: calc(100% - var(--panel-title-height));
		aspect-ratio: 0.68 / 3;
		flex: 0 0 auto;
		align-self: flex-end;
	}

	.vessel-panel {
		height: calc(100% - var(--panel-title-height));
		aspect-ratio: 1.7 / 3;
		flex: 0 0 auto;
		align-self: flex-end;
	}

	.isotope-panel {
		display: grid;
		height: calc(100% - var(--panel-title-height));
		aspect-ratio: 0.72 / 3;
		grid-template-rows: repeat(2, minmax(0, 1fr));
		flex: 0 0 auto;
		align-self: flex-end;
		background: #0d1117;
		border-right: 1px solid #334155;
	}

	.sparkline-panel {
		height: calc(100% - var(--panel-title-height));
		aspect-ratio: 1.275 / 3;
		flex: 0 0 auto;
		align-self: flex-end;
	}

	.isotope-panel :global(.isotope-component),
	.isotope-panel :global(.gauge-list),
	.isotope-panel :global(section) {
		padding: 0;
	}

	.bank-panel {
		display: flex;
		width: calc(var(--core-size) - var(--panel-title-height));
		height: 100%;
		min-width: 0;
		max-width: calc(var(--core-size) - var(--panel-title-height));
		flex: 0 1 calc(var(--core-size) - var(--panel-title-height));
		flex-direction: column;
	}

	.bank-panel h2 {
		display: flex;
		height: var(--panel-title-height);
		flex: 0 0 var(--panel-title-height);
		align-items: center;
		justify-content: center;
		margin: 0;
		color: #cbd5e1;
		font-size: 0.9rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.bank-grid {
		width: 100%;
		min-height: 0;
		aspect-ratio: 1;
		flex: 0 0 auto;
	}

	.bank-grid :global(.master) {
		width: 100%;
		max-width: 100%;
		height: 100%;
	}
</style>
