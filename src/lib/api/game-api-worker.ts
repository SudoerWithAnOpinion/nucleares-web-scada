import { readable } from 'svelte/store';
import type { ServerConnection } from '#lib/stores/server-connection.ts';
import {
	markServerConnectionConnected,
	markServerConnectionDisconnected,
	markServerConnectionTesting,
	serverConnection
} from '#lib/stores/server-connection.ts';
import type {
	FacilityInventory,
	GameBatchResponse,
	GameVariableSnapshot,
	GameVariableValues,
	ResistorBankTelemetry
} from './game-api.types';

const pollIntervalMs = 1000;
const batchVariable = 'WEBSERVER_BATCH_GET';
const inventoryVariable = 'INVENTORY_HTML';
const resistorBanksVariable = 'RESISTOR_BANKS_JSON';
const emptyInventory = (): FacilityInventory => ({
	resistorBanks: [],
	transformers: [],
	chargingPumpInstalled: false
});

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
	const rawResponse = await response.text();
	if (!response.ok) {
		try {
			const parsed = JSON.parse(rawResponse) as unknown;
			if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw parsed;
		} catch {
			throw new Error(`Game API batch request returned ${response.status}.`);
		}
	}

	return parseBatchResponse(rawResponse);
}

function normalizeInventoryText(rawHtml: string): string {
	return rawHtml
		.replace(/<(?:br|\/(?:div|p|li|tr|td))\b[^>]*>/gi, '\n')
		.replace(/<[^>]+>/g, '')
		.replace(/&nbsp;/gi, ' ')
		.replace(/&amp;/gi, '&')
		.replace(/\r/g, '');
}

export function parseFacilityInventory(rawHtml: string): FacilityInventory {
	const text = normalizeInventoryText(rawHtml);
	const inventory = emptyInventory();

	for (const match of text.matchAll(
		/Resistor Bank\s*\|\s*\d+\/\d+\s*\|\s*Class:\s*Class\s+([A-Z])\s*\|\s*Slot:\s*(\d+)\s*\|\s*Capacity:\s*([\d,._]+)\s*kW/gi
	)) {
		inventory.resistorBanks.push({
			slot: Number(match[2]),
			classLetter: match[1].toUpperCase(),
			capacityKw: Number(match[3].replace(/[,_]/g, ''))
		});
	}

	for (const match of text.matchAll(
		/Transformer\s*\|\s*\d+\/\d+\s*\|\s*Class\s+Class\s+([A-Z])\s+Transformer\s+in\s+Slot:\s*(\d+)\s*\|\s*Rated Capacity:\s*([\d,._]+)\s*kW/gi
	)) {
		inventory.transformers.push({
			slot: Number(match[2]),
			classLetter: match[1].toUpperCase(),
			capacityKw: Number(match[3].replace(/[,_]/g, ''))
		});
	}

	inventory.chargingPumpInstalled = text
		.split('\n')
		.some(
			(line) =>
				/\bFreight Pump\b/i.test(line) &&
				/Location:\s*Feedwater Circuit\s*\|\s*CORE COOLING CIRCUIT/i.test(line)
		);

	return inventory;
}

async function fetchInventory(connection: ServerConnection): Promise<FacilityInventory> {
	const url = new URL(`http://${connection.host}:${connection.port}/`);
	url.searchParams.set('variable', inventoryVariable);

	const response = await fetch(url, { cache: 'no-store' });
	if (!response.ok) {
		throw new Error(`Game API inventory request returned ${response.status}.`);
	}

	return parseFacilityInventory(await response.text());
}

interface ResistorBanksResponse {
	resistors?: Record<string, { IsInstalled?: unknown; Temperature?: unknown }>;
}

