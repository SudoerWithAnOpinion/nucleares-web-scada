import type { Action } from 'svelte/action';

export interface MasterLoopDiagramState {
	text?: Record<string, string | number | undefined>;
	visibility?: Record<string, boolean | undefined>;
	classes?: Record<string, Record<string, boolean | undefined>>;
	styles?: Record<string, Record<string, string | null | undefined>>;
	valves?: Record<
		string,
		{
			opening?: number;
			actuator?: 'OPEN' | 'CLOSE';
		}
	>;
}

function findElement(svg: SVGSVGElement, selector: string) {
	const query = /^[\w-]+$/.test(selector) ? `#${selector}` : selector;
	return svg.querySelector<SVGElement>(query);
}

function findElements(svg: SVGSVGElement, selector: string) {
	const query = /^[\w-]+$/.test(selector) ? `#${selector}` : selector;
	return svg.querySelectorAll<SVGElement>(query);
}

function valveColor(opening: number) {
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

function setPercentText(svg: SVGSVGElement, id: string, opening: number | undefined) {
	const element = svg.querySelector<SVGTextElement>(`#${id}`);
	if (!element) return;
	if (opening === undefined) {
		element.textContent = 'UNK%';
		return;
	}

	const padded = Math.round(Math.max(0, Math.min(100, opening))).toString().padStart(3, '0');
	const significantIndex = padded.search(/[1-9]/);
	const leadingCount = significantIndex === -1 ? 2 : significantIndex;
	const muted = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
	muted.classList.add('leading-zero');
	muted.textContent = padded.slice(0, leadingCount);
	element.replaceChildren(muted, `${padded.slice(leadingCount)} %`);
}

export const applyMasterLoopDiagramState: Action<
	HTMLDivElement,
	MasterLoopDiagramState
> = (node, state) => {
	const update = (nextState: MasterLoopDiagramState) => {
		const svg = node.querySelector('svg');
		if (!svg) return;

		for (const [selector, value] of Object.entries(nextState.text ?? {})) {
			const element = findElement(svg, selector);
			if (element && value !== undefined) element.textContent = String(value);
		}

		for (const [selector, visible] of Object.entries(nextState.visibility ?? {})) {
			const element = findElement(svg, selector);
			if (element && visible !== undefined) {
				element.style.display = visible ? '' : 'none';
			}
		}

		for (const [selector, classes] of Object.entries(nextState.classes ?? {})) {
			for (const element of findElements(svg, selector)) {
				for (const [className, active] of Object.entries(classes)) {
					if (active !== undefined) element.classList.toggle(className, active);
				}
			}
		}

		for (const [selector, styles] of Object.entries(nextState.styles ?? {})) {
			const element = findElement(svg, selector);
			if (!element) continue;

			for (const [property, value] of Object.entries(styles)) {
				if (value === undefined) continue;
				if (value === null) element.style.removeProperty(property);
				else element.style.setProperty(property, value);
			}
		}

		for (const [name, value] of Object.entries(nextState.valves ?? {})) {
			const valve = svg.querySelector<SVGGElement>(`#valve-${name}`);
			valve?.classList.toggle('is-closed', value.opening === 0);
			valve?.classList.toggle(
				'is-partial',
				value.opening !== undefined && value.opening > 0 && value.opening < 100
			);
			valve?.classList.toggle('is-open', value.opening !== undefined && value.opening > 0);
			valve?.classList.toggle('is-opening', value.actuator === 'OPEN');
			valve?.classList.toggle('is-closing', value.actuator === 'CLOSE');
			valve?.style.setProperty(
				'--valve-fill',
				value.opening === undefined ? '#64748b' : valveColor(value.opening)
			);
			setPercentText(svg, `label-${name}-val`, value.opening);
		}
	};

	update(state);

	return {
		update
	};
};
