<script lang="ts">
	import rawSvg from '#lib/assets/reactor-core/core-power-board.svg?raw';
	import { gameVariables } from '#lib/api/game-api-worker.ts';
	import type { GameVariableValues } from '#lib/api/game-api.types.ts';

	let diagram = $state<HTMLDivElement>();

	function numeric(raw: string | undefined): number | undefined {
		const value = Number(raw?.trim().replace(/^"|"$/g, ''));
		return raw === undefined || raw.trim() === '' || !Number.isFinite(value) ? undefined : value;
	}

	function rodPosition(raw: string | undefined): number | undefined {
		const normalized = raw?.trim().replace(/^"|"$/g, '').toLowerCase();
		if (raw === undefined) return undefined;
		if (normalized === '' || normalized === 'null' || normalized === 'undefined') return 0;
		return numeric(raw);
	}

	function findNumeric(values: GameVariableValues, patterns: RegExp[]): number | undefined {
		for (const pattern of patterns) {
			const entry = Object.entries(values).find(([name]) => pattern.test(name));
			const value = numeric(entry?.[1]);
			if (value !== undefined) return value;
		}
		return undefined;
	}

	function setText(svg: SVGSVGElement, id: string, text: string) {
		const element = svg.querySelector(`#${id}`);
		if (element) element.textContent = text;
	}

	function powerColor(percentage: number | undefined): string {
		const value = Math.max(0, Math.min(100, percentage ?? 0));
		if (value <= 0) return '#4a1212';
		if (value >= 50) return '#fa6400';
		const ratio = value / 50;
		const red = Math.round(74 + 176 * ratio);
		const green = Math.round(18 + 82 * ratio);
		return `rgb(${red} ${green} 0)`;
	}

	function createDotMatrix(svg: SVGSVGElement) {
		const layouts: Record<number, { columns: number; rows: number; offsetY?: number }> = {
			1: { columns: 10, rows: 8 },
			2: { columns: 10, rows: 11, offsetY: -32 },
			3: { columns: 6, rows: 7 },
			4: { columns: 7, rows: 8 },
			5: { columns: 6, rows: 7 },
			6: { columns: 10, rows: 11, offsetY: 32 },
			7: { columns: 6, rows: 7 },
			8: { columns: 7, rows: 8 },
			9: { columns: 6, rows: 7 }
		};
		const namespace = 'http://www.w3.org/2000/svg';

		for (const [bayString, layout] of Object.entries(layouts)) {
			const bay = Number(bayString);
			const sector = svg.querySelector<SVGGeometryElement>(`#bay-map-${bay} .bay-sector`);
			const bayMap = svg.querySelector<SVGGElement>(`#bay-map-${bay}`);
			if (!sector || !bayMap || bayMap.querySelector('.core-dots')) continue;

			const dots = document.createElementNS(namespace, 'g');
			dots.classList.add('core-dots');
			let index = 0;
			const spacing = 16;
			const offsetX = -((layout.columns - 1) * spacing) / 2;
			const offsetY =
				-((layout.rows - 1) * spacing) / 2 + (layout.offsetY ?? 0);

			for (let row = 0; row < layout.rows; row += 1) {
				if (bay === 6 && row >= layout.rows - 2) continue;
				if (bay === 2 && row < 2) continue;
				for (let column = 0; column < layout.columns; column += 1) {
					if ([3, 5, 7, 9].includes(bay)) {
						const visibleRows =
							bay === 3
								? [7, 7, 7, 5, 5, 4][column]
								: bay === 9
									? [4, 5, 5, 7, 7, 7][column]
									: bay === 5
										? [7, 7, 7, 5, 5, 4][column]
										: [4, 5, 5, 7, 7, 7][column];
						if (row >= visibleRows) continue;
					}
					const x = offsetX + column * spacing;
					const profile =
						bay === 3 || bay === 5
							? [7, 7, 7, 5, 5, 4]
							: bay === 7 || bay === 9
								? [4, 5, 5, 7, 7, 7]
								: undefined;
					const columnRows = profile?.[column] ?? layout.rows;
					const y =
						offsetY +
						row * spacing +
						(profile && (bay === 3 || bay === 9)
							? (layout.rows - columnRows) * spacing
							: 0);
					const radius = 6.8;
					const edgePoints = Array.from({ length: 8 }, (_, point) => {
						const angle = (point / 8) * Math.PI * 2;
						return new DOMPoint(
							x + Math.cos(angle) * radius,
							y + Math.sin(angle) * radius
						);
					});
					const inside = edgePoints.every((point) => sector.isPointInFill(point));
					if (!inside) continue;

					const dot = document.createElementNS(namespace, 'circle');
					dot.setAttribute('cx', String(x));
					dot.setAttribute('cy', String(y));
					dot.setAttribute('r', String(radius - 0.4));
					dot.setAttribute('fill', '#0f172a');
					dot.setAttribute('fill-opacity', '0.38');
					dot.dataset.bay = String(bay);
					dot.dataset.index = String(index);
					index += 1;
					dots.append(dot);
				}
			}

			const rodRing = bayMap.querySelector('.rod-ring');
			bayMap.insertBefore(dots, rodRing);
			const cornerOffset: Record<number, string> = {
				3: 'translate(-4 8)',
				9: 'translate(4 8)',
				5: 'translate(-4 -8)',
				7: 'translate(4 -8)'
			};
			if (cornerOffset[bay]) {
				dots.setAttribute('transform', cornerOffset[bay]);
				rodRing?.setAttribute('transform', cornerOffset[bay]);
			}
		}
	}

	$effect(() => {
		if (!diagram) return;
		const svg = diagram.querySelector('svg');
		if (!svg) return;
		svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
		svg.setAttribute('data-dot-grid-static', 'true');
		createDotMatrix(svg);

		const update = () => {
			const values = $gameVariables.values;
			const operationMode = numeric(values.CORE_OPERATION_MODE);
			setText(
				svg,
				'board-status-text',
				operationMode === 2
					? 'MAXIMUM'
					: operationMode === 1
						? 'NOMINAL'
						: operationMode === 0
							? 'SHUTDOWN'
							: '?'
			);

			const reactivity = numeric(values.CORE_STATE_CRITICALITY);
			const reactivityPercentage =
				reactivity === undefined ? undefined : ((Math.max(-5, Math.min(5, reactivity)) + 5) / 10) * 100;
			setText(
				svg,
				'reactivity-val',
				reactivity === undefined ? '?' : `${reactivity > 0 ? '+' : ''}${reactivity.toFixed(2)}`
			);
			setText(
				svg,
				'reactivity-state',
				reactivity === undefined
					? '?'
					: reactivity < -0.05
						? 'FALLING'
						: reactivity > 0.05
							? 'RISING'
							: 'STABLE'
			);
			const reactivityFill = svg.querySelector<SVGRectElement>('#reactivity-fill');
			const trendColor =
				reactivity === undefined
					? '#64748b'
					: reactivity < -0.05
						? '#38bdf8'
						: reactivity > 0.05
							? '#facc15'
							: '#4ade80';
			const markerX =
				reactivityPercentage === undefined
					? 259
					: Math.max(0, Math.min(518, (reactivityPercentage / 100) * 518));
			reactivityFill?.setAttribute('x', String(Math.min(259, markerX)));
			reactivityFill?.setAttribute(
				'width',
				String(reactivity === undefined ? 0 : Math.abs(markerX - 259))
			);
			reactivityFill?.setAttribute('fill', trendColor);
			svg.querySelector('#reactivity-state')?.setAttribute('fill', trendColor);
			const marker = svg.querySelector<SVGLineElement>('#reactivity-marker');
			marker?.setAttribute('x1', '259');
			marker?.setAttribute('x2', '259');

			const absorbers = [
				{
					id: 'xenon',
					value: numeric(values.CORE_XENON_CUMULATIVE)
				},
				{
					id: 'iodine',
					value: numeric(values.CORE_IODINE_CUMULATIVE)
				},
				{
					id: 'boron',
					value: numeric(values.CHEM_BORON_PPM),
					maximum: 1500
				}
			];
			for (const absorber of absorbers) {
				setText(
					svg,
					`${absorber.id}-val`,
					absorber.value === undefined
						? '?'
						: absorber.id === 'boron'
							? `${Math.round(absorber.value)} PPM`
							: `${absorber.value.toFixed(2)}%`
				);
				const fill = svg.querySelector<SVGRectElement>(`#${absorber.id}-fill`);
				const normalized =
					absorber.value === undefined
						? 0
						: Math.max(0, Math.min(1, absorber.value / (('maximum' in absorber ? absorber.maximum : undefined) ?? 100)));
				fill?.setAttribute('width', String(normalized * 286));
			}

			for (let bay = 1; bay <= 9; bay += 1) {
				const coreBay = $gameVariables.coreBays[bay];
				const fuel = coreBay?.fissionable;
				const rods = rodPosition(values[`ROD_BANK_POS_${bay - 1}_ACTUAL`]);
				const powerFactor =
					numeric(values[`CORE_FUEL_${bay}_POWER_FACTOR`]) ??
					findNumeric(values, [new RegExp(`CORE_FUEL_?${bay}_POWER_FACTOR`, 'i')]);
				const power =
					powerFactor === undefined ? undefined : Math.max(0, Math.min(1, powerFactor)) * 100;

				const rodRing = svg.querySelector<SVGGElement>(`#bay-map-${bay} .rod-ring`);
				rodRing?.style.setProperty('opacity', '1');
				rodRing
					?.querySelector<SVGUseElement>('use')
					?.setAttribute('href', rods !== undefined && rods > 0 ? '#bay-rod-ring-lit' : '#bay-rod-ring');
				const dots = svg.querySelectorAll<SVGCircleElement>(
					`#bay-map-${bay} .core-dots circle`
				);
				const dotIntensity = Math.max(0, Math.min(1, powerFactor ?? 0));
				const hasFuel = coreBay?.state !== 'VACIO' && coreBay?.fissionable !== undefined;
				const color = hasFuel ? powerColor(power) : '#334155';
				const lowPowerFade = Math.min(1, Math.max(0, (power ?? 0) / 5));
				const powerOpacity = hasFuel
					? power === undefined || power === 0
						? 0.18
						: 0.18 + lowPowerFade * 0.82
					: 0.38;
				for (const dot of dots) {
					dot.setAttribute('fill', color);
					dot.setAttribute('fill-opacity', String(powerOpacity));
				}

				const fuelEmpty = coreBay?.state === 'VACIO' || fuel === undefined;
				setText(
					svg,
					`bay-${bay}-fuel-val`,
					fuelEmpty ? 'EMPTY' : `${fuel.toFixed(1)}%`
				);
				const fuelLabel = svg.querySelector(`#bay-${bay}-fuel-val`);
				fuelLabel?.classList.toggle('is-empty', fuelEmpty);
				const fuelBar = svg.querySelector<SVGRectElement>(`#bay-${bay}-fuel-bar`);
				fuelBar?.setAttribute('width', String(fuelEmpty ? 0 : (fuel ?? 0) * 0.84));
				(fuelBar?.previousElementSibling as SVGRectElement | null)?.setAttribute(
					'visibility',
					fuelEmpty ? 'hidden' : 'visible'
				);
				fuelBar?.setAttribute('visibility', fuelEmpty ? 'hidden' : 'visible');
				setText(svg, `bay-${bay}-power-val`, power === undefined ? '?' : `${power.toFixed(1)}%`);
				setText(svg, `bay-${bay}-rods-val`, rods === undefined ? '?' : `${rods.toFixed(1)}%`);
				svg
					.querySelector(`#bay-${bay}-power-bar`)
					?.setAttribute(
						'width',
						String((Math.max(0, Math.min(110, power ?? 0)) / 110) * 84)
					);
				svg.querySelector(`#bay-${bay}-power-bar`)?.setAttribute(
					'fill',
					hasFuel ? powerColor(power) : '#334155'
				);
				svg.querySelector(`#bay-${bay}-power-bar`)?.setAttribute('opacity', '1');
				svg.querySelector(`#bay-${bay}-rods-bar`)?.setAttribute('width', String((rods ?? 0) * 0.76));
			}
		};

		update();
		const unsubscribe = gameVariables.subscribe(update);
		return unsubscribe;
	});
</script>

<div class="core-power-board" bind:this={diagram} aria-label="Reactor core power board">
	{@html rawSvg}
</div>

<style>
	.core-power-board {
		width: 100%;
		max-height: 100%;
		min-height: 0;
		height: 100%;
		overflow: hidden;
	}

	.core-power-board :global(svg) {
		display: block;
		width: 100%;
		max-height: 100%;
		min-height: 0;
		height: 100%;
	}

	.core-power-board :global(.core-dots) {
		transform: none;
		transform-origin: 0 0;
	}
</style>
