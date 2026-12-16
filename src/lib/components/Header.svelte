<script lang="ts">
	import { onMount } from 'svelte';
	import logo from '#lib/assets/nucleares-logo-v2.png';
	import condenserIcon from '#lib/assets/icons/condenser.svg';
	import coolingTowerIcon from '#lib/assets/icons/cooling-tower.svg';
	import powerGeneratorIcon from '#lib/assets/icons/power-generator.svg';
	import reactorCoreIcon from '#lib/assets/icons/reactor-core.svg';
	import steamGeneratorIcon from '#lib/assets/icons/steam-generator.svg';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import AlarmList from '#lib/components/game-state/AlarmList.svelte';
	import SupervisoryList from '#lib/components/game-state/SupervisoryList.svelte';
	import CoreState from '#lib/components/game-state/CoreState.svelte';
	import CriticalEvents from '#lib/components/game-state/CriticalEvents.svelte';
	import SimSpeed from '#lib/components/game-state/SimSpeed.svelte';
	import {
		loadServerConnection,
		saveServerConnection,
		serverConnectionLost,
		serverConnectionState,
		testServerConnection,
		validateServerConnection
	} from '#lib/stores/server-connection.ts';

	let host = $state('localhost');
	let port = $state('8785');
	let message = $state('');
	let isHome = $derived(/^\/(?:en|es)?\/?$/.test(page.url.pathname));
	let isPlant = $derived(/\/plant(?:\/|$)/.test(page.url.pathname.replace(/\/$/, '')));
	let isReactorCore = $derived(/\/reactor-core(?:\/|$)/.test(page.url.pathname.replace(/\/$/, '')));
	let isSteamGenerator = $derived(
		/\/steam-generator(?:\/|$)/.test(page.url.pathname.replace(/\/$/, ''))
	);
	let isPowerGeneration = $derived(
		/\/power-generation(?:\/|$)/.test(page.url.pathname.replace(/\/$/, ''))
	);
	let isCondenser = $derived(/\/condenser(?:\/|$)/.test(page.url.pathname.replace(/\/$/, '')));

	onMount(() => {
		try {
			const connection = loadServerConnection();
			if (connection) {
				host = connection.host;
				port = String(connection.port);
			}
			void testConnection(connection ?? validateServerConnection(host, port));
		} catch (error) {
			message =
				error instanceof Error ? error.message : 'Could not load the saved server connection.';
		}
	});

	async function testConnection(connection: ReturnType<typeof validateServerConnection>) {
		await testServerConnection(connection);
	}

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		message = '';

		try {
			const connection = validateServerConnection(host, port);
			saveServerConnection(connection);
			message = 'Server connection saved. Testing connection...';
			await testConnection(connection);
			message =
				$serverConnectionState === 'connected'
					? 'Server connection saved and reachable.'
					: 'Server connection saved, but the server is not reachable.';
		} catch (error) {
			message = error instanceof Error ? error.message : 'Could not save the server connection.';
		}
	}
</script>

