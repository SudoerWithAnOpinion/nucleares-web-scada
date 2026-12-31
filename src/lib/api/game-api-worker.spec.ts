import { describe, expect, it } from 'vitest';
import { parseCoreBayValues, parseFacilityInventory } from './game-api-worker';

describe('parseCoreBayValues', () => {
	it('reads bay state, fissionable percentage, and temperature from batch values', () => {
		const coreBays = parseCoreBayValues({
			CORE_BAY_1_HATCH_OPEN: '"true"',
			CORE_BAY_1_STATE: 'INTERIOR',
			CORE_FUEL_1_FISSIONABLE: '72',
			CORE_FUEL_1_TEMPERATURE: '"345.5"'
		});

		it('supports the legacy fissionable variable name without the bay separator', () => {
			const coreBays = parseCoreBayValues({
				CORE_FUEL2_FISSIONABLE: '48'
			});

			expect(coreBays[2]?.fissionable).toBe(48);
		});

		it('maps numeric fuel states to their display states', () => {
			const coreBays = parseCoreBayValues({
				CORE_BAY_1_STATE: '1',
				CORE_BAY_2_STATE: '"2"',
				CORE_BAY_3_STATE: '0'
			});

			expect(coreBays[1]?.state).toBe('INTERIOR');
			expect(coreBays[2]?.state).toBe('EXTERIOR');
			expect(coreBays[3]?.state).toBe('VACIO');
		});

		expect(coreBays[1]).toEqual({
			hatchOpen: true,
			state: 'INTERIOR',
			fissionable: 72,
			temperature: 345.5
		});
	});

	it('clamps out-of-range values and leaves missing batch values undefined', () => {
		const coreBays = parseCoreBayValues({
			CORE_BAY_2_HATCH_OPEN: 'false',
			CORE_FUEL2_FISSIONABLE: '120',
			CORE_FUEL_2_TEMPERATURE: '-10',
			CORE_FUEL3_FISSIONABLE: ''
		});

		expect(coreBays[2]).toEqual({
			hatchOpen: false,
			state: undefined,
			fissionable: 100,
			temperature: 0
		});
		expect(coreBays[1]).toEqual({
			hatchOpen: undefined,
			state: undefined,
			fissionable: undefined,
			temperature: undefined
		});
		expect(coreBays[3]?.fissionable).toBeUndefined();
	});
});

describe('parseFacilityInventory', () => {
	it('detects the charging freight pump by its feedwater-core location', () => {
		const inventory = parseFacilityInventory(`
			<div>Freight Pump | 6/6 | Type: Freight Pump | Class B | Location: Feedwater Circuit | CORE COOLING CIRCUIT | Flow capacity: 2250 L/m</div>
		`);

		expect(inventory.chargingPumpInstalled).toBe(true);
	});

	it('does not count a freight pump at another location', () => {
		const inventory = parseFacilityInventory(`
			<div>Freight Pump | 1/1 | Type: Freight Pump | Class B | Location: Auxiliary Circuit | CORE COOLING CIRCUIT</div>
		`);

		expect(inventory.chargingPumpInstalled).toBe(false);
	});
});
