<script lang="ts">
	import { tick } from 'svelte';
	import type { Action } from 'svelte/action';
	import rawSvg from '#lib/assets/chemical-system/chem-diagram.svg?raw';
	import { setPumpOrderedSpeed } from '#lib/api/game-api.ts';
	import { gameVariables } from '#lib/api/game-api-worker.ts';
	import { condenserValves } from '#lib/api/valve-panel-worker.ts';
	import { setPaddedText, valveColor } from './steam-generator-diagram-state';

	type PumpName = 'dosing' | 'cleaning' | 'filtering';
	type ValveName =
		| 'boron-purge'
		| 'naoh'
		| 'naoh-purge'
		| 'water'
		| 'return'
		| 'outlet';
	type PumpState = {
		speed?: number;
		orderedSpeed?: number;
		rate?: number;
		orderedRate?: number;
		stopped?: boolean;
		uninstalled?: boolean;
		destroyed?: boolean;
		dry?: boolean;
		flooded?: boolean;
		overloaded?: boolean;
		underConstruction?: boolean;
		maintenanceRequired?: boolean;
	};
	type ValveState = {
		opening?: number;
		actuator?: 'OPEN' | 'CLOSE';
		opened?: boolean;
		closed?: boolean;
		bypassMode?: boolean;
		stuck?: boolean;
		manual?: boolean;
	};
	type DiagramState = {
		pumps?: Partial<Record<PumpName, PumpState>>;
		valves?: Partial<Record<ValveName, ValveState>>;
		boronPct?: number;
		naohPct?: number;
		waterPct?: number;
	};

	let { diagram = {} }: { diagram?: DiagramState } = $props();
	function vesselPercent(name: string) {
		const { filled, capacity } = $condenserValves.vessels[name] ?? {};
		if (filled === undefined || capacity === undefined || capacity <= 0) return undefined;
		return Math.max(0, Math.min(100, (filled / capacity) * 100));
	}
	let boronPct = $derived(vesselPercent('BORIC ACID'));
	let naohPct = $derived(vesselPercent('SODIUM HYDROXIDE'));
	let waterPct = $derived(vesselPercent('RINSE TANK'));
	const dosingRateVariable = 'CHEM_BORON_DOSAGE_ORDERED_RATE';
	const maxDosingRate = 50;
	function batchNumber(name: string) {
		const raw = $gameVariables.values[name];
		if (raw === undefined || raw.trim() === '') return undefined;
		const value = Number(raw);
		return Number.isFinite(value) ? value : undefined;
	}
	let dosingPump = $derived.by(() => {
		const panel = $condenserValves.pumps.BC_0_QUIMICA_DOSIFICADORA;
		const flow = panel?.flow;
		return {
			...diagram.pumps?.dosing,
			...(panel
				? {
						speed: flow && flow[1] > 0 ? Math.max(0, Math.min(100, (flow[0] / flow[1]) * 100)) : undefined,
						dry: panel.dry,
						flooded: panel.flooded,
						overloaded: panel.overloaded,
						destroyed: panel.destroyed,
						underConstruction: panel.underConstruction,
						maintenanceRequired: panel.maintenanceRequired
					}
				: {}),
			rate: batchNumber('CHEM_BORON_DOSAGE_ACTUAL'),
			orderedRate: batchNumber('CHEM_BORON_DOSAGE_ORDERED')
		};
	});
	let filteringPump = $derived.by(() => {
		const panel = $condenserValves.pumps.BC_0_QUIMICA_CIRCULACION_QUIMICA;
		const status = batchNumber('CHEMICAL_FILTER_PUMP_STATUS');
		return {
			...diagram.pumps?.filtering,
			...panel,
			speed: batchNumber('CHEM_BORON_FILTER_ACTUAL') ?? diagram.pumps?.filtering?.speed,
			orderedSpeed: batchNumber('CHEM_BORON_FILTER_ORDERED') ?? diagram.pumps?.filtering?.orderedSpeed,
			stopped: status === undefined ? diagram.pumps?.filtering?.stopped : status === 0,
			uninstalled: status === undefined ? diagram.pumps?.filtering?.uninstalled : status === 4
		};
	});
	let cleaningPump = $derived.by(() => {
		const panel = $condenserValves.pumps.BC_1_QUIMICA_CIRCULACION_QUIMICA;
		const status = batchNumber('CHEMICAL_CLEANING_PUMP_STATUS');
		return {
			...diagram.pumps?.cleaning,
			...panel,
			speed: panel?.flow?.[0] ?? diagram.pumps?.cleaning?.speed,
			stopped: status === undefined ? diagram.pumps?.cleaning?.stopped : status === 0,
			uninstalled: status === undefined ? diagram.pumps?.cleaning?.uninstalled : status === 4
		};
	});
	const valveDefinitions: Record<ValveName, { variable: string; manual: boolean }> = {
		'boron-purge': { variable: 'BORO_VALVULA_PURGA', manual: true },
		naoh: { variable: 'NAOH_VALVE_01', manual: true },
		'naoh-purge': { variable: 'NAOH_VALVULA_PURGA', manual: true },
		water: { variable: 'AGUA_VALVE_01', manual: true },
		return: { variable: 'Core_Valve_02', manual: true },
		outlet: { variable: 'Core_Valve_01', manual: true }
	};
	function panelValve(variable: string) {
		const key = Object.keys($condenserValves.valves).find(
			(name) => name.toLowerCase() === variable.toLowerCase()
		);
		return key ? $condenserValves.valves[key] : undefined;
	}
	let diagramState = $derived({
		...diagram,
		boronPct,
		naohPct,
		waterPct,
		pumps: { ...diagram.pumps, dosing: dosingPump, filtering: filteringPump, cleaning: cleaningPump },
		valves: Object.fromEntries(
			(['boron-purge', 'naoh', 'naoh-purge', 'water', 'return', 'outlet'] as const).map((name) => [
				name,
				{
					...diagram.valves?.[name],
					...(panelValve(valveDefinitions[name].variable) ?? {}),
					manual: valveDefinitions[name].manual
				}
			])
		) as Partial<Record<ValveName, ValveState>>
	});
	const pumpNames: PumpName[] = ['dosing', 'cleaning', 'filtering'];
	const valveNames: ValveName[] = [
		'boron-purge',
		'naoh',
		'naoh-purge',
		'water',
		'return',
		'outlet'
	];
	const labels = {
		dosing: 'Dosing',
		cleaning: 'Cleaning',
		filtering: 'Filtering',
		'boron-purge': 'Boron purge',
		naoh: 'NaOH',
		'naoh-purge': 'NaOH purge',
		water: 'Water',
		return: 'Return',
		outlet: 'Outlet'
	};

	const applyDiagramState: Action<HTMLDivElement, DiagramState> = (node, state) => {
		const update = (next: DiagramState) => {
			for (const [id, percent] of [
				['boron-level', next.boronPct],
				['naoh-level', next.naohPct],
				['water-level', next.waterPct]
			] as const) {
				const label = node.querySelector(`#${id}`);
				if (label) {
					setPaddedText(
						label,
						percent === undefined ? '-- %' : `${Math.round(percent).toString().padStart(3, '0')} %`
					);
				}
			}
			for (const name of pumpNames) {
				const pump = node.querySelector<SVGGElement>(`[data-pump="${name}"]`);
				const label = node.querySelector(`[data-pump-label="${name}"]`);
				if (!pump || !label) continue;
				const data = next.pumps?.[name] ?? {};
				const speed =
					data.speed !== undefined && Number.isFinite(data.speed)
						? Math.max(0, Math.min(100, data.speed))
						: undefined;
				const stopped =
					speed === undefined || speed <= 0.5 || !!data.stopped || !!data.destroyed || !!data.uninstalled || !!data.underConstruction;
				const change =
					name === 'dosing' && data.rate !== undefined && data.orderedRate !== undefined
						? data.orderedRate - data.rate
						: speed !== undefined && data.orderedSpeed !== undefined && Number.isFinite(data.orderedSpeed)
						? data.orderedSpeed - speed
						: 0;
				pump.classList.toggle('is-stopped', stopped);
				pump.classList.toggle('is-uninstalled', data.uninstalled === true);
				pump.classList.toggle('is-destroyed', data.destroyed === true);
				pump.classList.toggle('is-dry', data.dry === true);
				pump.classList.toggle('is-flooded', data.flooded === true);
				pump.classList.toggle('is-overloaded', data.overloaded === true);
				pump.classList.toggle('is-under-construction', data.underConstruction === true);
				pump.classList.toggle('needs-maintenance', data.maintenanceRequired === true);
				pump.classList.toggle('is-speeding-up', change >= 0.5);
				pump.classList.toggle('is-slowing-down', change <= -0.5);
				pump.style.setProperty('--spin-state', stopped ? 'paused' : 'running');
				pump.style.setProperty('--spin-duration', `${30 - ((speed ?? 0) / 100) * 27}s`);
				const status = data.uninstalled
					? 'NOT INSTALLED'
					: name === 'dosing'
						? data.rate === undefined
							? 'UNKNOWN'
							: `${Math.round(data.rate).toString().padStart(3, '0')} g/min`
						: data.stopped
							? 'OFF'
							: speed === undefined
								? 'UNKNOWN'
								: speed <= 0
									? 'OFF'
									: `${Math.round(speed).toString().padStart(3, '0')} %`;
				setPaddedText(label, status);
			}

			for (const name of valveNames) {
				const valve = node.querySelector<SVGGElement>(`[data-valve="${name}"]`);
				const label = node.querySelector(`[data-valve-label="${name}"]`);
				if (!valve || !label) continue;
				const data = next.valves?.[name] ?? {};
				const opening =
					data.opening !== undefined && Number.isFinite(data.opening)
						? Math.max(0, Math.min(100, data.opening))
						: undefined;
				valve.style.setProperty('--valve-fill', opening === undefined ? '#64748b' : valveColor(opening));
				valve.classList.toggle('is-opening', data.actuator === 'OPEN');
				valve.classList.toggle('is-closing', data.actuator === 'CLOSE');
				valve.classList.toggle('is-stuck', data.stuck === true);
				valve.classList.toggle('is-manual', data.manual === true);
				setPaddedText(
					label,
					opening === undefined ? 'UNK %' : `${Math.round(opening).toString().padStart(3, '0')} %`
				);
			}
		};
		update(state);
		return { update };
	};

	let menu = $state<{ kind: 'pump'; name: PumpName; x: number; y: number } | { kind: 'valve'; name: ValveName; x: number; y: number } | null>(null);
	let requestedSpeed = $state(0);
	let operationError = $state('');
	let pending = $state(false);
	let keyboardTrigger: SVGGElement | null = null;
	let selectedPump = $derived(menu?.kind === 'pump' ? diagramState.pumps[menu.name] : undefined);

	function openMenu(event: MouseEvent | KeyboardEvent) {
		if (event instanceof KeyboardEvent && event.key !== 'Enter' && event.key !== ' ') return;
		if (!(event.target instanceof Element)) return;
		const target = event.target.closest<SVGGElement>('[data-pump], [data-valve]');
		if (!target) return;
		const pumpName = pumpNames.find((name) => name === target.dataset.pump);
		const valveName = valveNames.find((name) => name === target.dataset.valve);
		if (!pumpName && !valveName) return;
		event.preventDefault();
		event.stopPropagation();
		keyboardTrigger = event instanceof KeyboardEvent ? target : null;
		const rect = target.getBoundingClientRect();
		const pointerEvent = event instanceof MouseEvent && (event.type === 'contextmenu' || event.detail !== 0);
		const x = pointerEvent ? event.clientX : rect.right;
		const y = pointerEvent ? event.clientY : rect.bottom;
		const width = pumpName ? 336 : 192;
		const position = {
			x: Math.max(8, Math.min(x, window.innerWidth - width)),
			y: Math.max(8, Math.min(y, window.innerHeight - 230))
		};
		operationError = '';
		if (pumpName) {
			const pump = diagramState.pumps[pumpName];
			requestedSpeed =
				pumpName === 'dosing'
					? Math.max(0, Math.min(maxDosingRate, pump?.orderedRate ?? 0))
					: pump?.orderedSpeed ?? 0;
			menu = { kind: 'pump', name: pumpName, ...position };
		} else if (valveName) {
			menu = { kind: 'valve', name: valveName, ...position };
		}
		if (keyboardTrigger) {
			void tick().then(() => {
				if (menu && keyboardTrigger === target) {
					document.querySelector<HTMLButtonElement>('.chemical-menu button:not(:disabled)')?.focus();
				}
			});
		}
	}

	async function operateChemicalPump(name: PumpName, speed: number): Promise<void> {
		if (name === 'dosing') {
			if (!Number.isFinite(speed) || speed < 0 || speed > maxDosingRate) {
				throw new Error(`Dosing rate must be between 0 and ${maxDosingRate} g/min.`);
			}
			await setPumpOrderedSpeed(dosingRateVariable, speed);
			return;
		}
		if (name === 'filtering') {
			await setPumpOrderedSpeed('CHEM_BORON_FILTER_ORDERED_SPEED', speed);
			return;
		}
		throw new Error(`${labels[name]} pump speed ${speed}% is unavailable: chemical system API mapping is not configured.`);
	}

	async function operatePump(speed: number) {
		if (!menu || menu.kind !== 'pump' || pending) return;
		if (selectedPump?.destroyed) {
			operationError = 'This pump is destroyed.';
			return;
		}
		requestedSpeed = speed;
		pending = true;
		operationError = '';
		try {
			await operateChemicalPump(menu.name, speed);
		} catch (error) {
			operationError = error instanceof Error ? error.message : 'Pump operation failed.';
		} finally {
			pending = false;
		}
	}
