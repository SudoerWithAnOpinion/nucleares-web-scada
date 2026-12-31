<script lang="ts">
	import { gameVariables } from '#lib/api/game-api-worker.ts';

	function readValue(patterns: RegExp[]) {
		const entry = Object.entries($gameVariables.values).find(([name]) =>
			patterns.some((pattern) => pattern.test(name))
		);
		const numeric = Number(entry?.[1]);
		return entry && Number.isFinite(numeric) ? numeric : undefined;
	}

	let pressure = $derived(readValue([/^CORE_PRESSURE$/i]));
	let internalTemperature = $derived(
		readValue([/CORE.*INTERNAL.*TEMP/i, /VESSEL.*TEMP/i, /CORE.*TEMP/i])
	);
	let inletTemperature = $derived(readValue([/CORE.*INLET.*TEMP/i, /NUCLEO.*ENTRADA.*TEMP/i]));
	let outputTemperature = $derived(
		readValue([/CORE.*OUT(?:PUT|LET).*TEMP/i, /NUCLEO.*SALIDA.*TEMP/i])
	);
	let structuralIntegrity = $derived(readValue([/CORE.*STRUCT.*INTEGR/i, /VESSEL.*INTEGR/i]));
	let coreIntegrity = $derived(
		readValue([/^CORE_INTEGRITY$/i, /CORE.*FUEL.*INTEGR/i, /FUEL.*INTEGR/i])
	);

	const circularAngle = (value: number | undefined, max: number) =>
		value === undefined ? -135 : -135 + (Math.max(0, Math.min(max, value)) / max) * 270;
	const halfAngle = (value: number | undefined) =>
		value === undefined ? 0 : (Math.max(0, Math.min(100, value)) / 100) * 180;
</script>

