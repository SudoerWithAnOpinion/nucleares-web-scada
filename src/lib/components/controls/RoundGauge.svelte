<script lang="ts">
	interface Props {
		title: string;
		value?: number; // greyed out when undefined
		max?: number;
		unit?: string;
	}

	let { title, value, max = 100, unit = '' }: Props = $props();

	let angle = $derived(-135 + (Math.max(0, Math.min(max, value ?? 0)) / max) * 270);
	let readout = $derived(`${value === undefined ? '---' : value.toFixed(1)} ${unit}`.trim());
</script>

<figure>
	<figcaption>{title}</figcaption>
	<svg viewBox="-68 -68 136 136" role="img" aria-label={`${title}: ${readout}`}>
		<circle r="64" fill="#080a0d" stroke="#1b1f24" stroke-width="4" />
		<circle r="54" fill="#ebe9e2" />
		<path
			d="M -34,34 A 48,48 0 1,1 34,34"
			fill="none"
			stroke="#475569"
			stroke-width="7"
			stroke-dasharray="3 3"
		/>
		<text x="-28" y="31" class="scale">0</text>
		<text x="0" y="-28" class="scale">{max / 2}</text>
		<text x="26" y="31" class="scale">{max}</text>
		<g class="needle" transform={`rotate(${angle})`}>
			<polygon points="-7,8 7,8 0,-46" fill="#9a7428" />
		</g>
		<circle r="11" fill="#9a7428" stroke="#6d521b" stroke-width="2" />
		<text y="46" class="readout">{readout}</text>
		{#if value === undefined}
			<circle r="64" fill="#64748b" opacity="0.75" />
		{/if}
	</svg>
</figure>

<style>
	figure {
		display: flex;
		min-width: 0;
		flex-direction: column;
		align-items: center;
		gap: 4px;
		margin: 0;
	}

	figcaption {
		color: #cbd5e1;
		font-size: 12px;
		font-weight: 700;
		letter-spacing: 1px;
		text-align: center;
		text-transform: uppercase;
	}

	svg {
		width: 100%;
		max-width: 110px;
		margin-top: auto;
	}

	text {
		text-anchor: middle;
		fill: #1c2128;
	}

	.scale {
		font-size: 11px;
		font-weight: 600;
	}

	.readout {
		font-size: 12px;
		font-weight: 700;
	}

	.needle {
		transition: transform 650ms ease-out;
	}

	@media (prefers-reduced-motion: reduce) {
		.needle {
			transition: none;
		}
	}
</style>
