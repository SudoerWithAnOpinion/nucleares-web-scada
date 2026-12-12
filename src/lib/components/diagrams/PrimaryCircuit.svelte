<script lang="ts">
	import rawSvg from '#lib/assets/primary-circuit.svg?raw';
	import { gameVariables } from '#lib/api/game-api-worker.ts';
	import {
		applyPrimaryCircuitDiagramState,
		type PrimaryCircuitDiagramState
	} from './primary-circuit-diagram-state';

	interface Props {
		flow?: PrimaryCircuitDiagramState['flow'];
		pipeInstalled?: PrimaryCircuitDiagramState['pipeInstalled'];
		pipeDestroyed?: PrimaryCircuitDiagramState['pipeDestroyed'];
		valves?: PrimaryCircuitDiagramState['valves'];
		components?: PrimaryCircuitDiagramState['components'];
		pumps?: PrimaryCircuitDiagramState['pumps'];
		flows?: PrimaryCircuitDiagramState['flows'];
	}

	let {
		flow = {},
		pipeInstalled = {},
		pipeDestroyed = {},
		valves = {},
		components = {},
		pumps = {},
		flows = {}
	}: Props = $props();

	let pumpC1Capacity = $derived.by(() => {
		const rawValue = $gameVariables.values.COOLANT_CORE_CIRCULATION_PUMP_2_CAPACITY;
		if (rawValue === undefined) return undefined;
		const value = Number(rawValue);
		return Number.isFinite(value) ? value : undefined;
	});
	const pumpValue = (index: number, suffix: 'SPEED' | 'ORDERED_SPEED') => {
		const rawValue =
			$gameVariables.values[`COOLANT_CORE_CIRCULATION_PUMP_${index}_${suffix}`];
		const value = Number(rawValue);
		return rawValue === undefined || !Number.isFinite(value)
			? undefined
			: Math.max(0, Math.min(100, value));
	};
	let pumpA1Speed = $derived(pumpValue(0, 'SPEED'));
	let pumpA1OrderedSpeed = $derived(pumpValue(0, 'ORDERED_SPEED'));
	let pumpB1Speed = $derived(pumpValue(1, 'SPEED'));
	let pumpB1OrderedSpeed = $derived(pumpValue(1, 'ORDERED_SPEED'));
	let pumpC1Speed = $derived(pumpValue(2, 'SPEED'));
	let pumpC1OrderedSpeed = $derived(pumpValue(2, 'ORDERED_SPEED'));
	let sgAInstalled = $derived.by(() => {
		const rawValue = $gameVariables.values.STEAM_GEN_0_STATUS;
		const value = Number(rawValue);
		return rawValue === undefined || !Number.isFinite(value) ? undefined : value !== 4;
	});
	let sgBInstalled = $derived.by(() => {
		const rawValue = $gameVariables.values.STEAM_GEN_1_STATUS;
		const value = Number(rawValue);
		return rawValue === undefined || !Number.isFinite(value) ? undefined : value !== 4;
	});
	let sgCInstalled = $derived.by(() => {
		const rawValue = $gameVariables.values.STEAM_GEN_2_STATUS;
		const value = Number(rawValue);
		return rawValue === undefined || !Number.isFinite(value) ? undefined : value !== 4;
	});
	let apiComponents = $derived({
		...components,
		'sg-a': {
			...components['sg-a'],
			installed: sgAInstalled ?? components['sg-a']?.installed
		},
		'sg-b': {
			...components['sg-b'],
			installed: sgBInstalled ?? components['sg-b']?.installed
		},
		'sg-c': {
			...components['sg-c'],
			installed: sgCInstalled ?? components['sg-c']?.installed
		}
	});
	let apiPumps = $derived({
		...pumps,
		'pump-a1': {
			...pumps['pump-a1'],
			speedPct: pumpA1Speed,
			orderedSpeedPct: pumpA1OrderedSpeed
		},
		'pump-b1': {
			...pumps['pump-b1'],
			speedPct: pumpB1Speed,
			orderedSpeedPct: pumpB1OrderedSpeed
		},
		'pump-c1': {
			...pumps['pump-c1'],
			installed:
				pumpC1Capacity === undefined ? pumps['pump-c1']?.installed : pumpC1Capacity > 0,
			speedPct: pumpC1Speed,
			orderedSpeedPct: pumpC1OrderedSpeed
		}
	});
	let state = $derived({
		flow,
		pipeInstalled,
		pipeDestroyed,
		valves,
		components: apiComponents,
		pumps: apiPumps,
		flows
	});
</script>

<div class="primary-circuit" use:applyPrimaryCircuitDiagramState={state}>
	{@html rawSvg}
</div>

<style>
	.primary-circuit {
		width: 100%;
	}

	.primary-circuit :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}
</style>
