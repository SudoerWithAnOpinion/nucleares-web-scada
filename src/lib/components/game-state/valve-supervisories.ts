import type { PanelValveState } from '#lib/api/valve-panel-worker.ts';
import type { GameVariableValues } from '#lib/api/game-api.types.ts';

export type ValveObservation = {
	opening: number;
	actuator: 'OPEN' | 'CLOSE';
	unchangedMs: number;
	lastSeen: number;
	simulationRunning: boolean;
};

const noMovementMs = 5_000;
const maxSampleGapMs = 3_000;
const freightLoadingValveNames = [
	'Camion_Valve_01_Boro',
	'Camion_Valve_02_NaOH',
	'Camion_Valve_03_Fuel'
];

export function freightLoadingValveSupervisory(
	valves: Record<string, PanelValveState>
): boolean {
	const valveEntries = new Map(
		Object.entries(valves).map(([name, state]) => [name.toLowerCase(), state])
	);
	const openCount = freightLoadingValveNames.filter((name) => {
		const opening = valveEntries.get(name.toLowerCase())?.opening;
		return opening !== undefined && Number.isFinite(opening) && opening > 0;
	}).length;

	return openCount > 1;
}

export function uninstalledEquipmentValveSupervisories(
	valves: Record<string, PanelValveState>,
	values: GameVariableValues
): { valves: string[]; equipmentDataIncomplete: boolean } {
	const active: string[] = [];
	let equipmentDataIncomplete = false;

	for (let index = 0; index < 3; index++) {
		const suffix = String(index + 1).padStart(2, '0');
		const status = (name: string) => {
			const raw = values[name]?.trim();
			if (!raw || !Number.isFinite(Number(raw))) return undefined;
			return Number(raw) === 4;
		};
		const turbineValue = values[`STEAM_TURBINE_${index}_INSTALLED`]?.trim().toLowerCase();
		const turbineMissing =
			turbineValue === 'false' || turbineValue === '0'
				? true
				: turbineValue === 'true' || turbineValue === '1'
					? false
					: undefined;
		const generatorMissing = status(`STEAM_GEN_${index}_STATUS`);
		const primaryPumpMissing = status(`COOLANT_CORE_CIRCULATION_PUMP_${index}_STATUS`);
		const secondaryPumpMissing = status(`COOLANT_SEC_CIRCULATION_PUMP_${index}_STATUS`);
		if ([generatorMissing, primaryPumpMissing, secondaryPumpMissing, turbineMissing].includes(undefined)) {
			equipmentDataIncomplete = true;
		}

		const connections: [string, (boolean | undefined)[]][] = [
			[`VALVULA_SALIDA_NUCLEO_${suffix}`, [generatorMissing]],
			[`VALVULA_ENTRADA_NUCLEO_${suffix}`, [primaryPumpMissing]],
			[`VALVULA_ENTRE_BC_Y_EVA_${suffix}`, [generatorMissing, primaryPumpMissing]],
			[`VALVULA_SALIDA_CONDENSADOR_${suffix}`, [secondaryPumpMissing]],
			[`VALVULA_ENTRADA_TURBINA_${suffix}`, [generatorMissing, turbineMissing]],
			[`VALVULA_REF_BYPASS_TUR_CS_${suffix}`, [generatorMissing]],
			[`VALVULA_DRAIN_EVA${suffix}`, [generatorMissing]],
			[`VALVULA_ENTRADA_CONDENSADOR_${suffix}`, [turbineMissing]],
			[`VALVULA_VENT_TURBINA_${suffix}`, [turbineMissing]]
		];

		for (const [name, missing] of connections) {
			const valve = valves[name];
			if (
				missing.includes(true) &&
				(valve?.actuator === 'OPEN' ||
					(valve?.opening !== undefined && Number.isFinite(valve.opening) && valve.opening > 0))
			) {
				active.push(name);
			}
		}
	}

	return { valves: active.sort(), equipmentDataIncomplete };
}

export function updateValveSupervisories(
	observations: Map<string, ValveObservation>,
	valves: Record<string, PanelValveState>,
	now: number,
	simulationRunning: boolean
): string[] {
	const active = new Set<string>();
	const stalled: string[] = [];

	for (const [name, valve] of Object.entries(valves)) {
		const { opening, actuator } = valve;
		if (
			opening === undefined ||
			!Number.isFinite(opening) ||
			!actuator ||
			(valve.opened !== true && valve.closed !== true)
		) continue;

		active.add(name);
		const previous = observations.get(name);
		const unchangedMs =
			previous &&
			previous.actuator === actuator &&
			previous.opening === opening &&
			now - previous.lastSeen <= maxSampleGapMs
				? previous.unchangedMs +
					(simulationRunning && previous.simulationRunning ? now - previous.lastSeen : 0)
				: 0;
		observations.set(name, { opening, actuator, unchangedMs, lastSeen: now, simulationRunning });
		if (unchangedMs >= noMovementMs) stalled.push(name);
	}

	for (const name of observations.keys()) {
		if (!active.has(name)) observations.delete(name);
	}

	return stalled.sort();
}
