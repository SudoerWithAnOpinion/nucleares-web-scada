<script lang="ts">
	import rawSvg from '#lib/assets/fuel/core-bay-status.svg?raw';
	import { gameVariables } from '#lib/api/game-api-worker.ts';

	interface Props {
		bay: number;
	}

	let { bay }: Props = $props();
	let hatchOpen = $derived($gameVariables.coreBays[bay]?.hatchOpen);
	let fuelState = $derived($gameVariables.coreBays[bay]?.state ?? '');
	let fissionable = $derived($gameVariables.coreBays[bay]?.fissionable);

	let bayState = $derived({
		bay,
		hatchOpen,
		fuelState,
		fissionable
	});

	function applyState(node: HTMLDivElement, state: typeof bayState) {
		const update = (nextState: typeof bayState) => {
			const svg = node.querySelector('svg');
			if (!svg) return;

			const bayLabel = svg.querySelector('[data-bay-number]');
			if (bayLabel) bayLabel.textContent = String(nextState.bay);

			const fissionableLabel = svg.querySelector<SVGTextElement>(
				'[data-fissionable-label]'
			);
			if (fissionableLabel) {
				if (nextState.fissionable === undefined) {
					fissionableLabel.textContent = '---.--';
				} else {
					const formatted = nextState.fissionable.toFixed(2).padStart(6, '0');
					const significantIndex = formatted.search(/[1-9]/);
					const mutedCount =
						significantIndex < 0
							? 2
							: Math.min(significantIndex, formatted.indexOf('.'));
					const muted = document.createElementNS(
						'http://www.w3.org/2000/svg',
						'tspan'
					);
					muted.classList.add('leading-zero');
					muted.textContent = formatted.slice(0, mutedCount);
					const bright = document.createElementNS(
						'http://www.w3.org/2000/svg',
						'tspan'
					);
					bright.textContent = `${formatted.slice(mutedCount)}%`;
					fissionableLabel.replaceChildren(muted, bright);
				}
			}

			const trefoil = svg.querySelector('[data-fuel-symbol]');
			trefoil?.classList.toggle('is-empty', nextState.fuelState === 'VACIO');
			trefoil?.classList.toggle('is-exterior', nextState.fuelState === 'EXTERIOR');
			trefoil?.classList.toggle('is-interior', nextState.fuelState === 'INTERIOR');
			trefoil?.classList.toggle('is-unknown', !['VACIO', 'EXTERIOR', 'INTERIOR'].includes(nextState.fuelState));

			svg.querySelector('[data-hatch-open]')?.classList.toggle(
				'is-active',
				nextState.hatchOpen === true
			);
			svg.querySelector('[data-hatch-shut]')?.classList.toggle(
				'is-active',
				nextState.hatchOpen === false
			);
			svg.querySelector('[data-safe]')?.classList.toggle(
				'is-active',
				nextState.fissionable === 0
			);
			const progress = svg.querySelector<SVGCircleElement>('[data-fissionable-progress]');
			if (progress) {
				const circumference = 2 * Math.PI * 144;
				progress.style.strokeDasharray = `${circumference}`;
				progress.style.strokeDashoffset = String(
					circumference * (1 - (nextState.fissionable ?? 0) / 100)
				);
			}
		};

		update(state);
		return { update };
	}
</script>

<div
	class="core-bay-status"
	role="img"
	aria-label={`Core bay ${bay}: ${fuelState || 'unknown fuel status'}, hatch ${hatchOpen === undefined ? 'unknown' : hatchOpen ? 'open' : 'shut'}, fissionable ${fissionable === undefined ? 'unknown' : `${Math.round(fissionable)} percent`}`}
	use:applyState={bayState}
>
	{@html rawSvg}
</div>

<style>
	.core-bay-status {
		min-width: 0;
	}

	.core-bay-status :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}
</style>
