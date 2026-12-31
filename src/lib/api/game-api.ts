import { get } from 'svelte/store';
import { serverConnection } from '#lib/stores/server-connection.ts';
import type { ServerConnection } from '#lib/stores/server-connection.ts';
import type { VariableUpdate } from './game-api.types';

export async function readGameVariable(
	connection: ServerConnection,
	variable: string
): Promise<string> {
	const url = new URL(`http://${connection.host}:${connection.port}/`);
	url.searchParams.set('variable', variable);

	const response = await fetch(url, {
		cache: 'no-store',
		headers: { Accept: 'text/plain' }
	});

	if (!response.ok) {
		throw new Error(`Game API returned ${response.status} for ${variable}.`);
	}

	return (await response.text()).trim();
}

export async function updateGameVariables(
	connection: ServerConnection,
	updates: VariableUpdate[]
): Promise<void> {
	await Promise.allSettled(
		updates.map(async ({ variable, update }) => {
			const rawValue = await readGameVariable(connection, variable);
			update(rawValue);
		})
	);
}

export function parseGameBoolean(rawValue: string): boolean {
	const normalizedValue = rawValue.trim().toLowerCase();
	if (normalizedValue === 'true' || normalizedValue === '1') return true;
	if (normalizedValue === 'false' || normalizedValue === '0') return false;
	throw new Error(`Invalid boolean value returned by game API: "${rawValue}".`);
}

export async function setResistorBankSwitch(bank: number, enabled: boolean): Promise<void> {
	if (!Number.isInteger(bank) || bank < 1 || bank > 4) {
		throw new Error(`Invalid resistor bank: ${bank}.`);
	}

	const connection = get(serverConnection);
	if (!connection) throw new Error('Connect to a game server before operating resistor banks.');

	const url = new URL(`http://${connection.host}:${connection.port}/`);
	url.searchParams.set('variable', `RESISTOR_BANK_${String(bank).padStart(2, '0')}_SWITCH`);
	url.searchParams.set('value', String(enabled));
	const response = await fetch(url, { method: 'POST', cache: 'no-store' });
	if (!response.ok) {
		throw new Error(`Resistor bank switch request returned ${response.status}.`);
	}
}

export async function setResistorBanksMainSwitch(enabled: boolean): Promise<void> {
	const connection = get(serverConnection);
	if (!connection) throw new Error('Connect to a game server before operating resistor banks.');

	const url = new URL(`http://${connection.host}:${connection.port}/`);
	url.searchParams.set('variable', 'RESISTOR_BANKS_MAIN_SWITCH');
	url.searchParams.set('value', String(enabled));
	const response = await fetch(url, { method: 'POST', cache: 'no-store' });
	if (!response.ok) {
		throw new Error(`Resistor bank main switch request returned ${response.status}.`);
	}
}

export async function setFeedwaterFreightPumpSwitch(enabled: boolean): Promise<void> {
	const connection = get(serverConnection);
	if (!connection) throw new Error('Connect to a game server before operating the charging pump.');

	const url = new URL(`http://${connection.host}:${connection.port}/`);
	url.searchParams.set('variable', 'FREIGHT_PUMP_FEEDWATER_SWITCH');
	url.searchParams.set('value', String(enabled));
	const response = await fetch(url, { method: 'POST', cache: 'no-store' });
	if (!response.ok) {
		throw new Error(`Charging pump switch request returned ${response.status}.`);
	}
}

export async function setGameSwitch(variable: string, enabled: boolean): Promise<void> {
	const connection = get(serverConnection);
	if (!connection) throw new Error('Connect to a game server before operating switches.');

	const url = new URL(`http://${connection.host}:${connection.port}/`);
	url.searchParams.set('variable', variable);
	url.searchParams.set('value', String(enabled));
	const response = await fetch(url, { method: 'POST', cache: 'no-store' });
	if (!response.ok) {
		throw new Error(`Switch request returned ${response.status}.`);
	}
}

export async function setPumpOrderedSpeed(variable: string, speed: number): Promise<void> {
	if (!Number.isFinite(speed) || speed < 0 || speed > 100) {
		throw new Error(`Invalid pump speed: ${speed}.`);
	}

	const connection = get(serverConnection);
	if (!connection) throw new Error('Connect to a game server before operating pumps.');

	const url = new URL(`http://${connection.host}:${connection.port}/`);
	url.searchParams.set('variable', variable);
	url.searchParams.set('value', String(Math.round(speed)));
	const response = await fetch(url, { method: 'POST', cache: 'no-store' });
	if (!response.ok) {
		throw new Error(`Pump speed request returned ${response.status}.`);
	}
}

export async function setValveOrderedOpening(variable: string, opening: number): Promise<void> {
	if (!Number.isFinite(opening) || opening < 0 || opening > 100) {
		throw new Error(`Invalid valve opening: ${opening}.`);
	}

	const connection = get(serverConnection);
	if (!connection) throw new Error('Connect to a game server before operating valves.');

	const url = new URL(`http://${connection.host}:${connection.port}/`);
	url.searchParams.set('variable', variable);
	url.searchParams.set('value', String(Math.round(opening)));
	const response = await fetch(url, { method: 'POST', cache: 'no-store' });
	if (!response.ok) {
		throw new Error(`Valve opening request returned ${response.status}.`);
	}
}

export async function setControlRodBankOrderedInsertion(
	bank: number,
	insertion: number
): Promise<void> {
	if (!Number.isInteger(bank) || bank < 1 || bank > 9) {
		throw new Error(`Invalid control rod bank: ${bank}.`);
	}
	if (!Number.isFinite(insertion) || insertion < 0 || insertion > 100) {
		throw new Error(`Invalid control rod insertion: ${insertion}.`);
	}

	const connection = get(serverConnection);
	if (!connection) throw new Error('Connect to a game server before operating control rods.');

	const url = new URL(`http://${connection.host}:${connection.port}/`);
	url.searchParams.set('variable', `ROD_BANK_POS_${bank - 1}_ORDERED`);
	url.searchParams.set('value', String(Math.round(insertion)));
	const response = await fetch(url, { method: 'POST', cache: 'no-store' });
	if (!response.ok) {
		throw new Error(`Control rod insertion request returned ${response.status}.`);
	}
}

export async function operateCondenserVacuumPump(
	control:
		| { type: 'power'; value: 'START' | 'STOP' }
		| { type: 'mode'; value: 'STARTUP' | 'OPERATIONAL' }
): Promise<void> {
	const connection = get(serverConnection);
	if (!connection) throw new Error('Connect to a game server before operating the vacuum pump.');

	const url = new URL(`http://${connection.host}:${connection.port}/`);
	url.searchParams.set(
		'variable',
		control.type === 'power' ? 'CONDENSER_VACUUM_PUMP_START_STOP' : 'CONDENSER_VACUUM_PUMP_MODE'
	);
	url.searchParams.set('value', control.value);
	const response = await fetch(url, { method: 'POST', cache: 'no-store' });
	if (!response.ok) {
		throw new Error(`Vacuum pump ${control.type} request returned ${response.status}.`);
	}
}
