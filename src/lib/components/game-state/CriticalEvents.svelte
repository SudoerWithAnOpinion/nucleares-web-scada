<script lang="ts">
	import { gameVariables } from '#lib/api/game-api-worker.ts';

	let coreIntegrityFailing = $derived(Number($gameVariables.values.CORE_INTEGRITY) === 1);
</script>

<div class:active={coreIntegrityFailing} class="critical-events" aria-live="assertive">
	{#if coreIntegrityFailing}
		<div class="critical-row flex justify-center border-y border-yellow-400 text-sm font-bold uppercase tracking-widest text-red-500" role="alert">
			<div class="bg-black px-6 py-2 text-center">
				Core Integrity Failing - Evacuate Now
			</div>
		</div>
	{/if}
</div>

<style>
	.critical-events {
		max-height: 0;
		overflow: hidden;
		transition: max-height 220ms ease-out;
	}

	.critical-events.active {
		max-height: 3rem;
	}

	.critical-row {
		background: repeating-linear-gradient(
			135deg,
			#ffd400 0,
			#ffd400 6px,
			#000 6px,
			#000 12px
		);
	}

	@media (prefers-reduced-motion: reduce) {
		.critical-events {
			transition: none;
		}
	}
</style>
