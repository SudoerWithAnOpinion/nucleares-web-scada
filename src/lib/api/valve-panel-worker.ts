import { readable } from 'svelte/store';
import { get } from 'svelte/store';
import {
	markServerConnectionConnected,
	markServerConnectionDisconnected,
	markServerConnectionTesting,
	serverConnection,
	type ServerConnection
} from '#lib/stores/server-connection.ts';

interface ValveEntry {
	Value?: number | string;
	value?: number | string;
	Actuator?: string;
	actuator?: string;
	State?: {
		BypassMode?: boolean;
		IsOpened?: boolean;
		IsClosed?: boolean;
		Stuck?: boolean;
		isClosed?: boolean;
	};
	state?: {
		BypassMode?: boolean;
		byPassMode?: boolean;
		IsOpened?: boolean;
		isOpened?: boolean;
		Stuck?: boolean;
		stuck?: boolean;
		isClosed?: boolean;
	};
}

interface ValvePanel {
	valves?: Record<string, ValveEntry>;
	vessels?: Record<string, { Volume?: unknown; volume?: unknown }>;
	pumps?: Record<
		string,
		{
			Flow?: unknown;
			flow?: unknown;
			State?: {
				Overload?: unknown;
				Dry?: unknown;
				Destroyed?: unknown;
				UnderConstruction?: unknown;
				Flooded?: unknown;
				MaintenanceRequired?: unknown;
			};
			state?: {
				Overload?: unknown;
				overload?: unknown;
				Dry?: unknown;
				dry?: unknown;
				Destroyed?: unknown;
				destroyed?: unknown;
				UnderConstruction?: unknown;
				underConstruction?: unknown;
				Flooded?: unknown;
				flooded?: unknown;
				MaintenanceRequired?: unknown;
				maintenanceRequired?: unknown;
			};
		}
	>;
}

export interface PanelValveState {
	opening?: number;
	actuator?: 'OPEN' | 'CLOSE';
	bypassMode?: boolean;
	opened?: boolean;
	closed?: boolean;
	stuck?: boolean;
}

export interface VesselState {
	filled?: number;
	capacity?: number;
}

export interface PanelPumpState {
	flow?: [number, number];
	overloaded?: boolean;
	dry?: boolean;
	destroyed?: boolean;
	underConstruction?: boolean;
	flooded?: boolean;
	maintenanceRequired?: boolean;
}

export interface CondenserValveState {
	loops: Record<
		number,
		{
			feed?: number;
			exhaust?: number;
			vent?: number;
			admission?: number;
			feedActuator?: 'OPEN' | 'CLOSE';
			exhaustActuator?: 'OPEN' | 'CLOSE';
			ventActuator?: 'OPEN' | 'CLOSE';
			admissionActuator?: 'OPEN' | 'CLOSE';
			feedOpened?: boolean;
			feedClosed?: boolean;
			exhaustOpened?: boolean;
			exhaustClosed?: boolean;
			ventOpened?: boolean;
			ventClosed?: boolean;
			admissionOpened?: boolean;
			admissionClosed?: boolean;
			bypassMode?: boolean;
			feedBypassMode?: boolean;
			exhaustBypassMode?: boolean;
			ventBypassMode?: boolean;
			admissionBypassMode?: boolean;
		}
	>;
	valves: Record<string, PanelValveState>;
	vessels: Record<string, VesselState>;
	pumps: Record<string, PanelPumpState>;
	error: string | null;
}

export type CondenserValve = 'feed' | 'exhaust' | 'vent' | 'admission';
export type ValveOperation = 'OPEN' | 'OFF' | 'CLOSE';

export function valveOperationState(state: {
	actuator?: 'OPEN' | 'CLOSE';
	opened?: boolean;
	closed?: boolean;
}): { operation: ValveOperation; complete: boolean } {
	const operation = state.actuator ?? 'OFF';
	return {
		operation,
		complete: operation === 'OPEN' ? state.opened === true : operation === 'CLOSE' && state.closed === true
	};
}

function condenserValveVariable(loop: number, valve: CondenserValve): string {
	const suffix = loop.toString().padStart(2, '0');
	if (valve === 'admission') return `VALVULA_ENTRADA_TURBINA_${suffix}`;
	if (valve === 'vent') return `VALVULA_VENT_TURBINA_${suffix}`;
	const direction = valve === 'feed' ? 'SALIDA' : 'ENTRADA';
	return `VALVULA_${direction}_CONDENSADOR_${suffix}`;
}

function readPercent(panel: ValvePanel, name: string): number | undefined {
	const rawValue = panel.valves?.[name]?.Value ?? panel.valves?.[name]?.value;
	const value = Number(rawValue);
	return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : undefined;
}

