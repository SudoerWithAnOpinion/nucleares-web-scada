<script lang="ts">
	import rawSvg from '#lib/assets/electric-demand.svg?raw';
	import { gameVariables } from '#lib/api/game-api-worker.ts';

	export interface Props {
		power?: string | number;
		voltage?: string | number;
		frequency?: string | number;
	}

	let { power, voltage, frequency }: Props = $props();
	let diagram = $state<HTMLDivElement>();
	let demandPower = $derived.by(() => {
		const rawValue = $gameVariables.values.POWER_DEMAND_MW;
		const value = Number(rawValue);

		return rawValue === undefined || !Number.isFinite(value)
			? undefined
			: Math.max(0, value).toFixed(0).padStart(4, '0');
	});

	$effect(() => {
		const svg = diagram?.querySelector('svg');
		if (!svg) return;

		for (const [field, value] of Object.entries({
			power: power ?? demandPower,
			voltage,
			frequency
		})) {
			const label = svg.querySelector<SVGTextElement>(`[data-field="${field}"]`);
			if (label && value !== undefined) label.textContent = String(value);
		}
	});
</script>

<div class="diagram" bind:this={diagram} aria-label="Electric demand">
	{@html rawSvg}
</div>

<style>
	.diagram {
		display: flex;
		width: 100%;
		height: 100%;
		align-items: flex-start;
		justify-content: center;
	}

	.diagram :global(svg) {
		display: block;
		width: 100%;
		height: auto;
		max-width: 100%;
	}
</style>
