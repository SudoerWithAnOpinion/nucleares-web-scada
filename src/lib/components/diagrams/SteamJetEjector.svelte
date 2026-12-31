<script lang="ts">
	import rawSvg from '#lib/assets/steam-jet-ejector.svg?raw';
	import steamGeneratorIcon from '#lib/assets/icons/steam-generator.svg';
	import turbineIcon from '#lib/assets/icons/turbine.svg';
	import condenserIcon from '#lib/assets/icons/condenser.svg';
	import ejectorIcon from '#lib/assets/icons/ejector.svg';
	import {
		operateCondenserVacuumPump,
		parseGameBoolean,
		setValveOrderedOpening
	} from '#lib/api/game-api.ts';
	import { gameVariables } from '#lib/api/game-api-worker.ts';
	import {
		condenserValves,
		operatePanelValve,
		valveOperationState,
		type ValveOperation
	} from '#lib/api/valve-panel-worker.ts';
	import {
		applySteamJetEjectorDiagramState,
		steamJetEjectorValves,
		valveTargetMotion,
		type SteamJetEjectorValve
	} from './steam-jet-ejector-diagram-state';

	/*
	 * Valve panel names for the remaining valves are configurable until their API names are confirmed.
	 */
	const defaultValveVariables: Partial<Record<SteamJetEjectorValve, string>> = {
		'bypass-a': 'VALVULA_REF_BYPASS_TUR_CS_01',
		'bypass-b': 'VALVULA_REF_BYPASS_TUR_CS_02',
		'bypass-c': 'VALVULA_REF_BYPASS_TUR_CS_03',
		return: 'VALVULA_RETORNO_CONDENSADOR',
		'pump-suction': 'VALVULA_ENTRADA_BOMBA_VACIO',
		'condenser-suction': 'VALVULA_VACIO_CONDENSADOR',
		vent: 'VALVULA_VENTEO_TANQUE_RETENCION'
	};
	const openingVariables: Partial<Record<SteamJetEjectorValve, string>> = {
		'bypass-a': 'STEAM_TURBINE_0_BYPASS',
		'bypass-b': 'STEAM_TURBINE_1_BYPASS',
		'bypass-c': 'STEAM_TURBINE_2_BYPASS',
		return: 'STEAM_EJECTOR_CONDENSER_RETURN_VALVE',
		'startup-steam': 'STEAM_EJECTOR_STARTUP_MOTIVE_VALVE',
		'operating-steam': 'STEAM_EJECTOR_OPERATIONAL_MOTIVE_VALVE'
	};
	const pumpPowerOptions = [
		{ label: 'ON', value: 'START', active: true },
		{ label: 'OFF', value: 'STOP', active: false }
	] as const;
	const pumpModeOptions = [
		{ label: 'STARTUP', value: 'STARTUP', state: 'STARTUP' },
		{ label: 'OPERATIONAL', value: 'OPERATIONAL', state: 'OPERACIONAL' }
	] as const;

	interface Props {
		valveVariables?: Partial<Record<SteamJetEjectorValve, string>>;
		retentionTankPct?: number;
		ejectorPct?: number;
	}

	let { valveVariables = {}, retentionTankPct, ejectorPct }: Props = $props();
	let variables = $derived({ ...defaultValveVariables, ...valveVariables });

	function readInstalled(variable: string): boolean | undefined {
		const rawValue = $gameVariables.values[variable];
		if (rawValue === undefined) return undefined;
		try {
			return parseGameBoolean(rawValue);
		} catch {
			return undefined;
		}
	}

	function readPercent(variable: string): number | undefined {
		const rawValue = $gameVariables.values[variable];
		const value = Number(rawValue);
		return rawValue === undefined || rawValue.trim() === '' || !Number.isFinite(value)
			? undefined
			: Math.max(0, Math.min(100, value));
	}

	let valveStates = $derived(
		Object.fromEntries(
			steamJetEjectorValves.map((id) => {
				const variable = variables[id];
				const panelValve = variable ? $condenserValves.valves[variable] : undefined;
				const openingVariable = openingVariables[id];
				const actual = openingVariable ? readPercent(`${openingVariable}_ACTUAL`) : undefined;
				const ordered = openingVariable ? readPercent(`${openingVariable}_ORDERED`) : undefined;
				return [
					id,
					{
						...panelValve,
						...(openingVariable
							? {
									opening: actual ?? panelValve?.opening,
									actuator: panelValve ? panelValve.actuator : valveTargetMotion(actual, ordered)
								}
							: {})
					}
				];
			})
		)
	);

	let vacuumPumpActive = $derived(readInstalled('CONDENSER_VACUUM_PUMP_ACTIVE'));
	let vacuumPumpMode = $derived.by(() => {
		const mode = $gameVariables.values.CONDENSER_VACUUM_PUMP_MODE?.trim().toUpperCase();
		return mode === 'STARTUP' || mode === 'OPERACIONAL' ? mode : undefined;
	});
	let retentionTankLevel = $derived.by(() => {
		const { filled, capacity } = $condenserValves.vessels['Condenser Retention Tank'] ?? {};
		if (filled === undefined || capacity === undefined || capacity <= 0) return retentionTankPct;
		return Math.max(0, Math.min(100, (filled / capacity) * 100));
	});

	let diagramState = $derived({
		valves: valveStates,
		retentionTankPct: retentionTankLevel,
		ejectorPct,
		vacuumPumpActive,
		sgInstalled: {
			a: numberInstalled('COOLANT_SEC_0_PRESSURE') ?? false,
			b: numberInstalled('COOLANT_SEC_1_PRESSURE') ?? false,
			c: numberInstalled('COOLANT_SEC_2_PRESSURE') ?? false
		},
		turbinesInstalled: {
			a: readInstalled('STEAM_TURBINE_0_INSTALLED') ?? false,
			b: readInstalled('STEAM_TURBINE_1_INSTALLED') ?? false,
			c: readInstalled('STEAM_TURBINE_2_INSTALLED') ?? false
		}
	});

	function numberInstalled(variable: string): boolean | undefined {
		const rawValue = $gameVariables.values[variable];
		const value = Number(rawValue);
		return rawValue === undefined || !Number.isFinite(value) ? undefined : value > 0;
	}

	type ValveMenu = { valve: SteamJetEjectorValve; x: number; y: number };
	let valveMenu = $state<ValveMenu | null>(null);
	let valveMenuOpening = $state(0);
	let valveOperationPending = $state(false);
	let valveOperationError = $state('');
	let pumpMenu = $state<{ x: number; y: number } | null>(null);
	let pumpOperationPending = $state(false);
	let pumpOperationError = $state('');
	let activeValveOperation = $derived(
		valveMenu
			? valveOperationState($condenserValves.valves[variables[valveMenu.valve] ?? ''] ?? {})
			: undefined
	);
	let activeValveBypassed = $derived(
		valveMenu
			? Boolean($condenserValves.valves[variables[valveMenu.valve] ?? '']?.bypassMode)
			: false
	);
	let activeValveStuck = $derived(
		valveMenu
			? Boolean($condenserValves.valves[variables[valveMenu.valve] ?? '']?.stuck)
			: false
	);

	function showValveMenu(event: MouseEvent) {
		const target = event.target;
		if (!(target instanceof Element)) return;
		if (target.closest('#node-vacuum-pump')) {
			event.preventDefault();
			valveMenu = null;
			pumpOperationError = '';
			pumpMenu = {
				x: Math.max(8, Math.min(event.clientX, window.innerWidth - 190)),
				y: Math.max(8, Math.min(event.clientY, window.innerHeight - 230))
			};
			return;
		}
		const element = target.closest<SVGGElement>('.valve[id]');
		const valve = element?.id.replace(/^valve-/, '') as SteamJetEjectorValve | undefined;
		if (!valve || !steamJetEjectorValves.includes(valve)) return;
		event.preventDefault();
		pumpMenu = null;
		valveOperationError = '';
		const openingVariable = openingVariables[valve];
		if (openingVariable) {
			valveMenuOpening =
				readPercent(`${openingVariable}_ORDERED`) ??
				readPercent(`${openingVariable}_ACTUAL`) ??
				0;
		}
		valveMenu = {
			valve,
			x: Math.max(8, Math.min(event.clientX, window.innerWidth - (openingVariable ? 328 : 190))),
			y: Math.max(8, Math.min(event.clientY, window.innerHeight - (openingVariable ? 250 : 210)))
		};
	}

	async function operateVacuumPump(control: Parameters<typeof operateCondenserVacuumPump>[0]) {
		if (!pumpMenu || pumpOperationPending) return;
		pumpOperationPending = true;
		pumpOperationError = '';
		try {
			await operateCondenserVacuumPump(control);
		} catch (error) {
			pumpOperationError = error instanceof Error ? error.message : 'Vacuum pump operation failed.';
		} finally {
			pumpOperationPending = false;
		}
	}

	async function setValveOpening(opening: number) {
		if (!valveMenu || valveOperationPending) return;
		const variable = openingVariables[valveMenu.valve];
		if (!variable) return;

		valveMenuOpening = opening;
		valveOperationPending = true;
		valveOperationError = '';
		try {
			await setValveOrderedOpening(`${variable}_ORDERED`, opening);
		} catch (error) {
			valveOperationError = error instanceof Error ? error.message : 'Valve opening request failed.';
		} finally {
			valveOperationPending = false;
		}
	}

	async function operateValve(operation: ValveOperation) {
		if (!valveMenu || valveOperationPending) return;
		const variable = variables[valveMenu.valve];
		if (!variable) {
			valveOperationError = 'Valve API variable has not been configured.';
			return;
		}
		valveOperationPending = true;
		valveOperationError = '';
		try {
			await operatePanelValve(variable, operation);
			valveMenu = null;
		} catch (error) {
			valveOperationError = error instanceof Error ? error.message : 'Valve operation failed.';
		} finally {
			valveOperationPending = false;
		}
	}

	function setIcons(node: HTMLDivElement) {
		const icons: Record<string, string> = {
			'icon-sg-a': steamGeneratorIcon,
			'icon-sg-b': steamGeneratorIcon,
			'icon-sg-c': steamGeneratorIcon,
			'icon-turbine-a': turbineIcon,
			'icon-turbine-b': turbineIcon,
			'icon-turbine-c': turbineIcon,
			'icon-condenser': condenserIcon,
			'icon-ejector': ejectorIcon
		};
		const update = () => {
			for (const [id, href] of Object.entries(icons)) {
				node.querySelector(`#${id}`)?.setAttribute('href', href);
			}
		};
		const observer = new MutationObserver(update);
		observer.observe(node, { childList: true });
		update();
		return { destroy: () => observer.disconnect() };
	}
