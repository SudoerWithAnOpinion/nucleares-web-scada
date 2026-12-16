<script lang="ts">
	import { gameVariables } from '#lib/api/game-api-worker.ts';
	import sillyRadiation from '#lib/assets/silly-radiation.svg';

	let operationMode = $derived(Number($gameVariables.values.CORE_OPERATION_MODE));
	let alarms = $derived(($gameVariables.values.ALARMS_ACTIVE ?? '').toUpperCase());
	let scramRequired = $derived(alarms.includes('CONTROL RODS - SCRAM REQUIRED'));
	let label = $derived(
		scramRequired
			? 'SCRAM REQUIRED'
			: operationMode === 2
				? 'MAXIMUM'
				: operationMode === 1
					? 'NOMINAL'
					: operationMode === 0
						? 'SHUTDOWN'
						: 'UNKNOWN'
	);
	let isNominal = $derived(label === 'NOMINAL');
	let isMaximum = $derived(label === 'MAXIMUM');
	let funValue = $derived($gameVariables.values.FUN_IS_ENABLED?.trim().toLowerCase());
	let funEnabled = $derived(funValue === 'true' || funValue === '1');
</script>

<span class="core-state-icon">
	<svg
		xmlns="http://www.w3.org/2000/svg"
		viewBox="0 0 240 240"
		class:nominal={isNominal}
		class:maximum={isMaximum}
		class:scram={scramRequired}
		class="h-[2.835rem] w-auto"
		aria-label={`Core state ${label}`}
	>
		<title>{`Core state: ${label}`}</title>
		<defs>
			<mask id="radiation-trefoil-mask">
				<g transform="rotate(60 120 120)">
					<rect width="240" height="240" fill="black" />
					<circle cx="120" cy="120" r="98" fill="white" />
					<path d="M 120 120 L 171 31.7 A 102 102 0 0 1 222 120 Z" fill="black" />
					<path d="M 120 120 L 171 208.3 A 102 102 0 0 1 69 208.3 Z" fill="black" />
					<path d="M 120 120 L 18 120 A 102 102 0 0 1 69 31.7 Z" fill="black" />
					<circle cx="120" cy="120" r="33" fill="black" />
					<circle cx="120" cy="120" r="20" fill="white" />
				</g>
			</mask>
		</defs>
		<circle
			cx="120"
			cy="120"
			r="114"
			fill="#000000"
			class="status-ring"
			stroke-width="8"
		/>
		<rect
			width="240"
			height="240"
			class="trefoil"
			mask="url(#radiation-trefoil-mask)"
		/>
	</svg>
	{#if funEnabled}
		<img src={sillyRadiation} alt="" aria-hidden="true" class="silly-radiation" />
	{/if}
</span>

<style>
	.core-state-icon {
		position: relative;
		display: inline-flex;
	}

	.silly-radiation {
		position: absolute;
		bottom: 0;
		left: 0;
		width: 100%;
		height: auto;
		pointer-events: none;
	}

	.trefoil {
		fill: #525252;
	}

	.nominal .trefoil {
		fill: #ffd400;
	}

	.maximum .trefoil {
		fill: #f97316;
	}

	.scram .trefoil {
		fill: #dc2626;
		animation: meltdown-flash 900ms steps(2, end) infinite;
	}

	@keyframes meltdown-flash {
		0%,
		65% {
			fill: #dc2626;
		}

		66%,
		100% {
			fill: #ffd400;
		}
	}

	.inactive .trefoil {
		fill: #737373;
	}

	.status-ring {
		stroke: #ffffff;
	}

	.scram .status-ring {
		stroke: #dc2626;
	}

	@media (prefers-reduced-motion: reduce) {
		.scram .trefoil {
			animation: none;
		}
	}
</style>
