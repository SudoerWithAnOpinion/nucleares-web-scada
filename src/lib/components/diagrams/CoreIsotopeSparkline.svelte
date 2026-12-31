<script lang="ts">
	import { onMount } from 'svelte';
	import { gameVariables } from '#lib/api/game-api-worker.ts';
	import { isotopeHistory } from '#lib/stores/isotope-history.ts';

	let history = $derived($isotopeHistory.points);
	const windowGameSeconds = 60;
	let gameSeconds = $derived($isotopeHistory.gameSeconds);
	type Range = { minimum: number; maximum: number; lastUpdate: number };
	type SeriesKey =
		| 'xenonActivity'
		| 'xenonBuildup'
		| 'iodineActivity'
		| 'iodineBuildup';
	const ranges = new Map<SeriesKey, Range>();
	let renderRanges = $state<Partial<Record<SeriesKey, Range>>>({});
	let animationFrame = 0;
	let renderGameSeconds = $state(0);

	onMount(() => {
		const speed = Math.max(0, Number($gameVariables.values.GAME_SIM_SPEED) || 0);
		renderGameSeconds = Math.max(0, gameSeconds - Math.max(1, speed));
		const sample = () => {
			for (const key of [
				'xenonActivity',
				'xenonBuildup',
				'iodineActivity',
				'iodineBuildup'
			] as SeriesKey[]) {
				updateRange(key);
			}
		};
		sample();
		const interval = window.setInterval(sample, 1000);
		let previousFrame = performance.now();
		const animate = (now: number) => {
			const elapsedSeconds = Math.max(0, (now - previousFrame) / 1000);
			previousFrame = now;
			const speed = Math.max(0, Number($gameVariables.values.GAME_SIM_SPEED) || 0);
			const nextRanges: Partial<Record<SeriesKey, Range>> = { ...renderRanges };
			for (const [key, target] of ranges) {
				const current = renderRanges[key] ?? target;
				const minimum = current.minimum + (target.minimum - current.minimum) * 0.06;
				const maximum = current.maximum + (target.maximum - current.maximum) * 0.06;
				nextRanges[key] = { ...target, minimum, maximum };
			}
			renderRanges = nextRanges;
			const displayTarget = Math.max(0, gameSeconds - Math.max(1, speed));
			renderGameSeconds = Math.min(
				displayTarget,
				renderGameSeconds + elapsedSeconds * speed
			);
			animationFrame = window.requestAnimationFrame(animate);
		};
		animationFrame = window.requestAnimationFrame(animate);
		return () => {
			window.clearInterval(interval);
			window.cancelAnimationFrame(animationFrame);
		};
	});

	function calculateRange(key: SeriesKey): Range | undefined {
		const values = history
			.map((sample) => sample[key])
			.filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
		const fallback = ranges.get(key) ?? { minimum: 0, maximum: 1, lastUpdate: 0 };
		if (!values.length) return undefined;

		const observedMin = Math.min(...values);
		const observedMax = Math.max(...values);
		const spread = Math.max(observedMax - observedMin, Math.abs(observedMax) * 0.02, 1);
		const rawStep = spread / 3;
		const magnitude = 10 ** Math.floor(Math.log10(rawStep));
		const normalized = rawStep / magnitude;
		const niceFactor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
		const step = Math.max(1, niceFactor * magnitude);
		const targetMin = Math.max(0, Math.floor((observedMin - step * 0.5) / step) * step);
		const targetMax = Math.ceil((observedMax + step * 0.5) / step) * step;
		const currentSpan = Math.max(0.01, fallback.maximum - fallback.minimum);
		const recent = values.slice(-5);
		const trend = recent.length > 1 ? recent[recent.length - 1] - recent[0] : 0;
		const outside =
			observedMin < fallback.minimum + currentSpan * 0.12 ||
			observedMax > fallback.maximum - currentSpan * 0.12;
		const settledFor = gameSeconds - fallback.lastUpdate >= 10;
		const initialized = ranges.has(key);
		const trendShift = trend < 0 && observedMax < fallback.maximum - currentSpan * 0.35;
		if (!initialized || ((settledFor && outside) || trendShift)) {
			const next = {
				minimum: targetMin,
				maximum: targetMax,
				lastUpdate: gameSeconds
			};
			return next;
		}
		return fallback;
	}

	function updateRange(key: SeriesKey) {
		const next = calculateRange(key);
		if (next) ranges.set(key, next);
	}

	function displayRange(key: SeriesKey) {
		return renderRanges[key] ?? ranges.get(key) ?? { minimum: 0, maximum: 1, lastUpdate: 0 };
	}

	function displayTicks(key: SeriesKey, range: Range) {
		const rawStep = (range.maximum - range.minimum) / 2;
		const magnitude = 10 ** Math.floor(Math.log10(Math.max(1, rawStep)));
		const normalized = rawStep / magnitude;
		const factor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
		const step = Math.max(1, factor * magnitude);
		const ticks: number[] = [];
		for (
			let value = Math.floor((range.minimum - step) / step) * step;
			value <= range.maximum + step;
			value += step
		) {
			ticks.push(value);
		}
		return ticks;
	}

	function tickOpacity(value: number, range: Range) {
		const y = gridY(value, range);
		const edgeFade = 18;
		return Math.max(
			0,
			Math.min(1, (y - 2) / edgeFade, (198 - y) / edgeFade)
		);
	}

	function points(key: SeriesKey): string {
		const range = displayRange(key);
		return history
			.map((sample, index) => {
				const value = sample[key];
				if (value === undefined) return '';
				const valueRatio = (value - range.minimum) / Math.max(0.000001, range.maximum - range.minimum);
				const age = renderGameSeconds - (history[index]?.gameSeconds ?? renderGameSeconds);
				const x = 520 - (age / windowGameSeconds) * 520;
				return `${x.toFixed(2)},${(180 - valueRatio * 160).toFixed(2)}`;
			})
			.filter(Boolean)
			.join(' ');
	}

	function gridY(value: number, range: Range) {
		return 180 - ((value - range.minimum) / Math.max(0.000001, range.maximum - range.minimum)) * 160;
	}
