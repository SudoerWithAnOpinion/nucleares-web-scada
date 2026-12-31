<script lang="ts">
	import rawSvg from '#lib/assets/electric-resistor-bank.svg?raw';
	import {
		parseGameBoolean,
		setResistorBankSwitch,
		setResistorBanksMainSwitch
	} from '#lib/api/game-api.ts';
	import { gameVariables } from '#lib/api/game-api-worker.ts';

	let diagram = $state<HTMLDivElement>();
	let mainSwitch = $derived.by(() => {
		const rawValue = $gameVariables.values.RESISTOR_BANKS_MAIN_SWITCH;
		if (rawValue === undefined) return undefined;

		try {
			return parseGameBoolean(rawValue);
		} catch {
			return undefined;
		}
	});
	let bankSwitches = $derived.by(() =>
		[1, 2, 3, 4].map((bank) => {
			const rawValue = $gameVariables.values[`RESISTOR_BANK_0${bank}_SWITCH`];
			if (rawValue === undefined) return undefined;

			try {
				return parseGameBoolean(rawValue);
			} catch {
				return undefined;
			}
		})
	);
	let bankTelemetry = $derived(
		new Map($gameVariables.resistorBanks.map((bank) => [bank.slot, bank]))
	);
	let bankMenu = $state<{ bank: number | 'main'; x: number; y: number } | null>(null);
	let bankOperationPending = $state(false);
	let bankOperationError = $state('');
	let displayValues = $derived.by(() => {
		const format = (variable: string) => {
			const rawValue = $gameVariables.values[variable];
			const value = Number(rawValue);

			if (rawValue === undefined || !Number.isFinite(value)) {
				return { value: '----', megawatts: false, available: false };
			}

			const kilowatts = value * 1000;
			const megawatts = kilowatts > 9999;
			return {
				value: megawatts
					? Math.round(value).toString().padStart(4, '0')
					: Math.round(kilowatts).toString().padStart(4, '0'),
				megawatts,
				available: true
			};
		};

		return {
			capacity: format('RES_ABSORPTION_CAPACITY_MW'),
			divert: format('RES_DIVERT_SURPLUS_FROM_MW'),
			absorbed: format('RES_EFFECTIVELY_DERIVED_ENERGY_MW')
		};
	});

	function setDisplayValue(label: SVGTextElement, value: string) {
		const match = value.match(/^(0+)(?=\d(?:\.|$))/);
		if (!match) {
			label.textContent = value;
			return;
		}

		const leadingZero = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
		leadingZero.classList.add('leading-zero');
		leadingZero.textContent = match[1];
		label.replaceChildren(leadingZero, document.createTextNode(value.slice(match[1].length)));
	}

	function showBankMenu(event: MouseEvent) {
		const target = event.target;
		if (!(target instanceof Element)) return;
		const bankElement = target.closest('[id^="rb-bank-"], [id^="rb-bank-label-"]');
		if (bankElement?.id === 'rb-bank-main' || bankElement?.id === 'rb-bank-main-label') {
			event.preventDefault();
			bankOperationError = '';
			bankMenu = {
				bank: 'main',
				x: Math.min(event.clientX, window.innerWidth - 190),
				y: Math.min(event.clientY, window.innerHeight - 150)
			};
			return;
		}
		const match = bankElement?.id.match(/(\d{2})$/);
		if (!match) return;

		const bank = Number(match[1]);
		if (bank < 1 || bank > 4) return;

		event.preventDefault();
		bankOperationError = '';
		bankMenu = {
			bank,
			x: Math.min(event.clientX, window.innerWidth - 190),
			y: Math.min(event.clientY, window.innerHeight - 150)
		};
	}

	async function operateBank(enabled: boolean) {
		if (!bankMenu || bankOperationPending) return;

		bankOperationPending = true;
		bankOperationError = '';
		try {
			if (bankMenu.bank === 'main') await setResistorBanksMainSwitch(enabled);
			else await setResistorBankSwitch(bankMenu.bank, enabled);
			bankMenu = null;
		} catch (error) {
			bankOperationError =
				error instanceof Error ? error.message : 'Resistor bank operation failed.';
		} finally {
			bankOperationPending = false;
		}
	}

	function handleWindowClick(event: MouseEvent) {
		if (
			bankMenu &&
			event.target instanceof Element &&
			!event.target.closest('.bank-context-menu')
		) {
			bankMenu = null;
		}
	}

	$effect(() => {
		const svg = diagram?.querySelector('svg');
		if (!svg) return;

		const mainTile = svg.querySelector<SVGRectElement>('#rb-bank-main');
		mainTile?.setAttribute(
			'fill',
			mainSwitch === undefined ? '#475569' : mainSwitch ? '#16a34a' : '#b91c1c'
		);

		bankSwitches.forEach((enabled, index) => {
			const bankId = String(index + 1).padStart(2, '0');
			const telemetry = bankTelemetry.get(index + 1);
			const installed = telemetry?.isInstalled === true;
			const tile = svg.querySelector<SVGRectElement>(
				`#rb-bank-${bankId}`
			);
			tile?.setAttribute(
				'fill',
				enabled === true
					? '#16a34a'
					: installed
						? '#718096'
						: '#475569'
			);
			const stripeOverlay = svg.querySelector<SVGRectElement>(
				`#rb-bank-overlay-${bankId}`
			);
			stripeOverlay?.style.setProperty(
				'opacity',
				enabled === true && !installed ? '1' : '0'
			);
			const label = svg.querySelector<SVGTextElement>(`#rb-bank-label-${bankId}`);
			label?.style.setProperty(
				'fill',
				installed ? '#f8fafc' : '#1e242b'
			);

			const temperatureLabel = svg.querySelector<SVGTextElement>(`#temp-label-${bankId}`);
			if (temperatureLabel) {
				const value =
					installed && telemetry
						? Math.round(telemetry.temperature).toString().padStart(3, '0')
						: '---';
				const leadingZeros = installed ? value.match(/^(0+)(?=\d)/)?.[1] ?? '' : '';
				temperatureLabel.replaceChildren();
				if (leadingZeros) {
					const faded = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
					faded.classList.add('leading-zero');
					faded.textContent = leadingZeros;
					temperatureLabel.append(faded, document.createTextNode(value.slice(leadingZeros.length)));
				} else {
					temperatureLabel.append(document.createTextNode(value));
				}
			}
			temperatureLabel?.style.setProperty('fill', installed ? '#cbd5e1' : '#64748b');
			const overlay = svg.querySelector<SVGPathElement>(`#temp-overlay-${bankId}`);
			overlay?.style.setProperty('opacity', installed ? '0' : '0.75');
			const needle = svg.querySelector<SVGGElement>(`#temp-needle-${bankId}`);
			needle?.style.setProperty('opacity', installed ? '1' : '0');
			if (needle && telemetry && installed) {
				const temperature = Math.max(0, Math.min(90, telemetry.temperature));
				const angle =
					temperature <= 45
						? (temperature / 45) * 75
						: temperature <= 60
							? 75 + ((temperature - 45) / 15) * 30
							: 105 + ((temperature - 60) / 30) * 75;
				needle.setAttribute('transform', `rotate(${angle} 42 42)`);
			}
		});

		for (const [name, display] of Object.entries(displayValues)) {
			const label = svg.querySelector<SVGTextElement>(`#rb-${name}-val`);
			const kilowattLabel = svg.querySelector<SVGTextElement>(`#rb-${name}-kw`);
			const megawattLabel = svg.querySelector<SVGTextElement>(`#rb-${name}-mw`);
			if (label) setDisplayValue(label, display.value);
			label?.style.setProperty('opacity', display.available ? '1' : '0.2');
			kilowattLabel?.style.setProperty('fill', display.megawatts ? '#64748b' : '#22c55e');
			kilowattLabel?.style.setProperty('opacity', display.megawatts ? '0.35' : '1');
			megawattLabel?.style.setProperty('fill', display.megawatts ? '#22c55e' : '#64748b');
			megawattLabel?.style.setProperty('opacity', display.megawatts ? '1' : '0.35');
		}
	});
