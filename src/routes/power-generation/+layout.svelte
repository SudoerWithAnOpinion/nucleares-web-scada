<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	let route = $derived(page.url.pathname.replace(/\/$/, ''));
	let isPowerPanel = $derived(route.endsWith('/power-panel'));
	let isPowerAnnunciator = $derived(route.endsWith('/power-annunciator'));
</script>

<div class="flex h-[calc(100vh-4rem)] flex-col overflow-hidden bg-neutral-950 text-neutral-100">
	<nav
		aria-label="Power Generation navigation"
		class="flex min-h-12 shrink-0 items-center overflow-x-auto border-b border-neutral-800 bg-neutral-900 px-4"
	>
		<a
			href={resolve('/power-generation/power-panel')}
			aria-current={isPowerPanel ? 'page' : undefined}
			class="shrink-0 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold uppercase tracking-widest no-underline transition-colors hover:text-amber-400 {isPowerPanel
				? 'border-amber-400 text-amber-400'
				: 'border-transparent text-neutral-300'}"
		>
			Power Panel
		</a>
		<a
			href={resolve('/power-generation/power-annunciator')}
			aria-current={isPowerAnnunciator ? 'page' : undefined}
			class="ml-auto shrink-0 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold uppercase tracking-widest no-underline transition-colors hover:text-amber-400 {isPowerAnnunciator
				? 'border-amber-400 text-amber-400'
				: 'border-transparent text-neutral-300'}"
		>
			Power Annunciator
		</a>
	</nav>

	<div class="min-h-0 flex-1">
		{@render children()}
	</div>
</div>
