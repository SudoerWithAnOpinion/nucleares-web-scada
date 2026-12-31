<script lang="ts">
	import CondenserControls from '#lib/components/controls/CondenserControls.svelte';
	import PumpStatusLamps from '#lib/components/controls/PumpStatusLamps.svelte';
	import HazardPanel from '#lib/components/diagrams/HazardPanel.svelte';
	import SteamJetEjector from '#lib/components/diagrams/SteamJetEjector.svelte';
</script>

<main
	class="flex min-h-0 flex-col overflow-hidden bg-neutral-950 text-neutral-100"
	style="height: calc(100dvh - 4.25rem)"
>
	<h1 class="px-4 text-left text-2xl font-semibold tracking-[0.2em]">Condenser</h1>

	<div class="min-h-0 flex-1 overflow-hidden">
		<HazardPanel title="Condenser">
			<div class="flex h-full min-h-0 gap-2">
				<PumpStatusLamps name="Coolant Pump" variablePrefix="CONDENSER_CIRCULATION_PUMP" />
				<div class="min-h-0 min-w-0 flex-1">
					<SteamJetEjector />
				</div>
			</div>
		</HazardPanel>
	</div>

	<CondenserControls />
</main>
