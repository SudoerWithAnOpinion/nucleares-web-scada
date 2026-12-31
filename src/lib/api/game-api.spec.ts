import { afterEach, describe, expect, it, vi } from 'vitest';
import { serverConnection } from '#lib/stores/server-connection.ts';
import {
	operateCondenserVacuumPump,
	setControlRodBankOrderedInsertion,
	setValveOrderedOpening
} from './game-api';

afterEach(() => {
	serverConnection.set(null);
	vi.unstubAllGlobals();
});

describe('operateCondenserVacuumPump', () => {
	it.each([
		[{ type: 'power', value: 'START' }, 'CONDENSER_VACUUM_PUMP_START_STOP'],
		[{ type: 'power', value: 'STOP' }, 'CONDENSER_VACUUM_PUMP_START_STOP'],
		[{ type: 'mode', value: 'STARTUP' }, 'CONDENSER_VACUUM_PUMP_MODE'],
		[{ type: 'mode', value: 'OPERATIONAL' }, 'CONDENSER_VACUUM_PUMP_MODE']
	] as const)('posts %s to the corresponding variable', async (control, variable) => {
		serverConnection.set({ host: 'localhost', port: 8080 });
		const fetchMock = vi.fn(async (_url: URL, _options: RequestInit) => ({ ok: true }));
		vi.stubGlobal('fetch', fetchMock);

		await operateCondenserVacuumPump(control);

		const [url, options] = fetchMock.mock.calls[0];
		expect(url.searchParams.get('variable')).toBe(variable);
		expect(url.searchParams.get('value')).toBe(control.value);
		expect(options.method).toBe('POST');
	});
});

describe('setValveOrderedOpening', () => {
	it.each(['MSCV_2_OPENING_ORDERED', 'STEAM_TURBINE_2_BYPASS_ORDERED'])(
		'posts the requested percentage to %s',
		async (variable) => {
			serverConnection.set({ host: 'localhost', port: 8080 });
			const fetchMock = vi.fn(async (_url: URL, _options: RequestInit) => ({ ok: true }));
			vi.stubGlobal('fetch', fetchMock);

			await setValveOrderedOpening(variable, 42);

			const [url, options] = fetchMock.mock.calls[0];
			expect(url.searchParams.get('variable')).toBe(variable);
			expect(url.searchParams.get('value')).toBe('42');
			expect(options.method).toBe('POST');
		}
	);

	it('rejects invalid percentages and failed requests', async () => {
		await expect(setValveOrderedOpening('MSCV_0_OPENING_ORDERED', 101)).rejects.toThrow(
			'Invalid valve opening'
		);
		serverConnection.set({ host: 'localhost', port: 8080 });
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500 }));
		await expect(setValveOrderedOpening('MSCV_0_OPENING_ORDERED', 50)).rejects.toThrow(
			'Valve opening request returned 500'
		);
	});
});

describe('setControlRodBankOrderedInsertion', () => {
	it('posts the bank insertion to the shared bank ordered-position variable', async () => {
		serverConnection.set({ host: 'localhost', port: 8080 });
		const fetchMock = vi.fn(async (_url: URL, _options: RequestInit) => ({ ok: true }));
		vi.stubGlobal('fetch', fetchMock);

		await setControlRodBankOrderedInsertion(4, 42);

		const [url, options] = fetchMock.mock.calls[0];
		expect(url.searchParams.get('variable')).toBe('ROD_BANK_POS_3_ORDERED');
		expect(url.searchParams.get('value')).toBe('42');
		expect(options.method).toBe('POST');
	});
});
