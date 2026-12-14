<script lang="ts">
	import rawSvg from '#lib/assets/electric-transformers.svg?raw';
	import { gameVariables } from '#lib/api/game-api-worker.ts';

	type ConnectionState = boolean | undefined;

	let diagram = $state<HTMLDivElement>();
	let installedSlots = $derived(
		new Set($gameVariables.inventory.transformers.map(({ slot }) => slot))
	);
	let connectionStates = $derived.by(
		() => [undefined, undefined, undefined] satisfies ConnectionState[]
	);
	let transformerVoltage = $derived.by(() => {
		const rawValue = $gameVariables.values.POWER_DEMAND_MW;
		const value = Number(rawValue);
		if (rawValue === undefined || !Number.isFinite(value)) return undefined;
		return value > 0 ? '220' : '000';
	});
	let transformerCapacity = $derived.by(() => {
		if ($gameVariables.updatedAt === null) return undefined;
		const kilowatts = $gameVariables.inventory.transformers.reduce(
			(total, transformer) => total + transformer.capacityKw,
			0
		);
		const megawatts = kilowatts > 9999;
		return {
			megawatts,
			value: megawatts
				? Math.round(kilowatts / 1000).toString().padStart(4, '0')
				: Math.round(kilowatts).toString().padStart(4, '0')
		};
	});

	function setUnitState(svg: SVGSVGElement, selector: string, active: boolean) {
		const label = svg.querySelector<SVGTextElement>(selector);
		label?.style.setProperty('fill', active ? '#22c55e' : '#64748b');
		label?.style.setProperty('opacity', active ? '1' : '0.35');
	}

	$effect(() => {
		const svg = diagram?.querySelector('svg');
		if (!svg) return;

		const voltage = svg.querySelector<SVGTextElement>('#voltage-val');
		if (voltage) {
			voltage.textContent = transformerVoltage ?? '---';
			voltage.style.opacity = transformerVoltage === undefined ? '0.2' : '1';
		}
		const capacity = svg.querySelector<SVGTextElement>('#max-capacity-val');
		if (capacity) {
			capacity.textContent = transformerCapacity?.value ?? '----';
			capacity.style.opacity = transformerCapacity ? '1' : '0.2';
			setUnitState(svg, '#max-capacity-kw', !transformerCapacity?.megawatts);
			setUnitState(svg, '#max-capacity-mw', transformerCapacity?.megawatts ?? false);
		}
		const delivered = svg.querySelector<SVGTextElement>('#power-delivered-val');
		if (delivered && $gameVariables.updatedAt === null) {
			delivered.textContent = '----';
			delivered.style.opacity = '0.2';
		}

		connectionStates.forEach((connected, index) => {
			const number = String(index + 1).padStart(2, '0');
			const installed = installedSlots.has(index + 1);
			const tile = svg.querySelector<SVGRectElement>(`#transformer-${number}`);
			const label = svg.querySelector<SVGTextElement>(`#transformer-label-${number}`);

			tile?.setAttribute(
				'fill',
				connected === true ? '#16a34a' : installed ? '#718096' : '#475569'
			);
			label?.style.setProperty('fill', installed ? '#f8fafc' : '#1e242b');
		});
	});
</script>

<div class="diagram" bind:this={diagram} aria-label="Electric transformers">
	{@html rawSvg}
</div>

<style>
	.diagram {
		display: flex;
		width: 100%;
		height: 100%;
		align-items: flex-start;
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
