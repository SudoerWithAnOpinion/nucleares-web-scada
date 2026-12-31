<script lang="ts">
	import { gameVariables } from '#lib/api/game-api-worker.ts';

	interface Props {
		reactivity?: string | number;
		controlRodTemperature?: string | number;
		efficiencyFactor?: string | number;
	}

	let { reactivity, controlRodTemperature, efficiencyFactor }: Props = $props();

	function readValue(
		values: Record<string, string>,
		explicit: string | number | undefined,
		aliases: string[],
		patterns: RegExp[]
	) {
		const raw =
			explicit ??
			aliases.map((name) => values[name]).find((value) => value !== undefined) ??
			Object.entries(values).find(([name, value]) =>
				patterns.some((pattern) => pattern.test(name) && value !== '')
			)?.[1];
		if (raw === undefined || raw === '') return undefined;

		const value = Number(raw);
		return Number.isFinite(value) ? value : undefined;
	}

	let reactivityValue = $derived.by(() => {
		const raw = reactivity ?? $gameVariables.values.CORE_STATE_CRITICALITY;
		if (raw === undefined || raw === null || raw === '') return undefined;
		const value = Number(raw);
		return Number.isFinite(value) ? 5 + value : undefined;
	});
	let temperatureValue = $derived(
		readValue(
			$gameVariables.values,
			controlRodTemperature,
			[
				'CONTROL_ROD_TEMPERATURE',
				'CONTROL_RODS_TEMPERATURE',
				'CORE_CONTROL_ROD_TEMPERATURE',
				'ROD_TEMPERATURE'
			],
			[/CONTROL.*ROD.*TEMP/i, /ROD.*TEMP/i]
		)
	);
	let efficiencyValue = $derived(
		readValue(
			$gameVariables.values,
			efficiencyFactor,
			['CORE_EFFICIENCY_FACTOR', 'EFFICIENCY_FACTOR', 'CORE_EFFICIENCY'],
			[/CORE.*EFFICIENCY/i, /EFFICIENCY.*FACTOR/i]
		)
	);

	let temperatureAngle = $derived(
		temperatureValue === undefined
			? -135
			: -135 + (Math.max(0, Math.min(795, temperatureValue)) / 795) * 270
	);
	let efficiencyPercent = $derived(
		efficiencyValue === undefined
			? undefined
			: Math.max(0, Math.min(100, efficiencyValue <= 1 ? efficiencyValue * 100 : efficiencyValue))
	);
	let efficiencyAngle = $derived(
		efficiencyPercent === undefined ? -135 : -135 + (efficiencyPercent / 100) * 270
	);
	let efficiencyLabel = $derived(
		efficiencyPercent === undefined ? '--- U' : `${efficiencyPercent.toFixed(1)} U`
	);
</script>

