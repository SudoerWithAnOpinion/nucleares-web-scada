<script lang="ts">
	import rawSvg from '#lib/assets/condenser.svg?raw';
	import { gameVariables } from '#lib/api/game-api-worker.ts';

	interface Props {
		pressure?: string;
		temperature?: string;
	}

	let { pressure, temperature }: Props = $props();
	let livePressure = $derived.by(() => {
		const value = Number($gameVariables.values.CONDENSER_PRESSURE);
		return Number.isFinite(value) ? `P ${value.toFixed(1).padStart(4, '0')} BAR` : 'P #.# BAR';
	});
	let liveTemperature = $derived.by(() => {
		const value = Number($gameVariables.values.CONDENSER_TEMPERATURE);
		return Number.isFinite(value) ? `T ${value.toFixed(0).padStart(3, '0')} °C` : 'T ## °C';
	});

	function setPaddedValue(node: HTMLDivElement, _value: string) {
		const update = () => {
			const svg = node.querySelector('svg');
			if (!svg) return;
			setTextWithDimmedZeros(svg, 'label-pressure', pressure ?? livePressure);
			setTextWithDimmedZeros(svg, 'label-temperature', temperature ?? liveTemperature);
		};

		const observer = new MutationObserver(update);
		observer.observe(node, { childList: true });
		update();
		return {
			update,
			destroy: () => observer.disconnect()
		};
	}

	function setTextWithDimmedZeros(svg: SVGSVGElement, id: string, text: string) {
		const element = svg.querySelector<SVGTextElement>(`#${id}`);
		const match = text.match(/^([^0-9]*)(0+)([0-9].*)$/);
		if (!element || !match) {
			if (element) element.textContent = text;
			return;
		}

		const [, prefix, leadingZeros, suffix] = match;
		const muted = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
		muted.classList.add('leading-zero');
		muted.textContent = leadingZeros;
		element.replaceChildren(prefix, muted, suffix);
	}
</script>

<div class="condenser" use:setPaddedValue={`${livePressure}|${liveTemperature}`}>
	{@html rawSvg}
</div>

<style>
	.condenser {
		width: 100%;
	}

	.condenser :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}

	.condenser :global(.leading-zero) {
		fill: #64748b;
		opacity: 0.45;
	}
</style>
