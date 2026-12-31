<script lang="ts">
	import rawSvg from '#lib/assets/pressurizer.svg?raw';
	import {
		condenserValves,
		operatePanelValve,
		valveOperationState,
		type ValveOperation
	} from '#lib/api/valve-panel-worker.ts';
	import {
		applyPressurizerDiagramState,
		pressurizerValves,
		type PressurizerValve
	} from './pressurizer-diagram-state';

	interface Props {
		valveVariables?: Partial<Record<PressurizerValve, string>>;
		pumpC1Pct?: number;
		reliefTankPct?: number;
		levelPct?: number;
	}

	let { valveVariables = {}, pumpC1Pct, reliefTankPct, levelPct }: Props = $props();

	let valveStates = $derived(
		Object.fromEntries(
			pressurizerValves.map((id) => [
				id,
				valveVariables[id] ? $condenserValves.valves[valveVariables[id]!] ?? {} : {}
			])
		)
	);

	type ValveMenu = { valve: PressurizerValve; x: number; y: number };
	let valveMenu = $state<ValveMenu | null>(null);
	let valveOperationPending = $state(false);
	let valveOperationError = $state('');
	let activeValveOperation = $derived(
		valveMenu
			? valveOperationState($condenserValves.valves[valveVariables[valveMenu.valve] ?? ''] ?? {})
			: undefined
	);

	function showValveMenu(event: MouseEvent) {
		const target = event.target;
		if (!(target instanceof Element)) return;
		const element = target.closest<SVGGElement>('.valve[id]');
		const valve = element?.id.replace(/^valve-/, '') as PressurizerValve | undefined;
		if (!valve || !pressurizerValves.includes(valve)) return;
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
		const variable = valveVariables[valveMenu.valve];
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
	class="pressurizer-diagram"
	role="group"
	aria-label="Pressurizer diagram"
	use:applyPressurizerDiagramState={{
		valves: valveStates,
		pumpC1Pct,
		reliefTankPct,
		levelPct
	}}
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
			<span class="capitalize">{valveMenu.valve}</span>
			<span>Valve</span>
		</div>
		<div class="valve-menu-divider"></div>
		<div class="valve-menu-heading">Operations</div>
		{#each ['OPEN', 'OFF', 'CLOSE'] as operation}
			<button
				type="button"
				role="menuitem"
				disabled={valveOperationPending || !valveVariables[valveMenu.valve]}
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
		{#if !valveVariables[valveMenu.valve] && !valveOperationError}
			<p class="valve-menu-error">API variable not configured.</p>
		{/if}
		{#if valveOperationError}
			<p class="valve-menu-error" role="alert">{valveOperationError}</p>
		{/if}
	</div>
{/if}

<style>
	.pressurizer-diagram { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; }
	.pressurizer-diagram :global(svg) { display: block; width: 100%; height: auto; max-height: 100%; }
	.pressurizer-diagram :global(.valve) { cursor: context-menu; }
	.valve-context-menu { position: fixed; z-index: 50; width: 176px; padding: 8px; border: 1px solid #475569; background: #1e293b; box-shadow: 0 10px 30px rgb(0 0 0 / 45%); color: #e2e8f0; font-family: 'Chakra Petch', sans-serif; }
	.valve-menu-name { display: flex; justify-content: space-between; padding: 3px 6px; font-size: 13px; font-weight: 600; text-transform: uppercase; }
	.valve-menu-name span:last-child { color: #94a3b8; }
	.valve-menu-divider { height: 1px; margin: 6px 0; background: #475569; }
	.valve-menu-heading { padding: 2px 6px 5px; color: #94a3b8; font-size: 10px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; }
	.valve-context-menu button { display: flex; align-items: center; gap: 8px; width: 100%; padding: 5px 14px; border: 0; background: transparent; color: #e2e8f0; font: inherit; font-size: 12px; font-weight: 600; text-align: left; }
	.valve-context-menu button:hover, .valve-context-menu button:focus-visible { background: #334155; outline: none; }
	.valve-context-menu button:disabled { cursor: wait; opacity: .5; }
	.valve-menu-state { width: 7px; height: 7px; flex: 0 0 7px; border-radius: 50%; opacity: 0; }
	.valve-menu-state.is-active { background: #facc15; box-shadow: 0 0 5px rgb(250 204 21 / 55%); opacity: 1; }
	.valve-menu-state.is-complete { background: #22c55e; }
	.valve-menu-state.is-moving { border: 1.5px solid transparent; border-top-color: #facc15; animation: valve-menu-spin 700ms linear infinite; }
	.valve-menu-error { margin: 6px 6px 2px; color: #fca5a5; font-size: 11px; line-height: 1.25; }
	@keyframes valve-menu-spin { to { transform: rotate(360deg); } }
</style>
