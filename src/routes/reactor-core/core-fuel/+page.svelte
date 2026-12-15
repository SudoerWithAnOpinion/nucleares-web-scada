<script lang="ts">
	import CoreFuelStatus from '#lib/components/diagrams/CoreFuelStatus.svelte';
</script>

<main class="flex h-full min-h-0 flex-col overflow-hidden bg-neutral-950 text-neutral-100">
	<h1 class="px-4 py-3 text-left text-2xl font-semibold tracking-[0.2em]">Core Fuel Status</h1>

	<div class="flex min-h-0 flex-1 items-stretch justify-center overflow-hidden px-4 pb-4">
		<CoreFuelStatus />
	</div>
</main>
