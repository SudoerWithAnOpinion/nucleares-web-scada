<script lang="ts">
	import rawSvg from '#lib/assets/plant-loop-diagram.svg?raw';
	import { parseGameBoolean, setPumpOrderedSpeed } from '#lib/api/game-api.ts';
	import { gameVariables } from '#lib/api/game-api-worker.ts';
	import {
		applyMasterLoopDiagramState,
		type MasterLoopDiagramState
	} from './master-loop-diagram-state';
	import {
		condenserValves,
		operateCondenserValve,
		operatePanelValve,
		valveOperationState,
		type ValveOperation
	} from '#lib/api/valve-panel-worker.ts';

	interface Props {
		diagram?: MasterLoopDiagramState;
	}

	let { diagram = {} }: Props = $props();
	let loopAValves = $derived($condenserValves.loops[1] ?? {});
	let loopBValves = $derived($condenserValves.loops[2] ?? {});
	let loopCValves = $derived($condenserValves.loops[3] ?? {});
	const primaryOutletValveVariables = {
		a2: 'VALVULA_SALIDA_NUCLEO_01',
		b2: 'VALVULA_SALIDA_NUCLEO_02',
		c2: 'VALVULA_SALIDA_NUCLEO_03'
	};
	const primarySuctionValveVariables = {
		a3: 'VALVULA_ENTRE_BC_Y_EVA_01',
		b3: 'VALVULA_ENTRE_BC_Y_EVA_02',
		c3: 'VALVULA_ENTRE_BC_Y_EVA_03'
	};
	const pumpPanelNames = {
		'component-pump-a1': 'BC_0_REFRIGERANTE_CIRCULACION',
		'component-pump-a2': 'BC_0_GENERADOR_CIRCULACION',
		'component-pump-b1': 'BC_1_REFRIGERANTE_CIRCULACION',
		'component-pump-b2': 'BC_1_GENERADOR_CIRCULACION',
		'component-pump-c1': 'BC_2_REFRIGERANTE_CIRCULACION',
		'component-pump-c2': 'BC_2_GENERADOR_CIRCULACION'
	} as const;
	const pumpOrderedVariables = {
		'component-pump-a1': 'COOLANT_CORE_CIRCULATION_PUMP_0_ORDERED_SPEED',
		'component-pump-a2': 'COOLANT_SEC_CIRCULATION_PUMP_0_ORDERED_SPEED',
		'component-pump-b1': 'COOLANT_CORE_CIRCULATION_PUMP_1_ORDERED_SPEED',
		'component-pump-b2': 'COOLANT_SEC_CIRCULATION_PUMP_1_ORDERED_SPEED',
		'component-pump-c1': 'COOLANT_CORE_CIRCULATION_PUMP_2_ORDERED_SPEED',
		'component-pump-c2': 'COOLANT_SEC_CIRCULATION_PUMP_2_ORDERED_SPEED'
	} as const;
	const cstDrainValveVariable = 'Valvula_Purgar_Coolant';
	let cstDrainValve = $derived($condenserValves.valves[cstDrainValveVariable] ?? {});
	const reliefFeedValveVariable = 'Valvula_Descargar_REF';
	let reliefFeedValve = $derived($condenserValves.valves[reliefFeedValveVariable] ?? {});
	const primaryInletValveVariables = {
		a1: 'VALVULA_ENTRADA_NUCLEO_01',
		b1: 'VALVULA_ENTRADA_NUCLEO_02',
		c1: 'VALVULA_ENTRADA_NUCLEO_03'
	};
	let primaryInletValves = $derived(
		Object.fromEntries(
			Object.entries(primaryInletValveVariables).map(([name, variable]) => [
				name,
				$condenserValves.valves[variable] ?? {}
			])
		)
	);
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
	const statusIsUninstalled = (variables: string[]) => {
		const statuses = variables
			.map((variable) => $gameVariables.values[variable])
			.filter((value) => value !== undefined);
		return statuses.length === 0 || statuses.some((value) => Number(value) === 4);
	};
	const turbineIsUninstalled = (index: number) => {
		const rawValue = $gameVariables.values[`STEAM_TURBINE_${index}_INSTALLED`];
		if (rawValue === undefined) return true;
		try {
			return !parseGameBoolean(rawValue);
		} catch {
			return false;
		}
	};
	let optionalComponents = $derived.by(() => ({
		'.component-pump-freight': statusIsUninstalled([
			'COOLANT_CORE_FREIGHT_PUMP_STATUS',
			'COOLANT_CORE_CIRCULATION_PUMP_3_STATUS',
			'PRIMARY_FREIGHT_PUMP_STATUS',
			'FREIGHT_PUMP_STATUS'
		]),
		'.component-pump-d1': statusIsUninstalled([
			'D1_PUMP_STATUS',
			'CONDENSER_PUMP_STATUS',
			'CONDENSER_CIRCULATION_PUMP_0_STATUS',
			'COOLANT_CONDENSER_CIRCULATION_PUMP_0_STATUS'
		]),
		'.component-pump-a1': statusIsUninstalled(['COOLANT_CORE_CIRCULATION_PUMP_0_STATUS']),
		'.component-pump-a2': statusIsUninstalled(['COOLANT_SEC_CIRCULATION_PUMP_0_STATUS']),
		'.component-pump-b1': statusIsUninstalled(['COOLANT_CORE_CIRCULATION_PUMP_1_STATUS']),
		'.component-pump-b2': statusIsUninstalled(['COOLANT_SEC_CIRCULATION_PUMP_1_STATUS']),
		'.component-pump-c1': statusIsUninstalled(['COOLANT_CORE_CIRCULATION_PUMP_2_STATUS']),
		'.component-pump-c2': statusIsUninstalled(['COOLANT_SEC_CIRCULATION_PUMP_2_STATUS']),
		'.component-steam-generator-a': statusIsUninstalled(['STEAM_GEN_0_STATUS']),
		'.component-steam-generator-b': statusIsUninstalled(['STEAM_GEN_1_STATUS']),
		'.component-steam-generator-c': statusIsUninstalled(['STEAM_GEN_2_STATUS']),
		'.component-turbine-a': turbineIsUninstalled(0),
		'.component-turbine-b': turbineIsUninstalled(1),
		'.component-turbine-c': turbineIsUninstalled(2)
	}));
	const turbineBypassOpening = (index: number) => {
		const rawValue = $gameVariables.values[`STEAM_TURBINE_${index}_BYPASS_ACTUAL`];
		const value = Number(rawValue);
		return rawValue === undefined || !Number.isFinite(value)
			? undefined
			: Math.max(0, Math.min(100, value));
	};
	const pumpStatusColor = (loop: 'a' | 'b' | 'c') => {
		const uninstalled = optionalComponents[`.component-pump-${loop}1`];
		if (uninstalled) return '#64748b';
		return '#ffffff';
	};
	const valveStatusColor = (opening: number | undefined) =>
		opening === undefined
			? '#64748b'
			: opening <= 0
				? '#A42116'
				: opening >= 100
					? '#4CA930'
					: '#E0C33F';
	let diagramState = $derived({
		...diagram,
		styles: {
			...diagram.styles,
			'status-cst-drain': {
				...diagram.styles?.['status-cst-drain'],
				stroke:
					cstDrainValve.opening === undefined
						? '#64748b'
						: cstDrainValve.opening <= 0
							? '#A42116'
							: cstDrainValve.opening >= 100
								? '#4CA930'
								: '#E0C33F'
			},
			'status-relief-feed': {
				...diagram.styles?.['status-relief-feed'],
				stroke:
					reliefFeedValve.opening === undefined
						? '#64748b'
						: reliefFeedValve.opening <= 0
							? '#A42116'
							: reliefFeedValve.opening >= 100
								? '#4CA930'
								: '#E0C33F'
			},
			'status-inlet-a': {
				...diagram.styles?.['status-inlet-a'],
				stroke:
					primaryInletValves.a1.opening === undefined
						? '#64748b'
						: primaryInletValves.a1.opening <= 0
							? '#A42116'
							: primaryInletValves.a1.opening >= 100
								? '#4CA930'
								: '#E0C33F'
			},
			'status-inlet-b': {
				...diagram.styles?.['status-inlet-b'],
				stroke:
					primaryInletValves.b1.opening === undefined
						? '#64748b'
						: primaryInletValves.b1.opening <= 0
							? '#A42116'
							: primaryInletValves.b1.opening >= 100
								? '#4CA930'
								: '#E0C33F'
			},
			'status-inlet-c': {
				...diagram.styles?.['status-inlet-c'],
				stroke:
					primaryInletValves.c1.opening === undefined
						? '#64748b'
						: primaryInletValves.c1.opening <= 0
							? '#A42116'
							: primaryInletValves.c1.opening >= 100
								? '#4CA930'
								: '#E0C33F'
			},
			'status-pump-a1': {
				...diagram.styles?.['status-pump-a1'],
				stroke: diagram.styles?.['status-pump-a1']?.stroke ?? pumpStatusColor('a')
			},
			'status-pump-b1': {
				...diagram.styles?.['status-pump-b1'],
				stroke: diagram.styles?.['status-pump-b1']?.stroke ?? pumpStatusColor('b')
			},
			'status-pump-c1': {
				...diagram.styles?.['status-pump-c1'],
				stroke: diagram.styles?.['status-pump-c1']?.stroke ?? pumpStatusColor('c')
			},
			'status-outlet-a': {
				...diagram.styles?.['status-outlet-a'],
				stroke: valveStatusColor(primaryOutletValves.a2.opening)
			},
			'status-outlet-b': {
				...diagram.styles?.['status-outlet-b'],
				stroke: valveStatusColor(primaryOutletValves.b2.opening)
			},
			'status-outlet-c': {
				...diagram.styles?.['status-outlet-c'],
				stroke: valveStatusColor(primaryOutletValves.c2.opening)
			},
			'status-suction-a': {
				...diagram.styles?.['status-suction-a'],
				stroke: valveStatusColor(primarySuctionValves.a3.opening)
			},
			'status-suction-b': {
				...diagram.styles?.['status-suction-b'],
				stroke: valveStatusColor(primarySuctionValves.b3.opening)
			},
			'status-suction-c': {
				...diagram.styles?.['status-suction-c'],
				stroke: valveStatusColor(primarySuctionValves.c3.opening)
			},
			'status-bypass-a': {
				...diagram.styles?.['status-bypass-a'],
				stroke: valveStatusColor(turbineBypassOpening(0))
			},
			'status-bypass-b': {
				...diagram.styles?.['status-bypass-b'],
				stroke: valveStatusColor(turbineBypassOpening(1))
			},
			'status-bypass-c': {
				...diagram.styles?.['status-bypass-c'],
				stroke: valveStatusColor(turbineBypassOpening(2))
			},
			'status-admission-a': {
				...diagram.styles?.['status-admission-a'],
				stroke: valveStatusColor(loopAValves.admission)
			},
			'status-exhaust-a': {
				...diagram.styles?.['status-exhaust-a'],
				stroke: valveStatusColor(loopAValves.exhaust)
			},
			'status-feed-a': {
				...diagram.styles?.['status-feed-a'],
				stroke: valveStatusColor(loopAValves.feed)
			},
			'status-admission-b': {
				...diagram.styles?.['status-admission-b'],
				stroke: valveStatusColor(loopBValves.admission)
			},
			'status-exhaust-b': {
				...diagram.styles?.['status-exhaust-b'],
				stroke: valveStatusColor(loopBValves.exhaust)
			},
			'status-feed-b': {
				...diagram.styles?.['status-feed-b'],
				stroke: valveStatusColor(loopBValves.feed)
			},
			'status-admission-c': {
				...diagram.styles?.['status-admission-c'],
				stroke: valveStatusColor(loopCValves.admission)
			},
			'status-exhaust-c': {
				...diagram.styles?.['status-exhaust-c'],
				stroke: valveStatusColor(loopCValves.exhaust)
			},
			'status-feed-c': {
				...diagram.styles?.['status-feed-c'],
				stroke: valveStatusColor(loopCValves.feed)
			}
		},
		classes: {
			...diagram.classes,
			...Object.fromEntries(
				Object.entries(optionalComponents).map(([component, uninstalled]) => [
					component,
					{ ...diagram.classes?.[component], 'is-uninstalled': uninstalled }
				])
			),
			...Object.fromEntries(
				Object.entries(pumpPanelNames).map(([component, pumpName]) => {
					const pump = $condenserValves.pumps[pumpName];
					const selector = `.${component}` as keyof typeof optionalComponents;
					return [
						selector,
						{
							...diagram.classes?.[selector],
							'is-uninstalled': optionalComponents[selector],
							'is-dry': Boolean(pump?.dry),
							'is-overloaded': Boolean(pump?.overloaded),
							'is-destroyed': Boolean(pump?.destroyed),
							'is-under-construction': Boolean(pump?.underConstruction),
							'is-flooded': Boolean(pump?.flooded),
							'needs-maintenance': pump?.maintenanceRequired === true
						}
					];
				})
			)
		},
		valves: {
			...diagram.valves,
			'cst-drain': {
				...diagram.valves?.['cst-drain'],
				opening: diagram.valves?.['cst-drain']?.opening ?? cstDrainValve.opening,
				actuator: diagram.valves?.['cst-drain']?.actuator ?? cstDrainValve.actuator
			},
			'relief-feed': {
				...diagram.valves?.['relief-feed'],
				opening: diagram.valves?.['relief-feed']?.opening ?? reliefFeedValve.opening,
				actuator: diagram.valves?.['relief-feed']?.actuator ?? reliefFeedValve.actuator
			},
			a1: {
				...diagram.valves?.a1,
				opening: diagram.valves?.a1?.opening ?? primaryInletValves.a1.opening,
				actuator: diagram.valves?.a1?.actuator ?? primaryInletValves.a1.actuator
			},
			b1: {
				...diagram.valves?.b1,
				opening: diagram.valves?.b1?.opening ?? primaryInletValves.b1.opening,
				actuator: diagram.valves?.b1?.actuator ?? primaryInletValves.b1.actuator
			},
			c1: {
				...diagram.valves?.c1,
				opening: diagram.valves?.c1?.opening ?? primaryInletValves.c1.opening,
				actuator: diagram.valves?.c1?.actuator ?? primaryInletValves.c1.actuator
			},
			a2: {
				...diagram.valves?.a2,
				opening: diagram.valves?.a2?.opening ?? primaryOutletValves.a2.opening,
				actuator: diagram.valves?.a2?.actuator ?? primaryOutletValves.a2.actuator
			},
			b2: {
				...diagram.valves?.b2,
				opening: diagram.valves?.b2?.opening ?? primaryOutletValves.b2.opening,
				actuator: diagram.valves?.b2?.actuator ?? primaryOutletValves.b2.actuator
			},
			c2: {
				...diagram.valves?.c2,
				opening: diagram.valves?.c2?.opening ?? primaryOutletValves.c2.opening,
				actuator: diagram.valves?.c2?.actuator ?? primaryOutletValves.c2.actuator
			},
			a3: {
				...diagram.valves?.a3,
				opening: diagram.valves?.a3?.opening ?? primarySuctionValves.a3.opening,
				actuator: diagram.valves?.a3?.actuator ?? primarySuctionValves.a3.actuator
			},
			b3: {
				...diagram.valves?.b3,
				opening: diagram.valves?.b3?.opening ?? primarySuctionValves.b3.opening,
				actuator: diagram.valves?.b3?.actuator ?? primarySuctionValves.b3.actuator
			},
			c3: {
				...diagram.valves?.c3,
				opening: diagram.valves?.c3?.opening ?? primarySuctionValves.c3.opening,
				actuator: diagram.valves?.c3?.actuator ?? primarySuctionValves.c3.actuator
			},
			a4: {
				...diagram.valves?.a4,
				opening: diagram.valves?.a4?.opening ?? loopAValves.admission,
				actuator: diagram.valves?.a4?.actuator ?? loopAValves.admissionActuator
			},
			a5: {
				...diagram.valves?.a5,
				opening: diagram.valves?.a5?.opening ?? loopAValves.exhaust,
				actuator: diagram.valves?.a5?.actuator ?? loopAValves.exhaustActuator
			},
			b4: {
				...diagram.valves?.b4,
				opening: diagram.valves?.b4?.opening ?? loopBValves.admission,
				actuator: diagram.valves?.b4?.actuator ?? loopBValves.admissionActuator
			},
			b5: {
				...diagram.valves?.b5,
				opening: diagram.valves?.b5?.opening ?? loopBValves.exhaust,
				actuator: diagram.valves?.b5?.actuator ?? loopBValves.exhaustActuator
			},
			c4: {
				...diagram.valves?.c4,
				opening: diagram.valves?.c4?.opening ?? loopCValves.admission,
				actuator: diagram.valves?.c4?.actuator ?? loopCValves.admissionActuator
			},
			c5: {
				...diagram.valves?.c5,
				opening: diagram.valves?.c5?.opening ?? loopCValves.exhaust,
				actuator: diagram.valves?.c5?.actuator ?? loopCValves.exhaustActuator
			}
		}
	});

	type ExhaustLoop = 1 | 2 | 3;
	type ValveMenu =
		| { kind: 'exhaust'; loop: ExhaustLoop; x: number; y: number }
		| { kind: 'panel'; variable: string; name: string; x: number; y: number };
	let valveMenu = $state<ValveMenu | null>(null);
	let pumpMenu = $state<{
		variable: string;
		name: string;
		pumpKey: keyof typeof pumpOrderedVariables;
		x: number;
		y: number;
	} | null>(null);
	let pumpMenuSpeed = $state(0);
	let pumpOperationPending = $state(false);
	let pumpOperationError = $state('');
	let valveOperationPending = $state(false);
	let valveOperationError = $state('');
	let exhaustValves = $derived({
		1: loopAValves,
		2: loopBValves,
		3: loopCValves
	});
	let activeValveOperation = $derived(
		valveMenu?.kind === 'exhaust'
			? valveOperationState({
					actuator: exhaustValves[valveMenu.loop].exhaustActuator,
					opened: exhaustValves[valveMenu.loop].exhaustOpened,
					closed: exhaustValves[valveMenu.loop].exhaustClosed
				})
			: valveMenu?.kind === 'panel'
				? valveOperationState($condenserValves.valves[valveMenu.variable] ?? {})
				: { operation: 'OFF' as ValveOperation, complete: false }
	);
	let activeValveBypassed = $derived(
		valveMenu?.kind === 'exhaust'
			? Boolean(exhaustValves[valveMenu.loop].exhaustBypassMode)
			: valveMenu?.kind === 'panel'
				? Boolean($condenserValves.valves[valveMenu.variable]?.bypassMode)
				: false
	);

	function showValveMenu(event: MouseEvent) {
		const target = event.target;
		if (!(target instanceof Element)) return;
		const pumpKey = Object.keys(pumpOrderedVariables).find((key) =>
			target.closest(`.${key}`)
		) as keyof typeof pumpOrderedVariables | undefined;
		if (pumpKey) {
			event.preventDefault();
			if ($condenserValves.pumps[pumpPanelNames[pumpKey]]?.destroyed) return;
			const variable = pumpOrderedVariables[pumpKey];
			const current = Number($gameVariables.values[variable]);
			valveMenu = null;
			pumpMenuSpeed = Number.isFinite(current) ? Math.max(0, Math.min(100, current)) : 0;
			pumpOperationError = '';
			pumpMenu = {
				variable,
				name: pumpKey.replace('component-pump-', '').toUpperCase(),
				pumpKey,
				x: Math.max(8, Math.min(event.clientX, window.innerWidth - 328)),
				y: Math.max(8, Math.min(event.clientY, window.innerHeight - 230))
			};
			return;
		}

		const valve = target.closest(
			'#valve-relief-feed, #valve-cst-drain, #valve-a1, #valve-b1, #valve-c1, #valve-a2, #valve-b2, #valve-c2, #valve-a3, #valve-b3, #valve-c3, #valve-a5, #valve-b5, #valve-c5'
		);
		if (!valve) return;

		event.preventDefault();
		pumpMenu = null;
		valveOperationError = '';
		const position = {
			x: Math.min(event.clientX, window.innerWidth - 190),
			y: Math.min(event.clientY, window.innerHeight - 210)
		};
		const primaryInlet =
			valve.id === 'valve-a1'
				? 'a1'
				: valve.id === 'valve-b1'
					? 'b1'
					: valve.id === 'valve-c1'
						? 'c1'
						: null;
		const primaryOutlet =
			valve.id === 'valve-a2'
				? 'a2'
				: valve.id === 'valve-b2'
					? 'b2'
					: valve.id === 'valve-c2'
						? 'c2'
						: null;
		const primarySuction =
			valve.id === 'valve-a3'
				? 'a3'
				: valve.id === 'valve-b3'
					? 'b3'
					: valve.id === 'valve-c3'
						? 'c3'
						: null;
		valveMenu =
			valve.id === 'valve-relief-feed'
				? {
						kind: 'panel',
						variable: reliefFeedValveVariable,
						name: 'Relief/Feed',
						...position
					}
				: valve.id === 'valve-cst-drain'
				? {
						kind: 'panel',
						variable: cstDrainValveVariable,
						name: 'CST drain',
						...position
					}
				: primaryInlet !== null
				? {
						kind: 'panel',
						variable: primaryInletValveVariables[primaryInlet],
						name: primaryInlet.toUpperCase(),
						...position
					}
				: primaryOutlet !== null
				? {
						kind: 'panel',
						variable: primaryOutletValveVariables[primaryOutlet],
						name: primaryOutlet.toUpperCase(),
						...position
					}
				: primarySuction !== null
				? {
						kind: 'panel',
						variable: primarySuctionValveVariables[primarySuction],
						name: primarySuction.toUpperCase(),
						...position
					}
				: {
						kind: 'exhaust',
						loop: valve.id === 'valve-a5' ? 1 : valve.id === 'valve-b5' ? 2 : 3,
						...position
					};
	}

	async function operateExhaustValve(operation: ValveOperation) {
		if (!valveMenu || valveOperationPending) return;

		valveOperationPending = true;
		valveOperationError = '';
		try {
			if (valveMenu.kind === 'panel') {
				await operatePanelValve(valveMenu.variable, operation);
			} else {
				await operateCondenserValve(valveMenu.loop, 'exhaust', operation);
			}
			valveMenu = null;
		} catch (error) {
			valveOperationError = error instanceof Error ? error.message : 'Valve operation failed.';
		} finally {
			valveOperationPending = false;
		}
	}

	async function operatePump(speed: number) {
		if (!pumpMenu || pumpOperationPending) return;
		if ($condenserValves.pumps[pumpPanelNames[pumpMenu.pumpKey]]?.destroyed) {
			pumpOperationError = 'This pump is destroyed.';
			return;
		}
		pumpMenuSpeed = speed;
		pumpOperationPending = true;
		pumpOperationError = '';
		try {
			await setPumpOrderedSpeed(pumpMenu.variable, speed);
		} catch (error) {
			pumpOperationError = error instanceof Error ? error.message : 'Pump speed request failed.';
		} finally {
			pumpOperationPending = false;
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
		if (
			pumpMenu &&
			event.target instanceof Element &&
			!event.target.closest('.pump-context-menu')
		) {
			pumpMenu = null;
		}
	}
</script>

<svelte:window
	onclick={handleWindowClick}
	onkeydown={(event) => {
		if (event.key === 'Escape') {
			valveMenu = null;
			pumpMenu = null;
		}
	}}
/>

<div
	class="master-loop-diagram"
	role="group"
	aria-label="Master loop diagram"
	use:applyMasterLoopDiagramState={diagramState}
	oncontextmenu={showValveMenu}
>
	<!-- Trusted, build-time SVG asset; never populated from user input. -->
	{@html rawSvg}
</div>

{#if valveMenu}
	<div
		class="valve-context-menu"
		role="menu"
		aria-label={`${valveMenu.kind === 'panel' ? valveMenu.name : `${String.fromCharCode(64 + valveMenu.loop)}5`} valve operations`}
		style:left={`${valveMenu.x}px`}
		style:top={`${valveMenu.y}px`}
	>
		<div class="valve-menu-name">
			<span>
				{valveMenu.kind === 'panel'
					? valveMenu.name
					: `${String.fromCharCode(64 + valveMenu.loop)}5`}
			</span>
			<span>{valveMenu.kind === 'panel' ? 'Outlet' : 'Exhaust'}</span>
		</div>
		<div class="valve-menu-divider"></div>
		<div class="valve-menu-heading">
			<span>Operations</span>
			{#if activeValveBypassed}
				<span class="valve-menu-bypassed">[BYPASSED]</span>
			{/if}
		</div>
		{#each ['OPEN', 'OFF', 'CLOSE'] as operation}
			<button
				type="button"
				role="menuitem"
				disabled={valveOperationPending}
				onclick={() => operateExhaustValve(operation as ValveOperation)}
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

{#if pumpMenu}
	<div
		class="valve-context-menu pump-context-menu"
		role="menu"
		aria-label={`Pump ${pumpMenu.name} speed control`}
		style:left={`${pumpMenu.x}px`}
		style:top={`${pumpMenu.y}px`}
	>
		<div class="valve-menu-name">
			<span>Pump {pumpMenu.name}</span>
			<span>{pumpMenuSpeed}%</span>
		</div>
		<div class="valve-menu-divider"></div>
		<label class="pump-speed-slider">
			<span>Requested speed</span>
			<input
				type="range"
				min="0"
				max="100"
				step="1"
				disabled={pumpOperationPending ||
					$condenserValves.pumps[pumpPanelNames[pumpMenu.pumpKey]]?.destroyed}
				bind:value={pumpMenuSpeed}
				onchange={() => operatePump(pumpMenuSpeed)}
			/>
		</label>
		<div class="pump-speed-presets">
			{#each [{ label: 'STOP', speed: 0 }, { label: 'SLOW', speed: 25 }, { label: 'MEDIUM', speed: 50 }, { label: 'FAST', speed: 100 }] as preset}
				<button
					type="button"
					role="menuitem"
					disabled={pumpOperationPending ||
						$condenserValves.pumps[pumpPanelNames[pumpMenu.pumpKey]]?.destroyed}
					onclick={() => operatePump(preset.speed)}
				>
					<span>{preset.label}</span>
					<span>{preset.speed}%</span>
				</button>
			{/each}
		</div>
		{#if pumpOperationError}
			<p class="valve-menu-error" role="alert">{pumpOperationError}</p>
		{/if}
	</div>
{/if}

<style>
	.master-loop-diagram {
		width: 100%;
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.master-loop-diagram :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		max-width: 100%;
		max-height: 100%;
	}

	.master-loop-diagram :global(#valve-a1),
	.master-loop-diagram :global(.component-pump-a1),
	.master-loop-diagram :global(.component-pump-a2),
	.master-loop-diagram :global(.component-pump-b1),
	.master-loop-diagram :global(.component-pump-b2),
	.master-loop-diagram :global(.component-pump-c1),
	.master-loop-diagram :global(.component-pump-c2),
	.master-loop-diagram :global(#valve-cst-drain),
	.master-loop-diagram :global(#valve-relief-feed),
	.master-loop-diagram :global(#valve-b1),
	.master-loop-diagram :global(#valve-c1),
	.master-loop-diagram :global(#valve-a2),
	.master-loop-diagram :global(#valve-b2),
	.master-loop-diagram :global(#valve-c2),
	.master-loop-diagram :global(#valve-a3),
	.master-loop-diagram :global(#valve-b3),
	.master-loop-diagram :global(#valve-c3),
	.master-loop-diagram :global(#valve-a5),
	.master-loop-diagram :global(#valve-b5),
	.master-loop-diagram :global(#valve-c5) {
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
		color: #E0C33F;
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
