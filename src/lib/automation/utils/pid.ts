/** Inclusive lower and upper limits for a controller output. */
export interface PidBounds {
	readonly min: number;
	readonly max: number;
}

/**
 * PID tuning and output configuration.
 *
 * Gains operate in simulated seconds, so the same tuning behaves consistently
 * when the game is running at 1x, 2x, or another speed.
 */
export interface PidOptions {
	/** Proportional gain, applied to the current control error. */
	readonly kp: number;
	/** Integral gain, applied to accumulated control error. */
	readonly ki: number;
	/** Derivative gain, applied to changes in the measured value. */
	readonly kd: number;
	/** Inclusive output range, for example 0-100 for pump speed. */
	readonly outputBounds: PidBounds;
	/** Output exposed before the first update. */
	readonly initialOutput?: number;
}

/**
 * One controller sample.
 *
 * `elapsedTimeMs` is real elapsed time since the previous sample. The
 * controller converts it to game time using `simulationSpeed`.
 */
export interface PidInput {
	/** Current process value read from the game. */
	readonly measuredValue: number;
	/** Desired process value. */
	readonly setpoint: number;
	/** Real time since the previous controller update, in milliseconds. */
	readonly elapsedTimeMs: number;
	/** Current `GAME_SIM_SPEED`; zero pauses controller state updates. */
	readonly simulationSpeed: number;
}

/**
 * A stateful PID controller. Keep one instance per independently controlled
 * process; do not recreate it for each sample because accumulated state is
 * required for integral and derivative behavior.
 */
export interface PidController {
	/**
	 * Advances the controller using one game sample.
	 *
	 * Paused samples leave the output and integral unchanged. The returned
	 * value is always clamped to `outputBounds`.
	 */
	update(input: PidInput): number;
	/**
	 * Clears accumulated integral and derivative state.
	 *
	 * If omitted, the output returns to the controller's lower bound rather
	 * than `initialOutput`. Use this when changing modes or process targets.
	 */
	reset(output?: number): void;
	/** Most recently computed output. */
	get output(): number;
}

function assertFinite(name: string, value: number): void {
	if (!Number.isFinite(value)) {
		throw new Error(`${name} must be a finite number.`);
	}
}

function clamp(value: number, bounds: PidBounds): number {
	return Math.min(bounds.max, Math.max(bounds.min, value));
}

/**
 * Creates a PID controller whose integral and derivative terms operate in
 * simulated seconds. A simulation speed of zero leaves the output and integral
 * unchanged, while 2x simulation advances the controller by twice the elapsed
 * real time.
 *
 * The update input should use the same polling cadence as the game telemetry.
 * Use `reset()` before resuming automatic control after a mode change or a
 * period when controller output was not being applied.
 *
 * @example
 * ```ts
 * const coolantLevel = createPidController({
 *   kp: 0.02,
 *   ki: 0.001,
 *   kd: 0,
 *   outputBounds: { min: 0, max: 100 }
 * });
 *
 * const pumpSpeed = coolantLevel.update({
 *   measuredValue: currentVesselVolume,
 *   setpoint: 12_500,
 *   elapsedTimeMs: timeSinceLastUpdate,
 *   simulationSpeed: currentGameSpeed
 * });
 * ```
 */
export function createPidController(options: PidOptions): PidController {
	assertFinite('kp', options.kp);
	assertFinite('ki', options.ki);
	assertFinite('kd', options.kd);
	assertFinite('outputBounds.min', options.outputBounds.min);
	assertFinite('outputBounds.max', options.outputBounds.max);

	if (options.outputBounds.min >= options.outputBounds.max) {
		throw new Error('outputBounds.min must be less than outputBounds.max.');
	}

	if (options.initialOutput !== undefined) {
		assertFinite('initialOutput', options.initialOutput);
	}

	let integral = 0;
	let previousMeasuredValue: number | undefined;
	let output = clamp(options.initialOutput ?? options.outputBounds.min, options.outputBounds);

	return {
		update(input: PidInput): number {
			assertFinite('measuredValue', input.measuredValue);
			assertFinite('setpoint', input.setpoint);
			assertFinite('elapsedTimeMs', input.elapsedTimeMs);
			assertFinite('simulationSpeed', input.simulationSpeed);

			if (input.elapsedTimeMs < 0) {
				throw new Error('elapsedTimeMs cannot be negative.');
			}
			if (input.simulationSpeed < 0) {
				throw new Error('simulationSpeed cannot be negative.');
			}
			if (input.simulationSpeed === 0) {
				previousMeasuredValue = undefined;
				return output;
			}

			const elapsedSimulationSeconds =
				(input.elapsedTimeMs / 1000) * input.simulationSpeed;
			if (elapsedSimulationSeconds === 0) return output;

			const error = input.setpoint - input.measuredValue;
			const derivative =
				previousMeasuredValue === undefined
					? 0
					: (previousMeasuredValue - input.measuredValue) / elapsedSimulationSeconds;
			const nextIntegral = integral + error * elapsedSimulationSeconds;
			const rawOutput =
				options.kp * error + options.ki * nextIntegral + options.kd * derivative;
			const boundedOutput = clamp(rawOutput, options.outputBounds);
			const saturating =
				(rawOutput > options.outputBounds.max && options.ki * error > 0) ||
				(rawOutput < options.outputBounds.min && options.ki * error < 0);

			if (!saturating) integral = nextIntegral;
			previousMeasuredValue = input.measuredValue;
			output = boundedOutput;
			return output;
		},

		reset(nextOutput = options.outputBounds.min): void {
			assertFinite('output', nextOutput);
			integral = 0;
			previousMeasuredValue = undefined;
			output = clamp(nextOutput, options.outputBounds);
		},

		get output(): number {
			return output;
		}
	};
}