<div class="core-status-gauges" aria-label="Core operating status">
	<section aria-label="Reactivity">
		<h2>Reactivity</h2>
		<svg viewBox="0 0 108 76" role="img" aria-label="Reactivity gauge">
			<g transform="translate(12 4) scale(1.05)">
				<path d="M 6,42 A 36,36 0 0,1 78,42 Z" fill="#475569" stroke="#64748b" stroke-width="2" />
				<path d="M 9,42 A 33,33 0 0,1 75,42 Z" fill="#e2e8f0" />
				<path d="M 9,42 A 33,33 0 0,1 10.124,33.459 L 25.579,37.6 A 17,17 0 0,0 25,42 Z" fill="#991b1b" />
				<path d="M 10.124,33.459 A 33,33 0 0,1 18.666,18.666 L 29.979,29.979 A 17,17 0 0,0 25.579,37.6 Z" fill="#ea580c" />
				<path d="M 18.666,18.666 A 33,33 0 0,1 33.459,10.124 L 37.6,25.579 A 17,17 0 0,0 29.979,29.979 Z" fill="#eab308" />
				<path d="M 33.459,10.124 A 33,33 0 0,1 50.541,10.124 L 46.4,25.579 A 17,17 0 0,0 37.6,25.579 Z" fill="#16a34a" />
				<path d="M 50.541,10.124 A 33,33 0 0,1 65.334,18.666 L 54.021,29.979 A 17,17 0 0,0 46.4,25.579 Z" fill="#eab308" />
				<path d="M 65.334,18.666 A 33,33 0 0,1 73.876,33.459 L 58.421,37.6 A 17,17 0 0,0 54.021,29.979 Z" fill="#ea580c" />
				<path d="M 73.876,33.459 A 33,33 0 0,1 75,42 L 59,42 A 17,17 0 0,0 58.421,37.6 Z" fill="#991b1b" />
				<g stroke="#e2e8f0" stroke-width="2">
					<path d="M 10.124,33.459 L 25.579,37.6" />
					<path d="M 18.666,18.666 L 29.979,29.979" />
					<path d="M 33.459,10.124 L 37.6,25.579" />
					<path d="M 50.541,10.124 L 46.4,25.579" />
					<path d="M 65.334,18.666 L 54.021,29.979" />
					<path d="M 73.876,33.459 L 58.421,37.6" />
				</g>
				<g transform="rotate(90 42 42)">
					<polygon points="42,39.5 16,42 42,44.5" fill="#9a7428" stroke="#6d521b" stroke-width="0.8" />
					<circle cx="42" cy="42" r="5.5" fill="#9a7428" stroke="#6d521b" stroke-width="1" />
				</g>
				<rect x="3" y="42" width="78" height="24" rx="2" fill="#475569" stroke="#64748b" stroke-width="1.5" />
				<text x="42" y="59" text-anchor="middle" class="readout">
					{reactivityValue === undefined ? '--.--' : reactivityValue.toFixed(2)}
				</text>
				{#if reactivityValue === undefined}
					<path d="M 6,42 A 36,36 0 0,1 78,42 L 81,42 L 81,66 L 3,66 L 3,42 Z" class="unknown-overlay" />
				{/if}
			</g>
		</svg>
	</section>

	<section aria-label="Control Rod Temperature">
		<h2>Control Rod<br />Temperature</h2>
		<svg viewBox="0 0 150 150" role="img" aria-label="Control rod temperature gauge">
			<g transform="translate(75 76)">
				<circle r="64" fill="#080a0d" stroke="#1b1f24" stroke-width="4" />
				<circle r="54" fill="#ebe9e2" />
				<path d="M -34,34 A 48,48 0 0,1 -34,-34" fill="none" stroke="#55b832" stroke-width="7" stroke-dasharray="3 3" />
				<path d="M -34,-34 A 48,48 0 0,1 34,-34" fill="none" stroke="#d6b836" stroke-width="7" stroke-dasharray="3 3" />
				<path d="M 34,-34 A 48,48 0 0,1 34,34" fill="none" stroke="#c9362c" stroke-width="7" stroke-dasharray="3 3" />
				<text x="-28" y="31" text-anchor="middle" class="scale">0</text>
				<text x="0" y="-28" text-anchor="middle" class="scale">398</text>
				<text x="22" y="31" text-anchor="middle" class="scale">795</text>
				<g class="gauge-needle" transform={`rotate(${temperatureAngle})`}>
					<polygon points="-7,8 7,8 0,-46" fill="#9a7428" />
				</g>
				<circle r="11" fill="#9a7428" stroke="#6d521b" stroke-width="2" />
				<text x="0" y="46" text-anchor="middle" class="unit">
					{temperatureValue === undefined ? '--- °C' : `${temperatureValue.toFixed(1)} °C`}
				</text>
				{#if temperatureValue === undefined}
					<circle r="64" class="unknown-overlay" />
				{/if}
			</g>
		</svg>
	</section>

	<section aria-label="Efficiency Factor">
		<h2>Efficiency<br />Factor</h2>
		<svg viewBox="0 0 150 150" role="img" aria-label="Efficiency factor gauge">
			<g transform="translate(75 76)">
				<circle r="64" fill="#080a0d" stroke="#1b1f24" stroke-width="4" />
				<circle r="54" fill="#ebe9e2" />
				<path d="M -34,34 A 48,48 0 0,1 -38.8,-28.2" fill="none" stroke="#c9362c" stroke-width="7" stroke-dasharray="3 3" />
				<path d="M -38.8,-28.2 A 48,48 0 0,1 21.8,-42.8" fill="none" stroke="#d6b836" stroke-width="7" stroke-dasharray="3 3" />
				<path d="M 21.8,-42.8 A 48,48 0 0,1 34,34" fill="none" stroke="#55b832" stroke-width="7" stroke-dasharray="3 3" />
				<text x="-28" y="31" text-anchor="middle" class="scale">0</text>
				<text x="-34" y="-3" text-anchor="middle" class="scale">20</text>
				<text x="0" y="-28" text-anchor="middle" class="scale">50</text>
				<text x="34" y="-3" text-anchor="middle" class="scale">80</text>
				<text x="28" y="31" text-anchor="middle" class="scale">100</text>
				<g class="gauge-needle" transform={`rotate(${efficiencyAngle})`}>
					<polygon points="-7,8 7,8 0,-46" fill="#9a7428" />
				</g>
				<circle r="11" fill="#9a7428" stroke="#6d521b" stroke-width="2" />
				<text x="0" y="46" text-anchor="middle" class="unit">{efficiencyLabel}</text>
				{#if efficiencyPercent === undefined}
					<circle r="64" class="unknown-overlay" />
				{/if}
			</g>
		</svg>
	</section>
</div>

<style>
	.core-status-gauges {
		display: grid;
		width: 100%;
		height: 100%;
		grid-template-rows: repeat(3, minmax(0, 1fr));
		background: #0d1117;
		border-right: 1px solid #334155;
	}

	section {
		display: flex;
		min-height: 0;
		flex-direction: column;
		overflow: hidden;
		border-bottom: 1px solid #334155;
		background: #1e242b;
	}

	section:last-child {
		border-bottom: 0;
	}

	h2 {
		flex: 0 0 auto;
		margin: 0;
		padding: 0.25rem 0.2rem 0;
		color: #cbd5e1;
		font-size: clamp(0.6rem, 1.2vw, 0.9rem);
		font-weight: 700;
		letter-spacing: 0.08em;
		text-align: center;
		text-transform: uppercase;
	}

	svg {
		display: block;
		width: 100%;
		min-height: 0;
		flex: 1;
		overflow: visible;
		font-family: 'Chakra Petch', sans-serif;
	}

	.scale {
		fill: #1c2128;
		font-size: 11px;
		font-weight: 600;
	}

	.readout {
		fill: #f8fafc;
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 1px;
	}

	.unit {
		fill: #1c2128;
		font-size: 12px;
		font-weight: 700;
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