<div class="vessel-status" aria-label="Reactor vessel status">
	<section class="gauge-cell">
		<h2>Vessel<br />Pressure</h2>
		<svg viewBox="48 8 144 144" role="img" aria-label="Vessel pressure gauge">
			<g transform="translate(120 80)">
				<circle r="64" fill="#64748b" />
				<circle r="54" fill="#ebe9e2" />
				<path d="M -34,34 A 48,48 0 0,1 -47.4,-7.5" fill="none" stroke="#c9362c" stroke-width="7" stroke-dasharray="3 3" />
				<path d="M -47.4,-7.5 A 48,48 0 0,1 -21.8,-42.8" fill="none" stroke="#d6b836" stroke-width="7" stroke-dasharray="3 3" />
				<path d="M -21.8,-42.8 A 48,48 0 0,1 21.8,-42.8" fill="none" stroke="#55b832" stroke-width="7" stroke-dasharray="3 3" />
				<path d="M 21.8,-42.8 A 48,48 0 0,1 47.4,-7.5" fill="none" stroke="#d6b836" stroke-width="7" stroke-dasharray="3 3" />
				<path d="M 47.4,-7.5 A 48,48 0 0,1 34,34" fill="none" stroke="#c9362c" stroke-width="7" stroke-dasharray="3 3" />
				<g class="gauge-needle" transform={`rotate(${circularAngle(pressure, 320)})`}>
					<polygon points="-7,8 7,8 0,-46" fill="#9a7428" />
				</g>
				<circle r="11" fill="#9a7428" stroke="#6d521b" stroke-width="2" />
				<text x="0" y="47" text-anchor="middle" class="dial-unit">BAR</text>
				<text x="-28" y="31" text-anchor="middle" class="scale">1</text>
				<text x="-34" y="-3" text-anchor="middle" class="scale">64</text>
				<text x="0" y="-28" text-anchor="middle" class="scale">150</text>
				<text x="34" y="-3" text-anchor="middle" class="scale">256</text>
				<text x="23" y="31" text-anchor="middle" class="scale">320</text>
				{#if pressure === undefined}
					<circle r="64" class="unknown-overlay" />
				{/if}
			</g>
		</svg>
		<div class="inline-readout">
			<strong>{pressure === undefined ? '----' : pressure.toFixed(1)}</strong>
			<small>BAR</small>
		</div>
	</section>

	<section class="gauge-cell">
		<h2>Internal<br />Temperature</h2>
		<svg viewBox="48 8 144 144" role="img" aria-label="Internal temperature gauge">
			<g transform="translate(120 80)">
				<circle r="64" fill="#64748b" />
				<circle r="54" fill="#ebe9e2" />
				<path d="M -34,34 A 48,48 0 0,1 -47.4,-7.5" fill="none" stroke="#c9362c" stroke-width="7" stroke-dasharray="3 3" />
				<path d="M -47.4,-7.5 A 48,48 0 0,1 -21.8,-42.8" fill="none" stroke="#d6b836" stroke-width="7" stroke-dasharray="3 3" />
				<path d="M -21.8,-42.8 A 48,48 0 0,1 21.8,-42.8" fill="none" stroke="#55b832" stroke-width="7" stroke-dasharray="3 3" />
				<path d="M 21.8,-42.8 A 48,48 0 0,1 47.4,-7.5" fill="none" stroke="#d6b836" stroke-width="7" stroke-dasharray="3 3" />
				<path d="M 47.4,-7.5 A 48,48 0 0,1 34,34" fill="none" stroke="#c9362c" stroke-width="7" stroke-dasharray="3 3" />
				<g class="gauge-needle" transform={`rotate(${circularAngle(internalTemperature, 700)})`}>
					<polygon points="-7,8 7,8 0,-46" fill="#9a7428" />
				</g>
				<circle r="11" fill="#9a7428" stroke="#6d521b" stroke-width="2" />
				<text x="0" y="47" text-anchor="middle" class="dial-unit">°C</text>
				<text x="-28" y="31" text-anchor="middle" class="scale">0</text>
				<text x="-34" y="-3" text-anchor="middle" class="scale">140</text>
				<text x="0" y="-28" text-anchor="middle" class="scale">350</text>
				<text x="34" y="-3" text-anchor="middle" class="scale">560</text>
				<text x="23" y="31" text-anchor="middle" class="scale">700</text>
				{#if internalTemperature === undefined}
					<circle r="64" class="unknown-overlay" />
				{/if}
			</g>
		</svg>
		<div class="inline-readout">
			<strong>{internalTemperature === undefined ? '----' : internalTemperature.toFixed(1)}</strong>
			<small>°C</small>
		</div>
	</section>

	<section class="temperature-cell">
		<div class="pair-readouts">
			<div class="labeled-readout">
				<span>INLET</span>
				<span class="sub-label">[L/M]</span>
				<div class="digital-readout">
					<strong>{inletTemperature === undefined ? '---' : inletTemperature.toFixed(1)}</strong>
					<small>°C</small>
				</div>
			</div>
			<div class="labeled-readout">
				<span>OUTPUT</span>
				<span class="sub-label">[L/M]</span>
				<div class="digital-readout">
					<strong>{outputTemperature === undefined ? '---' : outputTemperature.toFixed(1)}</strong>
					<small>°C</small>
				</div>
			</div>
		</div>
	</section>

	<section class="integrity-cell">
		<h2>Integrity</h2>
		<div class="integrity-pair">
			{#each [{ label: 'Vessel', value: structuralIntegrity }, { label: 'Core', value: coreIntegrity }] as integrity}
				<div class="integrity-gauge">
					<svg viewBox="0 0 84 70" role="img" aria-label={`${integrity.label} integrity gauge`}>
						<path d="M 6,42 A 36,36 0 0,1 78,42 Z" fill="#475569" stroke="#64748b" stroke-width="2" />
						<path d="M 9,42 A 33,33 0 0,1 75,42 Z" fill="#e2e8f0" />
						<path d="M 9,42 A 33,33 0 0,1 10.124,33.459 L 25.579,37.6 A 17,17 0 0,0 25,42 Z" fill="#991b1b" />
						<path d="M 10.124,33.459 A 33,33 0 0,1 18.666,18.666 L 29.979,29.979 A 17,17 0 0,0 25.579,37.6 Z" fill="#ea580c" />
						<path d="M 18.666,18.666 A 33,33 0 0,1 33.459,10.124 L 37.6,25.579 A 17,17 0 0,0 29.979,29.979 Z" fill="#ea580c" />
						<path d="M 33.459,10.124 A 33,33 0 0,1 50.541,10.124 L 46.4,25.579 A 17,17 0 0,0 37.6,25.579 Z" fill="#eab308" />
						<path d="M 50.541,10.124 A 33,33 0 0,1 65.334,18.666 L 54.021,29.979 A 17,17 0 0,0 46.4,25.579 Z" fill="#eab308" />
						<path d="M 65.334,18.666 A 33,33 0 0,1 73.876,33.459 L 58.421,37.6 A 17,17 0 0,0 54.021,29.979 Z" fill="#22c55e" />
						<path d="M 73.876,33.459 A 33,33 0 0,1 75,42 L 59,42 A 17,17 0 0,0 58.421,37.6 Z" fill="#15803d" />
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
							transform={`rotate(${halfAngle(integrity.value)} 42 42)`}
						>
							<polygon points="42,39.5 16,42 42,44.5" fill="#9a7428" stroke="#6d521b" stroke-width="0.8" />
							<circle cx="42" cy="42" r="5.5" fill="#9a7428" stroke="#6d521b" stroke-width="1" />
						</g>
						<rect x="3" y="42" width="78" height="24" rx="2" fill="#475569" stroke="#64748b" stroke-width="1.5" />
						<text x="42" y="59" text-anchor="middle" class="integrity-value">
							{integrity.value === undefined ? '--- %' : `${integrity.value.toFixed(0)} %`}
						</text>
						{#if integrity.value === undefined}
							<path d="M 6,42 A 36,36 0 0,1 78,42 L 81,42 L 81,66 L 3,66 L 3,42 Z" class="unknown-overlay" />
						{/if}
					</svg>
					<span>{integrity.label}</span>
				</div>
			{/each}
		</div>
	</section>
</div>

<style>
	.vessel-status {
		display: grid;
		width: 100%;
		height: 100%;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		grid-template-rows: repeat(2, minmax(0, 1fr));
		background: #0d1117;
		border-right: 1px solid #334155;
	}

	section {
		min-height: 0;
		overflow: hidden;
		border-right: 1px solid #334155;
		border-bottom: 1px solid #334155;
		background: #1e242b;
	}

	.gauge-cell,
	.temperature-cell,
	.integrity-cell {
		display: flex;
		flex-direction: column;
	}

	h2 {
		flex: 0 0 auto;
		margin: 0;
		padding: 0.2rem 0.15rem 0;
		color: #cbd5e1;
		font-size: clamp(0.5rem, 0.8vw, 0.72rem);
		line-height: 1.05;
		font-weight: 700;
		letter-spacing: 0.05em;
		text-align: center;
		text-transform: uppercase;
	}

	.gauge-cell svg {
		width: 100%;
		min-height: 0;
		flex: 1;
		font-family: 'Chakra Petch', sans-serif;
	}

	.inline-readout {
		display: flex;
		min-height: 1.4rem;
		align-items: baseline;
		justify-content: center;
		gap: 0.3rem;
		padding: 0 0.15rem;
		background: #0f172a;
		font-family: 'Chakra Petch', sans-serif;
	}

	.inline-readout strong,
	.digital-readout strong {
		color: #facc15;
		font-size: clamp(0.8rem, 1.2vw, 1.25rem);
		font-weight: 400;
		letter-spacing: 0.08em;
	}

	.inline-readout small {
		color: #64748b;
		font-size: 0.55rem;
		font-weight: 700;
	}

	.digital-readout {
		box-sizing: border-box;
		display: flex;
		width: 7.25rem;
		max-width: 100%;
		height: 2.5rem;
		min-height: 2.5rem;
		align-items: center;
		justify-content: flex-end;
		gap: 0.3rem;
		padding: 0.3rem 0.45rem;
		border: 2px solid #334155;
		background: #0f172a;
		font-family: 'Chakra Petch', sans-serif;
	}

	.digital-readout small {
		color: #64748b;
		font-size: 0.6rem;
		font-weight: 700;
	}

	.pair-readouts,
	.integrity-pair {
		display: grid;
		min-height: 0;
		flex: 1;
		gap: 0.15rem;
		padding: 0.15rem;
	}

	.pair-readouts {
		grid-template-columns: repeat(2, minmax(0, 1fr));
		align-items: center;
	}

	.integrity-pair {
		grid-template-columns: 1fr;
		grid-template-rows: repeat(2, minmax(0, 1fr));
	}

	.pair-readouts .digital-readout {
		width: 5.25rem;
		max-width: 100%;
		min-height: 2.5rem;
		height: 2.5rem;
		flex-direction: row;
		align-items: baseline;
		justify-content: flex-end;
		gap: 0.2rem;
		justify-self: center;
	}

	.labeled-readout {
		display: flex;
		min-width: 0;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
	}

	.pair-readouts .digital-readout strong {
		font-size: 1rem;
	}

	.labeled-readout > span,
	.labeled-readout > span,
	.integrity-gauge > span {
		color: #94a3b8;
		font-size: 0.5rem;
		font-weight: 700;
		text-align: center;
		text-transform: uppercase;
	}

	.integrity-gauge > span {
		flex: 0 0 auto;
		margin-top: -0.15rem;
		line-height: 1;
	}

	.labeled-readout > .sub-label {
		margin-top: -0.2rem;
		color: #64748b;
	}

	.integrity-gauge {
		display: flex;
		min-width: 0;
		flex-direction: column;
	}

	.integrity-gauge svg {
		width: 100%;
		min-height: 0;
		flex: 1;
		font-family: 'Chakra Petch', sans-serif;
	}

	.integrity-gauge {
		min-height: 0;
	}

	.scale {
		fill: #1c2128;
		font-size: 10px;
		font-weight: 700;
	}

	.dial-unit {
		fill: #1c2128;
		font-size: 11px;
		font-weight: 700;
	}

	.integrity-value {
		fill: #f8fafc;
		font-size: 9px;
		font-weight: 700;
		letter-spacing: 0.7px;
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
