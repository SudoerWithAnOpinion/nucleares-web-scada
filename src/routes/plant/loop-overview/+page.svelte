<script lang="ts">
	import LoopValveControls from '#lib/components/controls/LoopValveControls.svelte';
	import MasterLoopDiagram from '#lib/components/diagrams/MasterLoopDiagram.svelte';
</script>

<main class="flex h-full min-h-0 flex-col overflow-hidden bg-neutral-950 text-neutral-100">
	<h1 class="px-4 text-left text-2xl font-semibold tracking-[0.2em]">Loop Overview</h1>

	<div class="flex min-h-0 flex-1 items-center justify-center overflow-hidden">
		<MasterLoopDiagram />
	</div>

	<LoopValveControls />
</main>
