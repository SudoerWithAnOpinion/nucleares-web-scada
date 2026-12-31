<script lang="ts">
	import { gameVariables } from '#lib/api/game-api-worker.ts';

	interface Props {
		name: string;
		variablePrefix: string; // e.g. COOLANT_SEC_CIRCULATION_PUMP_0
	}

	let { name, variablePrefix }: Props = $props();

	function readNumber(suffix: string): number | undefined {
		const rawValue = $gameVariables.values[`${variablePrefix}_${suffix}`]?.trim();
		const value = Number(rawValue);
		return rawValue && Number.isFinite(value) ? value : undefined;
	}

	let speed = $derived(readNumber('SPEED'));
	let orderedSpeed = $derived(readNumber('ORDERED_SPEED'));
	let running = $derived(speed !== undefined && speed > 0);
	let atSpeed = $derived(
		running && orderedSpeed !== undefined && Math.abs(speed! - orderedSpeed) < 1
	);

	// DRY_STATUS matches the other pumps; OVERLOAD_STATUS and STATUS 3 are unconfirmed.
	let warnings = $derived([
		{ label: 'DRY', active: [1, 2].includes(readNumber('DRY_STATUS') ?? 0) },
		{ label: 'OVERLOAD', active: [1, 2].includes(readNumber('OVERLOAD_STATUS') ?? 0) },
		{ label: 'MAINTENANCE', active: readNumber('STATUS') === 3 }
	]);
</script>

<div class="pump-status" role="group" aria-label="{name} status">
	<div
		class="lamp name"
		class:is-green={atSpeed}
		class:is-yellow={running && !atSpeed}
		aria-label="{name}: {atSpeed ? 'at ordered speed' : running ? 'changing speed' : 'off'}"
		role="status"
	>
		{name}
	</div>
	{#each warnings as warning (warning.label)}
		<div
			class="lamp"
			class:is-yellow={warning.active}
			role="status"
			aria-label="{warning.label}: {warning.active ? 'active' : 'inactive'}"
		>
			{warning.label}
		</div>
	{/each}
</div>

<style>
	.pump-status {
		display: flex;
		width: 130px;
		flex-shrink: 0;
		flex-direction: column;
		gap: 4px;
	}

	.lamp {
		display: flex;
		min-height: 30px;
		align-items: center;
		justify-content: center;
		padding: 4px;
		border: 2px solid #475569;
		border-radius: 3px;
		background: #6b7280;
		color: #f1f5f9;
		font-size: 12px;
		font-weight: 700;
		letter-spacing: 1px;
		text-align: center;
		text-transform: uppercase;
	}

	.name {
		min-height: 70px;
		font-size: 15px;
	}

	.is-green {
		border-color: #86efac;
		background: #22c55e;
		color: #052e16;
	}

	.is-yellow {
		border-color: #fef08a;
		background: #facc15;
		color: #422006;
	}
</style>
