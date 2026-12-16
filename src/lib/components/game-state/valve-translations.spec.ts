import { describe, expect, it } from 'vitest';
import { translateValveName } from './valve-translations';

describe('translateValveName', () => {
	it('translates valve names regardless of identifier casing', () => {
		expect(translateValveName('Valvula_Pressurizer_Spray')).toBe('Pressurizer spray valve');
		expect(translateValveName('valvula_entrada_turbina_02')).toBe('Turbine B inlet valve');
	});

	it('preserves unknown identifiers', () => {
		expect(translateValveName('NEW_VALVE')).toBe('NEW_VALVE');
	});
});
