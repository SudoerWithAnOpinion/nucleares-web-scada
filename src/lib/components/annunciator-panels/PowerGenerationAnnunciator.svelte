<script lang="ts">
	import BasePanel from './base-panel.svelte';

	interface Props {
		smartOrdering?: boolean;
	}

	let { smartOrdering = false }: Props = $props();

	const alarms = [
		...['T01', 'T02', 'T03'].map((turbine) => ({
			text: `High Temperature ${turbine}`,
			alarmColor: 'yellow' as const,
			alarmState: false
		})),
		...[
			'No Resistor Bank',
			'Overloaded Resistor Bank'
		].map((text) => ({ text, alarmColor: 'yellow' as const, alarmState: false })),
		...['01', '02', '03'].map((turbine) => ({
			text: `Turbine ${turbine} Destroyed`,
			alarmColor: 'red' as const,
			alarmState: false
		})),
		...['Disconnected Electrical Grid', 'Overloaded Power Transformers'].map((text) => ({
			text,
			alarmColor: 'yellow' as const,
			alarmState: false
		})),
		...['1', '2', '3'].map((turbine) => ({
			text: `Low Integrity Turbine ${turbine}`,
			alarmColor: 'yellow' as const,
			alarmState: false
		})),
		{ text: 'Turbine Overload', alarmColor: 'yellow' as const, alarmState: false },
		{ text: 'Critical Integrity Turbine 1', alarmColor: 'red' as const, alarmState: false },
		...['01', '02', '03'].map((turbine) => ({
			text: `Turbine ${turbine} Offline`,
			alarmColor: 'red' as const,
			alarmState: false
		})),
		{ text: 'Critical Integrity Turbine 2', alarmColor: 'red' as const, alarmState: false },
		{ text: 'Critical Integrity Turbine 3', alarmColor: 'red' as const, alarmState: false }
	];

	const gameOrder = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
	const smartOrder = [
		5, 6, 7, 3, 4,
		14, 18, 19, 8, 9,
		10, 11, 12, 13, 0,
		15, 16, 17, 1, 2
	];
	let displayedTurbineAlarms = $derived(
		(smartOrdering ? smartOrder : gameOrder).map((index) => alarms[index])
	);

	const generatorAlarms = [
		...['1', '2', '3'].map((generator) => ({
			text: `Low Integrity Generator ${generator}`,
			alarmColor: 'yellow' as const,
			alarmState: false
		})),
		...['1', '2', '3'].map((generator) => ({
			text: `Critical Integrity Generator ${generator}`,
			alarmColor: 'red' as const,
			alarmState: false
		})),
		...['1', '2', '3'].map((generator) => ({
			text: `Low Int. Generator ${generator}`,
			alarmColor: 'yellow' as const,
			alarmState: false
		})),
		...['1', '2', '3'].map((turbine) => ({
			text: `Low Int. Turbine ${turbine}`,
			alarmColor: 'yellow' as const,
			alarmState: false
		})),
		...['01', '02', '03'].map((generator) => ({
			text: `Generator ${generator} Destroyed`,
			alarmColor: 'red' as const,
			alarmState: false
		})),
		...['01', '02', '03'].map((generator) => ({
			text: `Generator ${generator} Offline`,
			alarmColor: 'red' as const,
			alarmState: false
		})),
		{ text: 'Radiation Detected', alarmColor: 'red' as const, alarmState: false },
		{ text: 'Resistor Bank Overheated', alarmColor: 'yellow' as const, alarmState: false }
	];

	const generatorGameOrder = Array.from({ length: 20 }, (_, index) => index);
	const generatorSmartOrder = [
		12, 13, 14, 18, 19,
		3, 4, 5, 6, 7,
		0, 1, 2, 8, 9,
		15, 16, 17, 10, 11
	];
	let displayedGeneratorAlarms = $derived(
		(smartOrdering ? generatorSmartOrder : generatorGameOrder).map(
			(index) => generatorAlarms[index]
		)
	);
</script>

<div class="panels">
	<section aria-label="Turbine alarms">
		<BasePanel alarms={displayedTurbineAlarms} />
	</section>
	<section aria-label="Generator alarms">
		<BasePanel alarms={displayedGeneratorAlarms} />
	</section>
</div>

<style>
	.panels {
		display: grid;
		min-width: 56rem;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1rem;
	}
</style>
