import { writable } from 'svelte/store';

export interface ServerConnection {
	host: string;
	port: number;
}

export type ServerConnectionState = 'connected' | 'disconnected' | 'testing';

const storageKey = 'nucleares:server-connection';

export const serverConnection = writable<ServerConnection | null>(null);
export const serverConnectionState = writable<ServerConnectionState>('disconnected');
export const serverConnectionLost = writable(false);
let hasConnected = false;

export function markServerConnectionTesting(): void {
	serverConnectionState.set('testing');
}

export function markServerConnectionConnected(): void {
	hasConnected = true;
	serverConnectionLost.set(false);
	serverConnectionState.set('connected');
}

export function markServerConnectionDisconnected(): void {
	if (hasConnected) serverConnectionLost.set(true);
	serverConnectionState.set('disconnected');
}

function resetServerConnectionMonitor(): void {
	hasConnected = false;
	serverConnectionLost.set(false);
}

export function validateServerConnection(host: string, port: string): ServerConnection {
	const normalizedHost = host.trim();
	const normalizedPort = Number(port);

	if (!normalizedHost) {
		throw new Error('Enter the game server IP address or hostname.');
	}

	if (!Number.isInteger(normalizedPort) || normalizedPort < 1 || normalizedPort > 65535) {
		throw new Error('Enter a port between 1 and 65535.');
	}

	return { host: normalizedHost, port: normalizedPort };
}

export function loadServerConnection(): ServerConnection | null {
	if (typeof window === 'undefined') return null;

	const storedValue = localStorage.getItem(storageKey);
	if (!storedValue) return null;

	const parsed: unknown = JSON.parse(storedValue);
	if (
		typeof parsed !== 'object' ||
		parsed === null ||
		!('host' in parsed) ||
		!('port' in parsed) ||
		typeof parsed.host !== 'string' ||
		typeof parsed.port !== 'number'
	) {
		localStorage.removeItem(storageKey);
		return null;
	}

	const connection = validateServerConnection(parsed.host, String(parsed.port));
	resetServerConnectionMonitor();
	serverConnection.set(connection);
	return connection;
}

export function saveServerConnection(connection: ServerConnection): void {
	localStorage.setItem(storageKey, JSON.stringify(connection));
	resetServerConnectionMonitor();
	serverConnection.set(connection);
}

export async function testServerConnection(connection: ServerConnection): Promise<boolean> {
	markServerConnectionTesting();
	const controller = new AbortController();
	const timeout = window.setTimeout(() => controller.abort(), 1500);

	try {
		await fetch(`http://${connection.host}:${connection.port}/`, {
			method: 'GET',
			mode: 'no-cors',
			cache: 'no-store',
			signal: controller.signal
		});
		markServerConnectionConnected();
		return true;
	} catch {
		markServerConnectionDisconnected();
		return false;
	} finally {
		window.clearTimeout(timeout);
	}
}