</script>

<svelte:window
	onclick={(event) => {
		if (
			valveMenu &&
			event.target instanceof Element &&
			!event.target.closest('.valve-context-menu')
		) {
			valveMenu = null;
		}
		if (pumpMenu && event.target instanceof Element && !event.target.closest('.pump-context-menu')) {
			pumpMenu = null;
		}
	}}
	onkeydown={(event) => {
		if (event.key === 'Escape') {
			valveMenu = null;
			pumpMenu = null;
		}
	}}
/>

<div
	class="schematic-wrapper"
	role="group"
	aria-label="Steam jet ejector diagram"
	use:setIcons
	use:applySteamJetEjectorDiagramState={diagramState}
	oncontextmenu={showValveMenu}
>
	{@html rawSvg}
</div>

{#if valveMenu}
	<div
		class="valve-context-menu"
		class:opening-context-menu={Boolean(openingVariables[valveMenu.valve])}
		role="menu"
		aria-label={`${valveMenu.valve} valve operations`}
		style:left={`${valveMenu.x}px`}
		style:top={`${valveMenu.y}px`}
	>
		<div class="valve-menu-name">
			{#if valveMenu.valve.startsWith('bypass-')}
				<span>Bypass</span>
				<span>{valveMenu.valve.slice(-1).toUpperCase()}</span>
			{:else}
				<span>Steam jet ejector</span>
				<span class="capitalize">{valveMenu.valve.replaceAll('-', ' ')}</span>
			{/if}
		</div>
		<div class="valve-menu-divider"></div>
		{#if openingVariables[valveMenu.valve]}
			{#if activeValveBypassed || activeValveStuck}
				<div class="valve-menu-heading">
					{#if activeValveBypassed}<span class="valve-menu-bypassed">[BYPASSED]</span>{/if}
					{#if activeValveStuck}<span class="valve-menu-stuck">[STUCK]</span>{/if}
				</div>
			{/if}
			<label class="valve-opening-slider">
				<span>Requested opening: {valveMenuOpening}%</span>
				<input
					type="range"
					min="0"
					max="100"
					step="1"
					disabled={valveOperationPending}
					bind:value={valveMenuOpening}
					onchange={() => setValveOpening(valveMenuOpening)}
				/>
			</label>
			<div class="valve-opening-steps">
				{#each [-10, -5, -1, 1, 5, 10] as step}
					<button
						type="button"
						role="menuitem"
						aria-label={`${step < 0 ? 'Decrease' : 'Increase'} opening by ${Math.abs(step)}%`}
						disabled={valveOperationPending ||
							(step < 0 ? valveMenuOpening <= 0 : valveMenuOpening >= 100)}
						onclick={() => setValveOpening(Math.max(0, Math.min(100, valveMenuOpening + step)))}
					>
						{#if step < 0}
							<svg viewBox="0 0 8 12" aria-hidden="true"><path d="M6 1 1 6l5 5" /></svg>
						{/if}
						<span>{Math.abs(step)}%</span>
						{#if step > 0}
							<svg viewBox="0 0 8 12" aria-hidden="true"><path d="m2 1 5 5-5 5" /></svg>
						{/if}
					</button>
				{/each}
			</div>
			<div class="valve-opening-presets">
				{#each [0, 25, 50, 100] as opening}
					<button
						type="button"
						role="menuitem"
						disabled={valveOperationPending}
						onclick={() => setValveOpening(opening)}
					>{opening}%</button>
				{/each}
			</div>
		{:else}
			<div class="valve-menu-heading">
				<span>Operations</span>
				{#if activeValveBypassed}<span class="valve-menu-bypassed">[BYPASSED]</span>{/if}
				{#if activeValveStuck}<span class="valve-menu-stuck">[STUCK]</span>{/if}
			</div>
			{#each ['OPEN', 'OFF', 'CLOSE'] as operation}
				<button
					type="button"
					role="menuitem"
					disabled={valveOperationPending || !variables[valveMenu.valve]}
					onclick={() => operateValve(operation as ValveOperation)}
				>
					<span
						class="valve-menu-state"
						class:is-active={activeValveOperation?.operation === operation}
						class:is-complete={activeValveOperation?.complete &&
							activeValveOperation.operation === operation}
						class:is-moving={!activeValveOperation?.complete &&
							operation !== 'OFF' &&
							activeValveOperation?.operation === operation}
						class:is-closing={activeValveOperation?.operation === 'CLOSE' &&
							operation === 'CLOSE'}
					></span>
					<span>{operation}</span>
				</button>
			{/each}
			{#if !variables[valveMenu.valve] && !valveOperationError}
				<p class="valve-menu-error">API variable not configured.</p>
			{/if}
		{/if}
		{#if valveOperationError}<p class="valve-menu-error" role="alert">{valveOperationError}</p>{/if}
	</div>
{/if}

{#if pumpMenu}
	<div
		class="valve-context-menu pump-context-menu"
		role="menu"
		aria-label="Vacuum pump controls"
		style:left={`${pumpMenu.x}px`}
		style:top={`${pumpMenu.y}px`}
	>
		<div class="valve-menu-name"><span>Vacuum pump</span></div>
		<div class="valve-menu-divider"></div>
		<div class="valve-menu-heading"><span>Power</span></div>
		{#each pumpPowerOptions as option}
			<button
				type="button"
				role="menuitem"
				disabled={pumpOperationPending}
				onclick={() => operateVacuumPump({ type: 'power', value: option.value })}
			>
				<span
					class="valve-menu-state"
					class:is-active={vacuumPumpActive === option.active}
					class:is-complete={vacuumPumpActive === option.active}
					class:is-off={vacuumPumpActive === false && !option.active}
				></span>
				<span>{option.label}</span>
			</button>
		{/each}
		<div class="valve-menu-divider"></div>
		<div class="valve-menu-heading"><span>Mode</span></div>
		{#each pumpModeOptions as option}
			<button
				type="button"
				role="menuitem"
				disabled={pumpOperationPending}
				onclick={() => operateVacuumPump({ type: 'mode', value: option.value })}
			>
				<span class="valve-menu-state" class:is-active={vacuumPumpMode === option.state} class:is-complete={vacuumPumpMode === option.state}></span>
				<span>{option.label}</span>
			</button>
		{/each}
		{#if pumpOperationError}<p class="valve-menu-error" role="alert">{pumpOperationError}</p>{/if}
	</div>
{/if}

<style>
	.schematic-wrapper { width: 100%; height: 100%; min-height: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; }
	.schematic-wrapper :global(svg) { width: auto; height: 100%; min-width: 0; min-height: 0; max-width: 100%; max-height: calc(100dvh - 7.25rem); display: block; }
	.schematic-wrapper :global(.valve) { cursor: context-menu; }
	.schematic-wrapper :global(#node-vacuum-pump) { cursor: context-menu; }
	.valve-context-menu { position: fixed; z-index: 50; width: 176px; padding: 8px; border: 1px solid #475569; background: #1e293b; box-shadow: 0 10px 30px rgb(0 0 0 / 45%); color: #e2e8f0; font-family: 'Chakra Petch', sans-serif; }
	.opening-context-menu { width: 320px; max-width: calc(100vw - 16px); }
	.valve-opening-slider { display: grid; gap: 7px; padding: 2px 6px 9px; color: #94a3b8; font-size: 10px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; }
	.valve-opening-slider input { width: 100%; height: 6px; margin: 6px 0; border-radius: 0; background: #475569; appearance: none; accent-color: #facc15; }
	.valve-opening-slider input::-webkit-slider-thumb { width: 14px; height: 14px; border: 0; border-radius: 0; background: #facc15; appearance: none; cursor: ew-resize; }
	.valve-opening-slider input::-moz-range-thumb { width: 14px; height: 14px; border: 0; border-radius: 0; background: #facc15; cursor: ew-resize; }
	.valve-opening-steps, .valve-opening-presets { display: grid; gap: 2px; }
	.valve-opening-steps { grid-template-columns: repeat(6, 1fr); margin-bottom: 4px; }
	.valve-opening-presets { grid-template-columns: repeat(4, 1fr); }
	.valve-context-menu .valve-opening-steps button { justify-content: center; gap: 2px; padding: 6px 2px; }
	.valve-context-menu .valve-opening-presets button { justify-content: center; padding: 6px 4px; }
	.valve-opening-steps svg { width: 6px; height: 10px; fill: none; stroke: currentColor; stroke-width: 2; }
	.valve-menu-name { display: flex; justify-content: space-between; gap: 12px; padding: 3px 6px; font-size: 13px; font-weight: 600; text-transform: uppercase; }
	.valve-menu-name span:last-child { color: #94a3b8; }
	.valve-menu-divider { height: 1px; margin: 6px 0; background: #475569; }
	.valve-menu-heading { display: flex; justify-content: space-between; padding: 2px 6px 5px; color: #94a3b8; font-size: 10px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; }
	.valve-menu-bypassed { color: #facc15; }
	.valve-menu-stuck { color: #ef4444; }
	.valve-context-menu button { display: flex; align-items: center; gap: 8px; width: 100%; padding: 5px 14px; border: 0; background: transparent; color: #e2e8f0; font: inherit; font-size: 12px; font-weight: 600; text-align: left; }
	.valve-context-menu button:hover, .valve-context-menu button:focus-visible { background: #334155; outline: none; }
	.valve-context-menu button:disabled { cursor: wait; opacity: .5; }
	.valve-menu-state { width: 7px; height: 7px; flex: 0 0 7px; border-radius: 50%; opacity: 0; }
	.valve-menu-state.is-active { background: #facc15; box-shadow: 0 0 5px rgb(250 204 21 / 55%); opacity: 1; }
	.valve-menu-state.is-complete { background: #22c55e; }
	.valve-menu-state.is-off { background: #ef4444; box-shadow: 0 0 5px rgb(239 68 68 / 55%); }
	.valve-menu-state.is-moving { position: relative; }
	.valve-menu-state.is-moving::after { position: absolute; inset: -4px; border: 1.5px solid transparent; border-top-color: #facc15; border-radius: 50%; content: ''; animation: valve-menu-spin 700ms linear infinite; }
	.valve-menu-state.is-closing::after { animation-direction: reverse; }
	.valve-menu-error { margin: 6px 6px 2px; color: #fca5a5; font-size: 11px; line-height: 1.25; }
	@keyframes valve-menu-spin { to { transform: rotate(360deg); } }
</style>
