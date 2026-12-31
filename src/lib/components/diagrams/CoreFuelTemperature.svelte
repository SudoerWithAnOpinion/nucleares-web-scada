<script lang="ts">
	import rawSvg from '#lib/assets/fuel/core-fuel-temperature.svg?raw';
	import { gameVariables } from '#lib/api/game-api-worker.ts';
	import type { GameVariableSnapshot } from '#lib/api/game-api.types.ts';

	const bayOrder = [9, 2, 3, 8, 1, 4, 7, 6, 5];
	const positions = bayOrder.map((bay, index) => ({
		bay,
		x: 30 + (index % 3) * 170,
		y: 275 + Math.floor(index / 3) * 300
	}));

	function temperatureAngle(temperature: number) {
		const value = Math.max(0, temperature);
		if (value <= 60) return value / 4;
		if (value <= 140) return 15 + ((value - 60) / 80) * 15;
		if (value <= 230) return 30 + ((value - 140) / 90) * 15;
		return Math.min(180, 45 + ((value - 230) / 45) * 45);
	}

	function applyState(node: HTMLDivElement) {
		const svg = node.querySelector('svg');
		const grid = svg?.querySelector('#temperature-grid');
		if (!svg || !grid) return;

		const namespace = 'http://www.w3.org/2000/svg';
		for (const { bay, x, y } of positions) {
			const gauge = document.createElementNS(namespace, 'g');
			gauge.setAttribute('transform', `translate(${x} ${y}) scale(1.95)`);
			gauge.innerHTML = `
				<use href="#fuel-temperature-gauge" />
				<g data-needle="${bay}" class="temperature-needle" transform="rotate(0 42 42)">
					<use href="#fuel-temperature-needle" />
				</g>
				<rect x="3" y="42" width="78" height="44" rx="2" fill="#475569" stroke="#64748b" stroke-width="1.5" />
				<text x="42" y="55" text-anchor="middle" class="temperature-number">${String(bay).padStart(2, '0')}</text>
				<text data-value="${bay}" x="42" y="70" class="temperature-value">---.--</text>
				<text x="69" y="70" text-anchor="start" class="temperature-unit">°C</text>
				<circle data-lamp="${bay}" cx="42" cy="86" r="9" class="temperature-lamp" />`;
			grid.append(gauge);
		}

		const update = (snapshot: GameVariableSnapshot) => {
			for (const bay of bayOrder) {
				const temperature = snapshot.coreBays[bay]?.temperature;
				const needle = svg.querySelector<SVGGElement>(`[data-needle="${bay}"]`);
				const value = svg.querySelector<SVGTextElement>(`[data-value="${bay}"]`);
				const lamp = svg.querySelector<SVGCircleElement>(`[data-lamp="${bay}"]`);
				needle?.setAttribute(
					'transform',
					`rotate(${temperature === undefined ? 0 : temperatureAngle(temperature)} 42 42)`
				);
				if (value) {
					if (temperature === undefined) value.textContent = '---.--';
					else {
						const formatted = temperature.toFixed(2).padStart(6, '0');
						const significantIndex = formatted.search(/[1-9]/);
						const mutedCount =
							significantIndex < 0 ? 2 : Math.min(significantIndex, formatted.indexOf('.'));
						const muted = document.createElementNS(namespace, 'tspan');
						muted.classList.add('leading-zero');
						muted.textContent = formatted.slice(0, mutedCount);
						value.replaceChildren(muted, formatted.slice(mutedCount));
					}
				}
				lamp?.classList.toggle(
					'is-normal',
					temperature !== undefined && temperature <= 60
				);
				lamp?.classList.remove('is-warning');
				lamp?.classList.toggle(
					'is-critical',
					temperature !== undefined && temperature > 60
				);
			}
		};

		const unsubscribe = gameVariables.subscribe((snapshot) => update(snapshot));
		return { destroy: unsubscribe };
	}
</script>

<div class="core-fuel-temperature" use:applyState>
	{@html rawSvg}
</div>

<style>
	.core-fuel-temperature {
		min-width: 0;
		max-height: 100%;
		min-height: 0;
		width: 100%;
		height: 100%;
		overflow: hidden;
	}

	.core-fuel-temperature :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
