<script lang="ts">
	import {
		condenserValves,
		operatePanelValve,
		valveOperationState,
		type ValveOperation
	} from '#lib/api/valve-panel-worker.ts';
	import Drawer from './Drawer.svelte';
	import Knob from './knob.svelte';

	// Order here is the physical panel order, left to right.
	const rows = [
		['A1', 'B1', 'C1', 'RCV', 'A3', 'B3', 'C3', 'A5', 'B5', 'C5'],
		['A2', 'B2', 'C2', 'CST Purge', 'A4', 'B4', 'C4', 'A6', 'B6', 'C6']
	];

	// Valves 1-3 are orange, 4-6 green; the unnumbered RCV and CST Purge are blue.
	function handleColor(id: string) {
		const valveNumber = Number(id.match(/\d$/)?.[0]);
		if (!valveNumber) return 'blue';
		return valveNumber <= 3 ? 'orange' : 'green';
	}

	// Knob positions, by index.
	const operations: ValveOperation[] = ['CLOSE', 'OFF', 'OPEN'];

	// Variable name prefix for each valve number; A/B/C select loop 01/02/03.
	const loopValvePrefixes: Record<string, string> = {
		'1': 'VALVULA_ENTRADA_NUCLEO',
		'2': 'VALVULA_SALIDA_NUCLEO',
		'3': 'VALVULA_ENTRE_BC_Y_EVA',
		'4': 'VALVULA_ENTRADA_TURBINA',
		'5': 'VALVULA_ENTRADA_CONDENSADOR',
		'6': 'VALVULA_SALIDA_CONDENSADOR'
	};
	const panelValveVariables: Record<string, string> = {
		RCV: 'Valvula_Descargar_REF',
		'CST Purge': 'Valvula_Purgar_Coolant'
	};

	function valveVariable(id: string) {
		const loop = 'ABC'.indexOf(id[0]) + 1;
		return panelValveVariables[id] ?? `${loopValvePrefixes[id[1]]}_0${loop}`;
	}

	function valveControl(id: string) {
		const valve = $condenserValves.valves[valveVariable(id)];
		const { operation, complete } = valveOperationState(valve ?? {});
		return {
			position: operations.indexOf(operation),
			lamp: !valve
				? undefined
				: complete
					? ('complete' as const)
					: operation === 'OFF'
						? ('pending' as const)
						: ('moving' as const)
		};
	}

	let error = $state('');

	async function operate(id: string, position: number) {
		error = '';
		try {
			await operatePanelValve(valveVariable(id), operations[position]);
		} catch (cause) {
			error = `${id}: ${cause instanceof Error ? cause.message : 'Valve operation failed.'}`;
		}
	}
</script>

<Drawer title="Valve Controls" storageKey="nucleares.loop-valve-drawer-open">
		{#if error}
			<p class="m-0 pb-2 text-center text-sm text-red-400" role="alert">{error}</p>
		{/if}
		{#each rows as row, index (index)}
			<div class="grid grid-cols-10 items-end gap-1">
				{#each row as id (id)}
					{@const control = valveControl(id)}
					<div class="flex min-w-0 justify-center">
						<Knob
							title={`${id} Valve`}
							handleColor={handleColor(id)}
							lamp={control.lamp}
							bind:value={() => control.position, (position) => operate(id, position ?? 1)}
						/>
					</div>
				{/each}
			</div>
		{/each}
</Drawer>