<header class="border-b border-neutral-800 bg-neutral-950 text-white">
	<div class="flex min-h-16 w-full items-center justify-between gap-6 px-4 py-2">
		<div class="flex shrink-0 items-center gap-3">
			<div class="flex flex-col items-center gap-1">
				<a
					href={resolve('/')}
					aria-label="Nucleares home"
					aria-current={isHome ? 'page' : undefined}
					class="border-b-2 pb-1 {isHome ? 'border-amber-400' : 'border-transparent'}"
				>
					<img src={logo} alt="Nucleares" class="block h-auto w-32 sm:w-36" />
				</a>
				<div class="flex items-center gap-1">
					<details class="relative">
						<summary
							class="server-status cursor-pointer select-none border px-1 py-0 text-[0.6rem] font-medium uppercase leading-4 transition-colors {$serverConnectionState ===
							'connected'
								? 'border-green-500 bg-green-950 text-green-300'
								: $serverConnectionLost
									? 'border-orange-500 bg-orange-950 text-orange-300'
									: $serverConnectionState === 'testing'
										? 'border-amber-400 bg-amber-950 text-amber-300'
										: 'border-neutral-700 bg-neutral-800 text-neutral-300'}"
							aria-label={`Server connection ${$serverConnectionState}`}
						>
							Server
							<span
								class="connection-dot"
								class:is-connected={$serverConnectionState === 'connected'}
								class:is-lost={$serverConnectionLost}
								aria-hidden="true"
							>
								{$serverConnectionState === 'testing' ? '○' : '●'}
							</span>
						</summary>
						<form
							onsubmit={handleSubmit}
							class="absolute left-0 top-full z-10 mt-2 w-72 border border-neutral-700 bg-neutral-900 p-4 shadow-xl"
						>
							<div class="mb-3">
								<label
									for="server-host"
									class="mb-1 block text-xs uppercase tracking-wide text-neutral-300"
								>
									IP address / hostname
								</label>
								<input
									id="server-host"
									name="host"
									bind:value={host}
									placeholder="localhost"
									autocomplete="off"
									required
									class="w-full border border-neutral-600 bg-neutral-950 px-3 py-2 text-white outline-none focus:border-amber-400"
								/>
							</div>

							<div class="mb-4">
								<label
									for="server-port"
									class="mb-1 block text-xs uppercase tracking-wide text-neutral-300"
								>
									Port
								</label>
								<input
									id="server-port"
									name="port"
									type="number"
									min="1"
									max="65535"
									step="1"
									bind:value={port}
									placeholder="8785"
									required
									class="w-full border border-neutral-600 bg-neutral-950 px-3 py-2 text-white outline-none focus:border-amber-400"
								/>
							</div>

							<button
								type="submit"
								disabled={$serverConnectionState === 'testing'}
								class="w-full bg-amber-400 px-3 py-2 font-semibold uppercase text-neutral-950 transition-colors hover:bg-amber-300 disabled:cursor-wait disabled:opacity-60"
							>
								{$serverConnectionState === 'testing' ? 'Testing...' : 'Save connection'}
							</button>

							{#if message}
								<p class="mb-0 mt-3 text-sm text-neutral-300" role="status">{message}</p>
							{/if}
						</form>
					</details>
					<SimSpeed />
				</div>
			</div>
			<CoreState />
		</div>

		<nav aria-label="Main navigation" class="ml-auto flex items-center gap-6">
			<a
				href={resolve('/plant/loop-overview')}
				aria-current={isPlant ? 'page' : undefined}
				class="flex items-center gap-3 border-b-2 pb-1 text-left text-base font-semibold uppercase leading-tight tracking-wide text-white no-underline transition-colors hover:text-amber-400 {isPlant
					? 'border-amber-400'
					: 'border-transparent'}"
			>
				<img src={coolingTowerIcon} alt="" aria-hidden="true" class="h-10 w-auto" />
				<span>
					<span class="block">Plant</span>
					<span class="block">Overview</span>
				</span>
			</a>

			<a
				href={resolve('/reactor-core/core')}
				aria-current={isReactorCore ? 'page' : undefined}
				class="flex items-center gap-3 border-b-2 pb-1 text-left text-base font-semibold uppercase leading-tight tracking-wide text-white no-underline transition-colors hover:text-amber-400 {isReactorCore
					? 'border-amber-400'
					: 'border-transparent'}"
			>
				<img src={reactorCoreIcon} alt="" aria-hidden="true" class="h-10 w-auto" />
				<span>
					<span class="block">Reactor</span>
					<span class="block">Core</span>
				</span>
			</a>

			<a
				href={resolve('/steam-generator/sec-circuit-diagram')}
				aria-current={isSteamGenerator ? 'page' : undefined}
				class="flex items-center gap-3 border-b-2 pb-1 text-left text-base font-semibold uppercase leading-tight tracking-wide text-white no-underline transition-colors hover:text-amber-400 {isSteamGenerator
					? 'border-amber-400'
					: 'border-transparent'}"
			>
				<img src={steamGeneratorIcon} alt="" aria-hidden="true" class="h-10 w-auto" />
				<span>
					<span class="block">Steam</span>
					<span class="block">Gen</span>
				</span>
			</a>

			<a
				href={resolve('/power-generation/power-panel')}
				aria-current={isPowerGeneration ? 'page' : undefined}
				class="flex items-center gap-3 border-b-2 pb-1 text-left text-base font-semibold uppercase leading-tight tracking-wide text-white no-underline transition-colors hover:text-amber-400 {isPowerGeneration
					? 'border-amber-400'
					: 'border-transparent'}"
			>
				<img src={powerGeneratorIcon} alt="" aria-hidden="true" class="h-10 w-auto" />
				<span>
					<span class="block">Power</span>
					<span class="block">Gen</span>
				</span>
			</a>

			<a
				href={resolve('/condenser')}
				aria-current={isCondenser ? 'page' : undefined}
				class="flex items-center gap-3 border-b-2 pb-1 text-left text-base font-semibold uppercase leading-tight tracking-wide text-white no-underline transition-colors hover:text-amber-400 {isCondenser
					? 'border-amber-400'
					: 'border-transparent'}"
			>
				<img src={condenserIcon} alt="" aria-hidden="true" class="h-10 w-auto" />
				<span class="block">Condenser</span>
			</a>

			<div class="flex flex-col gap-1">
				<AlarmList />
				<SupervisoryList />
			</div>
		</nav>
	</div>
</header>

<CriticalEvents />

<style>
	:global(body) {
		transition: padding-right 180ms ease-out;
	}

	:global(body.alarm-panel-pinned),
	:global(body.supervisory-panel-pinned) {
		padding-right: min(20.4rem, 100vw);
	}

	:global(body.alarm-panel-pinned.supervisory-panel-pinned) {
		--pinned-drawer-width: min(20.4rem, 50vw);
		padding-right: calc(2 * var(--pinned-drawer-width));
	}

	:global(body.alarm-panel-pinned .supervisory-panel.open),
	:global(body.supervisory-panel-pinned:not(.alarm-panel-pinned) .alarm-panel.open) {
		right: var(--pinned-drawer-width, min(20.4rem, 100vw));
	}

	:global(body.alarm-panel-pinned.supervisory-panel-pinned .alarm-panel),
	:global(body.alarm-panel-pinned.supervisory-panel-pinned .supervisory-panel) {
		width: var(--pinned-drawer-width);
	}

	.server-status {
		list-style: none;
	}

	.connection-dot.is-connected {
		color: #86efac;
	}

	.connection-dot.is-lost {
		color: #ef4444;
		animation: connection-error-flash 1s steps(2, end) infinite;
	}

	@keyframes connection-error-flash {
		50% {
			opacity: 0.25;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		:global(body) {
			transition: none;
		}

		.connection-dot.is-lost {
			animation: none;
		}
	}

	.server-status::-webkit-details-marker {
		display: none;
	}
</style>
