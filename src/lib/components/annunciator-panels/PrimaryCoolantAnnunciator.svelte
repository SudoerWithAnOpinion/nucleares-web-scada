<script lang="ts">
	import BasePanel from './base-panel.svelte';

	interface Props {
		smartOrdering?: boolean;
	}

	let { smartOrdering = false }: Props = $props();

	const alarms = [
		...[
			'High Temp',
			'Excessive Volume',
			'Low Quantity',
			'Dry Circulation Pump 1 / A',
			'Dry Circulation Pump 2 / B',
			'Dry Circulation Pump 3 / C',
			'Damaged Circulation Pump 1 / A',
			'Damaged Circulation Pump 2 / B',
			'Damaged Circulation Pump 3 / C',
			'Critical Integrity',
			'Low Integrity',
			'Low Volume External Vessel',
			'Insecure Gate Open'
		].map((text) => ({ text, alarmColor: 'yellow' as const, alarmState: false })),
		...[
			'Critical Temperature',
			'Very High Temperature',
			'High Pressure',
			'Pump Destroyed',
			'Radiation Detected'
		].map((text) => ({ text, alarmColor: 'red' as const, alarmState: false }))
	];
	const gameOrder = [13, 14, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 16, 17, 11, 12];
	const smartOrder = [13, 3, 6, 1, 2, 14, 4, 7, 9, 10, 0, 5, 8, 15, 16, 17, 11, 12];
	let displayedAlarms = $derived(
		(smartOrdering ? smartOrder : gameOrder).map((index) => alarms[index])
	);
</script>

<BasePanel alarms={displayedAlarms} />
