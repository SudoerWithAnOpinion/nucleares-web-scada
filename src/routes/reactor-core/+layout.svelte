<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	let route = $derived(page.url.pathname.replace(/\/$/, ''));
	let isCore = $derived(route.endsWith('/core'));
	let isCoreAnnunciator = $derived(route.endsWith('/core-annunciator'));
	let isCoreFuel = $derived(route.endsWith('/core-fuel'));
	let isPowerBoard = $derived(route.endsWith('/power-board'));
	let isPrimaryCircuit = $derived(route.endsWith('/pri-circuit-diagram'));
	let isPrimaryCoolantAnnunciator = $derived(route.endsWith('/pri-coolant-annunciator'));
	let isChemicalSystem = $derived(route.endsWith('/chemical-system'));
</script>

<div class="flex h-[calc(100vh-4rem)] flex-col overflow-hidden bg-neutral-950 text-neutral-100">
	<nav
		aria-label="Reactor Core navigation"
		class="flex min-h-12 shrink-0 items-center overflow-x-auto border-b border-neutral-800 bg-neutral-900 px-4"
	>
		<a
			href={resolve('/reactor-core/core')}
			aria-current={isCore ? 'page' : undefined}
			class="shrink-0 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold uppercase tracking-widest no-underline transition-colors hover:text-amber-400 {isCore
				? 'border-amber-400 text-amber-400'
				: 'border-transparent text-neutral-300'}"
		>
			Core Status
		</a>
		<a
			href={resolve('/reactor-core/core-fuel')}
			aria-current={isCoreFuel ? 'page' : undefined}
			class="shrink-0 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold uppercase tracking-widest no-underline transition-colors hover:text-amber-400 {isCoreFuel
				? 'border-amber-400 text-amber-400'
				: 'border-transparent text-neutral-300'}"
		>
			Core Fuel
		</a>
		<a
			href={resolve('/reactor-core/power-board')}
			aria-current={isPowerBoard ? 'page' : undefined}
			class="shrink-0 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold uppercase tracking-widest no-underline transition-colors hover:text-amber-400 {isPowerBoard
				? 'border-amber-400 text-amber-400'
				: 'border-transparent text-neutral-300'}"
		>
			Power Board
		</a>
		<a
			href={resolve('/reactor-core/pri-circuit-diagram')}
			aria-current={isPrimaryCircuit ? 'page' : undefined}
			class="shrink-0 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold uppercase tracking-widest no-underline transition-colors hover:text-amber-400 {isPrimaryCircuit
				? 'border-amber-400 text-amber-400'
				: 'border-transparent text-neutral-300'}"
		>
			Coolant System
		</a>
		<a
			href={resolve('/reactor-core/chemical-system')}
			aria-current={isChemicalSystem ? 'page' : undefined}
			class="shrink-0 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold uppercase tracking-widest no-underline transition-colors hover:text-amber-400 {isChemicalSystem
				? 'border-amber-400 text-amber-400'
				: 'border-transparent text-neutral-300'}"
		>
			Chemical System
		</a>
		<a
			href={resolve('/reactor-core/core-annunciator')}
			aria-current={isCoreAnnunciator ? 'page' : undefined}
			class="ml-auto shrink-0 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold uppercase tracking-widest no-underline transition-colors hover:text-amber-400 {isCoreAnnunciator
				? 'border-amber-400 text-amber-400'
				: 'border-transparent text-neutral-300'}"
		>
			Core Annunciator
		</a>
		<a
			href={resolve('/reactor-core/pri-coolant-annunciator')}
			aria-current={isPrimaryCoolantAnnunciator ? 'page' : undefined}
			class="shrink-0 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold uppercase tracking-widest no-underline transition-colors hover:text-amber-400 {isPrimaryCoolantAnnunciator
				? 'border-amber-400 text-amber-400'
				: 'border-transparent text-neutral-300'}"
		>
			Coolant Annunciator
		</a>
	</nav>

	<div class="min-h-0 flex-1">
		{@render children()}
	</div>
</div>
