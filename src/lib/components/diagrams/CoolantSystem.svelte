<script lang="ts">
	import rawSvg from '#lib/assets/primary-circuit.svg?raw';
	import { setFeedwaterFreightPumpSwitch, setPumpOrderedSpeed } from '#lib/api/game-api.ts';
	import { gameVariables } from '#lib/api/game-api-worker.ts';
	import {
		condenserValves,
		operatePanelValve,
		valveOperationState,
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
		internalTankPct?: number;
	}

	let {
		flow = {},
		pipeInstalled = {},
		pipeDestroyed = {},
		valves = {},
		components = {},
		pumps = {},
		flows = {},
		internalTankPct
	}: Props = $props();

	let internalTankVolume = $derived(
		$condenserValves.vessels['PRIMARY CIRCUIT STORAGE TANK'] ?? {}
	);
	let apiInternalTankPct = $derived.by(() => {
		if (internalTankPct !== undefined) return internalTankPct;
		const { filled, capacity } = internalTankVolume;
		if (filled === undefined || capacity === undefined || capacity <= 0) return undefined;
		return Math.max(0, Math.min(100, (filled / capacity) * 100));
	});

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
	const pumpInstalled = (index: number) => {
		const rawValue =
			$gameVariables.values[`COOLANT_CORE_CIRCULATION_PUMP_${index}_STATUS`];
		const value = Number(rawValue);
		return rawValue === undefined || !Number.isFinite(value) ? undefined : value !== 4;
	};
	let pumpA1Installed = $derived(pumpInstalled(0));
	let pumpB1Installed = $derived(pumpInstalled(1));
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
	let chargingPumpRunning = $derived.by(() => {
		const rawValue = $gameVariables.values.FREIGHT_PUMP_FEEDWATER_SWITCH;
		if (rawValue === undefined) return undefined;

		const normalizedValue = rawValue.trim().toLowerCase();
		if (normalizedValue === 'true' || normalizedValue === '1' || normalizedValue === 'on') {
			return true;
		}
		if (normalizedValue === 'false' || normalizedValue === '0' || normalizedValue === 'off') {
			return false;
		}
		return undefined;
	});
	let chargingPumpSpeed = $derived.by(() => {
		const flow = $condenserValves.pumps.BC_0_REFRIGERANTE_CARGA?.flow;
		if (!flow) return undefined;
		const [current, maximum] = flow;
		if (maximum <= 0) return undefined;
		return Math.max(0, Math.min(100, (current / maximum) * 100));
	});
	let chargingPumpActive = $derived.by(() => {
		const rawValue = $gameVariables.values.FREIGHT_PUMP_FEEDWATER_ACTIVE;
		const normalizedValue = rawValue?.trim().toLowerCase();
		return normalizedValue === 'true' || normalizedValue === '1';
	});
	const primaryPumpPanelNames = [
		'BC_0_REFRIGERANTE_CIRCULACION',
		'BC_1_REFRIGERANTE_CIRCULACION',
		'BC_2_REFRIGERANTE_CIRCULACION'
	] as const;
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
	const letdownValveVariable = 'Valvula_Descargar_REF';
	let letdownValve = $derived($condenserValves.valves[letdownValveVariable] ?? {});
	const manualM03ValveVariable = 'Valve_Q_TANQUE_AGUA_MAIN';
	let manualM03Valve = $derived.by(() => {
		const panelKey = Object.keys($condenserValves.valves).find(
			(key) => key.toLowerCase() === manualM03ValveVariable.toLowerCase()
		);
		return panelKey ? ($condenserValves.valves[panelKey] ?? {}) : {};
	});
	const drainValveVariable = 'Valvula_Purgar_Coolant';
	let drainValve = $derived($condenserValves.valves[drainValveVariable] ?? {});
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
		letdown: valves.letdown ?? letdownValve.opening,
		'manual-m03': valves['manual-m03'] ?? manualM03Valve.opening,
		drain: valves.drain ?? drainValve.opening,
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
	let apiPipeInstalled = $derived({
		...pipeInstalled,
		charging: $gameVariables.inventory.chargingPumpInstalled
	});
	let apiPumps = $derived({
		...pumps,
		'pump-a1': {
			...pumps['pump-a1'],
			installed: pumpA1Installed ?? pumps['pump-a1']?.installed,
			speedPct: pumpA1Speed,
			orderedSpeedPct: pumpA1OrderedSpeed,
			dry:
				$condenserValves.pumps[primaryPumpPanelNames[0]]?.dry ??
				pumps['pump-a1']?.dry,
			overloaded:
				$condenserValves.pumps[primaryPumpPanelNames[0]]?.overloaded ??
				pumps['pump-a1']?.overloaded,
			destroyed:
				$condenserValves.pumps[primaryPumpPanelNames[0]]?.destroyed ??
				pumps['pump-a1']?.destroyed,
			underConstruction:
				$condenserValves.pumps[primaryPumpPanelNames[0]]?.underConstruction,
			flooded: $condenserValves.pumps[primaryPumpPanelNames[0]]?.flooded,
			maintenanceRequired:
				$condenserValves.pumps[primaryPumpPanelNames[0]]?.maintenanceRequired
		},
		'pump-b1': {
			...pumps['pump-b1'],
			installed: pumpB1Installed ?? pumps['pump-b1']?.installed,
			speedPct: pumpB1Speed,
			orderedSpeedPct: pumpB1OrderedSpeed,
			dry:
				$condenserValves.pumps[primaryPumpPanelNames[1]]?.dry ??
				pumps['pump-b1']?.dry,
			overloaded:
				$condenserValves.pumps[primaryPumpPanelNames[1]]?.overloaded ??
				pumps['pump-b1']?.overloaded,
			destroyed:
				$condenserValves.pumps[primaryPumpPanelNames[1]]?.destroyed ??
				pumps['pump-b1']?.destroyed,
			underConstruction:
				$condenserValves.pumps[primaryPumpPanelNames[1]]?.underConstruction,
			flooded: $condenserValves.pumps[primaryPumpPanelNames[1]]?.flooded,
			maintenanceRequired:
				$condenserValves.pumps[primaryPumpPanelNames[1]]?.maintenanceRequired
		},
		'pump-c1': {
			...pumps['pump-c1'],
			installed:
				pumpC1Capacity === undefined ? pumps['pump-c1']?.installed : pumpC1Capacity > 0,
			speedPct: pumpC1Speed,
			orderedSpeedPct: pumpC1OrderedSpeed,
			dry:
				$condenserValves.pumps[primaryPumpPanelNames[2]]?.dry ??
				pumps['pump-c1']?.dry,
			overloaded:
				$condenserValves.pumps[primaryPumpPanelNames[2]]?.overloaded ??
				pumps['pump-c1']?.overloaded,
			destroyed:
				$condenserValves.pumps[primaryPumpPanelNames[2]]?.destroyed ??
				pumps['pump-c1']?.destroyed,
			underConstruction:
				$condenserValves.pumps[primaryPumpPanelNames[2]]?.underConstruction,
			flooded: $condenserValves.pumps[primaryPumpPanelNames[2]]?.flooded,
			maintenanceRequired:
				$condenserValves.pumps[primaryPumpPanelNames[2]]?.maintenanceRequired
		},
		'charging-pump': {
			...pumps['charging-pump'],
			installed: $gameVariables.inventory.chargingPumpInstalled,
			binary: true,
			speedPct: chargingPumpSpeed,
			overloaded:
				$condenserValves.pumps.BC_0_REFRIGERANTE_CARGA?.overloaded ??
				pumps['charging-pump']?.overloaded,
			dry:
				$condenserValves.pumps.BC_0_REFRIGERANTE_CARGA?.dry ??
				pumps['charging-pump']?.dry,
			destroyed:
				$condenserValves.pumps.BC_0_REFRIGERANTE_CARGA?.destroyed ??
				pumps['charging-pump']?.destroyed,
			underConstruction:
				$condenserValves.pumps.BC_0_REFRIGERANTE_CARGA?.underConstruction,
			flooded: $condenserValves.pumps.BC_0_REFRIGERANTE_CARGA?.flooded,
			maintenanceRequired:
				$condenserValves.pumps.BC_0_REFRIGERANTE_CARGA?.maintenanceRequired,
			running: chargingPumpRunning
		}
	});
	let diagramState = $derived({
		flow,
		pipeInstalled: apiPipeInstalled,
		pipeDestroyed,
		valves: apiValves,
		valveActuators: {
			letdown: letdownValve.actuator,
			drain: drainValve.actuator,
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
			letdown: letdownValve.bypassMode,
			drain: drainValve.bypassMode,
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
		flows,
		internalTankPct: apiInternalTankPct
	});

	let valveMenu = $state<{ variable: string; name: string; x: number; y: number } | null>(null);
	let valveOperationPending = $state(false);
	let valveOperationError = $state('');
	let activeValveOperation = $derived(
		valveMenu
			? valveOperationState($condenserValves.valves[valveMenu.variable] ?? {})
			: { operation: 'OFF' as ValveOperation, complete: false }
	);
	let chargingPumpMenu = $state<{ x: number; y: number } | null>(null);
	type VariablePumpId = 'pump-a1' | 'pump-b1' | 'pump-c1';
	let variablePumpMenu = $state<{
		variable: string;
		name: string;
		pumpId: VariablePumpId;
		x: number;
		y: number;
	} | null>(null);
	let variablePumpSpeed = $state(0);
	let variablePumpOperationPending = $state(false);
	let variablePumpOperationError = $state('');
	let chargingPumpOperationPending = $state(false);
	let chargingPumpOperationError = $state('');
	let chargingPumpOperation = $derived(
		chargingPumpRunning === undefined ? undefined : chargingPumpRunning ? 'ON' : 'OFF'
	);
	let chargingPumpOperationComplete = $derived(
		chargingPumpRunning === true
			? (chargingPumpSpeed ?? 0) >= 99.5
			: chargingPumpRunning === false && (chargingPumpSpeed ?? 100) <= 0.5
	);

	function showValveMenu(event: MouseEvent) {
		const target = event.target;
		if (!(target instanceof Element)) return;
		const variablePump = target.closest('#node-pump-a1, #node-pump-b1, #node-pump-c1');
		if (variablePump) {
			event.preventDefault();
			const index = variablePump.id === 'node-pump-a1' ? 0 : variablePump.id === 'node-pump-b1' ? 1 : 2;
			const pumpId = variablePump.id.replace(/^node-/, '') as VariablePumpId;
			if (apiPumps[pumpId]?.destroyed) return;
			const variable = `COOLANT_CORE_CIRCULATION_PUMP_${index}_ORDERED_SPEED`;
			const current = pumpValue(index, 'ORDERED_SPEED') ?? 0;
			valveMenu = null;
			chargingPumpMenu = null;
			variablePumpOperationError = '';
			variablePumpSpeed = current;
			variablePumpMenu = {
				variable,
				name: `Pump ${String.fromCharCode(65 + index)}1`,
				pumpId,
				x: Math.max(8, Math.min(event.clientX, window.innerWidth - 328)),
				y: Math.max(8, Math.min(event.clientY, window.innerHeight - 230))
			};
			return;
		}

		const pump = target.closest('#node-charging-pump');
		if (pump) {
			event.preventDefault();
			if (apiPumps['charging-pump']?.destroyed) return;
			valveMenu = null;
			variablePumpMenu = null;
			chargingPumpOperationError = '';
			chargingPumpMenu = {
				x: Math.min(event.clientX, window.innerWidth - 190),
				y: Math.min(event.clientY, window.innerHeight - 150)
			};
			return;
		}

		const valve = target.closest(
			'#valve-letdown, #valve-drain, #valve-sg-a-inlet, #valve-sg-a-outlet, #valve-sg-a-suction, #valve-sg-b-inlet, #valve-sg-b-outlet, #valve-sg-b-suction, #valve-sg-c-inlet, #valve-sg-c-outlet, #valve-sg-c-suction'
		);
		if (!valve) return;

		event.preventDefault();
		chargingPumpMenu = null;
		variablePumpMenu = null;
		valveOperationError = '';
		valveMenu = {
			variable:
				valve.id === 'valve-letdown'
					? letdownValveVariable
					: valve.id === 'valve-drain'
						? drainValveVariable
					: valve.id.includes('outlet')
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
				valve.id === 'valve-letdown'
					? 'Letdown'
					: valve.id === 'valve-drain'
						? 'CST drain'
					: `SG ${valve.id.includes('sg-a') ? 'A' : valve.id.includes('sg-b') ? 'B' : 'C'} ${valve.id.includes('outlet') ? 'outlet' : valve.id.includes('inlet') ? 'inlet' : 'suction'}`,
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

	async function operateChargingPump(operation: 'ON' | 'OFF') {
		if (!chargingPumpMenu || chargingPumpOperationPending) return;
		if (apiPumps['charging-pump']?.destroyed) {
			chargingPumpOperationError = 'This pump is destroyed.';
			return;
		}

		chargingPumpOperationPending = true;
		chargingPumpOperationError = '';
		try {
			await setFeedwaterFreightPumpSwitch(operation === 'ON');
		} catch (error) {
			chargingPumpOperationError =
				error instanceof Error ? error.message : 'Charging pump operation failed.';
		} finally {
			chargingPumpOperationPending = false;
		}
	}

	async function operateVariablePump(speed: number) {
		if (!variablePumpMenu || variablePumpOperationPending) return;
		if (apiPumps[variablePumpMenu.pumpId]?.destroyed) {
			variablePumpOperationError = 'This pump is destroyed.';
			return;
		}
		variablePumpSpeed = speed;
		variablePumpOperationPending = true;
		variablePumpOperationError = '';
		try {
			await setPumpOrderedSpeed(variablePumpMenu.variable, speed);
		} catch (error) {
			variablePumpOperationError =
				error instanceof Error ? error.message : 'Pump speed request failed.';
		} finally {
			variablePumpOperationPending = false;
		}
	}

	function handleWindowClick(event: MouseEvent) {
		if (!event.target || !(event.target instanceof Element)) return;
		if (valveMenu && !event.target.closest('.valve-context-menu')) {
			valveMenu = null;
		}
		if (chargingPumpMenu && !event.target.closest('.pump-context-menu')) {
			chargingPumpMenu = null;
		}
		if (variablePumpMenu && !event.target.closest('.pump-context-menu')) {
			variablePumpMenu = null;
		}
	}
</script>

<svelte:window
	onclick={handleWindowClick}
	onkeydown={(event) => {
		if (event.key === 'Escape') {
			valveMenu = null;
			chargingPumpMenu = null;
			variablePumpMenu = null;
		}
	}}
/>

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
				{valveMenu.variable === letdownValveVariable
					? 'LD'
					: valveMenu.variable === drainValveVariable
						? 'CST'
					: valveMenu.variable.endsWith('_ENTRADA_NUCLEO_01')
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
				<span
					class="valve-menu-state"
					class:is-active={activeValveOperation.operation === operation}
					class:is-complete={activeValveOperation.complete &&
						activeValveOperation.operation === operation}
					class:is-moving={!activeValveOperation.complete &&
						operation !== 'OFF' &&
						activeValveOperation.operation === operation}
					class:is-opening={activeValveOperation.operation === 'OPEN' &&
						operation === 'OPEN'}
					class:is-closing={activeValveOperation.operation === 'CLOSE' &&
						operation === 'CLOSE'}
				></span>
				<span>{operation}</span>
			</button>
		{/each}
		{#if valveOperationError}
			<p class="valve-menu-error" role="alert">{valveOperationError}</p>
		{/if}
	</div>
{/if}

{#if variablePumpMenu}
	<div
		class="valve-context-menu pump-context-menu"
		role="menu"
		aria-label={`${variablePumpMenu.name} speed control`}
		style:left={`${variablePumpMenu.x}px`}
		style:top={`${variablePumpMenu.y}px`}
	>
		<div class="valve-menu-name">
			<span>{variablePumpMenu.name}</span>
			<span>{variablePumpSpeed}%</span>
		</div>
		<div class="valve-menu-divider"></div>
		<label class="pump-speed-slider">
			<span>Requested speed</span>
			<input
				type="range"
				min="0"
				max="100"
				step="1"
				disabled={variablePumpOperationPending || apiPumps[variablePumpMenu.pumpId]?.destroyed}
				bind:value={variablePumpSpeed}
				onchange={() => operateVariablePump(variablePumpSpeed)}
			/>
		</label>
		<div class="pump-speed-presets">
			{#each [{ label: 'STOP', speed: 0 }, { label: 'SLOW', speed: 25 }, { label: 'MEDIUM', speed: 50 }, { label: 'FAST', speed: 100 }] as preset}
				<button
					type="button"
					role="menuitem"
					disabled={variablePumpOperationPending || apiPumps[variablePumpMenu.pumpId]?.destroyed}
					onclick={() => operateVariablePump(preset.speed)}
				>
					<span>{preset.label}</span>
					<span>{preset.speed}%</span>
				</button>
			{/each}
		</div>
		{#if variablePumpOperationError}
			<p class="valve-menu-error" role="alert">{variablePumpOperationError}</p>
		{/if}
	</div>
{/if}

{#if chargingPumpMenu}
	<div
		class="valve-context-menu pump-context-menu"
		role="menu"
		aria-label="Charging pump operations"
		style:left={`${chargingPumpMenu.x}px`}
		style:top={`${chargingPumpMenu.y}px`}
	>
		<div class="valve-menu-name">
			<span>Charging pump</span>
		</div>
		<div class="valve-menu-divider"></div>
		<div class="valve-menu-heading">
			<span>Operations</span>
		</div>
		{#each ['ON', 'OFF'] as operation}
			<button
				type="button"
				role="menuitem"
				disabled={chargingPumpOperationPending || apiPumps['charging-pump']?.destroyed}
				onclick={() => operateChargingPump(operation as 'ON' | 'OFF')}
			>
				<span
					class="valve-menu-state"
					class:is-active={chargingPumpOperation === operation}
					class:is-complete={chargingPumpOperationComplete &&
						chargingPumpOperation === operation}
					class:is-moving={chargingPumpActive &&
						!chargingPumpOperationComplete &&
						chargingPumpOperation === operation}
					class:is-closing={operation === 'OFF'}
				></span>
				<span>{operation}</span>
			</button>
		{/each}
		{#if chargingPumpOperationError}
			<p class="valve-menu-error" role="alert">{chargingPumpOperationError}</p>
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

	.primary-circuit :global(#valve-letdown),
	.primary-circuit :global(#node-pump-a1),
	.primary-circuit :global(#node-pump-b1),
	.primary-circuit :global(#node-pump-c1),
	.primary-circuit :global(#node-charging-pump),
	.primary-circuit :global(#valve-drain),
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

	.pump-context-menu .valve-menu-name span {
		color: #f8fafc;
	}

	.pump-context-menu {
		width: 320px;
		max-width: calc(100vw - 16px);
	}

	.pump-speed-slider {
		display: grid;
		gap: 7px;
		padding: 2px 6px 9px;
		color: #94a3b8;
		font-size: 10px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.pump-speed-slider input {
		width: 100%;
		height: 6px;
		margin: 6px 0;
		border-radius: 0;
		background: #475569;
		appearance: none;
		accent-color: #facc15;
	}

	.pump-speed-slider input::-webkit-slider-thumb {
		width: 14px;
		height: 14px;
		border: 0;
		border-radius: 0;
		background: #facc15;
		appearance: none;
		cursor: ew-resize;
	}

	.pump-speed-slider input::-moz-range-thumb {
		width: 14px;
		height: 14px;
		border: 0;
		border-radius: 0;
		background: #facc15;
		cursor: ew-resize;
	}

	.pump-speed-presets {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 2px;
	}

	.pump-speed-presets button {
		flex-direction: column;
		gap: 1px;
		justify-content: space-between;
		padding: 6px 4px;
		text-align: center;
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
		opacity: 0;
	}

	.valve-menu-state.is-active {
		background: #facc15;
		opacity: 1;
	}

	.valve-menu-state.is-active.is-complete {
		background: #22c55e;
	}

	.valve-menu-state.is-moving {
		position: relative;
	}

	.valve-menu-state.is-moving::after {
		position: absolute;
		inset: -4px;
		border: 1.5px solid transparent;
		border-top-color: #facc15;
		border-radius: 50%;
		content: '';
		animation: valve-menu-spin 700ms linear infinite;
	}

	.valve-menu-state.is-closing::after {
		animation-direction: reverse;
	}

	@keyframes valve-menu-spin {
		to {
			transform: rotate(360deg);
		}
	}

	.valve-menu-error {
		margin: 6px;
		font-size: 11px;
	}
</style>
