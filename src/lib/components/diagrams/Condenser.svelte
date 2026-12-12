<script lang="ts">
	import rawSvg from '#lib/assets/condenser.svg?raw';

	interface Props {
		pressure?: string;
		temperature?: string;
	}

	let { pressure = 'P #.# BAR', temperature = 'T ## °C' }: Props = $props();
</script>

<div class="condenser">
	{@html rawSvg.replace('P 0.0 BAR', pressure).replace('T 00 °C', temperature)}
</div>

<style>
	.condenser {
		width: 100%;
	}

	.condenser :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}
</style>
