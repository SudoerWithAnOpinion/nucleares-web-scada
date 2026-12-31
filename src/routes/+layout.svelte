<script lang="ts">
	import 'virtual:uno.css';
	import { onMount } from 'svelte';
	import type { Path } from '$app/types';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { locales, localizeHref } from '#lib/paraglide/runtime.js';
	import favicon from '#lib/assets/favicon.svg';
	import Header from '#lib/components/Header.svelte';
	import { initializeSmartOrdering } from '#lib/stores/smart-ordering.ts';
	import { initializeIsotopeHistory } from '#lib/stores/isotope-history.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	onMount(() => {
		const cleanupOrdering = initializeSmartOrdering();
		const cleanupHistory = initializeIsotopeHistory();
		return () => {
			cleanupOrdering();
			cleanupHistory();
		};
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<Header />
{@render children()}

<div style="display:none">
	{#each locales as locale (locale)}
		<a href={resolve(localizeHref(page.url.pathname, { locale }) as Path)}>{locale}</a>
	{/each}
</div>

<style>
	@font-face {
		font-family: 'Chakra Petch';
		src: url('/fonts/Chakra_Petch/ChakraPetch-Regular.ttf') format('truetype');
		font-style: normal;
		font-weight: 400;
		font-display: swap;
	}

	@font-face {
		font-family: 'Chakra Petch';
		src: url('/fonts/Chakra_Petch/ChakraPetch-Medium.ttf') format('truetype');
		font-style: normal;
		font-weight: 500;
		font-display: swap;
	}

	@font-face {
		font-family: 'Chakra Petch';
		src: url('/fonts/Chakra_Petch/ChakraPetch-SemiBold.ttf') format('truetype');
		font-style: normal;
		font-weight: 600;
		font-display: swap;
	}

	@font-face {
		font-family: 'Chakra Petch';
		src: url('/fonts/Chakra_Petch/ChakraPetch-Bold.ttf') format('truetype');
		font-style: normal;
		font-weight: 700;
		font-display: swap;
	}

	:global(html) {
		font-family: 'Chakra Petch', sans-serif;
		background: #0a0a0a;
	}

	:global(body) {
		margin: 0;
	}
</style>
