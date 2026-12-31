<script lang="ts">
	import { gameVariables } from '#lib/api/game-api-worker.ts';

	interface Props {
		label: string;
		activityVariable: string;
		buildupVariable: string;
	}

	let { label, activityVariable, buildupVariable }: Props = $props();

	function readValue(variable: string) {
		const raw = $gameVariables.values[variable];
		if (raw === undefined || raw === null || raw.trim() === '') return undefined;
		const numeric = Number(raw);
		return Number.isFinite(numeric) ? Math.max(0, numeric) : undefined;
	}

	const gauges = [{ label: 'Activity Rate' }, { label: 'Buildup' }] as const;
	let gaugeValues = $derived([
		readValue(activityVariable),
		readValue(buildupVariable)
	]);

	const needleAngle = (value: number | undefined) =>
		value === undefined ? 0 : Math.max(0, Math.min(180, (value / 100) * 180));
</script>

<div class="isotope-component" aria-label={`${label} status`}>
	<h2>{label}</h2>
	<div class="gauge-list">
		{#each gauges as gauge, index}
			<section aria-label={gauge.label}>
				<h3>{gauge.label}</h3>
				<svg viewBox="0 0 84 70" preserveAspectRatio="xMidYMid meet" role="img" aria-label={`${label} ${gauge.label} gauge`}>
					<g>
						<path d="M 6,42 A 36,36 0 0,1 78,42 Z" fill="#475569" stroke="#64748b" stroke-width="2" />
						<path d="M 9,42 A 33,33 0 0,1 75,42 Z" fill="#e2e8f0" />
						<path d="M 9,42 A 33,33 0 0,1 10.124,33.459 L 25.579,37.6 A 17,17 0 0,0 25,42 Z" fill="#16a34a" />
						<path d="M 10.124,33.459 A 33,33 0 0,1 18.666,18.666 L 29.979,29.979 A 17,17 0 0,0 25.579,37.6 Z" fill="#16a34a" />
						<path d="M 18.666,18.666 A 33,33 0 0,1 33.459,10.124 L 37.6,25.579 A 17,17 0 0,0 29.979,29.979 Z" fill="#16a34a" />
						<path d="M 33.459,10.124 A 33,33 0 0,1 50.541,10.124 L 46.4,25.579 A 17,17 0 0,0 37.6,25.579 Z" fill="#16a34a" />
						<path d="M 50.541,10.124 A 33,33 0 0,1 65.334,18.666 L 54.021,29.979 A 17,17 0 0,0 46.4,25.579 Z" fill="#eab308" />
						<path d="M 65.334,18.666 A 33,33 0 0,1 73.876,33.459 L 58.421,37.6 A 17,17 0 0,0 54.021,29.979 Z" fill="#eab308" />
						<path d="M 73.876,33.459 A 33,33 0 0,1 75,42 L 59,42 A 17,17 0 0,0 58.421,37.6 Z" fill="#991b1b" />
						<g stroke="#e2e8f0" stroke-width="2">
							<path d="M 10.124,33.459 L 25.579,37.6" />
							<path d="M 18.666,18.666 L 29.979,29.979" />
							<path d="M 33.459,10.124 L 37.6,25.579" />
							<path d="M 50.541,10.124 L 46.4,25.579" />
							<path d="M 65.334,18.666 L 54.021,29.979" />
							<path d="M 73.876,33.459 L 58.421,37.6" />
						</g>
						<g
							class="gauge-needle"
							transform={`rotate(${needleAngle(gaugeValues[index])} 42 42)`}
							opacity={gaugeValues[index] === undefined ? 0 : 1}
						>
							<polygon points="42,39.5 16,42 42,44.5" fill="#9a7428" stroke="#6d521b" stroke-width="0.8" />
							<circle cx="42" cy="42" r="5.5" fill="#9a7428" stroke="#6d521b" stroke-width="1" />
						</g>
						<rect x="3" y="42" width="78" height="24" rx="2" fill="#475569" stroke="#64748b" stroke-width="1.5" />
						<text x="42" y="59" text-anchor="middle" class="readout">
							{gaugeValues[index] === undefined
								? gauge.label === 'Buildup'
									? '--.--%'
									: '--.--'
								: `${gaugeValues[index]?.toFixed(2)}${gauge.label === 'Buildup' ? '%' : ''}`}
						</text>
						{#if gaugeValues[index] === undefined}
							<path d="M 6,42 A 36,36 0 0,1 78,42 L 81,42 L 81,66 L 3,66 L 3,42 Z" class="unknown-overlay" />
						{/if}
					</g>
				</svg>
			</section>
		{/each}
	</div>
</div>

<style>
	.isotope-component {
		display: grid;
		min-height: 0;
		grid-template-rows: auto minmax(0, 1fr);
		overflow: hidden;
		padding: 0;
		border-bottom: 1px solid #334155;
		background: #1e242b;
	}

	.isotope-component:last-child {
		border-bottom: 0;
	}

	.gauge-list {
		display: grid;
		min-height: 0;
		grid-template-rows: repeat(2, minmax(0, 1fr));
	}

	section {
		display: flex;
		min-height: 0;
		flex-direction: column;
		overflow: hidden;
		justify-content: center;
	}

	h2 {
		flex: 0 0 auto;
		margin: 0;
		padding: 0.35rem 0.25rem 0.1rem;
		color: #cbd5e1;
		font-size: clamp(0.6rem, 1.2vw, 0.9rem);
		font-weight: 700;
		letter-spacing: 0.08em;
		text-align: center;
		text-transform: uppercase;
	}

	h3 {
		margin: 0;
		padding: 0;
		color: #94a3b8;
		font-size: 0.55rem;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-align: center;
		text-transform: uppercase;
	}

	svg {
		display: block;
		width: 100%;
		min-height: 0;
		flex: 1;
		font-family: 'Chakra Petch', sans-serif;
	}

	.readout {
		fill: #f8fafc;
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 1px;
	}

	.unknown-overlay {
		fill: #64748b;
		opacity: 0.75;
	}

	.gauge-needle {
		transition: transform 650ms ease-out;
		transform-origin: 0 0;
	}

	@media (prefers-reduced-motion: reduce) {
		.gauge-needle {
			transition: none;
		}
	}
</style>
