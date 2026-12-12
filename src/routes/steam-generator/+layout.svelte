<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	let isDiagram = $derived(page.url.pathname.replace(/\/$/, '').endsWith('/sec-circuit-diagram'));
</script>

<div class="flex min-h-screen flex-col bg-neutral-950 text-neutral-100">
	<nav
		aria-label="Steam Generator navigation"
		class="flex min-h-12 items-center border-b border-neutral-800 bg-neutral-900 px-4"
	>
		<a
			href={resolve('/steam-generator/sec-circuit-diagram')}
			aria-current={isDiagram ? 'page' : undefined}
			class="border-b-2 px-3 py-3 text-sm font-semibold uppercase tracking-widest no-underline transition-colors hover:text-amber-400 {isDiagram
				? 'border-amber-400 text-amber-400'
				: 'border-transparent text-neutral-300'}"
		>
			Secondary Circuit Diagram
		</a>
	</nav>

	<div class="min-h-0 flex-1">
		{@render children()}
	</div>
</div>
