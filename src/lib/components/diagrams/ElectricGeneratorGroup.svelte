<script lang="ts">
	import ElectricGenerator, { type GeneratorId, type Props } from './ElectricGenerator.svelte';
	import ElectricDemand from './ElectricDemand.svelte';
	import ElectricResistorBank from './ElectricResistorBank.svelte';
	import ElectricTransformers from './ElectricTransformers.svelte';

	export interface GeneratorValues extends Omit<Props, 'generator'> {
		generator: GeneratorId;
	}

	export interface GroupProps {
		generators?: GeneratorValues[];
	}

	let {
		generators = [{ generator: 1 }, { generator: 2 }, { generator: 3 }]
	}: GroupProps = $props();
</script>

<div class="group">
	{#each generators as values (values.generator)}
		<section aria-label={`Generator ${values.generator}`}>
			<ElectricGenerator {...values} />
		</section>
	{/each}
	<section aria-label="Electric demand">
		<ElectricDemand />
	</section>
	<section aria-label="Electric resistor bank">
		<ElectricResistorBank />
	</section>
	<section aria-label="Electric transformers">
		<ElectricTransformers />
	</section>
</div>

<style>
	.group {
		display: grid;
		width: min(100%, calc((100vh - 8rem) * 1136 / 388));
		height: auto;
		margin-inline: auto;
		aspect-ratio: 1136 / 388;
		gap: 0;
		grid-template-columns:
			repeat(4, minmax(0, 132fr))
			minmax(0, 335fr)
			minmax(0, 273fr);
	}

	section {
		margin: 0;
		padding: 0;
		min-width: 0;
		min-height: 0;
	}
</style>
