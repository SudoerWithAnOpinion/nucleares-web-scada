<script lang="ts">
	import { gameVariables } from '#lib/api/game-api-worker.ts';
	import { condenserValves } from '#lib/api/valve-panel-worker.ts';

	let poolVolume = $derived($condenserValves.vessels['CORE POOL'] ?? {});
	let fillPercent = $derived.by(() => {
		const { filled, capacity } = poolVolume;
		if (filled === undefined || capacity === undefined || capacity <= 0) return undefined;
		return Math.max(0, Math.min(100, (filled / capacity) * 100));
	});
	let pumpState = $derived.by(() => {
		const raw = $gameVariables.values.CORE_POOL_PUMP?.trim().replace(/^"|"$/g, '');
		const state = Number(raw);
		return Number.isFinite(state) ? state : undefined;
	});
	let flowLabel = $derived(
		pumpState === 3 ? 'Loading' : pumpState === 1 ? 'Removing' : pumpState === 2 ? 'Off' : 'Unknown'
	);
</script>

<div
	class="core-pool-gauge"
	class:is-load={pumpState === 3}
	class:is-remove={pumpState === 1}
	role="img"
	aria-label={`Core pool: ${fillPercent === undefined ? 'unknown volume' : `${fillPercent.toFixed(1)} percent full`}, pump ${flowLabel.toLowerCase()}`}
>
	<svg viewBox="0 0 100 600" preserveAspectRatio="xMidYMid meet" role="presentation">
		<text class="title" x="50" y="13">CORE</text>
		<text class="title" x="50" y="31">POOL</text>
		<text class="status" x="50" y="47">{flowLabel}</text>
		<text class="volume" x="50" y="63">
			{fillPercent === undefined ? '---.-%' : `${fillPercent.toFixed(1).padStart(5, '0')}%`}
		</text>

		<rect class="tank-outline" x="20" y="72" width="55" height="470" />
		<rect class="tank-fill" x="22" y={72 + 466 * (1 - (fillPercent ?? 0) / 100)} width="51" height={466 * ((fillPercent ?? 0) / 100)} />
		<rect class="threshold threshold-yellow" x="79" y="72" width="5" height="211.5" />
		<rect class="threshold threshold-green" x="79" y="283.5" width="5" height="47" />
		<rect class="threshold threshold-red" x="79" y="330.5" width="5" height="211.5" />

		<g class="flow load-flow" aria-hidden="true">
			<path class="chevron chevron-1" d="M27 566 L50 551 L73 566" />
			<path class="chevron chevron-2" d="M27 579 L50 564 L73 579" />
			<path class="chevron chevron-3" d="M27 592 L50 577 L73 592" />
		</g>
		<g class="flow remove-flow" aria-hidden="true">
			<path class="chevron chevron-1" d="M27 551 L50 566 L73 551" />
			<path class="chevron chevron-2" d="M27 564 L50 579 L73 564" />
			<path class="chevron chevron-3" d="M27 577 L50 592 L73 577" />
		</g>
	</svg>
</div>

<style>
	.core-pool-gauge {
		min-width: 0;
		min-height: 0;
		height: 100%;
		overflow: hidden;
		background: #0d1117;
	}

	svg {
		display: block;
		width: 100%;
		height: 100%;
	}

	.title,
	.status,
	.volume {
		fill: #d4d2cc;
		font-size: 10px;
		font-weight: 700;
		letter-spacing: 0.6px;
		text-anchor: middle;
		vector-effect: non-scaling-stroke;
	}

	.status {
		fill: #94a3b8;
		font-size: 10px;
	}

	.title {
		font-size: 16px;
	}

	.volume {
		font-size: 16px;
		font-variant-numeric: tabular-nums;
	}

	.tank-outline {
		fill: #1e293b;
		stroke: #64748b;
		stroke-width: 2;
	}

	.tank-fill {
		fill: #38bdf8;
		opacity: 0.8;
		transition:
			y 250ms ease,
			height 250ms ease;
	}

	.threshold-red {
		fill: #ef4444;
	}

	.threshold-green {
		fill: #22c55e;
	}

	.threshold-yellow {
		fill: #facc15;
	}

	.flow {
		visibility: hidden;
		fill: none;
		stroke: #38bdf8;
		stroke-width: 4;
		stroke-linecap: square;
		stroke-linejoin: miter;
	}

	.is-load .load-flow,
	.is-remove .remove-flow {
		visibility: visible;
	}

	.is-remove .flow {
		stroke: #f59e0b;
	}

	.chevron {
		animation: flow-chevron 1.08s ease-in-out infinite;
		opacity: 0.2;
		stroke-width: 5;
	}

	.remove-flow .chevron-1 {
		animation-delay: 0s;
	}

	.remove-flow .chevron-2 {
		animation-delay: 0.18s;
	}

	.remove-flow .chevron-3 {
		animation-delay: 0.36s;
	}

	.load-flow .chevron-1 {
		animation-delay: 0.36s;
	}

	.load-flow .chevron-2 {
		animation-delay: 0.18s;
	}

	.load-flow .chevron-3 {
		animation-delay: 0s;
	}

	@keyframes flow-chevron {
		0%,
		100% {
			opacity: 0.2;
		}
		45%,
		65% {
			opacity: 1;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.chevron {
			animation: none;
			opacity: 1;
		}
	}
</style>