function readActuator(panel: ValvePanel, name: string): 'OPEN' | 'CLOSE' | undefined {
	const rawValue = panel.valves?.[name]?.Actuator ?? panel.valves?.[name]?.actuator;
	const value = String(rawValue ?? '').trim().toUpperCase();
	return value === 'OPEN' || value === 'CLOSE' ? value : undefined;
}

function readBypassMode(panel: ValvePanel, name: string): boolean | undefined {
	const entry = panel.valves?.[name];
	const rawValue = entry?.State?.BypassMode ?? entry?.state?.BypassMode ?? entry?.state?.byPassMode;
	return typeof rawValue === 'boolean' ? rawValue : undefined;
}

function readEndStop(
	panel: ValvePanel,
	name: string,
	end: 'opened' | 'closed'
): boolean | undefined {
	const entry = panel.valves?.[name];
	const rawValue =
		end === 'opened'
			? entry?.State?.IsOpened ?? entry?.state?.IsOpened ?? entry?.state?.isOpened
			: entry?.State?.IsClosed ?? entry?.State?.isClosed ?? entry?.state?.isClosed;
	return typeof rawValue === 'boolean' ? rawValue : undefined;
}

function readStuck(panel: ValvePanel, name: string): boolean | undefined {
	const entry = panel.valves?.[name];
	const rawValue = entry?.State?.Stuck ?? entry?.state?.Stuck ?? entry?.state?.stuck;
	return typeof rawValue === 'boolean' ? rawValue : undefined;
}

function readVesselVolume(panel: ValvePanel, name: string): VesselState {
	const rawVolume = panel.vessels?.[name]?.Volume ?? panel.vessels?.[name]?.volume;
	if (!Array.isArray(rawVolume)) return {};

	const filled = Number(rawVolume[0]);
	const capacity = Number(rawVolume[1]);
	return {
		filled: Number.isFinite(filled) ? filled : undefined,
		capacity: Number.isFinite(capacity) ? capacity : undefined
	};
}

function readPumpFlow(panel: ValvePanel, name: string): PanelPumpState {
	const pump = panel.pumps?.[name];
	const rawFlow = pump?.Flow ?? pump?.flow;
	const overload =
		pump?.State?.Overload ?? pump?.state?.Overload ?? pump?.state?.overload;
	const dry = pump?.State?.Dry ?? pump?.state?.Dry ?? pump?.state?.dry;
	const destroyed =
		pump?.State?.Destroyed ?? pump?.state?.Destroyed ?? pump?.state?.destroyed;
	const underConstruction =
		pump?.State?.UnderConstruction ??
		pump?.state?.UnderConstruction ??
		pump?.state?.underConstruction;
	const flooded = pump?.State?.Flooded ?? pump?.state?.Flooded ?? pump?.state?.flooded;
	const maintenanceRequired =
		pump?.State?.MaintenanceRequired ??
		pump?.state?.MaintenanceRequired ??
		pump?.state?.maintenanceRequired;
	let flow: [number, number] | undefined;
	if (Array.isArray(rawFlow)) {
		const current = Number(rawFlow[0]);
		const maximum = Number(rawFlow[1]);
		if (Number.isFinite(current) && Number.isFinite(maximum)) flow = [current, maximum];
	}

	return {
		flow,
		overloaded: typeof overload === 'boolean' ? overload : undefined,
		dry: typeof dry === 'boolean' ? dry : undefined,
		destroyed: typeof destroyed === 'boolean' ? destroyed : undefined,
		underConstruction:
			typeof underConstruction === 'boolean' ? underConstruction : undefined,
		flooded: typeof flooded === 'boolean' ? flooded : undefined,
		maintenanceRequired:
			typeof maintenanceRequired === 'boolean' ? maintenanceRequired : undefined
	};
}

function bypassValveVariable(loop: number): string {
	return `VALVULA_REF_BYPASS_TUR_CS_${loop.toString().padStart(2, '0')}`;
}

export async function operatePanelValve(
	variable: string,
	operation: ValveOperation
): Promise<void> {
	const connection = get(serverConnection);
	if (!connection) throw new Error('Connect to a game server before operating valves.');

	const url = new URL(`http://${connection.host}:${connection.port}/`);
	url.searchParams.set('variable', `VALVE_${operation}`);
	url.searchParams.set('value', variable);
	const response = await fetch(url, { method: 'POST', cache: 'no-store' });
	if (!response.ok) {
		throw new Error(`Valve ${operation.toLowerCase()} request returned ${response.status}.`);
	}
}

export async function operateCondenserValve(
	loop: number,
	valve: CondenserValve,
	operation: ValveOperation
): Promise<void> {
	if (!Number.isInteger(loop) || loop < 1 || loop > 3) {
		throw new Error(`Invalid condenser loop: ${loop}.`);
	}

	await operatePanelValve(condenserValveVariable(loop, valve), operation);
}

