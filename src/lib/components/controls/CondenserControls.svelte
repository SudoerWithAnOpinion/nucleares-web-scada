<script lang="ts">
	import { setValveOrderedOpening } from '#lib/api/game-api.ts';
	import { gameVariables } from '#lib/api/game-api-worker.ts';
	import { condenserValves } from '#lib/api/valve-panel-worker.ts';
	import AdjustmentKnob from './AdjustmentKnob.svelte';
	import CoolantFlowControl from './CoolantFlowControl.svelte';
	import Drawer from './Drawer.svelte';
	import RoundGauge from './RoundGauge.svelte';
	import VacuumPumpControl from './VacuumPumpControl.svelte';

	let retentionTankLevel = $derived.by(() => {
		const { filled, capacity } = $condenserValves.vessels['Condenser Retention Tank'] ?? {};
		if (filled === undefined || capacity === undefined || capacity <= 0) return undefined;
		return Math.max(0, Math.min(100, (filled / capacity) * 100));
	});

	const ejectorValves = [
		{
			id: 'startup',
			label: 'Startup Motive Steam Inlet Valve',
			variable: 'STEAM_EJECTOR_STARTUP_MOTIVE_VALVE'
		},
		{
			id: 'operational',
			label: 'Operational Motive Steam Inlet Valve',
			variable: 'STEAM_EJECTOR_OPERATIONAL_MOTIVE_VALVE'
		},
		{
			id: 'return',
			label: 'Condensate Return Valve',
			variable: 'STEAM_EJECTOR_CONDENSER_RETURN_VALVE'
		}
	];

	function readPercent(variable: string): number | undefined {
		const rawValue = $gameVariables.values[variable]?.trim();
		const value = Number(rawValue);
		return rawValue && Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : undefined;
	}

	let ejectorChannels = $derived(
		ejectorValves.map(({ id, label, variable }) => ({
			id,
			label,
			current: readPercent(`${variable}_ACTUAL`),
			ordered: readPercent(`${variable}_ORDERED`)
		}))
	);

	async function orderEjectorValve(id: string, opening: number) {
		const valve = ejectorValves.find((candidate) => candidate.id === id);
		if (valve) await setValveOrderedOpening(`${valve.variable}_ORDERED`, opening);
	}
</script>

<Drawer title="Condenser Controls" storageKey="nucleares.condenser-drawer-open">
	<div class="groups">
		<section class="group tall" aria-label="Cooling Circuit Coolant Flow Speed">
			<h3>Cooling Circuit Coolant Flow Speed</h3>
			<CoolantFlowControl />
		</section>

		<section class="group gauges" aria-label="Retention tank and motive steam">
			<RoundGauge title="Retention Tank Level" value={retentionTankLevel} unit="%" />
			<!-- No known API variables yet for the next two. -->
			<RoundGauge title="Motive Steam Flow Rate" />
			<RoundGauge title="Retention Tank Pressure" unit="BAR" />
		</section>

		<section class="group" aria-label="Vacuum Pump">
			<h3>Vacuum Pump</h3>
			<VacuumPumpControl />
		</section>

		<section class="group tall ejector" aria-label="Steam Jet Ejector">
			<h3>Steam Jet Ejector</h3>
			<AdjustmentKnob channels={ejectorChannels} onorder={orderEjectorValve} />
		</section>
	</div>
</Drawer>

<style>
	.groups {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr) minmax(0, 1fr);
		/* Extra height from the tall columns goes to the second row, not around the gauges. */
		grid-template-rows: auto minmax(5rem, 1fr);
		gap: 8px;
	}

	.group {
		min-width: 0;
		padding: 6px;
		border: 1px solid #334155;
		border-radius: 4px;
		background: #1e242b;
	}

	.tall {
		grid-row: span 2;
	}

	.ejector {
		grid-column: 3;
		grid-row: 1 / span 2;
	}

	.gauges {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 8px;
	}

	h3 {
		margin: 0;
		color: #cbd5e1;
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 1px;
		text-align: center;
		text-transform: uppercase;
	}
</style>
