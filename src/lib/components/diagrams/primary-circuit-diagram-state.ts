import type { Action } from 'svelte/action';

export type PrimaryFlowKey =
	| 'vent'
	| 'sg-a-outlet'
	| 'sg-a-suction'
	| 'sg-b-outlet'
	| 'sg-b-suction'
	| 'pressurizer'
	| 'core-to-outlet-c'
	| 'sg-c-discharge'
	| 'letdown'
	| 'charging'
	| 'drain';

export interface PrimaryComponentState {
	installed?: boolean;
	destroyed?: boolean;
}

export interface PrimaryPumpState extends PrimaryComponentState {
	speedPct?: number;
	orderedSpeedPct?: number;
	dry?: boolean;
	overloaded?: boolean;
	underConstruction?: boolean;
	flooded?: boolean;
	maintenanceRequired?: boolean;
	status?: string;
	binary?: boolean;
	running?: boolean;
}

export interface PrimaryCircuitDiagramState {
	flow: Partial<Record<PrimaryFlowKey, boolean>>;
	pipeInstalled: Partial<Record<PrimaryFlowKey, boolean>>;
	pipeDestroyed: Partial<Record<PrimaryFlowKey, boolean>>;
	valves: Record<string, number | undefined>;
	valveActuators: Record<string, 'OPEN' | 'CLOSE' | undefined>;
	valveBypassed: Record<string, boolean | undefined>;
	components: Record<string, PrimaryComponentState | undefined>;
	pumps: Record<string, PrimaryPumpState | undefined>;
	flows: Record<string, number | undefined>;
	internalTankPct?: number;
}

const componentIds = ['sg-a', 'sg-b', 'sg-c'];
const pumpIds = ['pump-a1', 'pump-b1', 'pump-c1', 'charging-pump'];
const loopPipeComponents = {
	pressurizer: { component: 'sg-c', pump: undefined },
	'sg-a-outlet': { component: 'sg-a', pump: undefined },
	'sg-a-suction': { component: 'sg-a', pump: 'pump-a1' },
	'sg-b-outlet': { component: 'sg-b', pump: undefined },
	'sg-b-suction': { component: 'sg-b', pump: 'pump-b1' },
	'core-to-outlet-c': { component: 'sg-c', pump: undefined },
	'sg-c-discharge': { component: 'sg-c', pump: 'pump-c1' }
} as const;

function toggleClass(element: Element | null, className: string, active: boolean) {
	element?.classList.toggle(className, active);
}

function setFlowText(svg: SVGSVGElement, id: string, value: number | undefined) {
	const element = svg.querySelector<SVGTextElement>(`#${id}`);
	if (!element) return;
	if (value === undefined) {
		element.classList.add('flow-unknown');
		element.textContent = '???? L/min';
		return;
	}

	element.classList.remove('flow-unknown');
	const padded = Math.round(Math.max(0, value)).toString().padStart(4, '0');
	const significantIndex = padded.search(/[1-9]/);
	const leadingCount = significantIndex === -1 ? 3 : significantIndex;
	const muted = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
	muted.classList.add('leading-zero');
	muted.textContent = padded.slice(0, leadingCount);
	element.replaceChildren(muted, `${padded.slice(leadingCount)} L/min`);
}

function setSpeedText(svg: SVGSVGElement, id: string, value: number | undefined, prefix = '') {
	const element = svg.querySelector<SVGTextElement>(`#${id}`);
	if (!element) return;
	if (value === undefined) {
		element.textContent = '';
		return;
	}
	if (value <= 0) {
		element.textContent = prefix ? '' : 'OFF';
		return;
	}

	const padded = Math.round(value).toString().padStart(3, '0');
	const significantIndex = padded.search(/[1-9]/);
	const leadingCount = significantIndex === -1 ? 2 : significantIndex;
	const muted = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
	muted.classList.add('leading-zero');
	muted.textContent = padded.slice(0, leadingCount);
	element.replaceChildren(`${prefix}`, muted, `${padded.slice(leadingCount)}%`);
}

function setValveText(svg: SVGSVGElement, id: string, value: number | undefined) {
	const element = svg.querySelector<SVGTextElement>(`#${id}`);
	if (!element) return;
	if (value === undefined) {
		element.textContent = 'UNK%';
		element.classList.add('is-advisory');
		return;
	}

	element.classList.remove('is-advisory');
	const padded = Math.round(Math.max(0, Math.min(100, value))).toString().padStart(3, '0');
	const significantIndex = padded.search(/[1-9]/);
	const leadingCount = significantIndex === -1 ? 2 : significantIndex;
	const muted = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
	muted.classList.add('leading-zero');
	muted.textContent = padded.slice(0, leadingCount);
	element.replaceChildren(muted, `${padded.slice(leadingCount)} %`);
}

function pumpSpinSpeed(speed: number | undefined) {
	if (speed === undefined || speed <= 0.5) return { stopped: true, playbackRate: 0 };
	const seconds = 30 - (Math.max(0, Math.min(100, speed)) / 100) * 27;
	return { stopped: false, playbackRate: 1.1 / seconds };
}

function valveColor(opening: number) {
	const percent = Math.max(0, Math.min(100, opening)) / 100;
	const red = Math.round(255 + (67 - 255) * percent);
	const green = Math.round(101 + (181 - 101) * percent);
	const blue = Math.round(101 + (114 - 101) * percent);
	return `rgb(${red}, ${green}, ${blue})`;
}

export const applyPrimaryCircuitDiagramState: Action<
	HTMLDivElement,
	PrimaryCircuitDiagramState
