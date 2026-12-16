<script lang="ts">
	import { onMount } from 'svelte';
	import { gameVariables } from '#lib/api/game-api-worker.ts';
	import { condenserValves, type CondenserValveState } from '#lib/api/valve-panel-worker.ts';
	import { m } from '#lib/paraglide/messages.js';
	import {
		freightLoadingValveSupervisory,
		uninstalledEquipmentValveSupervisories,
		updateValveSupervisories,
		type ValveObservation
	} from './valve-supervisories';
	import { translateValveName } from './valve-translations';

	const observations = new Map<string, ValveObservation>();
	const pinnedStorageKey = 'nucleares:supervisory-panel-pinned';
	let lastPanel: CondenserValveState | undefined;
	let lastSimulationRunning: boolean | undefined;
	let activeValves = $state<string[]>([]);
	let open = $state(false);
	let pinned = $state(false);
	let dataAvailable = $derived(
		!$condenserValves.error && Object.keys($condenserValves.valves).length > 0
	);
	let simulationRunning = $derived.by(() => {
		const raw = $gameVariables.error ? undefined : $gameVariables.values.GAME_SIM_SPEED?.trim();
		if (!raw) return undefined;
		const speed = Number(raw);
		return Number.isFinite(speed) ? speed > 0 : undefined;
	});
	let equipmentSupervisories = $derived(
		uninstalledEquipmentValveSupervisories(
			dataAvailable ? $condenserValves.valves : {},
			$gameVariables.error ? {} : $gameVariables.values
		)
	);
	let freightLoadingSupervisory = $derived(
		freightLoadingValveSupervisory(dataAvailable ? $condenserValves.valves : {})
	);
	let activeCount = $derived(
		activeValves.length +
			equipmentSupervisories.valves.length +
			(freightLoadingSupervisory ? 1 : 0)
	);
	let dataIncomplete = $derived(
		equipmentSupervisories.equipmentDataIncomplete || simulationRunning === undefined
	);

	onMount(() => {
		pinned = localStorage.getItem(pinnedStorageKey) === 'true';
		open = pinned;
	});

	$effect(() => {
		const panel = $condenserValves;
		const running = simulationRunning;
		if (panel === lastPanel && running === lastSimulationRunning) return;
		lastPanel = panel;
		lastSimulationRunning = running;
		if (running === undefined) {
			observations.clear();
			activeValves = [];
			return;
		}
		activeValves = updateValveSupervisories(
			observations,
			panel.error ? {} : panel.valves,
			performance.now(),
			running
		);
	});

	$effect(() => {
		document.body.classList.toggle('supervisory-panel-pinned', pinned && open);
		return () => document.body.classList.remove('supervisory-panel-pinned');
	});

	function togglePanel() {
		if (!pinned) open = !open;
	}

	function togglePin() {
		pinned = !pinned;
		open = pinned || open;
		localStorage.setItem(pinnedStorageKey, String(pinned));
	}

	function closePanel() {
		if (!pinned) open = false;
	}
</script>

<button
	type="button"
	class:has-supervisories={activeCount > 0 && !open}
	class="cursor-pointer select-none border px-2 py-0.5 text-xs font-medium uppercase tracking-wide transition-colors {activeCount
		? 'border-amber-500 bg-amber-950 text-amber-100'
		: 'border-neutral-700 bg-neutral-800 text-neutral-300'}"
	aria-label={dataAvailable
		? `${m.active_supervisories({ count: activeCount })}${equipmentSupervisories.equipmentDataIncomplete ? `. ${m.supervisory_equipment_data_unavailable()}` : ''}${simulationRunning === undefined ? `. ${m.supervisory_simulation_data_unavailable()}` : ''}`
		: m.supervisory_data_unavailable()}
	aria-expanded={open}
	aria-controls="supervisory-panel"
	onclick={togglePanel}
>
	{m.supervisories()}
	{dataAvailable ? `${activeCount}${dataIncomplete ? '+' : ''}` : '--'}
</button>

