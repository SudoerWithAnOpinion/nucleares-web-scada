<script lang="ts">
	import rawSvg from '#lib/assets/steam-jet-ejector.svg?raw';
	import steamGeneratorIcon from '#lib/assets/icons/steam-generator.svg';
	import turbineIcon from '#lib/assets/icons/turbine.svg';
	import condenserIcon from '#lib/assets/icons/condenser.svg';
	import ejectorIcon from '#lib/assets/icons/ejector.svg';
	import { parseGameBoolean } from '#lib/api/game-api.ts';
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
		type SteamJetEjectorValve
	} from './steam-jet-ejector-diagram-state';

	/*
	 * Valve panel names are intentionally configurable until the ejector API names are confirmed.
	 * The three turbine bypasses retain their established game-variable names.
	 */
	const defaultValveVariables: Partial<Record<SteamJetEjectorValve, string>> = {};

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
		return rawValue === undefined || !Number.isFinite(value)
			? undefined
			: Math.max(0, Math.min(100, value));
	}

	let valveStates = $derived(
		Object.fromEntries(
			steamJetEjectorValves.map((id) => {
				const variable = variables[id];
				const bypassOpening = id.startsWith('bypass-')
					? readPercent(`STEAM_TURBINE_${id.charCodeAt(7) - 97}_BYPASS_ACTUAL`)
					: undefined;
				return [
					id,
					{
						...(variable ? $condenserValves.valves[variable] : {}),
						...(bypassOpening === undefined ? {} : { opening: bypassOpening })
					}
				];
			})
		)
	);

	let diagramState = $derived({
		valves: valveStates,
		retentionTankPct,
		ejectorPct,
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
	let valveOperationPending = $state(false);
	let valveOperationError = $state('');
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

	function showValveMenu(event: MouseEvent) {
		const target = event.target;
		if (!(target instanceof Element)) return;
		const element = target.closest<SVGGElement>('.valve[id]');
		const valve = element?.id.replace(/^valve-/, '') as SteamJetEjectorValve | undefined;
		if (!valve || !steamJetEjectorValves.includes(valve)) return;
		event.preventDefault();
		valveOperationError = '';
		valveMenu = {
			valve,
			x: Math.min(event.clientX, window.innerWidth - 190),
			y: Math.min(event.clientY, window.innerHeight - 210)
		};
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
	}}
	onkeydown={(event) => event.key === 'Escape' && (valveMenu = null)}
/>

<div
	class="schematic-wrapper"
	use:setIcons
	use:applySteamJetEjectorDiagramState={diagramState}
	oncontextmenu={showValveMenu}
>
	{@html rawSvg}
</div>

{#if valveMenu}
	<div
		class="valve-context-menu"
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
		<div class="valve-menu-heading">
			<span>Operations</span>
			{#if activeValveBypassed}<span class="valve-menu-bypassed">[BYPASSED]</span>{/if}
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
				></span>
				<span>{operation}</span>
			</button>
		{/each}
		{#if !variables[valveMenu.valve] && !valveOperationError}
			<p class="valve-menu-error">API variable not configured.</p>
		{/if}
		{#if valveOperationError}<p class="valve-menu-error" role="alert">{valveOperationError}</p>{/if}
	</div>
{/if}

<style>
	.schematic-wrapper { width: 100%; height: 100%; min-height: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; }
	.schematic-wrapper :global(svg) { width: auto; height: 100%; min-width: 0; min-height: 0; max-width: 100%; max-height: calc(100dvh - 7.25rem); display: block; }
	.schematic-wrapper :global(.valve) { cursor: context-menu; }
	.valve-context-menu { position: fixed; z-index: 50; width: 176px; padding: 8px; border: 1px solid #475569; background: #1e293b; box-shadow: 0 10px 30px rgb(0 0 0 / 45%); color: #e2e8f0; font-family: 'Chakra Petch', sans-serif; }
	.valve-menu-name { display: flex; justify-content: space-between; gap: 12px; padding: 3px 6px; font-size: 13px; font-weight: 600; text-transform: uppercase; }
	.valve-menu-name span:last-child { color: #94a3b8; }
	.valve-menu-divider { height: 1px; margin: 6px 0; background: #475569; }
	.valve-menu-heading { display: flex; justify-content: space-between; padding: 2px 6px 5px; color: #94a3b8; font-size: 10px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; }
	.valve-menu-bypassed { color: #facc15; }
	.valve-context-menu button { display: flex; align-items: center; gap: 8px; width: 100%; padding: 5px 14px; border: 0; background: transparent; color: #e2e8f0; font: inherit; font-size: 12px; font-weight: 600; text-align: left; }
	.valve-context-menu button:hover, .valve-context-menu button:focus-visible { background: #334155; outline: none; }
	.valve-context-menu button:disabled { cursor: wait; opacity: .5; }
	.valve-menu-state { width: 7px; height: 7px; flex: 0 0 7px; border-radius: 50%; opacity: 0; }
	.valve-menu-state.is-active { background: #facc15; box-shadow: 0 0 5px rgb(250 204 21 / 55%); opacity: 1; }
	.valve-menu-state.is-complete { background: #22c55e; }
	.valve-menu-state.is-moving { animation: valve-menu-spin 700ms linear infinite; border: 1.5px solid transparent; border-top-color: #facc15; }
	.valve-menu-error { margin: 6px 6px 2px; color: #fca5a5; font-size: 11px; line-height: 1.25; }
	@keyframes valve-menu-spin { to { transform: rotate(360deg); } }
</style>
