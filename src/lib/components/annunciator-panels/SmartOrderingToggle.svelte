<script lang="ts">
	import { smartOrdering } from '#lib/stores/smart-ordering.ts';
</script>

<label>
	<input type="checkbox" role="switch" bind:checked={$smartOrdering} />
	Smart ordering
</label>

<style>
	label {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.875rem;
	}

	input {
		position: relative;
		width: 2.5rem;
		height: 1.375rem;
		margin: 0;
		appearance: none;
		background: #64748b;
		cursor: pointer;
	}

	input::before {
		position: absolute;
		top: 0.1875rem;
		left: 0.1875rem;
		width: 1rem;
		height: 1rem;
		background: white;
		content: '';
		transition: transform 150ms ease;
	}

	input:checked {
		background: #2563eb;
	}

	input:checked::before {
		transform: translateX(1.125rem);
	}

	input:focus-visible {
		outline: 2px solid white;
		outline-offset: 2px;
	}

	@media (prefers-reduced-motion: reduce) {
		input::before {
			transition: none;
		}
	}
</style>
