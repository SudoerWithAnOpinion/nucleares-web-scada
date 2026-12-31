<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		children: Snippet;
	}

	let { title, children }: Props = $props();
</script>

<!-- HTML counterpart of the header used by the Transformers and Resistor Bank SVG panels. -->
<section class="panel" aria-label={title}>
	<div class="hazard">
		<h2>{title}</h2>
	</div>
	<div class="body">
		{@render children()}
	</div>
</section>

<style>
	.panel {
		display: flex;
		width: 100%;
		height: 100%;
		min-height: 0;
		flex-direction: column;
		padding-top: 8px;
		box-sizing: border-box;
		background: #1e242b;
	}

	.hazard {
		display: flex;
		flex-shrink: 0;
		justify-content: center;
		padding: 7px 0;
		background: repeating-linear-gradient(-45deg, #d97706 0 12px, #0f172a 12px 24px);
	}

	h2 {
		margin: 0;
		min-width: 232px;
		padding: 0 24px;
		background: #1e242b;
		color: #cbd5e1;
		font-size: 24px;
		font-weight: 700;
		letter-spacing: 3px;
		line-height: 40px;
		text-align: center;
		text-transform: uppercase;
	}

	.body {
		min-height: 0;
		flex: 1;
		overflow: hidden;
		padding: 8px;
	}
</style>
