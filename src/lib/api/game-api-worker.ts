import { readable } from 'svelte/store';
import type { ServerConnection } from '#lib/stores/server-connection.ts';
import {
	markServerConnectionConnected,
	markServerConnectionDisconnected,
	markServerConnectionTesting,
	serverConnection
} from '#lib/stores/server-connection.ts';
import type { GameBatchResponse, GameVariableSnapshot, GameVariableValues } from './game-api.types';

const pollIntervalMs = 1000;
const batchVariable = 'WEBSERVER_BATCH_GET';

function parseBatchResponse(rawResponse: string): GameVariableValues {
	const parsed = JSON.parse(rawResponse) as GameBatchResponse;
	const values =
		'variables' in parsed && parsed.variables
			? parsed.variables
			: 'values' in parsed && parsed.values
				? parsed.values
				: 'data' in parsed && parsed.data
					? parsed.data
					: parsed;

	return Object.fromEntries(Object.entries(values).map(([name, value]) => [name, String(value)]));
}

async function fetchBatch(connection: ServerConnection): Promise<GameVariableValues> {
	const url = new URL(`http://${connection.host}:${connection.port}/`);
	url.searchParams.set('variable', batchVariable);

	const response = await fetch(url, { cache: 'no-store' });
	if (!response.ok) {
		throw new Error(`Game API batch request returned ${response.status}.`);
	}

	return parseBatchResponse(await response.text());
}

export const gameVariables = readable<GameVariableSnapshot>(
	{ values: {}, error: null, updatedAt: null },
	(set) => {
		if (typeof window === 'undefined') return;

		let connection: ServerConnection | null = null;
		let timeout: number | undefined;
		let running = false;
		let stopped = false;

		const schedule = () => {
			if (!stopped) timeout = window.setTimeout(() => void poll(), pollIntervalMs);
		};

		const poll = async () => {
			if (running || stopped || !connection) return;
			running = true;

			try {
				const values = await fetchBatch(connection);
				markServerConnectionConnected();
				set({ values, error: null, updatedAt: Date.now() });
			} catch (error) {
				markServerConnectionDisconnected();
				set({
					values: {},
					error: error instanceof Error ? error.message : 'Could not read game batch values.',
					updatedAt: null
				});
			} finally {
				running = false;
				schedule();
			}
		};

		const unsubscribe = serverConnection.subscribe((nextConnection) => {
			connection = nextConnection;
			window.clearTimeout(timeout);
			if (nextConnection) markServerConnectionTesting();
			else markServerConnectionDisconnected();
			set({ values: {}, error: null, updatedAt: null });
			void poll();
		});

		return () => {
			stopped = true;
			unsubscribe();
			window.clearTimeout(timeout);
		};
	}
);
