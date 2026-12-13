<script lang="ts">
	import rawSvg from '#lib/assets/primary-circuit.svg?raw';
	import { gameVariables } from '#lib/api/game-api-worker.ts';
	import {
		condenserValves,
		operatePanelValve,
		type ValveOperation
	} from '#lib/api/valve-panel-worker.ts';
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
	const primaryInletValveVariables = {
		'sg-a-inlet': 'VALVULA_ENTRADA_NUCLEO_01',
		'sg-b-inlet': 'VALVULA_ENTRADA_NUCLEO_02',
		'sg-c-inlet': 'VALVULA_ENTRADA_NUCLEO_03'
	};
	const primaryOutletValveVariables = {
		'sg-a-outlet': 'VALVULA_SALIDA_NUCLEO_01',
		'sg-b-outlet': 'VALVULA_SALIDA_NUCLEO_02',
		'sg-c-outlet': 'VALVULA_SALIDA_NUCLEO_03'
	};
	const primarySuctionValveVariables = {
		'sg-a-suction': 'VALVULA_ENTRE_BC_Y_EVA_01',
		'sg-b-suction': 'VALVULA_ENTRE_BC_Y_EVA_02',
		'sg-c-suction': 'VALVULA_ENTRE_BC_Y_EVA_03'
	};
	let primaryOutletValves = $derived(
		Object.fromEntries(
			Object.entries(primaryOutletValveVariables).map(([name, variable]) => [
				name,
				$condenserValves.valves[variable] ?? {}
			])
		)
	);
	let primarySuctionValves = $derived(
		Object.fromEntries(
			Object.entries(primarySuctionValveVariables).map(([name, variable]) => [
				name,
				$condenserValves.valves[variable] ?? {}
			])
		)
	);
	let primaryInletValves = $derived(
		Object.fromEntries(
			Object.entries(primaryInletValveVariables).map(([name, variable]) => [
				name,
				$condenserValves.valves[variable] ?? {}
			])
		)
	);
	let apiValves = $derived({
		...valves,
		'sg-a-outlet': valves['sg-a-outlet'] ?? primaryOutletValves['sg-a-outlet'].opening,
		'sg-b-outlet': valves['sg-b-outlet'] ?? primaryOutletValves['sg-b-outlet'].opening,
		'sg-c-outlet': valves['sg-c-outlet'] ?? primaryOutletValves['sg-c-outlet'].opening,
		'sg-a-inlet': valves['sg-a-inlet'] ?? primaryInletValves['sg-a-inlet'].opening,
		'sg-b-inlet': valves['sg-b-inlet'] ?? primaryInletValves['sg-b-inlet'].opening,
		'sg-c-inlet': valves['sg-c-inlet'] ?? primaryInletValves['sg-c-inlet'].opening,
		'sg-a-suction': valves['sg-a-suction'] ?? primarySuctionValves['sg-a-suction'].opening,
		'sg-b-suction': valves['sg-b-suction'] ?? primarySuctionValves['sg-b-suction'].opening,
		'sg-c-suction': valves['sg-c-suction'] ?? primarySuctionValves['sg-c-suction'].opening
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
	let diagramState = $derived({
		flow,
		pipeInstalled,
		pipeDestroyed,
		valves: apiValves,
		valveActuators: {
			'sg-a-outlet': primaryOutletValves['sg-a-outlet'].actuator,
			'sg-b-outlet': primaryOutletValves['sg-b-outlet'].actuator,
			'sg-c-outlet': primaryOutletValves['sg-c-outlet'].actuator,
			'sg-a-inlet': primaryInletValves['sg-a-inlet'].actuator,
			'sg-b-inlet': primaryInletValves['sg-b-inlet'].actuator,
			'sg-c-inlet': primaryInletValves['sg-c-inlet'].actuator,
			'sg-a-suction': primarySuctionValves['sg-a-suction'].actuator,
			'sg-b-suction': primarySuctionValves['sg-b-suction'].actuator,
			'sg-c-suction': primarySuctionValves['sg-c-suction'].actuator
		},
		valveBypassed: {
			'sg-a-outlet': primaryOutletValves['sg-a-outlet'].bypassMode,
			'sg-b-outlet': primaryOutletValves['sg-b-outlet'].bypassMode,
			'sg-c-outlet': primaryOutletValves['sg-c-outlet'].bypassMode,
			'sg-a-inlet': primaryInletValves['sg-a-inlet'].bypassMode,
			'sg-b-inlet': primaryInletValves['sg-b-inlet'].bypassMode,
			'sg-c-inlet': primaryInletValves['sg-c-inlet'].bypassMode,
			'sg-a-suction': primarySuctionValves['sg-a-suction'].bypassMode,
			'sg-b-suction': primarySuctionValves['sg-b-suction'].bypassMode,
			'sg-c-suction': primarySuctionValves['sg-c-suction'].bypassMode
		},
		components: apiComponents,
		pumps: apiPumps,
		flows
	});

	let valveMenu = $state<{ variable: string; name: string; x: number; y: number } | null>(null);
	let valveOperationPending = $state(false);
	let valveOperationError = $state('');
	let activeValveActuator = $derived(
		valveMenu
			? ($condenserValves.valves[valveMenu.variable]?.actuator ?? 'OFF')
			: 'OFF'
	);

	function showValveMenu(event: MouseEvent) {
		const target = event.target;
		if (!(target instanceof Element)) return;
		const valve = target.closest(
			'#valve-sg-a-inlet, #valve-sg-a-outlet, #valve-sg-a-suction, #valve-sg-b-inlet, #valve-sg-b-outlet, #valve-sg-b-suction, #valve-sg-c-inlet, #valve-sg-c-outlet, #valve-sg-c-suction'
		);
		if (!valve) return;

		event.preventDefault();
		valveOperationError = '';
		valveMenu = {
			variable:
				valve.id.includes('outlet')
					? primaryOutletValveVariables[
							valve.id.replace(/^valve-/, '') as keyof typeof primaryOutletValveVariables
						]
					: valve.id.includes('inlet')
						? primaryInletValveVariables[
							valve.id.replace(/^valve-/, '') as keyof typeof primaryInletValveVariables
						]
						: primarySuctionValveVariables[
								valve.id.replace(/^valve-/, '') as keyof typeof primarySuctionValveVariables
							],
			name:
				`SG ${valve.id.includes('sg-a') ? 'A' : valve.id.includes('sg-b') ? 'B' : 'C'} ${valve.id.includes('outlet') ? 'outlet' : valve.id.includes('inlet') ? 'inlet' : 'suction'}`,
			x: Math.min(event.clientX, window.innerWidth - 190),
			y: Math.min(event.clientY, window.innerHeight - 210)
		};
	}

	async function operateValve(operation: ValveOperation) {
		if (!valveMenu || valveOperationPending) return;

		valveOperationPending = true;
		valveOperationError = '';
		try {
			await operatePanelValve(valveMenu.variable, operation);
			valveMenu = null;
		} catch (error) {
			valveOperationError = error instanceof Error ? error.message : 'Valve operation failed.';
		} finally {
			valveOperationPending = false;
		}
	}

	function handleWindowClick(event: MouseEvent) {
		if (
			valveMenu &&
			event.target instanceof Element &&
			!event.target.closest('.valve-context-menu')
		) {
			valveMenu = null;
		}
	}
</script>

<svelte:window onclick={handleWindowClick} onkeydown={(event) => event.key === 'Escape' && (valveMenu = null)} />

<div
	class="primary-circuit"
	role="group"
	aria-label="Primary circuit diagram"
	use:applyPrimaryCircuitDiagramState={diagramState}
	oncontextmenu={showValveMenu}
>
	{@html rawSvg}
</div>

{#if valveMenu}
	<div
		class="valve-context-menu"
		role="menu"
		aria-label={`${valveMenu.name} valve operations`}
		style:left={`${valveMenu.x}px`}
		style:top={`${valveMenu.y}px`}
	>
		<div class="valve-menu-name">
			<span>{valveMenu.name}</span>
			<span>
				{valveMenu.variable.endsWith('_ENTRADA_NUCLEO_01')
					? 'A1'
					: valveMenu.variable.endsWith('_ENTRADA_NUCLEO_02')
						? 'B1'
						: valveMenu.variable.endsWith('_ENTRADA_NUCLEO_03')
							? 'C1'
							: valveMenu.variable.includes('_ENTRE_BC_Y_EVA_01')
								? 'A3'
								: valveMenu.variable.includes('_ENTRE_BC_Y_EVA_02')
									? 'B3'
									: valveMenu.variable.includes('_ENTRE_BC_Y_EVA_03')
										? 'C3'
							: valveMenu.variable.endsWith('_SALIDA_NUCLEO_01')
								? 'A2'
								: valveMenu.variable.endsWith('_SALIDA_NUCLEO_02')
									? 'B2'
									: 'C2'}
			</span>
		</div>
		<div class="valve-menu-divider"></div>
		<div class="valve-menu-heading">
			<span>Operations</span>
			{#if $condenserValves.valves[valveMenu.variable]?.bypassMode}
				<span class="valve-menu-bypassed">[BYPASSED]</span>
			{/if}
		</div>
		{#each ['OPEN', 'OFF', 'CLOSE'] as operation}
			<button
				type="button"
				role="menuitem"
				disabled={valveOperationPending}
				onclick={() => operateValve(operation as ValveOperation)}
			>
				<span class="valve-menu-state" class:is-active={activeValveActuator === operation}></span>
				<span>{operation}</span>
			</button>
		{/each}
		{#if valveOperationError}
			<p class="valve-menu-error" role="alert">{valveOperationError}</p>
		{/if}
	</div>
{/if}

<style>
	.primary-circuit {
		width: 100%;
	}

	.primary-circuit :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}

	.primary-circuit :global(#valve-sg-a-inlet),
	.primary-circuit :global(#valve-sg-a-outlet),
	.primary-circuit :global(#valve-sg-a-suction),
	.primary-circuit :global(#valve-sg-b-inlet),
	.primary-circuit :global(#valve-sg-b-outlet),
	.primary-circuit :global(#valve-sg-b-suction),
	.primary-circuit :global(#valve-sg-c-inlet),
	.primary-circuit :global(#valve-sg-c-outlet),
	.primary-circuit :global(#valve-sg-c-suction) {
		cursor: context-menu;
	}

	.valve-context-menu {
		position: fixed;
		z-index: 50;
		width: 176px;
		padding: 8px;
		border: 1px solid #475569;
		background: #1e293b;
		box-shadow: 0 10px 30px rgb(0 0 0 / 45%);
		color: #e2e8f0;
		font-family: 'Chakra Petch', sans-serif;
	}

	.valve-menu-name,
	.valve-menu-heading {
		display: flex;
		justify-content: space-between;
		padding: 3px 6px;
		font-size: 12px;
		font-weight: 600;
		text-transform: uppercase;
	}

	.valve-menu-name span:last-child,
	.valve-menu-heading {
		color: #94a3b8;
	}

	.valve-menu-divider {
		height: 1px;
		margin: 6px 0;
		background: #475569;
	}

	.valve-menu-heading {
		font-size: 10px;
		letter-spacing: 0.08em;
	}

	.valve-menu-bypassed,
	.valve-menu-error {
		color: #facc15;
	}

	.valve-context-menu button {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		padding: 5px 14px;
		border: 0;
		background: transparent;
		color: #e2e8f0;
		font: inherit;
		font-size: 12px;
		font-weight: 600;
		text-align: left;
	}

	.valve-context-menu button:hover,
	.valve-context-menu button:focus-visible {
		background: #334155;
		outline: none;
	}

	.valve-context-menu button:disabled {
		cursor: wait;
		opacity: 0.5;
	}

	.valve-menu-state {
		width: 7px;
		height: 7px;
		flex: 0 0 7px;
		border-radius: 50%;
	}

	.valve-menu-state.is-active {
		background: #22c55e;
	}

	.valve-menu-error {
		margin: 6px;
		font-size: 11px;
	}
</style>