> = (node, state) => {
	const update = (nextState: PrimaryCircuitDiagramState) => {
		const svg = node.querySelector('svg');
		if (!svg) return;

		setValveText(svg, 'label-internal-tank-val', nextState.internalTankPct);
		setFlowText(svg, 'label-sg-a-flow', nextState.flows['sg-a']);
		setFlowText(svg, 'label-sg-b-flow', nextState.flows['sg-b']);
		setFlowText(svg, 'label-sg-c-flow', nextState.flows['sg-c']);

		for (const group of svg.querySelectorAll<SVGGElement>('.pipe-group[data-flow]')) {
			const key = group.dataset.flow as PrimaryFlowKey;
			const staticConnection = key === 'letdown' || key === 'drain';
			const switchPumpConnection = key === 'charging';
			const loopConnection = loopPipeComponents[key as keyof typeof loopPipeComponents];
			toggleClass(group, 'flow-hidden', !(nextState.flow[key] ?? false));
			toggleClass(
				group,
				'is-uninstalled',
				!staticConnection && !loopConnection && nextState.pipeInstalled[key] === false
			);
			toggleClass(
				group,
				'is-inactive',
				!staticConnection &&
					!switchPumpConnection &&
					!loopConnection &&
					!(nextState.flow[key] ?? false)
			);
			toggleClass(group, 'is-destroyed', Boolean(nextState.pipeDestroyed[key]));

			if (!loopConnection) continue;
			const componentInstalled =
				nextState.components[loopConnection.component]?.installed === true;
			const pumpInstalled =
				loopConnection.pump === undefined ||
				nextState.pumps[loopConnection.pump]?.installed === true;
			const pipeInstalled = nextState.pipeInstalled[key] !== false;

			for (const line of group.querySelectorAll<SVGElement>('.pipe-line')) {
				const requiresPump = line.classList.contains('connection-sg-pump') ||
					line.classList.contains('connection-pump-core');
				const requiresComponent = line.classList.contains('connection-core-sg') ||
					line.classList.contains('connection-sg-pump');
				const installed =
					pipeInstalled &&
					(!requiresComponent || componentInstalled) &&
					(!requiresPump || pumpInstalled);
				toggleClass(line, 'is-uninstalled', !installed);
			}
		}

		for (const valve of svg.querySelectorAll<SVGGElement>('.valve')) {
			const name = valve.id.replace(/^valve-/, '');
			const opening = nextState.valves[name];
			toggleClass(valve, 'is-open', opening !== undefined && opening > 0);
			toggleClass(valve, 'is-opening', nextState.valveActuators[name] === 'OPEN');
			toggleClass(valve, 'is-closing', nextState.valveActuators[name] === 'CLOSE');
			valve.style.setProperty('--valve-fill', opening === undefined ? '#64748b' : valveColor(opening));
			setValveText(svg, `label-${name}-val`, opening);
		}

		for (const id of componentIds) {
			const component = svg.querySelector(`#node-${id}`);
			const value = nextState.components[id];
			toggleClass(component, 'is-uninstalled', value?.installed !== true);
			toggleClass(component, 'is-destroyed', Boolean(value?.destroyed));
		}

		for (const id of pumpIds) {
			const pump = svg.querySelector<SVGGElement>(`#node-${id}`);
			const value = nextState.pumps[id];
			const installed = value?.installed === true;
			const switchPump = value?.binary === true;
			const spin = pumpSpinSpeed(value?.speedPct);
			toggleClass(pump, 'is-uninstalled', !installed);
			toggleClass(pump, 'is-destroyed', Boolean(value?.destroyed));
			toggleClass(pump, 'is-dry', Boolean(value?.dry));
			toggleClass(pump, 'is-overloaded', Boolean(value?.overloaded));
			toggleClass(pump, 'is-under-construction', Boolean(value?.underConstruction));
			toggleClass(pump, 'is-flooded', Boolean(value?.flooded));
			toggleClass(pump, 'needs-maintenance', value?.maintenanceRequired === true);
			toggleClass(pump, 'is-stopped', spin.stopped || Boolean(value?.destroyed));
			toggleClass(
				pump,
				'is-running',
				(switchPump ? value.running === true : !spin.stopped) && installed
			);
			const speedChange =
				installed &&
				value?.speedPct !== undefined &&
				value.orderedSpeedPct !== undefined
					? value.orderedSpeedPct - value.speedPct
					: 0;
			toggleClass(pump, 'is-speeding-up', speedChange >= 0.5);
			toggleClass(pump, 'is-slowing-down', speedChange <= -0.5);

			const animation = pump?.querySelector('.pump-impeller')?.getAnimations()[0];
			if (animation) {
				if (spin.stopped || !installed) animation.pause();
				else {
					animation.updatePlaybackRate(spin.playbackRate);
					animation.play();
				}
			}
			setSpeedText(svg, `label-${id}-val`, installed ? value?.speedPct : undefined);
			const orderedLabel = svg.querySelector<SVGTextElement>(`#label-${id}-ordered`);
			if (switchPump) {
				if (orderedLabel) {
					orderedLabel.textContent = installed
						? value.running
							? 'SWITCH ON'
							: 'SWITCH OFF'
						: 'NOT INSTALLED';
				}
			} else if (!installed) {
				if (orderedLabel) orderedLabel.textContent = 'NOT INSTALLED';
			} else {
				setSpeedText(svg, `label-${id}-ordered`, value?.orderedSpeedPct, 'REQ ');
			}
		}
	};

	update(state);
	return { update };
};
