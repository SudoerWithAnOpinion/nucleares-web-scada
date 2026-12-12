<script lang="ts">
	import rawSvg from '#lib/assets/steam-generator-loop.svg?raw';
	import { parseGameBoolean } from '#lib/api/game-api.ts';
	import { gameVariables } from '#lib/api/game-api-worker.ts';
	import { condenserValves } from '#lib/api/valve-panel-worker.ts';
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
		sg?: ComponentState & { pressure?: string };
		pump?: ComponentState & {
			status?: string;
			speedPct?: number;
			stopped?: boolean;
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
	let steamGeneratorPressure = $derived.by(() => {
		const rawValue = $gameVariables.values[pressureVariable];
		if (rawValue === undefined) return undefined;

		const value = Number(rawValue);
		return Number.isFinite(value) ? `${value.toFixed(1)} BAR` : undefined;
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
		pressure: steamGeneratorPressure
	});
	let apiPump = $derived({
		...pump,
		uninstalled: pumpStatus === undefined ? pump.uninstalled : pumpStatus === 4,
		speedPct: pumpSpeed,
		orderedSpeedPct: pumpOrderedSpeed,
		dry: pumpDry,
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
			admission: admissionOpening === undefined ? valvesOpen.admission : admissionOpening > 0,
			bypass: bypassOpening === undefined ? valvesOpen.bypass : bypassOpening > 0,
			feed: condenserLoopValves.feed !== undefined ? condenserLoopValves.feed > 0 : valvesOpen.feed,
			exhaust:
				condenserLoopValves.exhaust !== undefined
					? condenserLoopValves.exhaust > 0
					: valvesOpen.exhaust
		},
		valveOpening: {
			admission: admissionOpening,
			bypass: bypassOpening,
			feed: condenserLoopValves.feed,
			exhaust: condenserLoopValves.exhaust
		},
		valveActuator: {
			feed: condenserLoopValves.feedActuator,
			exhaust: condenserLoopValves.exhaustActuator
		},
		sg: apiSteamGenerator,
		pump: apiPump,
		turbine: apiTurbine,
		turbineInstalled,
		headerFlowText,
		admissionText:
			admissionOpening === undefined
				? 'UNK%'
				: `${Math.round(admissionOpening).toString().padStart(3, '0')} %`,
		bypassText:
			bypassOpening === undefined
				? 'UNK%'
				: `${Math.round(bypassOpening).toString().padStart(3, '0')} %`,
		ventText,
		feedText:
			condenserLoopValves.feed === undefined
				? 'UNK%'
				: `${Math.round(condenserLoopValves.feed).toString().padStart(3, '0')} %`,
		exhaustText:
			condenserLoopValves.exhaust === undefined
				? 'UNK%'
				: `${Math.round(condenserLoopValves.exhaust).toString().padStart(3, '0')} %`
	});
</script>

<div class="schematic-wrapper" use:applySteamGeneratorDiagramState={diagramState}>
	{@html rawSvg}
</div>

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
</style>
