<script lang="ts">
	import { parseGameBoolean, setGameSwitch, setPumpOrderedSpeed } from '#lib/api/game-api.ts';
	import { gameVariables } from '#lib/api/game-api-worker.ts';
	import AdjustmentKnob from './AdjustmentKnob.svelte';
	import Switch from './switch.svelte';

	// Unconfirmed names: verify against the running game.
	const VARIABLES = {
		speed: 'CONDENSER_CIRCULATION_PUMP_SPEED',
		orderedSpeed: 'CONDENSER_CIRCULATION_PUMP_ORDERED_SPEED',
		active: 'CONDENSER_CIRCULATION_PUMP_ACTIVE',
		startStop: 'CONDENSER_CIRCULATION_PUMP_SWITCH'
	};

	const SPEEDS = [
		{ label: 'Slow', value: 25 },
		{ label: 'Medium', value: 50 },
		{ label: 'Fast', value: 100 }
	];

	function readPercent(variable: string): number | undefined {
		const rawValue = $gameVariables.values[variable]?.trim();
		const value = Number(rawValue);
		return rawValue && Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : undefined;
	}

	let channels = $derived([
		{
			id: 'coolant',
			label: 'Coolant flow speed',
			current: readPercent(VARIABLES.speed),
			ordered: readPercent(VARIABLES.orderedSpeed)
		}
	]);

	let running = $derived.by(() => {
		const rawValue = $gameVariables.values[VARIABLES.active];
		if (rawValue === undefined) return false;
		try {
			return parseGameBoolean(rawValue);
		} catch {
			return false;
		}
	});

	let error = $state('');

	// No known API variable for wear yet, so the lamp stays dark.
	const speedReduced = false;

	async function operateSwitch(enabled: boolean) {
		error = '';
		try {
			await setGameSwitch(VARIABLES.startStop, enabled);
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Pump switch request failed.';
		}
	}
</script>

<AdjustmentKnob
	large
	{channels}
	onorder={(_, speed) => setPumpOrderedSpeed(VARIABLES.orderedSpeed, speed)}
>
	{#snippet currentAside()}
		<div class="wear">
			<span
				class="lamp"
				class:is-lit={speedReduced}
				role="img"
				aria-label={speedReduced ? 'Active' : 'Inactive'}
			></span>
			<span>Speed Reduced Due to Wear</span>
		</div>
	{/snippet}
	{#snippet footer(order)}
		<div class="bottom-row">
			<Switch
				color="red"
				label="Coolant pump start/stop"
				onLabel="START"
				offLabel="STOP"
				bind:checked={() => running, operateSwitch}
			/>
			{#each SPEEDS as speed (speed.value)}
				<button type="button" onclick={() => order('coolant', speed.value)}>
					{speed.label}
				</button>
			{/each}
		</div>
	{/snippet}
</AdjustmentKnob>

{#if error}
	<p role="alert">{error}</p>
{/if}

<style>
	.wear {
		display: flex;
		align-items: center;
		gap: 6px;
		max-width: 110px;
		color: #94a3b8;
		font-size: 10px;
		font-weight: 600;
		line-height: 1.2;
	}

	.lamp {
		flex-shrink: 0;
		width: 12px;
		height: 12px;
		border: 1.5px solid #475569;
		border-radius: 50%;
		background: #6b7280;
	}

	.lamp.is-lit {
		border-color: #f8fafc;
		background: #f59e0b;
		box-shadow: 0 0 6px #f59e0b;
	}

	.bottom-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 10px;
		margin-top: 12px;
	}

	button {
		min-width: 74px;
		padding: 14px 8px;
		border: 2px solid #9ca3af;
		border-radius: 4px;
		background: #6b7280;
		color: #f9fafb;
		font: inherit;
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 1px;
		text-transform: uppercase;
		cursor: pointer;
	}

	button:active {
		filter: brightness(0.8);
	}

	p {
		margin: 4px 0 0;
		color: #f87171;
		font-size: 12px;
		text-align: center;
	}
</style>
