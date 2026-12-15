<script lang="ts">
	import SteamJetEjector from '#lib/components/diagrams/SteamJetEjector.svelte';
</script>

<main class="flex min-h-0 flex-col overflow-hidden bg-neutral-950 text-neutral-100" style="height: calc(100dvh - 4.25rem)">
	<h1 class="px-4 text-left text-2xl font-semibold tracking-[0.2em]">
		Condenser: <span class="text-amber-400">Steam Jet Ejector</span>
	</h1>
	<div class="min-h-0 flex-1 overflow-hidden" style="max-height: calc(100dvh - 7.25rem)">
		<SteamJetEjector />
	</div>
</main>
