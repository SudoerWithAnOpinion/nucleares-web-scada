<script lang="ts">
	import BasePanel from './base-panel.svelte';

	interface Props {
		smartOrdering?: boolean;
	}

	let { smartOrdering = false }: Props = $props();

	const coreAlarms = [
		...[
			'Very High Temperature',
			'High Temp',
			'No Electrical Voltage',
			'High Pressure',
			'Critical Integrity',
			'Low Integrity',
			'No Control Rod',
			'Crane In Dangerous Position',
			'Crane Dangerous Operation',
			'Flooded Core',
			'Low Coolant Flow',
			'Radiation Detected',
			'Low Output Flow',
			'Low Input Flow',
			'Steam Detected',
			'High Steam Level',
			'Open Hatch / Gates',
			'Saturation Margin Low'
		].map((text) => ({ text, alarmColor: 'yellow' as const, alarmState: false })),
		...[
			'Emergency Stop',
			'Critical Temperature'
		].map((text) => ({ text, alarmColor: 'red' as const, alarmState: false }))
	];

	const controlRodAlarms = [
		'Very High Temperature',
		'Dangerous Position',
		'Internal Motor Damaged',
		'Critical Integrity',
		'Low Integrity',
		'No Control Rods',
		'Reduced Movement Due To High Temp',
		'Misaligned Control Rods',
		'SCRAM Required'
	].map((text) => ({ text, alarmColor: 'yellow' as const, alarmState: false }));

	const coreGameOrder = [18, 19, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
	const coreSmartOrder = [19, 18, 4, 10, 7, 0, 2, 5, 13, 8, 1, 3, 6, 12, 16, 15, 14, 9, 17, 11];
	const controlRodGameOrder = [0, 1, 2, 3, 4, 5, 6, 7, 8];
	const controlRodSmartOrder = [0, 5, 1, 3, 8, 6, 7, 2, 4];

	let displayedCoreAlarms = $derived(
		(smartOrdering ? coreSmartOrder : coreGameOrder).map((index) => coreAlarms[index])
	);
	let displayedControlRodAlarms = $derived(
		(smartOrdering ? controlRodSmartOrder : controlRodGameOrder).map(
			(index) => controlRodAlarms[index]
		)
	);
</script>

<div class="panels">
	<section aria-label="Core alarms">
		<BasePanel alarms={displayedCoreAlarms} />
	</section>
	<section aria-label="Control rod alarms">
		<BasePanel alarms={displayedControlRodAlarms} />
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
