<script lang="ts">
	import rawSvg from '#lib/assets/steam-generator-loop.svg?raw';
	import { parseGameBoolean, setPumpOrderedSpeed } from '#lib/api/game-api.ts';
	import { gameVariables } from '#lib/api/game-api-worker.ts';
	import {
		condenserValves,
		operateCondenserValve,
		valveOperationState,
		type CondenserValve,
		type ValveOperation
	} from '#lib/api/valve-panel-worker.ts';
	import { applySteamGeneratorDiagramState } from './steam-generator-diagram-state';

	export type FlowKey =
		'header-in' | 'split-admission' | 'admission' | 'split-bypass' | 'feed' | 'exhaust' | 'vent';

	export interface ComponentState {
		destroyed?: boolean;
		uninstalled?: boolean;
	}

	export type LoopId = 'A' | 'B' | 'C';

	export interface Props {
		loop: LoopId;
		flow?: Partial<Record<FlowKey, boolean>>;
		inactivePipes?: Partial<Record<FlowKey, boolean>>;
		uninstalledPipes?: Partial<Record<FlowKey, boolean>>;
		destroyedPipes?: Partial<Record<FlowKey, boolean>>;
		valvesOpen?: {
			admission?: boolean;
			bypass?: boolean;
			vent?: boolean;
			feed?: boolean;
			exhaust?: boolean;
		};
		sg?: ComponentState & { pressure?: string; pressureValue?: number };
		pump?: ComponentState & {
			status?: string;
			speedPct?: number;
			stopped?: boolean;
			overloaded?: boolean;
			dry?: boolean;
			underConstruction?: boolean;
			flooded?: boolean;
			maintenanceRequired?: boolean;
		};
		turbine?: ComponentState & { rpm?: string };
		headerFlowText?: string;
		admissionText?: string;
		bypassText?: string;
		ventText?: string;
		feedText?: string;
		exhaustText?: string;
	}

	let {
		loop,
		flow = {},
		inactivePipes = {},
		uninstalledPipes = {},
		destroyedPipes = {},
		valvesOpen = {},
		sg = {},
		pump = {},
		turbine = {},
		headerFlowText,
		admissionText,
		bypassText,
		ventText,
		feedText,
		exhaustText
	}: Props = $props();

	let apiIndex = $derived({ A: 0, B: 1, C: 2 }[loop]);
	let condenserLoop = $derived(apiIndex + 1);
	let condenserLoopValves = $derived($condenserValves.loops[condenserLoop] ?? {});
	let turbineVariable = $derived(`STEAM_TURBINE_${apiIndex}_INSTALLED`);
	let turbineRpmVariable = $derived(`STEAM_TURBINE_${apiIndex}_RPM`);
	let turbineTorqueVariable = $derived(`STEAM_TURBINE_${apiIndex}_TORQUE`);
	let pumpSpeedVariable = $derived(`COOLANT_SEC_CIRCULATION_PUMP_${apiIndex}_SPEED`);
	let pumpOrderedSpeedVariable = $derived(`COOLANT_SEC_CIRCULATION_PUMP_${apiIndex}_ORDERED_SPEED`);
	let pumpStatusVariable = $derived(`COOLANT_SEC_CIRCULATION_PUMP_${apiIndex}_STATUS`);
	let pumpDryStatusVariable = $derived(`COOLANT_SEC_CIRCULATION_PUMP_${apiIndex}_DRY_STATUS`);
	let pressureVariable = $derived(`COOLANT_SEC_${apiIndex}_PRESSURE`);
	let admissionVariable = $derived(`MSCV_${apiIndex}_OPENING_ACTUAL`);
	let bypassVariable = $derived(`STEAM_TURBINE_${apiIndex}_BYPASS_ACTUAL`);
	let turbineInstalled = $derived.by(() => {
		const rawValue = $gameVariables.values[turbineVariable];
		if (rawValue === undefined) return undefined;

		try {
			return parseGameBoolean(rawValue);
		} catch {
			return undefined;
		}
	});
	let turbineRpm = $derived.by(() => {
		const rawValue = $gameVariables.values[turbineRpmVariable];
		if (rawValue === undefined) return undefined;
		const value = Number(rawValue);
		return Number.isFinite(value) ? Math.max(0, value) : undefined;
	});
	let turbineTorque = $derived.by(() => {
		const rawValue = $gameVariables.values[turbineTorqueVariable];
		const value = Number(rawValue);
		return rawValue === undefined || !Number.isFinite(value) ? undefined : value;
	});
	let apiTurbine = $derived({
		...turbine,
		rpm: turbineRpm === undefined ? turbine.rpm : `${Math.round(turbineRpm)} RPM`,
		torque: turbineTorque
	});
	let pumpSpeed = $derived.by(() => {
		const rawValue = $gameVariables.values[pumpSpeedVariable];
		if (rawValue === undefined) return undefined;

		const value = Number(rawValue);
		return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : undefined;
	});
	let pumpStatus = $derived.by(() => {
		const rawValue = $gameVariables.values[pumpStatusVariable];
		if (rawValue === undefined) return undefined;

		const value = Number(rawValue);
		return Number.isFinite(value) ? value : undefined;
	});
	let pumpOrderedSpeed = $derived.by(() => {
		const rawValue = $gameVariables.values[pumpOrderedSpeedVariable];
		const value = rawValue === undefined ? NaN : Number(rawValue);
		return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : undefined;
	});
	let pumpDry = $derived.by(() => {
		const rawValue = $gameVariables.values[pumpDryStatusVariable];
		const status = Number(rawValue);
		return rawValue === undefined || !Number.isFinite(status) ? undefined : status === 1 || status === 2;
	});
	let panelPump = $derived(
		$condenserValves.pumps[`BC_${apiIndex}_GENERADOR_CIRCULACION`] ?? {}
	);
	let steamGeneratorPressure = $derived.by(() => {
		const rawValue = $gameVariables.values[pressureVariable];
		if (rawValue === undefined) return undefined;

		const value = Number(rawValue);
		return Number.isFinite(value) ? `${value.toFixed(1).padStart(5, '0')} BAR` : undefined;
	});
	let steamGeneratorPressureValue = $derived.by(() => {
		const rawValue = $gameVariables.values[pressureVariable];
		const value = rawValue === undefined ? NaN : Number(rawValue);
		return Number.isFinite(value) ? value : sg.pressureValue;
	});
	let steamGeneratorInstalled = $derived.by(() => {
		const rawValue = $gameVariables.values[pressureVariable];
		if (rawValue === undefined) return undefined;

		const value = Number(rawValue);
		return Number.isFinite(value) ? value > 0 : undefined;
	});
	let admissionOpening = $derived.by(() => {
		const rawValue = $gameVariables.values[admissionVariable];
		const value = rawValue === undefined ? NaN : Number(rawValue);
		return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : undefined;
	});
	let bypassOpening = $derived.by(() => {
		const rawValue = $gameVariables.values[bypassVariable];
		const value = rawValue === undefined ? NaN : Number(rawValue);
		return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : undefined;
	});
	let apiSteamGenerator = $derived({
		...sg,
		uninstalled: steamGeneratorInstalled === undefined ? sg.uninstalled : !steamGeneratorInstalled,
		pressure: steamGeneratorPressure,
		pressureValue: steamGeneratorPressureValue
	});
	let apiPump = $derived({
		...pump,
		uninstalled: pumpStatus === undefined ? pump.uninstalled : pumpStatus === 4,
		speedPct: pumpSpeed,
		orderedSpeedPct: pumpOrderedSpeed,
		dry: panelPump.dry ?? pumpDry ?? pump.dry,
		overloaded: panelPump.overloaded ?? pump.overloaded,
		destroyed: panelPump.destroyed ?? pump.destroyed,
		underConstruction: panelPump.underConstruction ?? pump.underConstruction,
		flooded: panelPump.flooded ?? pump.flooded,
		maintenanceRequired: panelPump.maintenanceRequired ?? pump.maintenanceRequired,
		status:
			pumpStatus === 4
				? 'NOT INSTALLED'
				: pumpSpeed === undefined
					? pump.status
					: pumpSpeed <= 0
						? 'OFF'
						: `${Math.round(pumpSpeed).toString().padStart(3, '0')}%`,
		stopped: pumpSpeed === undefined ? pump.stopped : pumpSpeed <= 0
	});
	let installedPipes = $derived({
		'header-in': steamGeneratorInstalled === true,
		'split-admission': turbineInstalled === true,
		admission: turbineInstalled === true,
		'split-bypass': steamGeneratorInstalled === true,
		feed: steamGeneratorInstalled === true && pumpStatus !== undefined && pumpStatus !== 4,
		exhaust: turbineInstalled === true,
		vent: turbineInstalled === true
	});
	let diagramState = $derived({
		loop,
		flow,
		inactivePipes: {
			...Object.fromEntries(
				Object.entries(installedPipes).map(([key, installed]) => [key, !installed])
			),
			...inactivePipes
		},
		uninstalledPipes: {
			...Object.fromEntries(
				Object.entries(installedPipes).map(([key, installed]) => [key, !installed])
			),
			...uninstalledPipes
		},
		destroyedPipes,
		valvesOpen: {
			...valvesOpen,
			admission:
				condenserLoopValves.admission !== undefined
					? condenserLoopValves.admission > 0
					: admissionOpening === undefined
						? valvesOpen.admission
						: admissionOpening > 0,
			bypass: bypassOpening === undefined ? valvesOpen.bypass : bypassOpening > 0,
			feed: condenserLoopValves.feed !== undefined ? condenserLoopValves.feed > 0 : valvesOpen.feed,
			exhaust:
				condenserLoopValves.exhaust !== undefined
					? condenserLoopValves.exhaust > 0
					: valvesOpen.exhaust,
			vent: condenserLoopValves.vent !== undefined ? condenserLoopValves.vent > 0 : valvesOpen.vent
		},
		valveOpening: {
			admission: condenserLoopValves.admission ?? admissionOpening,
			bypass: bypassOpening,
			feed: condenserLoopValves.feed,
			exhaust: condenserLoopValves.exhaust,
			vent: condenserLoopValves.vent
		},
		valveActuator: {
			feed: condenserLoopValves.feedActuator,
			exhaust: condenserLoopValves.exhaustActuator,
			vent: condenserLoopValves.ventActuator,
			admission: condenserLoopValves.admissionActuator
		},
		sg: apiSteamGenerator,
		pump: apiPump,
		turbine: apiTurbine,
		turbineInstalled,
		bypassMode: condenserLoopValves.bypassMode,
		feedBypassMode: condenserLoopValves.feedBypassMode,
		exhaustBypassMode: condenserLoopValves.exhaustBypassMode,
		ventBypassMode: condenserLoopValves.ventBypassMode,
		admissionBypassMode: condenserLoopValves.admissionBypassMode,
		headerFlowText,
		admissionText:
			(condenserLoopValves.admission ?? admissionOpening) === undefined
				? 'UNK%'
				: `${Math.round(condenserLoopValves.admission ?? admissionOpening!).toString().padStart(3, '0')} %`,
		bypassText:
			bypassOpening === undefined
				? 'UNK%'
				: `${Math.round(bypassOpening).toString().padStart(3, '0')} %`,
		ventText:
			condenserLoopValves.vent === undefined
				? 'UNK%'
				: `${Math.round(condenserLoopValves.vent).toString().padStart(3, '0')} %`,
		feedText:
			condenserLoopValves.feed === undefined
				? 'UNK%'
				: `${Math.round(condenserLoopValves.feed).toString().padStart(3, '0')} %`,
		exhaustText:
			condenserLoopValves.exhaust === undefined
				? 'UNK%'
				: `${Math.round(condenserLoopValves.exhaust).toString().padStart(3, '0')} %`
	});

	type ValveMenu = {
		valve: CondenserValve;
		x: number;
		y: number;
	};

	let valveMenu = $state<ValveMenu | null>(null);
	let pumpMenu = $state<{ x: number; y: number } | null>(null);
	let pumpMenuSpeed = $state(0);
	let pumpOperationPending = $state(false);
	let pumpOperationError = $state('');
	let valveOperationPending = $state(false);
	let valveOperationError = $state('');
	let activeValveOperation = $derived.by(() => {
		if (!valveMenu) return undefined;
		const valve = valveMenu.valve;
		return valveOperationState({
			actuator:
				condenserLoopValves[
					`${valve}Actuator` as
						| 'feedActuator'
						| 'exhaustActuator'
						| 'ventActuator'
						| 'admissionActuator'
				],
			opened:
				condenserLoopValves[
					`${valve}Opened` as
						| 'feedOpened'
						| 'exhaustOpened'
						| 'ventOpened'
						| 'admissionOpened'
				],
			closed:
				condenserLoopValves[
					`${valve}Closed` as
						| 'feedClosed'
						| 'exhaustClosed'
						| 'ventClosed'
						| 'admissionClosed'
				]
		});
	});
	let activeValveBypassed = $derived.by(() => {
		if (!valveMenu) return false;
		return Boolean(
			condenserLoopValves[
				valveMenu.valve === 'feed'
					? 'feedBypassMode'
					: valveMenu.valve === 'exhaust'
						? 'exhaustBypassMode'
						: valveMenu.valve === 'vent'
							? 'ventBypassMode'
							: 'admissionBypassMode'
			]
		);
	});

	function showValveMenu(event: MouseEvent) {
		const target = event.target;
		if (!(target instanceof Element)) return;

		if (target.closest('#node-pump')) {
			event.preventDefault();
			if (apiPump.destroyed) return;
			valveMenu = null;
			pumpOperationError = '';
			pumpMenuSpeed = pumpOrderedSpeed ?? 0;
			pumpMenu = {
				x: Math.max(8, Math.min(event.clientX, window.innerWidth - 328)),
				y: Math.max(8, Math.min(event.clientY, window.innerHeight - 230))
			};
			return;
		}

		const valveElement = target.closest(
			'#valve-feed, #valve-exhaust, #valve-vent, #valve-admission'
		);
		if (!valveElement) return;

		event.preventDefault();
		pumpMenu = null;
		valveOperationError = '';
		valveMenu = {
			valve:
				valveElement.id === 'valve-feed'
					? 'feed'
					: valveElement.id === 'valve-exhaust'
						? 'exhaust'
						: valveElement.id === 'valve-vent'
							? 'vent'
							: 'admission',
			x: Math.min(event.clientX, window.innerWidth - 190),
			y: Math.min(event.clientY, window.innerHeight - 210)
		};
	}

	async function operateValve(operation: ValveOperation) {
		if (!valveMenu || valveOperationPending) return;

		const valve = valveMenu.valve;
		valveOperationPending = true;
		valveOperationError = '';
		try {
			await operateCondenserValve(condenserLoop, valve, operation);
			valveMenu = null;
		} catch (error) {
			valveOperationError = error instanceof Error ? error.message : 'Valve operation failed.';
		} finally {
			valveOperationPending = false;
		}
	}

	async function operatePump(speed: number) {
		if (!pumpMenu || pumpOperationPending) return;
		if (apiPump.destroyed) {
			pumpOperationError = 'This pump is destroyed.';
			return;
		}
		pumpMenuSpeed = speed;
		pumpOperationPending = true;
		pumpOperationError = '';
		try {
			await setPumpOrderedSpeed(pumpOrderedSpeedVariable, speed);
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
	class="schematic-wrapper"
	use:applySteamGeneratorDiagramState={diagramState}
	oncontextmenu={showValveMenu}
>
	{@html rawSvg}
</div>

{#if valveMenu}
	<div
		class="valve-context-menu"
		role="menu"
		aria-label={`${valveMenu.valve} valve operations`}
		style:left={`${valveMenu.x}px`}
		style:top={`${valveMenu.y}px`}
	>
		<div class="valve-menu-name">
			<span>
				{loop}{valveMenu.valve === 'exhaust'
					? 5
					: valveMenu.valve === 'feed'
						? 6
						: valveMenu.valve === 'vent'
							? 7
							: 8}
			</span>
			<span class="capitalize">{valveMenu.valve}</span>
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
				onclick={() => operateValve(operation as ValveOperation)}
			>
				<span
					class="valve-menu-state"
					class:is-active={activeValveOperation?.operation === operation}
					class:is-complete={activeValveOperation?.complete &&
						activeValveOperation.operation === operation}
					class:is-moving={!activeValveOperation?.complete &&
						operation !== 'OFF' &&
						activeValveOperation?.operation === operation}
					class:is-opening={activeValveOperation?.operation === 'OPEN' &&
						operation === 'OPEN'}
					class:is-closing={activeValveOperation?.operation === 'CLOSE' &&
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
		aria-label={`Pump ${loop}2 speed control`}
		style:left={`${pumpMenu.x}px`}
		style:top={`${pumpMenu.y}px`}
	>
		<div class="valve-menu-name">
			<span>Pump {loop}2</span>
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
				disabled={pumpOperationPending || apiPump.destroyed}
				bind:value={pumpMenuSpeed}
				onchange={() => operatePump(pumpMenuSpeed)}
			/>
		</label>
		<div class="pump-speed-presets">
			{#each [{ label: 'STOP', speed: 0 }, { label: 'SLOW', speed: 25 }, { label: 'MEDIUM', speed: 50 }, { label: 'FAST', speed: 100 }] as preset}
				<button
					type="button"
					role="menuitem"
					disabled={pumpOperationPending || apiPump.destroyed}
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
	.schematic-wrapper {
		width: 100%;
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.schematic-wrapper :global(svg) {
		width: 100%;
		height: 100%;
		max-width: 100%;
		max-height: 100%;
		display: block;
	}

	.schematic-wrapper :global(#valve-feed),
	.schematic-wrapper :global(#node-pump),
	.schematic-wrapper :global(#valve-exhaust),
	.schematic-wrapper :global(#valve-vent),
	.schematic-wrapper :global(#valve-admission) {
		cursor: context-menu;
	}

	.valve-context-menu {
		position: fixed;
		z-index: 50;
		width: 176px;
		padding: 8px;
		border: 1px solid #475569;
		border-radius: 0;
		background: #1e293b;
		box-shadow: 0 10px 30px rgb(0 0 0 / 45%);
		color: #e2e8f0;
		font-family: 'Chakra Petch', sans-serif;
	}

	.valve-menu-name {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		padding: 3px 6px;
		font-size: 13px;
		font-weight: 600;
		text-transform: uppercase;
	}

	.valve-menu-name span:last-child {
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
		display: flex;
		justify-content: space-between;
		padding: 2px 6px 5px;
		color: #94a3b8;
		font-size: 10px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.valve-menu-bypassed {
		color: #facc15;
	}

	.valve-context-menu button {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		padding: 5px 14px;
		border: 0;
		border-radius: 0;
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
		background: transparent;
		opacity: 0;
	}

	.valve-menu-state.is-active {
		background: #facc15;
		box-shadow: 0 0 5px rgb(250 204 21 / 55%);
		opacity: 1;
	}

	.valve-menu-state.is-active.is-complete {
		background: #22c55e;
		box-shadow: 0 0 5px rgb(34 197 94 / 55%);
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
		margin: 6px 6px 2px;
		color: #fca5a5;
		font-size: 11px;
		line-height: 1.25;
	}
</style>
