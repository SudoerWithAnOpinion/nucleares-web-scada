import { writable } from 'svelte/store';
import { gameVariables } from '#lib/api/game-api-worker.ts';

export type IsotopePoint = {
	xenonActivity?: number;
	xenonBuildup?: number;
	iodineActivity?: number;
	iodineBuildup?: number;
	gameSeconds: number;
};

const windowGameSeconds = 60;
const maxSamples = 61;

function readNumber(raw: string | undefined): number | undefined {
	const value = Number(raw?.trim().replace(/^"|"$/g, ''));
	return raw === undefined || raw.trim() === '' || !Number.isFinite(value) ? undefined : value;
}

export const isotopeHistory = writable<{ points: IsotopePoint[]; gameSeconds: number }>({
	points: [],
	gameSeconds: 0
});

let cleanup: (() => void) | null = null;

export function initializeIsotopeHistory() {
	if (cleanup) return cleanup;
	{
		let points: IsotopePoint[] = [];
		let gameSeconds = 0;
		const unsubscribe = gameVariables.subscribe((snapshot) => {
			const speed = Math.max(0, Number(snapshot.values.GAME_SIM_SPEED) || 0);
			if (speed === 0 || snapshot.updatedAt === null) return;

			gameSeconds += speed;
			points = [
				...points,
				{
					xenonActivity: readNumber(snapshot.values.CORE_XENON_GENERATION),
					xenonBuildup: readNumber(snapshot.values.CORE_XENON_CUMULATIVE),
					iodineActivity: readNumber(snapshot.values.CORE_IODINE_GENERATION),
					iodineBuildup: readNumber(snapshot.values.CORE_IODINE_CUMULATIVE),
					gameSeconds
				}
			]
				.filter(
					(point) =>
						point.gameSeconds >= gameSeconds - windowGameSeconds - 2 * Math.max(1, speed)
				)
				.slice(-maxSamples);
			isotopeHistory.set({ points, gameSeconds });
		});

		cleanup = unsubscribe;
		return cleanup;
	}
}