export function parseResistorBanks(rawResponse: string): ResistorBankTelemetry[] {
	const parsed = JSON.parse(rawResponse) as ResistorBanksResponse;

	return Object.entries(parsed.resistors ?? {}).flatMap(([name, resistor]) => {
		const match = name.match(/_(\d+)$/);
		const slot = match ? Number(match[1]) : NaN;
		const isInstalledValue = Number(resistor.IsInstalled);
		const temperature = Number(resistor.Temperature);

		return Number.isInteger(slot) && Number.isFinite(isInstalledValue) && Number.isFinite(temperature)
			? [{ slot, isInstalled: isInstalledValue !== 0, temperature }]
			: [];
	});
}

async function fetchResistorBanks(connection: ServerConnection): Promise<ResistorBankTelemetry[]> {
	const url = new URL(`http://${connection.host}:${connection.port}/`);
	url.searchParams.set('variable', resistorBanksVariable);

	const response = await fetch(url, { cache: 'no-store' });
	if (!response.ok) {
		throw new Error(`Game API resistor bank request returned ${response.status}.`);
	}

	return parseResistorBanks(await response.text());
}

function unquoteValue(value: string): string {
	return value.trim().replace(/^"|"$/g, '').trim();
}

function parseNumericValue(value: string | undefined): number {
	if (value === undefined) return NaN;
	const normalized = unquoteValue(value);
	return normalized ? Number(normalized) : NaN;
}

export function parseCoreBayValues(
	values: GameVariableValues
): GameVariableSnapshot['coreBays'] {
	return Object.fromEntries(
		Array.from({ length: 9 }, (_, index) => {
			const bay = index + 1;
			const hatchValue = unquoteValue(values[`CORE_BAY_${bay}_HATCH_OPEN`] ?? '').toLowerCase();
			const hatchOpen =
				hatchValue === 'true' || hatchValue === '1'
					? true
					: hatchValue === 'false' || hatchValue === '0'
						? false
						: undefined;
			const normalizedState = unquoteValue(values[`CORE_BAY_${bay}_STATE`] ?? '').toUpperCase();
			const state =
				normalizedState === '0'
					? 'VACIO'
					: normalizedState === '1'
						? 'INTERIOR'
						: normalizedState === '2'
							? 'EXTERIOR'
							: ['VACIO', 'EXTERIOR', 'INTERIOR'].includes(normalizedState)
								? (normalizedState as 'VACIO' | 'EXTERIOR' | 'INTERIOR')
								: undefined;
			const fissionableRaw =
				values[`CORE_FUEL_${bay}_FISSIONABLE`] ?? values[`CORE_FUEL${bay}_FISSIONABLE`];
			const temperatureRaw = values[`CORE_FUEL_${bay}_TEMPERATURE`];
			const fissionableValue = parseNumericValue(fissionableRaw);
			const temperatureValue = parseNumericValue(temperatureRaw);

			return [
				bay,
				{
					hatchOpen,
					state,
					fissionable: Number.isFinite(fissionableValue)
						? Math.max(0, Math.min(100, fissionableValue))
						: undefined,
					temperature: Number.isFinite(temperatureValue)
						? Math.max(0, temperatureValue)
						: undefined
				}
			];
		})
	);
}

export const gameVariables = readable<GameVariableSnapshot>(
	{
		values: {},
		inventory: emptyInventory(),
		resistorBanks: [],
		coreBays: {},
		error: null,
		updatedAt: null
	},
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
				const [values, inventory, resistorBanks] = await Promise.all([
					fetchBatch(connection),
					fetchInventory(connection),
					fetchResistorBanks(connection)
				]);
				const coreBays = parseCoreBayValues(values);
				markServerConnectionConnected();
				set({
					values,
					inventory,
					resistorBanks,
					coreBays,
					error: null,
					updatedAt: Date.now()
				});
			} catch (error) {
				markServerConnectionDisconnected();
				set({
					values: {},
					inventory: emptyInventory(),
					resistorBanks: [],
					coreBays: {},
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
			set({
				values: {},
				inventory: emptyInventory(),
				resistorBanks: [],
				coreBays: {},
				error: null,
				updatedAt: null
			});
			void poll();
		});

		return () => {
			stopped = true;
			unsubscribe();
			window.clearTimeout(timeout);
		};
	}
);
