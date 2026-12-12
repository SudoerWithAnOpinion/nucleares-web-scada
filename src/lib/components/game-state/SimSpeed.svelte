<script lang="ts">
	import { gameVariables } from '#lib/api/game-api-worker.ts';

	const speedVariable = 'GAME_SIM_SPEED';
	const timeVariable = 'TIME';
	const dayVariable = 'TIME_DAY';

	let gameTime = $derived($gameVariables.values[timeVariable] || '--:--');
	let gameDay = $derived($gameVariables.values[dayVariable] || '--');
	let speed = $derived.by(() => {
		const parsed = Number($gameVariables.values[speedVariable]);
		return Number.isFinite(parsed) ? parsed : null;
	});

	let chevronCount = $derived(
		speed === null || speed <= 1 ? 1 : speed <= 2 ? 2 : speed <= 4 ? 3 : 4
	);
	let label = $derived(
		speed === null
			? 'Simulation speed unavailable'
			: speed <= 0
				? 'Simulation paused'
				: `Simulation speed ${speed}x`
	);
</script>

<div
	class="flex h-4 items-center justify-center gap-1 text-[0.65rem] font-semibold uppercase tracking-wide text-neutral-300"
	title={label}
	aria-label={label}
>
	<svg
		viewBox="0 0 24 24"
		class="h-3.5 w-3.5"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		aria-hidden="true"
	>
		<rect x="3" y="5" width="18" height="16" rx="2" />
		<path d="M7 3v4m10-4v4M3 10h18" stroke-linecap="round" />
	</svg>
	<span class="tabular-nums text-neutral-100" aria-label={`In-game day ${gameDay}`}>
		{gameDay}
	</span>
	<svg
		viewBox="0 0 24 24"
		class="h-3.5 w-3.5"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		aria-hidden="true"
	>
		<circle cx="12" cy="12" r="9" />
		<path d="M12 7v5l3 2" stroke-linecap="round" stroke-linejoin="round" />
	</svg>
	<time
		class="tabular-nums text-neutral-100"
		aria-label={`In-game day ${gameDay}, time ${gameTime}`}
	>
		{gameTime}
	</time>

	{#if speed === null}
		<span class="text-neutral-500" aria-hidden="true">--</span>
	{:else if speed <= 0}
		<svg viewBox="0 0 24 16" class="h-3 w-4 text-amber-400" fill="currentColor" aria-hidden="true">
			<rect x="5" y="2" width="4" height="12" rx="1" />
			<rect x="15" y="2" width="4" height="12" rx="1" />
		</svg>
	{:else}
		<svg
			viewBox="0 0 {chevronCount * 10 + 2} 16"
			class="h-3 w-auto text-amber-400"
			fill="none"
			stroke="currentColor"
			stroke-width="2.5"
			aria-hidden="true"
		>
			{#each Array(chevronCount) as _, index}
				<path d="M{index * 10 + 2} 2l6 6-6 6" stroke-linecap="square" stroke-linejoin="miter" />
			{/each}
		</svg>
	{/if}
</div>