async function fetchValvePanel(connection: ServerConnection): Promise<ValvePanel> {
	const url = new URL(`http://${connection.host}:${connection.port}/`);
	url.searchParams.set('variable', 'VALVE_PANEL_JSON');
	const response = await fetch(url, { cache: 'no-store' });
	if (!response.ok) throw new Error(`Valve panel request returned ${response.status}.`);
	return (await response.json()) as ValvePanel;
}

export const condenserValves = readable<CondenserValveState>(
	{ loops: {}, valves: {}, vessels: {}, pumps: {}, error: null },
	(set) => {
		if (typeof window === 'undefined') return;

		let connection: ServerConnection | null = null;
		let timeout: number | undefined;
		let running = false;
		let stopped = false;

		const schedule = () => {
			if (!stopped) timeout = window.setTimeout(() => void poll(), 1000);
		};

		const poll = async () => {
			if (running || stopped || !connection) return;
			running = true;
			try {
				const panel = await fetchValvePanel(connection);
				markServerConnectionConnected();
				set({
					valves: Object.fromEntries(
						Object.keys(panel.valves ?? {}).map((name) => [
							name,
							{
								opening: readPercent(panel, name),
								actuator: readActuator(panel, name),
								bypassMode: readBypassMode(panel, name),
								opened: readEndStop(panel, name, 'opened'),
								closed: readEndStop(panel, name, 'closed'),
								stuck: readStuck(panel, name)
							}
						])
					),
					vessels: Object.fromEntries(
						Object.keys(panel.vessels ?? {}).map((name) => [
							name,
							readVesselVolume(panel, name)
						])
					),
					pumps: Object.fromEntries(
						Object.keys(panel.pumps ?? {}).map((name) => [name, readPumpFlow(panel, name)])
					),
					loops: Object.fromEntries(
						[1, 2, 3].map((loop) => {
							return [
								loop,
								{
									feed: readPercent(panel, condenserValveVariable(loop, 'feed')),
									exhaust: readPercent(panel, condenserValveVariable(loop, 'exhaust')),
									feedActuator: readActuator(
										panel,
										condenserValveVariable(loop, 'feed')
									),
									feedOpened: readEndStop(
										panel,
										condenserValveVariable(loop, 'feed'),
										'opened'
									),
									feedClosed: readEndStop(
										panel,
										condenserValveVariable(loop, 'feed'),
										'closed'
									),
									exhaustActuator: readActuator(
										panel,
										condenserValveVariable(loop, 'exhaust')
									),
									exhaustOpened: readEndStop(
										panel,
										condenserValveVariable(loop, 'exhaust'),
										'opened'
									),
									exhaustClosed: readEndStop(
										panel,
										condenserValveVariable(loop, 'exhaust'),
										'closed'
									),
									vent: readPercent(panel, condenserValveVariable(loop, 'vent')),
									ventActuator: readActuator(panel, condenserValveVariable(loop, 'vent')),
									ventOpened: readEndStop(
										panel,
										condenserValveVariable(loop, 'vent'),
										'opened'
									),
									ventClosed: readEndStop(
										panel,
										condenserValveVariable(loop, 'vent'),
										'closed'
									),
									admission: readPercent(
										panel,
										condenserValveVariable(loop, 'admission')
									),
									admissionActuator: readActuator(
										panel,
										condenserValveVariable(loop, 'admission')
									),
									admissionOpened: readEndStop(
										panel,
										condenserValveVariable(loop, 'admission'),
										'opened'
									),
									admissionClosed: readEndStop(
										panel,
										condenserValveVariable(loop, 'admission'),
										'closed'
									),
									bypassMode: readBypassMode(panel, bypassValveVariable(loop)),
									feedBypassMode: readBypassMode(
										panel,
										condenserValveVariable(loop, 'feed')
									),
									exhaustBypassMode: readBypassMode(
										panel,
										condenserValveVariable(loop, 'exhaust')
									),
									ventBypassMode: readBypassMode(
										panel,
										condenserValveVariable(loop, 'vent')
									),
									admissionBypassMode: readBypassMode(
										panel,
										condenserValveVariable(loop, 'admission')
									)
								}
							];
						})
					),
					error: null
				});
			} catch (error) {
				markServerConnectionDisconnected();
				set({
					loops: {},
					valves: {},
					vessels: {},
					pumps: {},
					error: error instanceof Error ? error.message : 'Could not read valve panel.'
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
			set({ loops: {}, valves: {}, vessels: {}, pumps: {}, error: null });
			void poll();
		});

		return () => {
			stopped = true;
			unsubscribe();
			window.clearTimeout(timeout);
		};
	}
);
