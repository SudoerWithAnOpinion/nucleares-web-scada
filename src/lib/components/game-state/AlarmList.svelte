<script lang="ts">
	import { onMount } from 'svelte';
	import { gameVariables } from '#lib/api/game-api-worker.ts';
	import { m } from '#lib/paraglide/messages.js';
	import {
		translateAlarmDescription,
		translateAlarmSection,
		translateAlarmTitle
	} from './alarm-translations';

	type Alarm = {
		section: string;
		name: string;
		fullName: string;
	};

	function parseAlarmList(rawValue: string | undefined): string[] {
		if (!rawValue?.trim()) return [];

		try {
			const parsed: unknown = JSON.parse(rawValue);
			if (Array.isArray(parsed)) {
				return parsed
					.map(String)
					.map((alarm) => alarm.trim())
					.filter(Boolean);
			}
		} catch {
			// Alarm values may also be returned as a delimited string.
		}

		return rawValue
			.split(/[\n\r|;,]+/)
			.map((alarm) => alarm.trim())
			.filter(Boolean);
	}

	function parseAlarm(fullName: string): Alarm {
		const separator = fullName.indexOf('-');
		if (separator < 0) {
			return { section: 'General', name: fullName, fullName };
		}

		return {
			section: fullName.slice(0, separator).trim(),
			name: fullName.slice(separator + 1).trim(),
			fullName
		};
	}

	let alarms = $derived(
		Array.from(new Set(parseAlarmList($gameVariables.values.ALARMS_ACTIVE))).map(parseAlarm)
	);
	let sections = $derived(
		Array.from(new Set(alarms.map(({ section }) => section))).map((section) => ({
			section,
			alarms: alarms.filter((alarm) => alarm.section === section)
		}))
	);
	let open = $state(false);
	let pinned = $state(false);
	const pinnedStorageKey = 'nucleares:alarm-panel-pinned';

	onMount(() => {
		pinned = localStorage.getItem(pinnedStorageKey) === 'true';
		open = pinned;
	});

	function togglePanel() {
		if (!pinned) open = !open;
	}

	function togglePin() {
		pinned = !pinned;
		open = pinned || open;
		localStorage.setItem(pinnedStorageKey, String(pinned));
	}

	function closePanel() {
		if (!pinned) open = false;
	}

	$effect(() => {
		document.body.classList.toggle('alarm-panel-pinned', pinned && open);
		return () => document.body.classList.remove('alarm-panel-pinned');
	});
</script>

<button
	type="button"
	class:has-alarms={alarms.length > 0 && !open}
	class="cursor-pointer select-none border px-3 py-2 text-sm font-medium uppercase tracking-wide transition-colors {alarms.length
		? 'border-red-500 bg-red-950 text-red-100'
		: 'border-neutral-700 bg-neutral-800 text-neutral-300'}"
	aria-label={m.active_alarms({ count: alarms.length })}
	aria-expanded={open}
	aria-controls="alarm-panel"
	onclick={togglePanel}
>
	{m.alarms()}
	{alarms.length}
</button>

{#if open && !pinned}
	<button
		type="button"
		class="fixed inset-0 z-40 cursor-default bg-black/30"
		aria-label="Close alarm panel"
		onclick={closePanel}
	></button>
{/if}

<aside
	id="alarm-panel"
	class:open
	class="alarm-panel fixed inset-y-0 right-0 z-50 flex w-[20.4rem] max-w-full flex-col border-l border-neutral-700 bg-neutral-900 shadow-2xl"
	aria-hidden={!open}
>
	<header class="flex items-center justify-between border-b border-neutral-700 px-4 py-3">
		<h2 class="m-0 text-sm font-semibold uppercase tracking-widest text-neutral-100">
			{m.alarms()} ({alarms.length})
		</h2>
		<div class="flex gap-1">
			<button
				type="button"
				class="border border-neutral-700 px-2 py-1 text-xs uppercase {pinned
					? 'bg-amber-400 text-neutral-950'
					: 'bg-neutral-800 text-neutral-300'}"
				aria-pressed={pinned}
				aria-label={pinned ? 'Unpin alarm panel' : 'Pin alarm panel'}
				onclick={togglePin}
			>
				{pinned ? 'Pinned' : 'Pin'}
			</button>
			{#if !pinned}
				<button
					type="button"
					class="border border-neutral-700 bg-neutral-800 px-2 py-1 text-xs text-neutral-300"
					aria-label="Close alarm panel"
					onclick={closePanel}
				>
					Close
				</button>
			{/if}
		</div>
	</header>

	<div class="min-h-0 flex-1 overflow-y-auto">
		{#if sections.length}
			{#each sections as section (section.section)}
				<section class="border-b border-neutral-800 last:border-0">
					<h2
						class="m-0 border-b border-red-900 bg-red-950 px-4 py-2 text-xs font-semibold uppercase tracking-widest text-red-300"
					>
						{translateAlarmSection(section.section)}
					</h2>
					<ul class="m-0 list-none p-0">
						{#each section.alarms as alarm (alarm.fullName)}
							<li class="alarm-card border-b border-neutral-800 px-4 py-3 last:border-0">
								<p class="m-0 font-semibold text-red-100">
									{translateAlarmTitle(alarm.name)}
								</p>
								<p class="mb-0 mt-1 text-xs leading-relaxed text-neutral-400">
									{translateAlarmDescription(alarm.fullName)}
								</p>
							</li>
						{/each}
					</ul>
				</section>
			{/each}
		{:else}
			<p class="m-0 px-4 py-3 text-sm text-neutral-400">{m.no_active_alarms()}</p>
		{/if}
	</div>
</aside>

<style>
	:global(body) {
		transition: padding-right 180ms ease-out;
	}

	:global(body.alarm-panel-pinned) {
		padding-right: 20.4rem;
	}

	.has-alarms {
		animation: alarm-flash 1s steps(2, end) infinite;
	}

	.alarm-card {
		border-left: 6px solid rgb(220 38 38);
		animation: alarm-card-flash 1s steps(2, end) infinite;
	}

	@keyframes alarm-flash {
		50% {
			background-color: rgb(220 38 38);
			border-color: rgb(248 113 113);
			color: white;
			box-shadow: 0 0 12px rgb(220 38 38 / 0.7);
		}
	}

	.alarm-panel {
		transform: translateX(100%);
		transition: transform 180ms ease-out;
		pointer-events: none;
	}

	.alarm-panel.open {
		transform: translateX(0);
		pointer-events: auto;
	}

	@keyframes alarm-card-flash {
		50% {
			border-left-color: rgb(248 113 113);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.has-alarms {
			animation: none;
		}

		.alarm-card {
			animation: none;
		}

		.alarm-panel {
			transition: none;
		}

		:global(body) {
			transition: none;
		}
	}
</style>
