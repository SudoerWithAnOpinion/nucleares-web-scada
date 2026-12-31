<script lang="ts">
	import rawSvg from '#lib/assets/reactor-core/control-rod-bank.svg?raw';
	import { setControlRodBankOrderedInsertion } from '#lib/api/game-api.ts';

	export type ControlRodBankId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

	export interface Props {
		bank: ControlRodBankId;
		installed?: boolean;
		actual?: string | number;
		ordered?: string | number;
		fuelState?: 'VACIO' | 'EXTERIOR' | 'INTERIOR';
		fissionable?: number;
	}

	let { bank, installed = true, actual, ordered, fuelState, fissionable }: Props = $props();
	let diagram = $state<HTMLDivElement>();
	let menu = $state<{ x: number; y: number } | null>(null);
	let orderedInsertion = $state(0);
	let operationPending = $state(false);
	let operationError = $state('');

	function setValue(label: SVGTextElement, value: string) {
		const match = value.match(/^(.*?)(\d+)(\.\d+)?(.*)$/);
		if (!match) {
			label.textContent = value;
			return;
		}

		const [, prefix, integer, decimal = '', suffix] = match;
		const significantInteger = integer.replace(/^0+/, '');
		const leadingZeroCount = significantInteger
			? integer.length - significantInteger.length
			: Math.max(0, integer.length - 1);
		if (leadingZeroCount === 0) {
			label.textContent = value;
			return;
		}

		const leadingZero = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
		leadingZero.classList.add('leading-zero');
		leadingZero.setAttribute('opacity', '0.2');
		leadingZero.textContent = integer.slice(0, leadingZeroCount);
		label.replaceChildren(
			document.createTextNode(prefix),
			leadingZero,
			document.createTextNode(`${integer.slice(leadingZeroCount)}${decimal}${suffix}`)
		);
	}

	const formatInsertion = (value: string | number | undefined, padding = 5) => {
		const numeric = Number(value);
		return value === undefined || !Number.isFinite(numeric)
			? undefined
			: Math.max(0, Math.min(100, numeric)).toFixed(1).padStart(padding, '0');
	};

	$effect(() => {
		const svg = diagram?.querySelector('svg');
		const tile = svg?.querySelector<SVGGElement>('.control-rod-bank');
		if (!svg || !tile) return;

		const actualNumeric = Number(actual);
		const orderedNumeric = Number(ordered);
		const hasActual = actual !== undefined && Number.isFinite(actualNumeric);
		const hasOrdered = ordered !== undefined && Number.isFinite(orderedNumeric);
		const isInstalled = installed && hasActual;

		tile.classList.toggle('is-uninstalled', !isInstalled);
		tile.classList.toggle(
			'is-moving',
			isInstalled && hasOrdered && actualNumeric !== orderedNumeric
		);
		tile.classList.toggle(
			'is-aligned',
			isInstalled && hasOrdered && actualNumeric === orderedNumeric
		);
		tile.classList.toggle('is-empty', fuelState === 'VACIO');
		tile.classList.toggle('is-exterior', fuelState === 'EXTERIOR');
		tile.classList.toggle('is-interior', fuelState === 'INTERIOR');
		tile.classList.toggle('is-unknown', fuelState === undefined);

		const bankLabel = svg.querySelector<SVGTextElement>('[data-field="bank"]');
		if (bankLabel) bankLabel.textContent = `BANK ${bank}`;

		const orderedLabel = svg.querySelector<SVGTextElement>('[data-field="ordered-insertion"]');
		const orderedInsertion = formatInsertion(ordered);
		if (orderedLabel) {
			setValue(orderedLabel, isInstalled && orderedInsertion ? `REQ ${orderedInsertion}%` : '');
		}

		const actualInsertion = formatInsertion(actual);
		for (let index = 0; index < 8; index += 1) {
			const label = svg.querySelector<SVGTextElement>(
				`[data-field="rod-${index + 1}-insertion"]`
			);
			if (!label) continue;

			setValue(label, isInstalled && actualInsertion ? actualInsertion : '---.-');
		}

		const progress = svg.querySelector<SVGCircleElement>('[data-field="fissionable-progress"]');
		if (progress) {
			const circumference = 2 * Math.PI * 11.5;
			progress.style.strokeDasharray = String(circumference);
			progress.style.strokeDashoffset = String(
				circumference * (1 - (fissionable ?? 0) / 100)
			);
		}
	});

	function showMenu(event: MouseEvent) {
		const actualValue = Number(actual);
		if (!installed || actual === undefined || !Number.isFinite(actualValue)) return;

		event.preventDefault();
		const orderedValue = Number(ordered);
		orderedInsertion = Number.isFinite(orderedValue)
			? Math.max(0, Math.min(100, orderedValue))
			: Math.max(0, Math.min(100, actualValue));
		operationError = '';
		menu = {
			x: Math.max(8, Math.min(event.clientX, window.innerWidth - 274)),
			y: Math.max(8, Math.min(event.clientY, window.innerHeight - 326))
		};
	}

	async function setInsertion(insertion: number) {
		if (operationPending) return;

		orderedInsertion = Math.max(0, Math.min(100, insertion));
		operationPending = true;
		operationError = '';
		try {
			await setControlRodBankOrderedInsertion(bank, orderedInsertion);
		} catch (error) {
			operationError =
				error instanceof Error ? error.message : 'Control rod insertion request failed.';
		} finally {
			operationPending = false;
		}
	}

	function handleWindowClick(event: MouseEvent) {
		if (menu && event.target instanceof Element && !event.target.closest('.rod-bank-menu')) {
			menu = null;
		}
	}
