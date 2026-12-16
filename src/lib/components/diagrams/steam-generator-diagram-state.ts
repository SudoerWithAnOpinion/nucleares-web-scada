import type { Action } from 'svelte/action';

export interface DiagramComponentState {
	destroyed?: boolean;
	uninstalled?: boolean;
}

export interface SteamGeneratorDiagramState {
	loop: string;
	flow: Record<string, boolean | undefined>;
	inactivePipes: Record<string, boolean | undefined>;
	uninstalledPipes: Record<string, boolean | undefined>;
	destroyedPipes: Record<string, boolean | undefined>;
	valvesOpen: Record<string, boolean | undefined>;
	valveOpening: Record<string, number | undefined>;
	valveActuator: Record<string, 'OPEN' | 'CLOSE' | undefined>;
	sg: DiagramComponentState & { pressure?: string; pressureValue?: number };
	pump: DiagramComponentState & {
		status?: string;
		speedPct?: number;
		orderedSpeedPct?: number;
		stopped?: boolean;
		dry?: boolean;
		overloaded?: boolean;
		underConstruction?: boolean;
		flooded?: boolean;
		maintenanceRequired?: boolean;
	};
	turbine: DiagramComponentState & { rpm?: string; torque?: number };
	turbineInstalled?: boolean;
	bypassMode?: boolean;
	feedBypassMode?: boolean;
	exhaustBypassMode?: boolean;
	ventBypassMode?: boolean;
	admissionBypassMode?: boolean;
	headerFlowText?: string;
	admissionText?: string;
	bypassText?: string;
	ventText?: string;
	feedText?: string;
	exhaustText?: string;
}

const flowKeys = [
	'header-in',
	'split-admission',
	'admission',
	'split-bypass',
	'feed',
	'exhaust',
	'vent'
];

const valveNames = ['admission', 'bypass', 'vent', 'feed', 'exhaust'];

export function valveColor(opening: number) {
	const percent = Math.max(0, Math.min(100, opening)) / 100;
	let red: number;
	let green: number;
	let blue: number;

	if (percent <= 0.5) {
		const segment = percent * 2;
		red = 255;
		green = Math.round(101 + 119 * segment);
		blue = Math.round(101 - 76 * segment);
	} else {
		const segment = (percent - 0.5) * 2;
		red = Math.round(255 - 137 * segment);
		green = Math.round(220 + 35 * segment);
		blue = Math.round(25 + 125 * segment);
	}

	return `rgb(${red}, ${green}, ${blue})`;
}

function computeSpinDuration(pct: number | undefined) {
	if (pct === undefined || !Number.isFinite(pct) || pct <= 0.5) {
		return { playbackRate: 0, stopped: true };
	}

	const clamped = Math.max(0, Math.min(100, pct));
	const seconds = 30 - (clamped / 100) * 27;
	return { playbackRate: 1.1 / seconds, stopped: false };
}

function setText(svg: SVGSVGElement, id: string, value: string | undefined) {
	if (value === undefined) return;
	const element = svg.querySelector<SVGTextElement>(`#${id}`);
	if (element) element.textContent = value;
}

function setPaddedPercentText(svg: SVGSVGElement, id: string, value: string | undefined) {
	const element = svg.querySelector<SVGTextElement>(`#${id}`);
	if (element && value !== undefined) setPaddedText(element, value);
}

export function setPaddedText(element: Element, value: string) {
	const match = value.match(/^(.*?)(0*)([1-9]\d*(?:\.\d+)?|0(?:\.\d+)?)(%| %.*| .*?)?$/);
	if (!match) {
		element.textContent = value;
		return;
	}

	const [, prefix, leadingZeros, digits, suffix = ''] = match;
	element.replaceChildren(prefix);
	if (leadingZeros) {
		const muted = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
		muted.classList.add('leading-zero');
		muted.textContent = leadingZeros;
		element.append(muted);
	}
	element.append(`${digits}${suffix}`);
}

function toggleClass(element: Element | null, className: string, active: boolean) {
	element?.classList.toggle(className, active);
}

