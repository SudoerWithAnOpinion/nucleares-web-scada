<script lang="ts">
	import rawSvg from '#lib/assets/electric-generator.svg?raw';
	import { parseGameBoolean } from '#lib/api/game-api.ts';
	import { gameVariables } from '#lib/api/game-api-worker.ts';

	export type GeneratorId = 1 | 2 | 3;

	export interface Props {
		generator: GeneratorId;
		power?: string | number;
		rpm?: string | number;
		voltage?: string | number;
		frequency?: string | number;
		current?: string | number;
	}

	let { generator, power, rpm, voltage, frequency, current }: Props = $props();

	let diagram = $state<HTMLDivElement>();
	let generatorIndex = $derived(generator - 1);
	let turbineInstalled = $derived.by(() => {
		const rawValue = $gameVariables.values[`STEAM_TURBINE_${generatorIndex}_INSTALLED`];
		if (rawValue === undefined) return undefined;

		try {
			return parseGameBoolean(rawValue);
		} catch {
			return undefined;
		}
	});
	let breakerClosed = $derived.by(() => {
		const rawValue = $gameVariables.values[`GENERATOR_${generatorIndex}_BREAKER`];
		if (rawValue === undefined) return undefined;

		try {
			return !parseGameBoolean(rawValue);
		} catch {
			return undefined;
		}
	});
	let turbineTorque = $derived.by(() => {
		const rawValue = $gameVariables.values[`STEAM_TURBINE_${generatorIndex}_TORQUE`];
		const value = Number(rawValue);

		return rawValue === undefined || !Number.isFinite(value) ? undefined : value;
	});
	let generatorPowerKw = $derived.by(() => {
		const rawValue = $gameVariables.values[`GENERATOR_${generatorIndex}_KW`];
		const value = Number(rawValue);

		return rawValue === undefined || !Number.isFinite(value) ? undefined : Math.max(0, value);
	});
	let generatorPower = $derived(
		generatorPowerKw === undefined
			? undefined
			: generatorPowerKw > 9999
				? Math.round(generatorPowerKw / 1000).toString().padStart(4, '0')
				: Math.round(generatorPowerKw).toString().padStart(4, '0')
	);
	let turbineRpmValue = $derived.by(() => {
		const rawValue = $gameVariables.values[`STEAM_TURBINE_${generatorIndex}_RPM`];
		const value = Number(rawValue);

		return rawValue === undefined || !Number.isFinite(value)
			? undefined
			: Math.max(0, value);
	});
	let turbineRpm = $derived(
		turbineRpmValue === undefined
			? undefined
			: Math.round(turbineRpmValue).toString().padStart(4, '0')
	);
	let generatorVoltage = $derived.by(() => {
		const rawValue = $gameVariables.values[`GENERATOR_${generatorIndex}_V`];
		const value = Number(rawValue);

		return rawValue === undefined || !Number.isFinite(value)
			? undefined
			: Math.round(Math.max(0, value)).toString().padStart(5, '0');
	});
	let generatorFrequency = $derived.by(() => {
		const rawValue = $gameVariables.values[`GENERATOR_${generatorIndex}_HERTZ`];
		const value = Number(rawValue);

		return rawValue === undefined || !Number.isFinite(value)
			? undefined
			: Math.max(0, value).toFixed(1).padStart(4, '0');
	});
	let generatorCurrent = $derived.by(() => {
		const rawValue = $gameVariables.values[`GENERATOR_${generatorIndex}_A`];
		const value = Number(rawValue);

		return rawValue === undefined || !Number.isFinite(value)
			? undefined
			: Math.max(0, value).toFixed(1).padStart(6, '0');
	});

	function setValue(label: SVGTextElement, value: unknown) {
		const text = String(value);
		const match = text.match(/^(0+)(?=\d(?:\.|$))/);

		if (!match) {
			label.textContent = text;
			return;
		}

		const leadingZero = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
		leadingZero.classList.add('leading-zero');
		leadingZero.textContent = match[1];
		label.replaceChildren(leadingZero, document.createTextNode(text.slice(match[1].length)));
	}

	let rpmHistory: number[] = [];
	let rpmTrend: 'stable' | 'unstable' = 'stable';

	$effect(() => {
		const svg = diagram?.querySelector('svg');
		if (!svg) return;

		const installed = turbineInstalled === true;
		svg.classList.toggle('is-uninstalled', !installed);
		svg.classList.toggle('breaker-closed', breakerClosed === true);

		const simulationSpeed = Number($gameVariables.values.GAME_SIM_SPEED);
		if (turbineRpmValue === undefined || turbineRpmValue <= 0) {
			rpmTrend = 'stable';
		} else if (simulationSpeed > 0) {
			rpmHistory = [...rpmHistory, turbineRpmValue].slice(-3);
			const delta = turbineRpmValue - (rpmHistory[0] ?? turbineRpmValue);
			rpmTrend = Math.abs(delta) >= 2 ? 'unstable' : 'stable';
		}

		const running = installed && (turbineRpmValue ?? 0) > 0;
		const minimumTorqueLight = svg.querySelector<SVGCircleElement>('#minimum-torque-light');
		minimumTorqueLight?.classList.toggle(
			'is-active',
			installed && turbineTorque !== undefined && turbineTorque > 1
		);
		const stableRpmLight = svg.querySelector<SVGCircleElement>('#stable-rpm-light');
		stableRpmLight?.classList.toggle('is-running', running && rpmTrend === 'unstable');
		stableRpmLight?.classList.toggle('is-stable', running && rpmTrend === 'stable');
		const megawatts = generatorPowerKw !== undefined && generatorPowerKw > 9999;
		const kilowattLabel = svg.querySelector<SVGTextElement>('#generator-power-kw');
		const megawattLabel = svg.querySelector<SVGTextElement>('#generator-power-mw');
		kilowattLabel?.style.setProperty('fill', megawatts ? '#cbd5e1' : '#4ade80');
		kilowattLabel?.style.setProperty('opacity', megawatts ? '0.35' : '1');
		megawattLabel?.style.setProperty('fill', megawatts ? '#4ade80' : '#cbd5e1');
		megawattLabel?.style.setProperty('opacity', megawatts ? '1' : '0.35');

		const values = {
			generator: `GEN ${generator.toString().padStart(2, '0')}`,
			power: installed ? (power ?? generatorPower ?? '----') : '----',
			rpm: installed ? (rpm ?? turbineRpm ?? '----') : '----',
			voltage: installed ? (voltage ?? generatorVoltage ?? '-----') : '-----',
			frequency: installed ? (frequency ?? generatorFrequency ?? '--.-') : '--.-',
			current: installed ? (current ?? generatorCurrent ?? '----.-') : '----.-'
		};

		for (const [field, value] of Object.entries(values)) {
			const label = svg.querySelector<SVGTextElement>(`[data-field="${field}"]`);
			if (label) setValue(label, value);
		}
	});
</script>

<div class="diagram" bind:this={diagram} aria-label={`Electric generator ${generator}`}>
	{@html rawSvg}
</div>

<style>
	.diagram {
		display: flex;
		width: 100%;
		height: 100%;
		align-items: center;
		justify-content: center;
	}

	.diagram :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		max-width: 100%;
		max-height: 100%;
	}
</style>
