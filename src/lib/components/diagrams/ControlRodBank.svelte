<script lang="ts">
	import rawSvg from '#lib/assets/reactor-core/control-rod-bank.svg?raw';

	export type ControlRodBankId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

	export interface Props {
		bank: ControlRodBankId;
		installed?: boolean;
		actual?: string | number;
		ordered?: string | number;
		fuelState?: 'VACIO' | 'EXTERIOR' | 'INTERIOR';
		fissionable?: number;
	}

	let { bank, installed = true, actual, ordered, fuelState, fissionable }: Props = $props();
	let diagram = $state<HTMLDivElement>();

	function setValue(label: SVGTextElement, value: string) {
		const match = value.match(/^(.*?)(\d+)(\.\d+)?(.*)$/);
		if (!match) {
			label.textContent = value;
			return;
		}

		const [, prefix, integer, decimal = '', suffix] = match;
		const significantInteger = integer.replace(/^0+/, '');
		const leadingZeroCount = significantInteger
			? integer.length - significantInteger.length
			: Math.max(0, integer.length - 1);
		if (leadingZeroCount === 0) {
			label.textContent = value;
			return;
		}

		const leadingZero = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
		leadingZero.classList.add('leading-zero');
		leadingZero.setAttribute('opacity', '0.2');
		leadingZero.textContent = integer.slice(0, leadingZeroCount);
		label.replaceChildren(
			document.createTextNode(prefix),
			leadingZero,
			document.createTextNode(`${integer.slice(leadingZeroCount)}${decimal}${suffix}`)
		);
	}

	const formatInsertion = (value: string | number | undefined, padding = 5) => {
		const numeric = Number(value);
		return value === undefined || !Number.isFinite(numeric)
			? undefined
			: Math.max(0, Math.min(100, numeric)).toFixed(1).padStart(padding, '0');
	};

	$effect(() => {
		const svg = diagram?.querySelector('svg');
		const tile = svg?.querySelector<SVGGElement>('.control-rod-bank');
		if (!svg || !tile) return;

		const actualNumeric = Number(actual);
		const orderedNumeric = Number(ordered);
		const hasActual = actual !== undefined && Number.isFinite(actualNumeric);
		const hasOrdered = ordered !== undefined && Number.isFinite(orderedNumeric);
		const isInstalled = installed && hasActual;

		tile.classList.toggle('is-uninstalled', !isInstalled);
		tile.classList.toggle(
			'is-moving',
			isInstalled && hasOrdered && actualNumeric !== orderedNumeric
		);
		tile.classList.toggle(
			'is-aligned',
			isInstalled && hasOrdered && actualNumeric === orderedNumeric
		);
		tile.classList.toggle('is-empty', fuelState === 'VACIO');
		tile.classList.toggle('is-exterior', fuelState === 'EXTERIOR');
		tile.classList.toggle('is-interior', fuelState === 'INTERIOR');
		tile.classList.toggle('is-unknown', fuelState === undefined);

		const bankLabel = svg.querySelector<SVGTextElement>('[data-field="bank"]');
		if (bankLabel) bankLabel.textContent = `BANK ${bank}`;

		const orderedLabel = svg.querySelector<SVGTextElement>('[data-field="ordered-insertion"]');
		const orderedInsertion = formatInsertion(ordered);
		if (orderedLabel) {
			setValue(orderedLabel, isInstalled && orderedInsertion ? `REQ ${orderedInsertion}%` : '');
		}

		const actualInsertion = formatInsertion(actual);
		for (let index = 0; index < 8; index += 1) {
			const label = svg.querySelector<SVGTextElement>(
				`[data-field="rod-${index + 1}-insertion"]`
			);
			if (!label) continue;

			setValue(label, isInstalled && actualInsertion ? actualInsertion : '---.-');
		}

		const progress = svg.querySelector<SVGCircleElement>('[data-field="fissionable-progress"]');
		if (progress) {
			const circumference = 2 * Math.PI * 11.5;
			progress.style.strokeDasharray = String(circumference);
			progress.style.strokeDashoffset = String(
				circumference * (1 - (fissionable ?? 0) / 100)
			);
		}
	});
</script>

<div class="diagram" bind:this={diagram} aria-label={`Control rod bank ${bank}`}>
	{@html rawSvg}
</div>

<style>
	.diagram {
		display: flex;
		width: 100%;
		height: 100%;
		align-items: center;
		justify-content: center;
	}

	.diagram :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		max-width: 100%;
		max-height: 100%;
	}
</style>
