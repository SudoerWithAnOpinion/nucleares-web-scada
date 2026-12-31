<script lang="ts">
	import CorePowerBoard from '#lib/components/diagrams/CorePowerBoard.svelte';
</script>

<main class="flex h-full min-h-0 flex-col overflow-hidden bg-neutral-950 text-neutral-100">
	<h1 class="px-2 py-1 text-left text-2xl font-semibold tracking-[0.2em]">Power Board</h1>
	<div class="min-h-0 flex-1 overflow-hidden p-1">
		<CorePowerBoard />
	</div>
</main>
