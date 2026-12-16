<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	let route = $derived(page.url.pathname.replace(/\/$/, ''));
	let isLoopOverview = $derived(route.endsWith('/loop-overview'));
	let isFreightSystem = $derived(route.endsWith('/freight-system'));
</script>

<div class="flex h-[calc(100vh-4rem)] flex-col overflow-hidden bg-neutral-950 text-neutral-100">
	<nav
		aria-label="Plant Overview navigation"
		class="flex min-h-12 items-center border-b border-neutral-800 bg-neutral-900 px-4"
	>
		<a
			href={resolve('/plant/loop-overview')}
			aria-current={isLoopOverview ? 'page' : undefined}
			class="border-b-2 px-3 py-3 text-sm font-semibold uppercase tracking-widest no-underline transition-colors hover:text-amber-400 {isLoopOverview
				? 'border-amber-400 text-amber-400'
				: 'border-transparent text-neutral-300'}"
		>
			Loop Overview
		</a>
		<a
			href={resolve('/plant/freight-system')}
			aria-current={isFreightSystem ? 'page' : undefined}
			class="border-b-2 px-3 py-3 text-sm font-semibold uppercase tracking-widest no-underline transition-colors hover:text-amber-400 {isFreightSystem
				? 'border-amber-400 text-amber-400'
				: 'border-transparent text-neutral-300'}"
		>
			Freight System
		</a>
	</nav>

	<div class="min-h-0 flex-1">
		{@render children()}
	</div>
</div>
