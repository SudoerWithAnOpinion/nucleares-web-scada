<script lang="ts">
	import rawSvg from '#lib/assets/freight-diagram.svg?raw';
	import reactorCoreSvg from '#lib/assets/icons/reactor-core.svg?raw';
	import pumpSvg from '#lib/assets/icons/pump.svg?raw';
	import steamGeneratorSvg from '#lib/assets/icons/steam-generator.svg?raw';
	import truckSvg from '#lib/assets/icons/truck.svg?raw';
	import { parseGameBoolean } from '#lib/api/game-api.ts';
	import { gameVariables } from '#lib/api/game-api-worker.ts';
	import { condenserValves } from '#lib/api/valve-panel-worker.ts';
	import { setPaddedText, valveColor } from './steam-generator-diagram-state';

	type NodeIcon = 'reactor-core' | 'pump' | 'steam-generator' | 'truck';
	type FreightValve =
		| 'm01'
		| 'm02'
		| 'm03'
		| 'boric-loading'
		| 'diesel-loading'
		| 'naoh-loading';
	type ValveDefinition = { variable?: string; manual: true; label: string };

	const iconSvgs: Record<NodeIcon, string> = {
		'reactor-core': reactorCoreSvg,
		pump: pumpSvg,
		'steam-generator': steamGeneratorSvg,
		truck: truckSvg
	};
	const valveDefinitions: Record<FreightValve, ValveDefinition> = {
		m01: { variable: 'Valve_Q_TANQUE_AGUA', manual: true, label: 'M01' },
		m02: { variable: 'Valve_Q_TANQUE_AGUA_CORE_EXTERNO', manual: true, label: 'M02' },
		m03: { variable: 'Valve_Q_TANQUE_AGUA_MAIN', manual: true, label: 'M03' },
		'boric-loading': {
			variable: 'Camion_Valve_01_Boro',
			manual: true,
			label: 'Boric acid loading'
		},
		'diesel-loading': {
			variable: 'Camion_Valve_03_Fuel',
			manual: true,
			label: 'Diesel loading'
		},
		'naoh-loading': {
			variable: 'Camion_Valve_02_NaOH',
			manual: true,
			label: 'Sodium hydroxide loading'
		}
	};
	const valveNames = Object.keys(valveDefinitions) as FreightValve[];

	let diagram = $state<HTMLDivElement>();
	let menu = $state<{ name: FreightValve; x: number; y: number } | null>(null);

	$effect(() => {
		if (!diagram) return;

		for (const slot of diagram.querySelectorAll<SVGGElement>('[data-node-icon]')) {
			const icon = slot.dataset.nodeIcon as NodeIcon;
			const markup = iconSvgs[icon];
			if (!markup || slot.childElementCount > 0) continue;

			const template = document.createElement('template');
			template.innerHTML = markup;
			const svg = template.content.querySelector<SVGSVGElement>('svg');
			if (!svg) continue;

			svg.setAttribute('x', '-36');
			svg.setAttribute('y', '-36');
			svg.setAttribute('width', '72');
			svg.setAttribute('height', '72');
			svg.setAttribute('aria-hidden', 'true');
			slot.replaceChildren(svg);
		}
	});

	$effect(() => {
		if (!diagram) return;
		const truck = diagram.querySelector<SVGGElement>('[data-truck-icon]');
		if (!truck) return;

		const readFlag = (name: string) => {
			const raw = $gameVariables.values[name];
			if (raw === undefined) return undefined;
			try {
				return parseGameBoolean(raw);
			} catch {
				return undefined;
			}
		};
		const inZone = readFlag('CHEM_TRUCK_IN_ZONE');
		const connected = readFlag('CHEM_TRUCK_CONNECTED');
		truck.classList.toggle('is-in-zone', inZone === true && connected !== true);
		truck.classList.toggle('is-absent', inZone !== true && connected !== true);
		truck.style.color = connected ? '#22c55e' : inZone ? '#facc15' : '#334155';
		truck.setAttribute(
			'aria-label',
			connected ? 'Chemical freight truck connected' : inZone ? 'Chemical freight truck in zone' : 'Chemical freight truck absent'
		);
	});

	$effect(() => {
		if (!diagram) return;
		const panelValves = $condenserValves.valves;

		for (const name of valveNames) {
			const definition = valveDefinitions[name];
			const panelKey = definition.variable
				? Object.keys(panelValves).find(
						(key) => key.toLowerCase() === definition.variable!.toLowerCase()
					)
				: undefined;
			const state = panelKey ? panelValves[panelKey] : undefined;
			const valve = diagram.querySelector<SVGGElement>(`[data-valve="${name}"]`);
			const label = diagram.querySelector(`[data-valve-label="${name}"]`);
			if (!valve || !label) continue;

			const opening =
				state?.opening !== undefined && Number.isFinite(state.opening)
					? Math.max(0, Math.min(100, state.opening))
					: undefined;
			valve.style.setProperty(
				'--valve-fill',
				opening === undefined ? '#64748b' : valveColor(opening)
			);
			valve.classList.toggle('is-opening', state?.actuator === 'OPEN');
			valve.classList.toggle('is-closing', state?.actuator === 'CLOSE');
			valve.classList.toggle('is-stuck', state?.stuck === true);
			valve.classList.toggle('is-manual', definition.manual === true);
			setPaddedText(
				label,
				opening === undefined ? 'UNK %' : `${Math.round(opening).toString().padStart(3, '0')} %`
			);
		}
	});

	function openValveMenu(event: MouseEvent | KeyboardEvent) {
		if (event instanceof KeyboardEvent && event.key !== 'Enter' && event.key !== ' ') return;
		if (!(event.target instanceof Element)) return;
		const valve = event.target.closest<SVGGElement>('[data-valve]');
		const name = valve?.dataset.valve as FreightValve | undefined;
		if (!valve || !name || !valveDefinitions[name]) return;

		event.preventDefault();
		event.stopPropagation();
		const rect = valve.getBoundingClientRect();
		const pointer = event instanceof MouseEvent && (event.type === 'contextmenu' || event.detail !== 0);
		menu = {
			name,
			x: Math.max(8, Math.min(pointer ? event.clientX : rect.right, window.innerWidth - 192)),
			y: Math.max(8, Math.min(pointer ? event.clientY : rect.bottom, window.innerHeight - 96))
		};
	}
