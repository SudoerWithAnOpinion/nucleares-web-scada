import { describe, expect, it } from 'vitest';
import { createPidController } from './pid';

describe('createPidController', () => {
	it('clamps its output to the configured bounds', () => {
		const pid = createPidController({
			kp: 10,
			ki: 0,
			kd: 0,
			outputBounds: { min: 0, max: 100 }
		});

		expect(
			pid.update({
				measuredValue: 0,
				setpoint: 1_000,
				elapsedTimeMs: 1_000,
				simulationSpeed: 1
			})
		).toBe(100);

		expect(
			pid.update({
				measuredValue: 1_000,
				setpoint: 0,
				elapsedTimeMs: 1_000,
				simulationSpeed: 1
			})
		).toBe(0);
	});

	it('scales time-based terms by the game simulation speed', () => {
		const pid = createPidController({
			kp: 0,
			ki: 1,
			kd: 0,
			outputBounds: { min: 0, max: 100 }
		});

		expect(
			pid.update({
				measuredValue: 9,
				setpoint: 10,
				elapsedTimeMs: 1_000,
				simulationSpeed: 3
			})
		).toBe(3);
	});

	it('does not update while the simulation is paused', () => {
		const pid = createPidController({
			kp: 1,
			ki: 1,
			kd: 1,
			outputBounds: { min: 0, max: 25_000 },
			initialOutput: 50
		});

		expect(
			pid.update({
				measuredValue: 5,
				setpoint: 10,
				elapsedTimeMs: 1_000,
				simulationSpeed: 1
			})
		).toBe(10);

		expect(
			pid.update({
				measuredValue: 20,
				setpoint: 10,
				elapsedTimeMs: 5_000,
				simulationSpeed: 0
			})
		).toBe(10);
	});

	it('does not apply derivative from a measurement before a pause', () => {
		const pid = createPidController({
			kp: 0,
			ki: 0,
			kd: 1,
			outputBounds: { min: -100, max: 100 },
			initialOutput: 0
		});

		pid.update({
			measuredValue: 0,
			setpoint: 0,
			elapsedTimeMs: 1_000,
			simulationSpeed: 1
		});
		pid.update({
			measuredValue: 10,
			setpoint: 0,
			elapsedTimeMs: 1_000,
			simulationSpeed: 0
		});

		expect(
			pid.update({
				measuredValue: 20,
				setpoint: 0,
				elapsedTimeMs: 1_000,
				simulationSpeed: 1
			})
		).toBe(0);
	});

	it('can reset accumulated state and its output', () => {
		const pid = createPidController({
			kp: 0,
			ki: 1,
			kd: 0,
			outputBounds: { min: 0, max: 100 }
		});

		pid.update({
			measuredValue: 0,
			setpoint: 10,
			elapsedTimeMs: 1_000,
			simulationSpeed: 1
		});
		pid.reset(25);

		expect(pid.output).toBe(25);
		expect(
			pid.update({
				measuredValue: 0,
				setpoint: 1,
				elapsedTimeMs: 1_000,
				simulationSpeed: 1
			})
		).toBe(1);
	});
});
