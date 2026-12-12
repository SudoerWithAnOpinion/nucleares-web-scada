<script lang="ts">
	import SteamGeneratorSecondaryCircuitSingle, {
		type LoopId
	} from './SteamGeneratorSecondaryCircuitSingle.svelte';
	import Condenser from './Condenser.svelte';

	const loops: LoopId[] = ['A', 'B', 'C'];
</script>

<div class="mx-4 flex h-full items-start justify-center">
	<div
		class="grid max-h-full w-full min-w-0 grid-cols-3"
		style="aspect-ratio: 1080 / 520;"
	>
		{#each loops as loop (loop)}
			<section class="flex min-h-0 min-w-0 flex-col" aria-labelledby={`loop-${loop}`}>
				<div class="min-h-0 flex-1">
					<SteamGeneratorSecondaryCircuitSingle {loop} />
				</div>
			</section>
		{/each}
		<div class="col-span-3">
			<Condenser />
		</div>
	</div>
</div>