export const applySteamGeneratorDiagramState: Action<HTMLDivElement, SteamGeneratorDiagramState> = (
	node,
	state
) => {
	let previousRpm: number | undefined;
	let turbineTrend: 'stable' | 'rising' | 'falling' = 'stable';
	const update = (nextState: SteamGeneratorDiagramState) => {
		const svg = node.querySelector('svg');
		if (!svg) return;

		for (const key of flowKeys) {
			const group = svg.querySelector(`.pipe-group[data-flow="${key}"]`);
			toggleClass(group, 'flow-hidden', !(nextState.flow[key] ?? false));
			toggleClass(group, 'is-inactive', nextState.inactivePipes[key] ?? true);
			toggleClass(group, 'is-uninstalled', nextState.uninstalledPipes[key] ?? true);
			toggleClass(group, 'is-destroyed', Boolean(nextState.destroyedPipes[key]));
		}

		for (const name of valveNames) {
			const valve = svg.querySelector<SVGGElement>(`#valve-${name}`);
			const opening = nextState.valveOpening[name];
			toggleClass(
				valve,
				'is-open',
				nextState.valvesOpen[name] ?? false
			);
			if (valve) {
				valve.style.setProperty('--valve-fill', opening === undefined ? '#64748b' : valveColor(opening));
			}
			const actuator = nextState.valveActuator[name];
			toggleClass(valve, 'is-opening', actuator === 'OPEN');
			toggleClass(valve, 'is-closing', actuator === 'CLOSE');
		}

		toggleClass(svg.querySelector('#node-sg'), 'is-destroyed', Boolean(nextState.sg.destroyed));
		toggleClass(
			svg.querySelector('#node-sg'),
			'is-uninstalled',
			nextState.sg.uninstalled ?? true
		);

		toggleClass(
			svg.querySelector('#node-turbine'),
			'is-destroyed',
			Boolean(nextState.turbine.destroyed)
		);
		toggleClass(
			svg.querySelector('#node-turbine'),
			'is-uninstalled',
			nextState.turbineInstalled === undefined
				? (nextState.turbine.uninstalled ?? true)
				: !nextState.turbineInstalled
		);

		const pump = svg.querySelector<SVGGElement>('#node-pump');
		const impeller = svg.querySelector<SVGGElement>('.pump-impeller');
		const pumpDestroyed = Boolean(nextState.pump.destroyed);
		const pumpUninstalled = nextState.pump.uninstalled ?? true;
		toggleClass(pump, 'is-destroyed', pumpDestroyed);
		toggleClass(pump, 'is-uninstalled', pumpUninstalled);
		toggleClass(pump, 'is-dry', Boolean(nextState.pump.dry));
		toggleClass(pump, 'is-overloaded', Boolean(nextState.pump.overloaded));
		toggleClass(pump, 'is-under-construction', Boolean(nextState.pump.underConstruction));
		toggleClass(pump, 'is-flooded', Boolean(nextState.pump.flooded));
		toggleClass(pump, 'needs-maintenance', nextState.pump.maintenanceRequired === true);
		const speedChange =
			!pumpUninstalled &&
			nextState.pump.speedPct !== undefined &&
			nextState.pump.orderedSpeedPct !== undefined
				? nextState.pump.orderedSpeedPct - nextState.pump.speedPct
				: 0;
		toggleClass(pump, 'is-speeding-up', speedChange >= 0.5);
		toggleClass(pump, 'is-slowing-down', speedChange <= -0.5);

		const spin = computeSpinDuration(nextState.pump.speedPct);
		const pumpStopped = Boolean(nextState.pump.stopped) || spin.stopped || pumpDestroyed;
		toggleClass(pump, 'is-stopped', pumpStopped);
		const animation = impeller?.getAnimations()[0];
		if (animation) {
			if (pumpStopped) {
				animation.pause();
			} else {
				animation.updatePlaybackRate(spin.playbackRate);
				animation.play();
			}
		}

		setText(svg, 'label-flow', nextState.headerFlowText);
		setText(svg, 'label-sg-name', `SG ${nextState.loop}`);
		setPaddedPercentText(
			svg,
			'label-sg-pressure',
			nextState.sg.uninstalled === false ? nextState.sg.pressure ?? '0.0 BAR' : 'NOT INSTALLED'
		);
		toggleClass(
			svg.querySelector('#label-sg-pressure'),
			'is-advisory',
			nextState.sg.uninstalled !== false
		);
		const pressureInstalled = nextState.sg.uninstalled === false;
		const pressure = nextState.sg.pressureValue;
		toggleClass(
			svg.querySelector('#sg-pressure-high-warning'),
			'is-visible',
			pressureInstalled && pressure !== undefined && pressure > 90
		);
		toggleClass(
			svg.querySelector('#sg-pressure-low-warning'),
			'is-visible',
			pressureInstalled && pressure !== undefined && pressure < 30
		);
		setPaddedPercentText(svg, 'label-admission-val', nextState.admissionText);
		setPaddedPercentText(svg, 'label-bypass-val', nextState.bypassText);
		toggleClass(
			svg.querySelector('#label-admission-val'),
			'is-advisory',
			nextState.valveOpening.admission === undefined
		);
		toggleClass(
			svg.querySelector('#label-bypass-val'),
			'is-advisory',
			nextState.valveOpening.bypass === undefined
		);
		toggleClass(svg.querySelector('#bypass-override-indicator'), 'is-active', Boolean(nextState.bypassMode));
		toggleClass(
			svg.querySelector('#feed-bypass-indicator'),
			'is-active',
			Boolean(nextState.feedBypassMode)
		);
		toggleClass(
			svg.querySelector('#exhaust-bypass-indicator'),
			'is-active',
			Boolean(nextState.exhaustBypassMode)
		);
		toggleClass(
			svg.querySelector('#vent-bypass-indicator'),
			'is-active',
			Boolean(nextState.ventBypassMode)
		);
		toggleClass(
			svg.querySelector('#admission-bypass-indicator'),
			'is-active',
			Boolean(nextState.admissionBypassMode)
		);
		setText(svg, 'label-pump-name', `Pump ${nextState.loop}2`);
		setText(svg, 'label-feed-designator', `(${nextState.loop}6)`);
		setText(svg, 'label-exhaust-designator', `(${nextState.loop}5)`);
		setPaddedPercentText(
			svg,
			'label-pump-val',
			pumpUninstalled ? 'NOT INSTALLED' : (nextState.pump.status ?? 'OFF').toUpperCase()
		);
		toggleClass(svg.querySelector('#label-pump-val'), 'is-advisory', pumpUninstalled);
		setPaddedPercentText(
			svg,
			'label-pump-ordered',
			pumpStopped || pumpUninstalled || nextState.pump.orderedSpeedPct === undefined
				? ''
				: `REQ ${Math.round(nextState.pump.orderedSpeedPct).toString().padStart(3, '0')}%`
		);
		setText(svg, 'label-turbine-name', `Turbine ${nextState.loop}`);
		const rpm = Number.parseFloat(nextState.turbine.rpm ?? '');
		const delta = Number.isFinite(rpm) ? rpm - (previousRpm ?? rpm) : 0;
		if (!Number.isFinite(rpm) || rpm <= 0) {
			turbineTrend = 'stable';
		} else if (delta >= 2) {
			turbineTrend = 'rising';
		} else if (delta <= -2) {
			turbineTrend = 'falling';
		}
		previousRpm = Number.isFinite(rpm) ? rpm : undefined;
		const rpmMeter = svg.querySelector<SVGGElement>('#turbine-rpm-meter');
		const turbineOffline = !Number.isFinite(rpm) || rpm <= 0;
		toggleClass(rpmMeter, 'is-uninstalled', nextState.turbineInstalled !== true);
		toggleClass(
			rpmMeter,
			'has-torque-alert',
			nextState.turbineInstalled === true &&
				nextState.turbine.torque !== undefined &&
				nextState.turbine.torque > 100
		);
		toggleClass(rpmMeter, 'is-offline', turbineOffline);
		toggleClass(rpmMeter, 'is-rising', !turbineOffline && turbineTrend === 'rising');
		toggleClass(rpmMeter, 'is-falling', !turbineOffline && turbineTrend === 'falling');
		toggleClass(rpmMeter, 'is-stable', !turbineOffline && turbineTrend === 'stable');
		rpmMeter?.querySelectorAll<SVGRectElement>('.rpm-meter-segment').forEach((segment) => {
			const position = Number(segment.dataset.position);
			segment.classList.toggle(
				'is-active',
				(turbineTrend === 'rising' && position > 0) ||
					(turbineTrend === 'falling' && position < 0)
			);
		});
		if (nextState.turbineInstalled === true) {
			const rpm = Number.parseFloat(nextState.turbine.rpm ?? '');
			if (Number.isFinite(rpm)) {
				const formattedRpm = `${Math.round(rpm).toString().padStart(4, '0')} RPM`;
				setPaddedPercentText(svg, 'label-turbine-val', formattedRpm);
			} else {
				setText(svg, 'label-turbine-val', '???? RPM');
			}
		} else {
			setText(svg, 'label-turbine-val', 'NOT INSTALLED');
		}
		toggleClass(
			svg.querySelector('#label-turbine-val'),
			'is-advisory',
			nextState.turbineInstalled !== true ||
				(nextState.turbineInstalled === true &&
					!Number.isFinite(Number.parseFloat(nextState.turbine.rpm ?? '')))
		);
		setPaddedPercentText(svg, 'label-vent-val', nextState.ventText);
		toggleClass(
			svg.querySelector('#label-vent-val'),
			'is-advisory',
			nextState.valveOpening.vent === undefined
		);
		setPaddedPercentText(svg, 'label-feed-val', nextState.feedText);
		setPaddedPercentText(svg, 'label-exhaust-val', nextState.exhaustText);
		toggleClass(
			svg.querySelector('#label-feed-val'),
			'is-advisory',
			nextState.valveOpening.feed === undefined
		);
		toggleClass(
			svg.querySelector('#label-exhaust-val'),
			'is-advisory',
			nextState.valveOpening.exhaust === undefined
		);
	};

	update(state);
	return { update };
};