</script>

<svelte:window
	onclick={(event) => {
		if (menu && event.target instanceof Element && !event.target.closest('.valve-context-menu')) menu = null;
	}}
	onkeydown={(event) => event.key === 'Escape' && (menu = null)}
/>

<!-- Events are delegated from the valves inside the SVG. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
	class="freight-system"
	role="group"
	bind:this={diagram}
	aria-label="Freight and chemical transfer system"
	oncontextmenu={openValveMenu}
	onclick={openValveMenu}
	onkeydown={openValveMenu}
>
	{@html rawSvg}
</div>

{#if menu}
	<div
		class="valve-context-menu"
		role="menu"
		aria-label={`${valveDefinitions[menu.name].label} valve`}
		style:left={`${menu.x}px`}
		style:top={`${menu.y}px`}
	>
		<div class="valve-menu-name">{valveDefinitions[menu.name].label}</div>
		<div class="valve-menu-divider"></div>
		<p class="valve-message">
			{valveDefinitions[menu.name].manual ? 'Manual Valve' : 'Valve state unavailable'}
		</p>
	</div>
{/if}

<style>
	.freight-system {
		display: flex;
		width: 100%;
		height: 100%;
		align-items: center;
		justify-content: center;
	}

	.freight-system > :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		max-width: 100%;
		max-height: 100%;
	}

	.freight-system :global(.valve:focus:not(:focus-visible)),
	.freight-system :global(.valve:focus) {
		outline: none;
	}

	.freight-system :global([data-truck-icon].is-in-zone) {
		animation: truck-in-zone 1s steps(2, end) infinite;
	}

	.freight-system :global([data-truck-icon].is-absent path) {
		fill: none;
		stroke: #ffffff;
		stroke-dasharray: 18 12;
		stroke-width: 8;
	}

	.valve-context-menu {
		position: fixed;
		z-index: 50;
		width: 176px;
		padding: 8px;
		border: 1px solid #475569;
		background: #1e293b;
		box-shadow: 0 10px 30px rgb(0 0 0 / 45%);
		color: #e2e8f0;
		font-family: 'Chakra Petch', sans-serif;
	}

	.valve-menu-name {
		padding: 3px 6px;
		font-size: 13px;
		font-weight: 600;
		text-transform: uppercase;
	}

	.valve-menu-divider {
		height: 1px;
		margin: 6px 0;
		background: #475569;
	}

	.valve-message {
		margin: 0;
		padding: 4px 6px 6px;
		color: #cbd5e1;
		font-size: 12px;
	}

	@keyframes truck-in-zone {
		50% {
			opacity: 0.3;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.freight-system :global([data-truck-icon].is-in-zone) {
			animation: none;
		}
	}
</style>