</script>

<svelte:window
	onclick={handleWindowClick}
	onkeydown={(event) => event.key === 'Escape' && (bankMenu = null)}
/>

<div
	class="diagram"
	role="group"
	bind:this={diagram}
	aria-label="Electric resistor bank"
	oncontextmenu={showBankMenu}
>
	{@html rawSvg}
</div>

{#if bankMenu}
	<div
		class="bank-context-menu"
		role="menu"
		tabindex="-1"
		oncontextmenu={(event) => event.preventDefault()}
		aria-label={`${bankMenu.bank === 'main' ? 'Resistor bank main' : `Resistor bank ${bankMenu.bank}`} operations`}
		style:left={`${bankMenu.x}px`}
		style:top={`${bankMenu.y}px`}
	>
		<div class="bank-menu-name">
			<span>
				{bankMenu.bank === 'main'
					? 'Main'
					: `Bank ${bankMenu.bank.toString().padStart(2, '0')}`}
			</span>
			<span>
				{bankMenu.bank === 'main'
					? 'Master switch'
					: bankTelemetry.get(bankMenu.bank)?.isInstalled
						? 'Installed'
						: 'Not installed'}
			</span>
		</div>
		<div class="bank-menu-divider"></div>
		<div class="bank-menu-heading">Operations</div>
		{#each [{ label: 'ON', enabled: true }, { label: 'OFF', enabled: false }] as operation}
			<button
				type="button"
				role="menuitem"
				disabled={bankOperationPending}
				onclick={() => operateBank(operation.enabled)}
			>
				<span
					class="bank-menu-state"
					class:is-active={(bankMenu.bank === 'main'
						? mainSwitch
						: bankSwitches[bankMenu.bank - 1]) === operation.enabled}
					class:is-off={!operation.enabled}
					class:is-warning={operation.enabled &&
						bankMenu.bank !== 'main' &&
						bankSwitches[bankMenu.bank - 1] === true &&
						!bankTelemetry.get(bankMenu.bank)?.isInstalled}
				>
					{#if operation.enabled &&
						bankMenu.bank !== 'main' &&
						bankSwitches[bankMenu.bank - 1] === true &&
						!bankTelemetry.get(bankMenu.bank)?.isInstalled}
						!
					{/if}
				</span>
				<span>{operation.label}</span>
			</button>
		{/each}
		{#if bankOperationError}
			<p class="bank-menu-error" role="alert">{bankOperationError}</p>
		{/if}
	</div>
{/if}

<style>
	.diagram {
		display: flex;
		width: 100%;
		height: 100%;
		align-items: flex-start;
		justify-content: center;
	}

	.diagram :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		max-width: 100%;
		max-height: 100%;
	}

	.diagram :global(#rb-bank-01),
	.diagram :global(#rb-bank-02),
	.diagram :global(#rb-bank-03),
	.diagram :global(#rb-bank-04),
	.diagram :global(#rb-bank-main),
	.diagram :global(#rb-bank-main-label),
	.diagram :global(#rb-bank-label-01),
	.diagram :global(#rb-bank-label-02),
	.diagram :global(#rb-bank-label-03),
	.diagram :global(#rb-bank-label-04) {
		cursor: context-menu;
	}

	.bank-context-menu {
		position: fixed;
		z-index: 50;
		width: 176px;
		padding: 8px;
		border: 1px solid #475569;
		background: #1e293b;
		box-shadow: 0 10px 30px rgb(0 0 0 / 45%);
		color: #e2e8f0;
		font-family: 'Chakra Petch', sans-serif;
	}

	.bank-menu-name,
	.bank-menu-heading {
		display: flex;
		justify-content: space-between;
		padding: 3px 6px;
		font-size: 12px;
		font-weight: 600;
		text-transform: uppercase;
	}

	.bank-menu-name span:last-child,
	.bank-menu-heading {
		color: #94a3b8;
	}

	.bank-menu-divider {
		height: 1px;
		margin: 6px 0;
		background: #475569;
	}

	.bank-menu-heading {
		font-size: 10px;
		letter-spacing: 0.08em;
	}

	.bank-context-menu button {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		padding: 5px 14px;
		border: 0;
		background: transparent;
		color: #e2e8f0;
		font: inherit;
		font-size: 12px;
		font-weight: 600;
		text-align: left;
	}

	.bank-context-menu button:hover,
	.bank-context-menu button:focus-visible {
		background: #334155;
		outline: none;
	}

	.bank-context-menu button:disabled {
		cursor: wait;
		opacity: 0.5;
	}

	.bank-menu-state {
		width: 7px;
		height: 7px;
		flex: 0 0 7px;
		border-radius: 50%;
	}

	.bank-menu-state.is-active {
		background: #4ca930;
	}

	.bank-menu-state.is-active.is-off {
		background: #dc2626;
	}

	.bank-menu-state.is-active.is-warning {
		background: transparent;
	}

	.bank-menu-state.is-warning {
		width: 0;
		height: 0;
		border-right: 5px solid transparent;
		border-bottom: 9px solid #e0c33f;
		border-left: 5px solid transparent;
		border-radius: 0;
		color: transparent;
	}

	.bank-menu-error {
		margin: 6px;
		color: #e0c33f;
		font-size: 11px;
	}
</style>