{#if open && !pinned}
	<button
		type="button"
		class="fixed inset-0 z-40 cursor-default bg-black/30"
		aria-label={m.supervisory_close_panel()}
		onclick={closePanel}
	></button>
{/if}

<aside
	id="supervisory-panel"
	class:open
	class="supervisory-panel fixed inset-y-0 right-0 z-50 flex w-[20.4rem] max-w-full flex-col border-l border-neutral-700 bg-neutral-900 shadow-2xl"
	aria-hidden={!open}
	inert={!open}
>
	<header class="flex items-center justify-between border-b border-neutral-700 px-4 py-3">
		<h2 class="m-0 text-sm font-semibold uppercase tracking-widest text-neutral-100">
			{m.supervisories()} ({dataAvailable ? `${activeCount}${dataIncomplete ? '+' : ''}` : '--'})
		</h2>
		<div class="flex gap-1">
			<button
				type="button"
				class="border border-neutral-700 px-2 py-1 text-xs uppercase {pinned
					? 'bg-amber-400 text-neutral-950'
					: 'bg-neutral-800 text-neutral-300'}"
				aria-pressed={pinned}
				aria-label={pinned ? m.supervisory_unpin_panel() : m.supervisory_pin_panel()}
				onclick={togglePin}
			>
				{pinned ? m.panel_pinned() : m.panel_pin()}
			</button>
			{#if !pinned}
				<button
					type="button"
					class="border border-neutral-700 bg-neutral-800 px-2 py-1 text-xs text-neutral-300"
					aria-label={m.supervisory_close_panel()}
					onclick={closePanel}
				>
					{m.panel_close()}
				</button>
			{/if}
		</div>
	</header>

	<div class="min-h-0 flex-1 overflow-y-auto">
		{#if !dataAvailable}
			<p class="m-0 px-4 py-3 text-sm text-neutral-400">{m.supervisory_data_unavailable()}</p>
		{:else}
			{#if equipmentSupervisories.equipmentDataIncomplete}
				<p class="m-0 px-4 py-3 text-sm text-neutral-400">{m.supervisory_equipment_data_unavailable()}</p>
			{/if}
			{#if simulationRunning === undefined}
				<p class="m-0 px-4 py-3 text-sm text-neutral-400">{m.supervisory_simulation_data_unavailable()}</p>
			{/if}
			{#if activeCount}
				<ul class="m-0 list-none p-0">
					{#each activeValves as name (name)}
						<li class="supervisory-card border-b border-neutral-800 px-4 py-3">
							<p class="m-0 font-semibold text-amber-100">{translateValveName(name)}</p>
							<p class="mb-0 mt-1 text-xs leading-relaxed text-neutral-400">
								{m.supervisory_valve_stalled({ operation: $condenserValves.valves[name]?.actuator ?? '' })}
							</p>
						</li>
					{/each}
					{#each equipmentSupervisories.valves as name (name)}
						<li class="supervisory-card border-b border-neutral-800 px-4 py-3">
							<p class="m-0 font-semibold text-amber-100">{translateValveName(name)}</p>
							<p class="mb-0 mt-1 text-xs leading-relaxed text-neutral-400">
								{m.supervisory_valve_uninstalled_equipment()}
							</p>
						</li>
					{/each}
					{#if freightLoadingSupervisory}
						<li class="supervisory-card border-b border-neutral-800 px-4 py-3">
							<p class="m-0 font-semibold text-amber-100">{m.supervisory_freight_valves_title()}</p>
							<p class="mb-0 mt-1 text-xs leading-relaxed text-neutral-400">
								{m.supervisory_freight_valves_open()}
							</p>
						</li>
					{/if}
				</ul>
			{:else if !dataIncomplete}
				<p class="m-0 px-4 py-3 text-sm text-neutral-400">{m.no_active_supervisories()}</p>
			{/if}
		{/if}
	</div>
</aside>

<style>
	.has-supervisories {
		animation: supervisory-flash 1s steps(2, end) infinite;
	}

	.supervisory-card {
		border-left: 6px solid #d97706;
	}

	@keyframes supervisory-flash {
		50% {
			background-color: #b45309;
			border-color: #fbbf24;
			color: white;
		}
	}

	.supervisory-panel {
		transform: translateX(100%);
		transition: transform 180ms ease-out;
		pointer-events: none;
	}

	.supervisory-panel.open {
		transform: translateX(0);
		pointer-events: auto;
	}

	@media (prefers-reduced-motion: reduce) {
		.has-supervisories { animation: none; }
		.supervisory-panel { transition: none; }
	}
</style>
