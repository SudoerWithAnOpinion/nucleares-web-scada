import { describe, expect, it } from 'vitest';
import { parseFacilityInventory } from './game-api-worker';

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
