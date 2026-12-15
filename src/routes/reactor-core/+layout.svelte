<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	let route = $derived(page.url.pathname.replace(/\/$/, ''));
	let isCore = $derived(route.endsWith('/core'));
	let isCoreFuel = $derived(route.endsWith('/core-fuel'));
	let isPrimaryCircuit = $derived(route.endsWith('/pri-circuit-diagram'));
</script>

<div class="flex h-[calc(100vh-4rem)] flex-col overflow-hidden bg-neutral-950 text-neutral-100">
	<nav
		aria-label="Reactor Core navigation"
		class="flex min-h-12 items-center border-b border-neutral-800 bg-neutral-900 px-4"
	>
		<a
			href={resolve('/reactor-core/core')}
			aria-current={isCore ? 'page' : undefined}
			class="border-b-2 px-3 py-3 text-sm font-semibold uppercase tracking-widest no-underline transition-colors hover:text-amber-400 {isCore
				? 'border-amber-400 text-amber-400'
				: 'border-transparent text-neutral-300'}"
		>
			Control Rod Banks
		</a>
		<a
			href={resolve('/reactor-core/core-fuel')}
			aria-current={isCoreFuel ? 'page' : undefined}
			class="border-b-2 px-3 py-3 text-sm font-semibold uppercase tracking-widest no-underline transition-colors hover:text-amber-400 {isCoreFuel
				? 'border-amber-400 text-amber-400'
				: 'border-transparent text-neutral-300'}"
		>
			Core Fuel
		</a>
		<a
			href={resolve('/reactor-core/pri-circuit-diagram')}
			aria-current={isPrimaryCircuit ? 'page' : undefined}
			class="border-b-2 px-3 py-3 text-sm font-semibold uppercase tracking-widest no-underline transition-colors hover:text-amber-400 {isPrimaryCircuit
				? 'border-amber-400 text-amber-400'
				: 'border-transparent text-neutral-300'}"
		>
			Coolant System
		</a>
	</nav>

	<div class="min-h-0 flex-1">
		{@render children()}
	</div>
</div>