</script>

<div class="sparkline-panel" aria-label="Xenon and iodine buildup history">
	{#each [
		{ key: 'xenonActivity' as const, label: 'Xenon-135 Activity', color: 'xenon', unit: '' },
		{ key: 'xenonBuildup' as const, label: 'Xenon-135 Buildup', color: 'xenon', unit: '%' },
		{ key: 'iodineActivity' as const, label: 'Iodine-135 Activity', color: 'iodine', unit: '' },
		{ key: 'iodineBuildup' as const, label: 'Iodine-135 Buildup', color: 'iodine', unit: '%' }
	] as chart}
		{@const range = displayRange(chart.key)}
		<section>
			<h2>{chart.label} Trend</h2>
			<svg viewBox="-24 0 544 200" preserveAspectRatio="none" role="img" aria-label={`${chart.label} sixty point trend`}>
				<defs>
					<clipPath id={`plot-${chart.key}`}>
						<rect x="0" y="0" width="520" height="200" />
					</clipPath>
				</defs>
				{#each displayTicks(chart.key, range) as value, index (index)}
					<line
						x1="0"
						y1={gridY(value, range)}
						x2="520"
						y2={gridY(value, range)}
						class="grid-line"
						opacity={tickOpacity(value, range)}
						clip-path={`url(#plot-${chart.key})`}
					/>
				{/each}
				<polyline
					class={chart.color}
					points={points(chart.key)}
					clip-path={`url(#plot-${chart.key})`}
				/>
				{#each displayTicks(chart.key, range) as value, index (index)}
					<text
						x="4"
						y={gridY(value, range) - 4}
						class="axis-label"
						opacity={tickOpacity(value, range)}
					>{value.toFixed(0)}{chart.unit}</text>
				{/each}
				<text x="516" y="196" text-anchor="end">60 points</text>
			</svg>
		</section>
	{/each}
</div>

<style>
	.sparkline-panel {
		display: grid;
		min-width: 0;
		height: 100%;
		grid-template-rows: repeat(4, minmax(0, 1fr));
		overflow: hidden;
		border-right: 1px solid #334155;
		background: #0d1117;
	}

	section {
		display: grid;
		min-height: 0;
		grid-template-rows: auto minmax(0, 1fr);
		overflow: hidden;
		border-bottom: 1px solid #334155;
	}

	section:last-child {
		border-bottom: 0;
	}

	h2 {
		margin: 0;
		padding: 0.15rem 0.25rem;
		color: #cbd5e1;
		font-size: clamp(0.5rem, 0.9vw, 0.7rem);
		letter-spacing: 0.08em;
		text-align: center;
		text-transform: uppercase;
	}

	svg {
		width: 100%;
		min-height: 0;
		height: 100%;
		overflow: hidden;
	}

	line {
		stroke: #334155;
		stroke-width: 1;
	}

	.grid-line {
		transition: opacity 180ms ease-out;
	}

	polyline {
		fill: none;
		stroke-width: 3;
		stroke-linecap: square;
		stroke-linejoin: miter;
		vector-effect: non-scaling-stroke;
		transition: d 300ms ease-out, points 300ms ease-out;
	}

	.xenon {
		stroke: #3b82f6;
	}

	.iodine {
		stroke: #eab308;
	}

	text {
		fill: #64748b;
		font-family: 'Chakra Petch', sans-serif;
		font-size: 12px;
		font-weight: 600;
	}

	.axis-label {
		fill: #cbd5e1;
		font-size: 13px;
		font-weight: 700;
		paint-order: stroke;
		stroke: #0d1117;
		stroke-width: 3px;
		transition: opacity 180ms ease-out;
	}

	@media (prefers-reduced-motion: reduce) {
		polyline,
		.axis-label {
			transition: none;
		}
	}

</style>
