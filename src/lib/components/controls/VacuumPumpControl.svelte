<script lang="ts">
	import { operateCondenserVacuumPump, parseGameBoolean } from '#lib/api/game-api.ts';
	import { gameVariables } from '#lib/api/game-api-worker.ts';
	import Knob from './knob.svelte';

	let active = $derived.by(() => {
		const rawValue = $gameVariables.values.CONDENSER_VACUUM_PUMP_ACTIVE;
		if (rawValue === undefined) return undefined;
		try {
			return parseGameBoolean(rawValue);
		} catch {
			return undefined;
		}
	});
	let mode = $derived($gameVariables.values.CONDENSER_VACUUM_PUMP_MODE?.trim().toUpperCase());

	let error = $state('');

	async function operate(control: Parameters<typeof operateCondenserVacuumPump>[0]) {
		error = '';
		try {
			await operateCondenserVacuumPump(control);
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Vacuum pump operation failed.';
		}
	}
</script>

<div class="vacuum-pump">
	<div class="buttons">
		<button type="button" class="on" onclick={() => operate({ type: 'power', value: 'START' })}>
			ON
		</button>
		<span
			class="lamp"
			class:is-lit={active}
			role="img"
			aria-label={active === undefined
				? 'Pump state unknown'
				: active
					? 'Pump running'
					: 'Pump stopped'}
		></span>
		<button type="button" class="off" onclick={() => operate({ type: 'power', value: 'STOP' })}>
			OFF
		</button>
	</div>

	<div class="mode">
		<Knob
			steps={2}
			labels={['OPERATIONAL MODE', 'STARTUP MODE']}
			offsets={[42, 0]}
			handleColor="red"
			lamp={mode === 'STARTUP' || mode === 'OPERACIONAL' ? 'complete' : undefined}
			bind:value={
				() => (mode === 'OPERACIONAL' ? 0 : 1),
				(position) => operate({ type: 'mode', value: position === 1 ? 'STARTUP' : 'OPERATIONAL' })
			}
		/>
	</div>
</div>

{#if error}
	<p role="alert">{error}</p>
{/if}

<style>
	.vacuum-pump {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 3fr);
		align-items: center;
		gap: 8px;
	}

	.buttons {
		display: grid;
		grid-template-columns: auto auto;
		align-items: center;
		justify-content: center;
		gap: 8px;
	}

	button {
		width: 52px;
		height: 52px;
		padding: 0;
		border: 3px solid;
		border-radius: 50%;
		font: inherit;
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 1px;
		cursor: pointer;
	}

	button:active {
		filter: brightness(0.8);
	}

	.on {
		border-color: #86efac;
		background: #16a34a;
		color: #f0fdf4;
	}

	.off {
		grid-column: 1;
		border-color: #fca5a5;
		background: #b91c1c;
		color: #fef2f2;
	}

	.lamp {
		width: 28px;
		height: 28px;
		border: 3px solid #475569;
		border-radius: 50%;
		background: #6b7280;
	}

	.lamp.is-lit {
		border-color: #f8fafc;
		background: #22c55e;
		box-shadow: 0 0 6px #22c55e;
	}

	.mode {
		display: flex;
		min-width: 0;
		justify-content: center;
	}

	p {
		margin: 4px 0 0;
		color: #f87171;
		font-size: 12px;
		text-align: center;
	}
</style>
