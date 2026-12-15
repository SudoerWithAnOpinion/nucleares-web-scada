import type { Action } from 'svelte/action';

export const pressurizerValves = ['spray', 'relief', 'vent'] as const;
export type PressurizerValve = (typeof pressurizerValves)[number];

export interface PressurizerDiagramState {
	valves: Partial<
		Record<
			PressurizerValve,
			{ opening?: number; actuator?: 'OPEN' | 'CLOSE' }
		>
	>;
	pumpC1Pct?: number;
	reliefTankPct?: number;
	levelPct?: number;
}

function valveColor(opening: number) {
	const percent = Math.max(0, Math.min(100, opening)) / 100;
	if (percent <= 0.5) {
		return `rgb(255, ${Math.round(101 + 119 * percent * 2)}, ${Math.round(101 - 76 * percent * 2)})`;
	}
	return `rgb(${Math.round(255 - 137 * (percent - 0.5) * 2)}, 255, ${Math.round(25 + 125 * (percent - 0.5) * 2)})`;
}

function setPercent(
	svg: SVGSVGElement,
	id: PressurizerValve | 'pump-c1' | 'relief-tank',
	opening: number | undefined,
	prefix = ''
) {
	const element = svg.querySelector<SVGTextElement>(`#label-${id}-val`);
	if (!element) return;
	if (opening === undefined) {
		element.textContent = 'UNK%';
		element.classList.add('is-advisory');
		return;
	}

	element.classList.remove('is-advisory');
	const padded = Math.round(opening).toString().padStart(3, '0');
	const first = padded.search(/[1-9]/);
	const leadingCount = first === -1 ? 2 : first;
	const muted = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
	muted.classList.add('leading-zero');
	muted.textContent = padded.slice(0, leadingCount);
	element.replaceChildren(prefix, muted, `${padded.slice(leadingCount)} %`);
	element.style.setProperty('fill', valveColor(opening));
}

export const applyPressurizerDiagramState: Action<HTMLDivElement, PressurizerDiagramState> = (
	node,
	state
) => {
	const update = (nextState: PressurizerDiagramState) => {
		const svg = node.querySelector('svg');
		if (!svg) return;

		for (const id of pressurizerValves) {
			const valveState = nextState.valves[id] ?? {};
			const valve = svg.querySelector<SVGGElement>(`#valve-${id}`);
			valve?.classList.toggle('is-open', (valveState.opening ?? 0) > 0);
			valve?.classList.toggle('is-opening', valveState.actuator === 'OPEN');
			valve?.classList.toggle('is-closing', valveState.actuator === 'CLOSE');
			valve?.style.setProperty(
				'--valve-fill',
				valveState.opening === undefined ? '#64748b' : valveColor(valveState.opening)
			);
			setPercent(svg, id, valveState.opening);
		}

		setPercent(svg, 'pump-c1', nextState.pumpC1Pct, 'ON ');
		const pumpC1 = svg.querySelector<SVGTextElement>('#label-pump-c1-val');
		if (nextState.pumpC1Pct === undefined && pumpC1) {
			pumpC1.textContent = 'UNKNOWN';
		}
		setPercent(svg, 'relief-tank', nextState.reliefTankPct);

		const level = svg.querySelector<SVGTextElement>('#label-level');
		if (level) {
			level.textContent =
				nextState.levelPct === undefined ? 'Level UNK%' : `Level ${Math.round(nextState.levelPct)} %`;
			level.classList.toggle('is-advisory', nextState.levelPct === undefined);
			level.style.setProperty(
				'fill',
				nextState.levelPct === undefined ? '#64748b' : valveColor(nextState.levelPct)
			);
		}
	};

	update(state);
	return { update };
};
