<script lang="ts">
	import { resolve } from '$app/paths';
</script>

<main class="min-h-screen bg-neutral-950 p-6 text-neutral-100">
	<h1 class="text-2xl font-semibold uppercase tracking-widest">Power Generation</h1>
	<a
		href={resolve('/power-generation/power-panel')}
		class="mt-4 inline-block text-amber-400 underline"
	>
		Open the Power Panel
	</a>
</main>
