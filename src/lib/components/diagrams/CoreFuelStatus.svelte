<script lang="ts">
	import CoreBayStatus from './CoreBayStatus.svelte';
	import CoreFuelTemperature from './CoreFuelTemperature.svelte';
	import CorePoolGauge from './CorePoolGauge.svelte';

	const bayOrder = [9, 2, 3, 8, 1, 4, 7, 6, 5];
</script>

<div class="fuel-status-layout">
	<CoreFuelTemperature />
	<CorePoolGauge />
	<div class="fuel-grid" aria-label="Core fuel bay status">
		{#each bayOrder as bay}
			<CoreBayStatus {bay} />
		{/each}
	</div>
</div>

<style>
	.fuel-status-layout {
		display: grid;
		width: min(100%, 1800px);
		height: 100%;
		max-height: 100%;
		min-height: 0;
		overflow: hidden;
		grid-template-columns: minmax(0, 1fr) minmax(55px, 0.24fr) minmax(0, 3fr);
		align-items: stretch;
		gap: 0;
	}

	.fuel-grid {
		display: grid;
		width: 100%;
		height: 100%;
		max-height: 100%;
		min-height: 0;
		overflow: hidden;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		grid-template-rows: repeat(3, minmax(0, 1fr));
		gap: 0;
	}

	.fuel-grid :global(.core-bay-status) {
		width: 100%;
		height: 100%;
		max-height: 100%;
		min-height: 0;
		overflow: hidden;
	}

	.fuel-grid :global(.core-bay-status > svg) {
		width: 100%;
		height: 100%;
		object-fit: fill;
	}

	@media (max-width: 900px) {
		.fuel-status-layout {
			grid-template-columns: 1fr;
		}

		.fuel-grid {
			grid-template-columns: repeat(3, minmax(240px, 1fr));
			grid-template-rows: none;
		}
	}
</style>
