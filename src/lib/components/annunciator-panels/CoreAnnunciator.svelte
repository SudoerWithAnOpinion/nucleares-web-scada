<script lang="ts">
	import BasePanel from './base-panel.svelte';
	import { gameVariables } from '#lib/api/game-api-worker.ts';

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
			'Saturation Margin Low',
			'Emergency Stop',
			'Critical Temperature'
		].map((text) => ({ text, alarmColor: 'yellow' as const, alarmState: false })),
	];

	const controlRodAlarms = [
		...[
			'Very High Temperature',
			'Dangerous Position',
			'Internal Motor Damaged',
			'Critical Integrity',
			'Low Integrity',
			'No Control Rods',
			'Reduced Movement Due To High Temp',
			'Misaligned Control Rods'
		].map((text) => ({ text, alarmColor: 'yellow' as const, alarmState: false })),
		{ text: 'SCRAM Required', alarmColor: 'red' as const, alarmState: false }
	];

	const coreGameOrder = [18, 19, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
	const coreSmartOrder = [19, 18, 4, 10, 7, 0, 2, 5, 13, 8, 1, 3, 6, 12, 16, 15, 14, 9, 17, 11];
	const controlRodGameOrder = [0, 1, 2, 3, 4, 5, 6, 7, 8];
	const controlRodSmartOrder = [0, 5, 1, 3, 8, 6, 7, 2, 4];

	const normalizeAlarm = (value: string) =>
		value.toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
	const activeAlarms = $derived.by(() => {
		const raw = $gameVariables.values.ALARMS_ACTIVE;
		if (!raw?.trim()) return [];

		try {
			const parsed: unknown = JSON.parse(raw);
			if (Array.isArray(parsed)) return parsed.map(String).map(normalizeAlarm);
		} catch {
			// The game also returns alarms as a comma-delimited string.
		}

		return raw.split(',').map(normalizeAlarm);
	});
	const alarmActive = (panel: 'CORE' | 'CONTROL RODS', aliases: string[]) =>
		activeAlarms.some((alarm) => {
			const section = alarm.split(' ').join(' ');
			const belongsToPanel =
				panel === 'CONTROL RODS'
					? section.includes('CONTROL ROD')
					: section.startsWith('CORE ') ||
						section.startsWith('REACTOR CORE ');
			return belongsToPanel && aliases.some((alias) => alarm.endsWith(normalizeAlarm(alias)));
		});
	const displayedCoreValues = $derived(
		coreAlarms.map((alarm) => ({
			...alarm,
			alarmState: alarmActive(
				'CORE',
				alarm.text === 'High Temp' ? ['High Temperature', 'High Temp'] : [alarm.text]
			)
		}))
	);
	const displayedControlRodValues = $derived(
		controlRodAlarms.map((alarm) => ({
			...alarm,
			alarmState: alarmActive('CONTROL RODS', [alarm.text])
		}))
	);

	let displayedCoreAlarms = $derived(
		(smartOrdering ? coreSmartOrder : coreGameOrder).map(
			(index) => displayedCoreValues[index]
		)
	);
	let displayedControlRodAlarms = $derived(
		(smartOrdering ? controlRodSmartOrder : controlRodGameOrder).map(
			(index) => displayedControlRodValues[index]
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
