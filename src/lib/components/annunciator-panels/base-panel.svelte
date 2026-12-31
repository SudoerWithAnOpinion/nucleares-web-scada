<script lang="ts">
	type Alarm = {
		text: string;
		alarmColor: 'yellow' | 'red';
		alarmState?: boolean;
		/** Description to add to the tooltip */
		description?: string;
		/** Text to show to explain remediation */
		remediation?: string;
	} | null;

	interface Props {
		alarms?: Alarm[];
	}

	let { alarms = [] }: Props = $props();

	const positions = Array.from({ length: 20 }, (_, index) => index);
</script>

<div class="annunciator-panel">
	{#each positions as index}
		{@const alarm = alarms[index]}
		<div
			class="square"
			class:yellow={alarm?.alarmState && alarm.alarmColor === 'yellow'}
			class:red={alarm?.alarmState && alarm.alarmColor === 'red'}
		>
			{alarm?.text}
		</div>
	{/each}
</div>

<style>
	.annunciator-panel {
		display: grid;
		box-sizing: border-box;
		width: 100%;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 4px;
		padding: 4px;
		background: #334155;
	}

	.square {
		display: flex;
		aspect-ratio: 1;
		align-items: center;
		justify-content: center;
		overflow: hidden;
		padding: 0.25rem;
		background: #94a3b8;
		color: black;
		font-size: clamp(0.5rem, 1vw, 1rem);
		font-weight: 700;
		overflow-wrap: anywhere;
		text-align: center;
	}

	.square.yellow {
		background: #fcd34d;
		animation: alarm-pulse 1.8s steps(2, jump-none) infinite;
	}

	.square.red {
		background: red;
		animation: alarm-pulse 1.8s steps(2, jump-none) infinite;
	}

	@keyframes alarm-pulse {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0.68;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.square.yellow,
		.square.red {
			animation: none;
		}
	}
</style>