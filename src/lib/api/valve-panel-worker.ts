import { readable } from 'svelte/store';
import { serverConnection, type ServerConnection } from '#lib/stores/server-connection.ts';

interface ValveEntry {
	Value?: number | string;
	value?: number | string;
	Actuator?: string;
	actuator?: string;
}

interface ValvePanel {
	valves?: Record<string, ValveEntry>;
}

export interface CondenserValveState {
	loops: Record<
		number,
		{
			feed?: number;
			exhaust?: number;
			feedActuator?: 'OPEN' | 'CLOSE';
			exhaustActuator?: 'OPEN' | 'CLOSE';
		}
	>;
	error: string | null;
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

async function fetchValvePanel(connection: ServerConnection): Promise<ValvePanel> {
	const url = new URL(`http://${connection.host}:${connection.port}/`);
	url.searchParams.set('variable', 'VALVE_PANEL_JSON');
	const response = await fetch(url, { cache: 'no-store' });
	if (!response.ok) throw new Error(`Valve panel request returned ${response.status}.`);
	return (await response.json()) as ValvePanel;
}

export const condenserValves = readable<CondenserValveState>(
	{ loops: {}, error: null },
	(set) => {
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
				set({
					loops: Object.fromEntries(
						[1, 2, 3].map((loop) => {
							const suffix = loop.toString().padStart(2, '0');
							return [
								loop,
								{
									feed: readPercent(panel, `VALVULA_SALIDA_CONDENSADOR_${suffix}`),
									exhaust: readPercent(panel, `VALVULA_ENTRADA_CONDENSADOR_${suffix}`),
									feedActuator: readActuator(
										panel,
										`VALVULA_SALIDA_CONDENSADOR_${suffix}`
									),
									exhaustActuator: readActuator(
										panel,
										`VALVULA_ENTRADA_CONDENSADOR_${suffix}`
									)
								}
							];
						})
					),
					error: null
				});
			} catch (error) {
				set({
					loops: {},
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
			set({ loops: {}, error: null });
			void poll();
		});

		return () => {
			stopped = true;
			unsubscribe();
			window.clearTimeout(timeout);
		};
	}
);