</script>

<svelte:window
	onclick={(event) => {
		if (menu && event.target instanceof Element && !event.target.closest('.chemical-menu')) menu = null;
	}}
	onkeydown={(event) => {
		if (event.key === 'Escape' && menu) {
			menu = null;
			keyboardTrigger?.focus();
			keyboardTrigger = null;
		}
	}}
/>

<!-- Events are delegated from the controls inside the SVG. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
	class="schematic-wrapper"
	class:menu-open={menu !== null}
	role="group"
	aria-label="Chemical system diagram"
	use:applyDiagramState={diagramState}
	onclick={openMenu}
	oncontextmenu={openMenu}
	onkeydown={openMenu}
>
	{@html rawSvg}
</div>

{#if menu}
	<div
		class:chemical-pump-menu={menu.kind === 'pump'}
		class="chemical-menu"
		role="menu"
		aria-label={`${labels[menu.name]} ${menu.kind} controls`}
		style:left={`${menu.x}px`}
		style:top={`${menu.y}px`}
	>
		<div class="menu-name">
			<span>{labels[menu.name]} {menu.kind}</span>
			{#if menu.kind === 'pump'}<span>{requestedSpeed}{menu.name === 'dosing' ? ' g/min' : '%'}</span>{/if}
		</div>
		<div class="menu-divider"></div>
		{#if menu.kind === 'valve'}
			<p class="manual-valve-message">Manual Valve</p>
		{:else}
			{#if menu.name === 'dosing'}
				<div class="menu-heading">
					<span>Reported setpoint</span>
					<span>{selectedPump?.orderedRate === undefined ? 'UNKNOWN' : `${selectedPump.orderedRate} g/min`}</span>
				</div>
			{/if}
			<label class="pump-speed-slider">
				<span>{menu.name === 'dosing' ? 'Requested dosage (g/min)' : 'Requested speed'}</span>
				<input type="range" min="0" max={menu.name === 'dosing' ? maxDosingRate : 100} step="1" disabled={pending || selectedPump?.destroyed} bind:value={requestedSpeed} onchange={() => operatePump(requestedSpeed)} />
			</label>
			<div class="pump-speed-presets">
				{#each menu.name === 'dosing' ? [{ label: 'STOP', speed: 0 }, { label: 'SLOW', speed: 10 }, { label: 'MEDIUM', speed: 25 }, { label: 'FAST', speed: 50 }] : [{ label: 'STOP', speed: 0 }, { label: 'SLOW', speed: 25 }, { label: 'MEDIUM', speed: 50 }, { label: 'FAST', speed: 100 }] as preset}
					<button type="button" role="menuitem" disabled={pending || selectedPump?.destroyed} onclick={() => operatePump(preset.speed)}>
						<span>{preset.label}</span><span>{preset.speed}{menu.name === 'dosing' ? ' g/min' : '%'}</span>
					</button>
				{/each}
			</div>
		{/if}
		{#if operationError}<p class="menu-error" role="alert">{operationError}</p>{/if}
	</div>
{/if}

<style>
	.schematic-wrapper { display: flex; width: 100%; height: 100%; align-items: center; justify-content: center; }
	.schematic-wrapper :global(svg) { display: block; width: 100%; height: 100%; max-width: 100%; max-height: 100%; }
	.schematic-wrapper :global(.pump:focus:not(:focus-visible)),
	.schematic-wrapper :global(.valve:focus:not(:focus-visible)),
	.schematic-wrapper.menu-open :global(.pump:focus),
	.schematic-wrapper.menu-open :global(.valve:focus) { outline: none; }
	.chemical-menu {
		position: fixed; z-index: 50; box-sizing: border-box; width: 192px; max-width: calc(100vw - 16px);
		padding: 8px; border: 1px solid #475569; background: #1e293b;
		box-shadow: 0 10px 30px rgb(0 0 0 / 45%); color: #e2e8f0; font-family: 'Chakra Petch', sans-serif;
	}
	.chemical-pump-menu { width: 336px; }
	.menu-name { display: flex; justify-content: space-between; gap: 12px; padding: 3px 6px; font-size: 13px; font-weight: 600; text-transform: uppercase; }
	.menu-name span:last-child, .menu-heading { color: #94a3b8; }
	.menu-divider { height: 1px; margin: 6px 0; background: #475569; }
	.menu-heading { display: flex; justify-content: space-between; padding: 2px 6px 5px; font-size: 10px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; }
	.chemical-menu button { display: flex; align-items: center; gap: 8px; width: 100%; padding: 5px 14px; border: 0; background: transparent; color: #e2e8f0; font: inherit; font-size: 12px; font-weight: 600; text-align: left; }
	.chemical-menu button:hover, .chemical-menu button:focus-visible { background: #334155; outline: none; }
	.chemical-menu button:disabled { cursor: not-allowed; opacity: .5; }
	.pump-speed-slider { display: grid; gap: 7px; padding: 2px 6px 9px; color: #94a3b8; font-size: 10px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; }
	.pump-speed-slider input { width: 100%; accent-color: #facc15; }
	.pump-speed-presets { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2px; }
	.pump-speed-presets button { flex-direction: column; gap: 1px; justify-content: space-between; padding: 6px 4px; text-align: center; }
	.manual-valve-message { margin: 0; padding: 4px 6px 6px; color: #cbd5e1; font-size: 12px; }
	.menu-error { margin: 6px 6px 2px; color: #fca5a5; font-size: 11px; line-height: 1.25; }
</style>
