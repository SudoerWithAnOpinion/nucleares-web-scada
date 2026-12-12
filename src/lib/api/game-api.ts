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
