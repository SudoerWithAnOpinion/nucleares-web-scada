<script lang="ts">
	import { onMount, type Snippet } from 'svelte';

	interface Props {
		title: string;
		storageKey: string; // open state is remembered per key for the browser session
		children?: Snippet;
	}

	let { title, storageKey, children }: Props = $props();

	const contentId = $props.id();
	let open = $state(false);

	onMount(() => {
		open = sessionStorage.getItem(storageKey) === 'true';
	});

	function toggle() {
		open = !open;
		sessionStorage.setItem(storageKey, String(open));
	}
</script>

<section class="w-full shrink-0 border-t border-neutral-800" aria-label={title}>
	<button
		type="button"
		class="flex w-full cursor-pointer items-center justify-center gap-2 border-0 bg-neutral-900 py-1 text-sm font-bold uppercase tracking-widest text-neutral-200 [font-family:inherit] hover:bg-neutral-800"
		aria-expanded={open}
		aria-controls={contentId}
		onclick={toggle}
	>
		<span aria-hidden="true">{open ? '▼' : '▲'}</span>
		{title}
	</button>

	<div id={contentId} class="px-2 py-2" hidden={!open}>
		{@render children?.()}
	</div>
</section>
