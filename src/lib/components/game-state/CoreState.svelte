<script lang="ts">
	import { gameVariables } from '#lib/api/game-api-worker.ts';

	let state = $derived($gameVariables.values.CORE_STATE);
	let label = $derived(
		state === '1' || state?.toUpperCase() === 'REACTIVO'
			? 'REACTIVE'
			: state === '0' || state?.toUpperCase() === 'NOREACTIVO'
				? 'INACTIVE'
				: 'UNKNOWN'
	);
	let isReactive = $derived(label === 'REACTIVE');
	let isKnown = $derived(label !== 'UNKNOWN');
</script>

<svg
	xmlns="http://www.w3.org/2000/svg"
	viewBox="0 0 240 240"
	class:reactive={isReactive}
	class:inactive={isKnown && !isReactive}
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

<style>
	.trefoil {
		fill: #525252;
	}

	.inactive .trefoil {
		fill: #737373;
	}

	.reactive .trefoil {
		fill: #ffd400;
	}

	.status-ring {
		stroke: #ffffff;
	}
</style>
