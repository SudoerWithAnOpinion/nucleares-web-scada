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
	};
	state?: {
		BypassMode?: boolean;
		byPassMode?: boolean;
	};
}

interface ValvePanel {
	valves?: Record<string, ValveEntry>;
}

export interface PanelValveState {
	opening?: number;
	actuator?: 'OPEN' | 'CLOSE';
	bypassMode?: boolean;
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
			bypassMode?: boolean;
			feedBypassMode?: boolean;
			exhaustBypassMode?: boolean;
			ventBypassMode?: boolean;
			admissionBypassMode?: boolean;
		}
	>;
	valves: Record<string, PanelValveState>;
	error: string | null;
}

export type CondenserValve = 'feed' | 'exhaust' | 'vent' | 'admission';
export type ValveOperation = 'OPEN' | 'OFF' | 'CLOSE';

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
	{ loops: {}, valves: {}, error: null },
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
								bypassMode: readBypassMode(panel, name)
							}
						])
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
									exhaustActuator: readActuator(
										panel,
										condenserValveVariable(loop, 'exhaust')
									),
									vent: readPercent(panel, condenserValveVariable(loop, 'vent')),
									ventActuator: readActuator(panel, condenserValveVariable(loop, 'vent')),
									admission: readPercent(
										panel,
										condenserValveVariable(loop, 'admission')
									),
									admissionActuator: readActuator(
										panel,
										condenserValveVariable(loop, 'admission')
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
			set({ loops: {}, valves: {}, error: null });
			void poll();
		});

		return () => {
			stopped = true;
			unsubscribe();
			window.clearTimeout(timeout);
		};
	}
);
