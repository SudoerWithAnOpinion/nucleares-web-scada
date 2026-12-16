import { describe, expect, it } from 'vitest';
import {
	freightLoadingValveSupervisory,
	uninstalledEquipmentValveSupervisories,
	updateValveSupervisories,
	type ValveObservation
} from './valve-supervisories';

describe('freightLoadingValveSupervisory', () => {
	it('reports only when more than one freight loading valve is open', () => {
		expect(
			freightLoadingValveSupervisory({
				Camion_Valve_01_Boro: { opening: 1 },
				Camion_Valve_02_NaOH: { opening: 0 },
				Camion_Valve_03_Fuel: { opening: 0 }
			})
		).toBe(false);
		expect(
			freightLoadingValveSupervisory({
				camion_valve_01_boro: { opening: 1 },
				CAMION_VALVE_02_NAOH: { opening: 0.1 },
				Camion_Valve_03_Fuel: { opening: 0 }
			})
		).toBe(true);
	});
});

describe('updateValveSupervisories', () => {
	it('reports energized valves after five seconds without movement, including end stops', () => {
		const observations = new Map<string, ValveObservation>();
		const valves = { valve: { opening: 100, actuator: 'OPEN' as const, opened: true } };

		expect(updateValveSupervisories(observations, valves, 0, true)).toEqual([]);
		expect(updateValveSupervisories(observations, valves, 2_000, true)).toEqual([]);
		expect(updateValveSupervisories(observations, valves, 4_999, true)).toEqual([]);
		expect(updateValveSupervisories(observations, valves, 5_000, true)).toEqual(['valve']);
	});

	it('freezes the elapsed time and retains existing alerts while paused', () => {
		const observations = new Map<string, ValveObservation>();
		const valves = { valve: { opening: 0, actuator: 'CLOSE' as const, closed: true } };

		expect(updateValveSupervisories(observations, valves, 0, true)).toEqual([]);
		expect(updateValveSupervisories(observations, valves, 2_000, true)).toEqual([]);
		expect(updateValveSupervisories(observations, valves, 3_000, false)).toEqual([]);
		expect(updateValveSupervisories(observations, valves, 5_000, false)).toEqual([]);
		expect(updateValveSupervisories(observations, valves, 7_000, false)).toEqual([]);
		expect(updateValveSupervisories(observations, valves, 8_000, true)).toEqual([]);
		expect(updateValveSupervisories(observations, valves, 10_000, true)).toEqual([]);
		expect(updateValveSupervisories(observations, valves, 11_000, true)).toEqual(['valve']);
		expect(updateValveSupervisories(observations, valves, 12_000, false)).toEqual(['valve']);
	});

	it('only monitors valves with a confirmed end stop', () => {
		const observations = new Map<string, ValveObservation>();
		const moving = { valve: { opening: 11, actuator: 'CLOSE' as const, opened: false, closed: false } };
		const unknown = { valve: { opening: 11, actuator: 'CLOSE' as const } };
		for (const time of [0, 2_000, 4_000, 6_000]) {
			expect(updateValveSupervisories(observations, moving, time, true)).toEqual([]);
		}
		expect(updateValveSupervisories(observations, unknown, 8_000, true)).toEqual([]);
		expect(observations.size).toBe(0);
	});

	describe('uninstalledEquipmentValveSupervisories', () => {
		const installed = Object.fromEntries(
			Array.from({ length: 3 }, (_, index) => [
				[`STEAM_GEN_${index}_STATUS`, '2'],
				[`COOLANT_CORE_CIRCULATION_PUMP_${index}_STATUS`, '0'],
				[`COOLANT_SEC_CIRCULATION_PUMP_${index}_STATUS`, '0'],
				[`STEAM_TURBINE_${index}_INSTALLED`, 'true']
			] as const).flat()
		);

		it('checks each directly connected valve against its loop equipment', () => {
			const cases = [
				['STEAM_GEN_0_STATUS', '4', 'VALVULA_SALIDA_NUCLEO_01'],
				['STEAM_GEN_1_STATUS', '4', 'VALVULA_ENTRE_BC_Y_EVA_02'],
				['STEAM_GEN_2_STATUS', '4', 'VALVULA_ENTRADA_TURBINA_03'],
				['STEAM_GEN_0_STATUS', '4', 'VALVULA_REF_BYPASS_TUR_CS_01'],
				['STEAM_GEN_1_STATUS', '4', 'VALVULA_DRAIN_EVA02'],
				['COOLANT_CORE_CIRCULATION_PUMP_0_STATUS', '4', 'VALVULA_ENTRADA_NUCLEO_01'],
				['COOLANT_CORE_CIRCULATION_PUMP_1_STATUS', '4', 'VALVULA_ENTRE_BC_Y_EVA_02'],
				['COOLANT_SEC_CIRCULATION_PUMP_2_STATUS', '4', 'VALVULA_SALIDA_CONDENSADOR_03'],
				['STEAM_TURBINE_0_INSTALLED', 'False', 'VALVULA_ENTRADA_TURBINA_01'],
				['STEAM_TURBINE_1_INSTALLED', '0', 'VALVULA_ENTRADA_CONDENSADOR_02'],
				['STEAM_TURBINE_2_INSTALLED', 'false', 'VALVULA_VENT_TURBINA_03']
			];

			for (const [variable, value, valve] of cases) {
				const valves = { [valve]: { opening: 1 } };
				expect(uninstalledEquipmentValveSupervisories(valves, installed).valves).toEqual([]);
				expect(
					uninstalledEquipmentValveSupervisories(valves, { ...installed, [variable]: value }).valves
				).toEqual([valve]);
			}
		});

		it('reports opening at zero and partially open while closing, but not closed valves', () => {
			const values = { ...installed, STEAM_GEN_0_STATUS: '4' };
			const name = 'VALVULA_SALIDA_NUCLEO_01';
			expect(uninstalledEquipmentValveSupervisories({ [name]: { opening: 0, actuator: 'OPEN' } }, values).valves).toEqual([name]);
			expect(uninstalledEquipmentValveSupervisories({ [name]: { opening: 1, actuator: 'CLOSE' } }, values).valves).toEqual([name]);
			expect(uninstalledEquipmentValveSupervisories({ [name]: { opening: 0, actuator: 'CLOSE' } }, values).valves).toEqual([]);
			expect(uninstalledEquipmentValveSupervisories({ [name]: { opening: NaN } }, values).valves).toEqual([]);
		});

		it('keeps unknown equipment unknown and checks only directly connected equipment', () => {
			const name = 'VALVULA_ENTRADA_NUCLEO_01';
			const valves = { [name]: { opening: 100 } };
			for (const unknown of ['', 'invalid']) {
				const result = uninstalledEquipmentValveSupervisories(valves, {
					...installed,
					COOLANT_CORE_CIRCULATION_PUMP_0_STATUS: unknown,
					STEAM_GEN_0_STATUS: '4'
				});
				expect(result).toEqual({ valves: [], equipmentDataIncomplete: true });
			}
			expect(uninstalledEquipmentValveSupervisories(valves, {})).toEqual({
				valves: [],
				equipmentDataIncomplete: true
			});
		});

		it('reports a valve even when another adjacent equipment status is unknown', () => {
			const name = 'VALVULA_ENTRE_BC_Y_EVA_01';
			expect(
				uninstalledEquipmentValveSupervisories(
					{ [name]: { opening: 50 } },
					{ ...installed, STEAM_GEN_0_STATUS: '4', COOLANT_CORE_CIRCULATION_PUMP_0_STATUS: '' }
				)
			).toEqual({ valves: [name], equipmentDataIncomplete: true });
		});

		it('does not interfere with the separate stalled-valve supervisory', () => {
			const name = 'VALVULA_SALIDA_NUCLEO_01';
			const valves = { [name]: { opening: 100, actuator: 'OPEN' as const, opened: true } };
			const values = { ...installed, STEAM_GEN_0_STATUS: '4' };
			const observations = new Map<string, ValveObservation>();
			updateValveSupervisories(observations, valves, 0, true);
			updateValveSupervisories(observations, valves, 2_500, true);
			expect(updateValveSupervisories(observations, valves, 5_000, true)).toEqual([name]);
			expect(uninstalledEquipmentValveSupervisories(valves, values).valves).toEqual([name]);
			expect(uninstalledEquipmentValveSupervisories(valves, installed).valves).toEqual([]);
		});
	});

	it('restarts tracking on movement, actuator change, missing data, or polling gaps', () => {
		const observations = new Map<string, ValveObservation>();
		const sample = (opening: number, actuator: 'OPEN' | 'CLOSE', time: number) =>
			updateValveSupervisories(observations, { valve: { opening, actuator, opened: true } }, time, true);

		sample(20, 'OPEN', 0);
		sample(20, 'OPEN', 2_000);
		sample(20, 'OPEN', 4_000);
		expect(sample(20, 'OPEN', 5_000)).toEqual(['valve']);
		expect(sample(21, 'OPEN', 6_000)).toEqual([]);
		expect(sample(21, 'CLOSE', 7_000)).toEqual([]);
		expect(updateValveSupervisories(observations, {}, 8_000, true)).toEqual([]);
		expect(sample(21, 'CLOSE', 9_000)).toEqual([]);
		expect(sample(21, 'CLOSE', 15_000)).toEqual([]);
	});
});