</script>

<svelte:window
	onclick={handleWindowClick}
	oncontextmenu={(event) => {
		if (
			menu &&
			(!(event.target instanceof Node) || !diagram?.contains(event.target))
		) {
			menu = null;
		}
	}}
	onkeydown={(event) => event.key === 'Escape' && (menu = null)}
/>

<div
	class="diagram"
	role="group"
	bind:this={diagram}
	aria-label={`Control rod bank ${bank}`}
	oncontextmenu={showMenu}
>
	{@html rawSvg}
</div>

{#if menu}
	<div
		class="rod-bank-menu"
		role="menu"
		aria-label={`Control rod bank ${bank} insertion`}
		style:left={`${menu.x}px`}
		style:top={`${menu.y}px`}
	>
		<div class="menu-name">
			<span>Control Rod Bank {bank}</span>
			<span>{orderedInsertion.toFixed(0)}%</span>
		</div>
		<div class="menu-divider"></div>
		<label class="insertion-control">
			<span>Requested insertion</span>
			<div class="slider-layout">
				<div class="scale" aria-hidden="true">
					<span>100</span>
					<span>75</span>
					<span>50</span>
					<span>25</span>
					<span>0</span>
				</div>
				<input
					type="range"
					min="0"
					max="100"
					step="1"
					disabled={operationPending}
					bind:value={orderedInsertion}
					onchange={() => setInsertion(orderedInsertion)}
					aria-label={`Bank ${bank} insertion percentage`}
				/>
				<div class="steps">
					<button
						type="button"
						role="menuitem"
						disabled={operationPending || orderedInsertion >= 100}
						onclick={() => setInsertion(orderedInsertion + 1)}
						aria-label="Increase insertion by 1%"
					>+1</button>
					<button
						type="button"
						role="menuitem"
						disabled={operationPending || orderedInsertion >= 100}
						onclick={() => setInsertion(orderedInsertion + 5)}
						aria-label="Increase insertion by 5%"
					>+5</button>
					<button
						type="button"
						role="menuitem"
						disabled={operationPending || orderedInsertion <= 0}
						onclick={() => setInsertion(orderedInsertion - 5)}
						aria-label="Decrease insertion by 5%"
					>-5</button>
					<button
						type="button"
						role="menuitem"
						disabled={operationPending || orderedInsertion <= 0}
						onclick={() => setInsertion(orderedInsertion - 1)}
						aria-label="Decrease insertion by 1%"
					>-1</button>
				</div>
			</div>
		</label>
		<div class="presets">
			{#each [0, 25, 50, 75, 100] as insertion}
				<button
					type="button"
					role="menuitem"
					disabled={operationPending}
					onclick={() => setInsertion(insertion)}
				>{insertion}%</button>
			{/each}
		</div>
		{#if operationError}
			<p class="menu-error" role="alert">{operationError}</p>
		{/if}
	</div>
{/if}

<style>
	.diagram {
		display: flex;
		width: 100%;
		height: 100%;
		align-items: center;
		justify-content: center;
	}

	.diagram :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		max-width: 100%;
		max-height: 100%;
	}

	.rod-bank-menu {
		position: fixed;
		z-index: 1000;
		display: grid;
		width: 240px;
		padding: 8px;
		border: 1px solid #64748b;
		background: #0f172a;
		box-shadow: 0 12px 30px rgb(0 0 0 / 0.6);
		color: #e2e8f0;
	}

	.menu-name {
		display: flex;
		align-items: center;
		justify-content: space-between;
		font-size: 0.7rem;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.menu-divider {
		height: 1px;
		margin: 6px 0;
		background: #334155;
	}

	.insertion-control {
		display: grid;
		gap: 6px;
		color: #94a3b8;
		font-size: 0.625rem;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.slider-layout {
		display: flex;
		height: 178px;
		align-items: stretch;
		justify-content: center;
		gap: 12px;
	}

	.scale {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		padding: 1px 0;
		text-align: right;
	}

	.insertion-control input {
		width: 18px;
		height: 100%;
		writing-mode: vertical-lr;
		direction: rtl;
		accent-color: #facc15;
	}

	.steps {
		display: grid;
		grid-template-columns: repeat(2, 42px);
		align-content: center;
		gap: 4px;
	}

	.rod-bank-menu button {
		min-width: 0;
		padding: 6px;
		border: 1px solid #475569;
		background: #1e293b;
		color: #e2e8f0;
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}

	.rod-bank-menu button:hover:not(:disabled) {
		border-color: #facc15;
		color: #facc15;
	}

	.rod-bank-menu button:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}

	.presets {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 2px;
		margin-top: 8px;
		font-size: 0.625rem;
	}

	.menu-error {
		margin: 7px 0 0;
		color: #f87171;
		font-size: 0.7rem;
	}
</style>
