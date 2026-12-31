<script lang="ts">
	import PowerGenerationAnnunciator from '#lib/components/annunciator-panels/PowerGenerationAnnunciator.svelte';
	import SmartOrderingToggle from '#lib/components/annunciator-panels/SmartOrderingToggle.svelte';
	import { smartOrdering } from '#lib/stores/smart-ordering.ts';
</script>

<main class="h-full overflow-y-auto bg-neutral-950 text-neutral-100">
	<header class="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
		<h1 class="m-0 text-left text-2xl font-semibold tracking-[0.2em]">
			Power Generation Annunciator
		</h1>
		<SmartOrderingToggle />
	</header>
	<div class="max-w-7xl overflow-x-auto px-4 pb-4">
		<PowerGenerationAnnunciator smartOrdering={$smartOrdering} />
	</div>
</main>
