import { describe, expect, it } from 'vitest';
import { retentionTankColor, valveTargetMotion } from './steam-jet-ejector-diagram-state';

describe('valveTargetMotion', () => {
	it('indicates the direction toward the ordered opening', () => {
		expect(valveTargetMotion(25, 50)).toBe('OPEN');
		expect(valveTargetMotion(50, 25)).toBe('CLOSE');
	});

	describe('retentionTankColor', () => {
		it.each([
			[0, '#ef4444'],
			[19.9, '#ef4444'],
			[20, '#facc15'],
			[39.9, '#facc15'],
			[40, '#22c55e'],
			[60, '#22c55e'],
			[60.1, '#facc15'],
			[80, '#facc15'],
			[80.1, '#ef4444'],
			[100, '#ef4444']
		])('colors %s%% as %s', (level, color) => {
			expect(retentionTankColor(level)).toBe(color);
		});
	});

	it('does not indicate motion for missing or nearly equal values', () => {
		expect(valveTargetMotion(undefined, 50)).toBeUndefined();
		expect(valveTargetMotion(50, undefined)).toBeUndefined();
		expect(valveTargetMotion(50, 50.4)).toBeUndefined();
	});
});
