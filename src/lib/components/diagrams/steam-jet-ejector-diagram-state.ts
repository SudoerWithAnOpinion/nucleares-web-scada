import type { Action } from 'svelte/action';

export const steamJetEjectorValves = [
	'bypass-a',
	'bypass-b',
	'bypass-c',
	'startup-steam',
	'condenser-suction',
	'return',
	'vent',
	'pump-suction',
	'operating-steam'
] as const;

export type SteamJetEjectorValve = (typeof steamJetEjectorValves)[number];

export function valveTargetMotion(
	actual: number | undefined,
	ordered: number | undefined
): 'OPEN' | 'CLOSE' | undefined {
	if (actual === undefined || ordered === undefined) return undefined;
	const difference = ordered - actual;
	return difference >= 0.5 ? 'OPEN' : difference <= -0.5 ? 'CLOSE' : undefined;
}

export interface SteamJetEjectorDiagramState {
	valves: Partial<
		Record<
			SteamJetEjectorValve,
			{
				opening?: number;
				actuator?: 'OPEN' | 'CLOSE';
				bypassMode?: boolean;
				stuck?: boolean;
			}
		>
	>;
	sgInstalled: Record<'a' | 'b' | 'c', boolean | undefined>;
	turbinesInstalled: Record<'a' | 'b' | 'c', boolean | undefined>;
	retentionTankPct?: number;
	ejectorPct?: number;
	vacuumPumpActive?: boolean;
}

function valveColor(opening: number) {
	const percent = Math.max(0, Math.min(100, opening)) / 100;
	if (percent <= 0.5) {
		return `rgb(255, ${Math.round(101 + 119 * percent * 2)}, ${Math.round(101 - 76 * percent * 2)})`;
	}
	return `rgb(${Math.round(255 - 137 * (percent - 0.5) * 2)}, 255, ${Math.round(25 + 125 * (percent - 0.5) * 2)})`;
}

export function retentionTankColor(level: number): string {
	if (level < 20 || level > 80) return '#ef4444';
	if (level < 40 || level > 60) return '#facc15';
	return '#22c55e';
}

function setPercent(svg: SVGSVGElement, id: string, opening: number | undefined) {
	const element = svg.querySelector<SVGTextElement>(`#label-${id}-val`);
	if (!element) return;
	const text = opening === undefined ? 'UNK%' : `${Math.round(opening).toString().padStart(3, '0')} %`;
	element.classList.toggle('is-advisory', opening === undefined);
	const match = text.match(/^(0+)(\d+)( %)?$/);
	if (!match) {
		element.textContent = text;
		return;
	}
	const leadingZero = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
	leadingZero.classList.add('leading-zero');
	leadingZero.textContent = match[1];
	element.replaceChildren(leadingZero, `${match[2]}${match[3] ?? ''}`);
}

export const applySteamJetEjectorDiagramState: Action<
	HTMLDivElement,
	SteamJetEjectorDiagramState
> = (node, state) => {
	const update = (nextState: SteamJetEjectorDiagramState) => {
		const svg = node.querySelector('svg');
		if (!svg) return;

		for (const id of steamJetEjectorValves) {
			const valveState = nextState.valves[id] ?? {};
			const valve = svg.querySelector<SVGGElement>(`#valve-${id}`);
			valve?.classList.toggle('is-open', (valveState.opening ?? 0) > 0);
			valve?.classList.toggle('is-opening', valveState.actuator === 'OPEN');
			valve?.classList.toggle('is-closing', valveState.actuator === 'CLOSE');
			valve?.classList.toggle('is-stuck', valveState.stuck === true);
			svg.querySelector(`#${id}-bypass-indicator`)?.classList.toggle('is-active', valveState.bypassMode === true);
			valve?.style.setProperty(
				'--valve-fill',
				valveState.opening === undefined ? '#64748b' : valveColor(valveState.opening)
			);
			setPercent(svg, id, valveState.opening);
			const annunciator = svg.querySelector<SVGRectElement>(`#annunciator-${id}`);
			annunciator?.classList.toggle(
				'is-closed',
				valveState.opening !== undefined && valveState.opening <= 0
			);
			annunciator?.classList.toggle(
				'is-open',
				valveState.opening !== undefined && valveState.opening > 0
			);
		}

		for (const loop of ['a', 'b', 'c'] as const) {
			svg
				.querySelector(`#node-sg-${loop}`)
				?.classList.toggle('is-uninstalled', nextState.sgInstalled[loop] === false);
			svg
				.querySelector(`#node-turbine-${loop}`)
				?.classList.toggle('is-uninstalled', nextState.turbinesInstalled[loop] === false);
		}

		const pumpLabel = svg.querySelector<SVGTextElement>('#label-vacuum-pump-val');
		if (pumpLabel) {
			pumpLabel.textContent =
				nextState.vacuumPumpActive === undefined ? 'UNK' : nextState.vacuumPumpActive ? 'ON' : 'OFF';
			pumpLabel.classList.toggle('is-advisory', nextState.vacuumPumpActive === undefined);
		}

		for (const [id, value] of [
			['retention-tank', nextState.retentionTankPct],
			['ejector', nextState.ejectorPct]
		] as const) {
			setPercent(svg, id, value);
			const label = svg.querySelector<SVGTextElement>(`#label-${id}-val`);
			label?.style.setProperty(
				'fill',
				value === undefined
					? '#64748b'
					: id === 'retention-tank'
						? retentionTankColor(value)
						: valveColor(value)
			);
		}
	};

	update(state);
	return { update };
};
