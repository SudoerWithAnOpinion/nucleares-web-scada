<script lang="ts">
	import { onDestroy, type Snippet } from 'svelte';

	export type Channel = {
		id: string;
		label: string;
		current?: number; // live opening, %
		ordered?: number; // requested opening, %
	};

	interface Props {
		channels: Channel[];
		onorder: (id: string, opening: number) => Promise<void>;
		min?: number;
		max?: number;
		coarseStep?: number;
		showPresets?: boolean;
		showDisableToggle?: boolean;
		large?: boolean; // stacked, centred layout with big readouts and no label
		currentAside?: Snippet; // shown right of CURRENT in the large layout
		footer?: Snippet<[(id: string, opening: number) => void]>;
	}

	let {
		channels,
		onorder,
		min = 0,
		max = 100,
		coarseStep = 5,
		showPresets = false,
		showDisableToggle = false,
		large = false,
		currentAside,
		footer
	}: Props = $props();

	const TICKS = Array.from({ length: 12 }, (_, i) => i * 30);
	const SEND_DELAY_MS = 150;
	// How long a requested value is shown while waiting for the poll to report it.
	const SETTLE_MS = 2500;
	const PERCENT_PER_PIXEL = 0.25;

	let disabled = $state(false);
	let activeId = $state<string | null>(null);
	let heldId = $state<string | null>(null);
	let turningId = $state<string | null>(null); // being turned by key or wheel
	let turnTimer: ReturnType<typeof setTimeout> | undefined;
	let pointerLockActive = $state(false);
	let editingId = $state<string | null>(null);
	let draftText = $state<number | null>(null);
	let error = $state('');
	let pending: Record<string, number> = $state({});
	let knobRefs: Record<string, HTMLButtonElement> = $state({});

	let dragValue = 0;
	let lastPointer = { x: 0, y: 0 };
	const sendTimers: Record<string, ReturnType<typeof setTimeout>> = {};
	const settleTimers: Record<string, ReturnType<typeof setTimeout>> = {};
	const requests: Record<string, Promise<void>> = {};

	function orderedOf(ch: Channel): number {
		return pending[ch.id] ?? ch.ordered ?? 0;
	}

	function isChannelSlewing(ch: Channel): boolean {
		return ch.current !== undefined && Math.abs(ch.current - orderedOf(ch)) >= 1;
	}

	function fmt3(value: number | undefined): string {
		return value === undefined ? '---' : String(Math.round(value)).padStart(3, '0');
	}

	function setOrdered(id: string, value: number) {
		if (disabled) return;
		error = '';
		pending[id] = Math.round(Math.max(min, Math.min(max, value)));
		clearTimeout(settleTimers[id]);
		sendTimers[id] ??= setTimeout(() => send(id), SEND_DELAY_MS);
	}

	function nudge(ch: Channel, delta: number) {
		setOrdered(ch.id, orderedOf(ch) + delta);
	}

	function send(id: string) {
		clearTimeout(sendTimers[id]);
		delete sendTimers[id];
		const value = pending[id];
		if (value === undefined) return;

		requests[id] = (requests[id] ?? Promise.resolve()).then(async () => {
			try {
				await onorder(id, value);
			} catch (cause) {
				error = cause instanceof Error ? cause.message : 'Valve opening request failed.';
				if (!sendTimers[id]) delete pending[id];
				return;
			}
			clearTimeout(settleTimers[id]);
			settleTimers[id] = setTimeout(() => {
				if (!sendTimers[id]) delete pending[id];
			}, SETTLE_MS);
		});
	}

	function flush() {
		Object.keys(sendTimers).forEach(send);
	}

	function releaseHold() {
		turningId = null;
		if (heldId === null) return;
		heldId = null;
		if (document.pointerLockElement) document.exitPointerLock();
		flush();
	}

	function handleKnobPointerDown(ch: Channel, e: PointerEvent & { currentTarget: HTMLElement }) {
		if (disabled || e.button !== 0) return;
		activeId = ch.id;
		heldId = ch.id;
		dragValue = orderedOf(ch);
		lastPointer = { x: e.clientX, y: e.clientY };

		// Pointer lock lets a mouse drag run past the screen edge; touch and pen use capture.
		if (e.pointerType === 'mouse') {
			Promise.resolve(e.currentTarget.requestPointerLock?.()).catch(handlePointerLockError);
		} else {
			e.currentTarget.setPointerCapture(e.pointerId);
		}
	}

	function handleKnobPointerMove(ch: Channel, e: PointerEvent) {
		if (heldId !== ch.id) return;
		const dx = pointerLockActive ? e.movementX : e.clientX - lastPointer.x;
		const dy = pointerLockActive ? e.movementY : e.clientY - lastPointer.y;
		lastPointer = { x: e.clientX, y: e.clientY };
		if (dx === dy) return;

		// Right or up opens; Alt drags faster and snaps to the coarse step.
		const rate = e.altKey ? 1 : PERCENT_PER_PIXEL;
		dragValue = Math.max(min, Math.min(max, dragValue + (dx - dy) * rate));
		setOrdered(ch.id, e.altKey ? Math.round(dragValue / coarseStep) * coarseStep : dragValue);
	}

	function handlePointerLockChange() {
		pointerLockActive = Object.values(knobRefs).includes(
			document.pointerLockElement as HTMLButtonElement
		);
		if (!pointerLockActive) releaseHold();
	}

	function handlePointerLockError() {
		pointerLockActive = false;
	}

	function handleWindowPointerdown(e: PointerEvent) {
		// Only one instance on the page may respond to A/D.
		const button = e.target instanceof Element ? e.target.closest('button') : null;
		if (!Object.values(knobRefs).includes(button as HTMLButtonElement)) activeId = null;
	}

	function handleWindowKeydown(e: KeyboardEvent) {
		if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey) return;
		if (e.key === 'Escape') {
			releaseHold();
			activeId = null;
			return;
		}

		const ch = channels.find((channel) => channel.id === activeId);
		const direction = e.code === 'KeyD' ? 1 : e.code === 'KeyA' ? -1 : 0;
		if (!ch || direction === 0) return;
		e.preventDefault();
		turningId = ch.id;
		nudge(ch, direction * (e.altKey ? coarseStep : 1));
	}

	function handleWindowKeyup(e: KeyboardEvent) {
		if (e.code === 'KeyA' || e.code === 'KeyD') {
			turningId = null;
			flush();
		}
	}

	function handleWheel(ch: Channel, e: WheelEvent) {
		if (disabled || e.deltaY === 0) return;
		e.preventDefault();
		turningId = ch.id;
		clearTimeout(turnTimer);
		turnTimer = setTimeout(() => (turningId = null), 300);
		nudge(ch, -Math.sign(e.deltaY) * (e.altKey ? coarseStep : 1));
	}

	function startEdit(ch: Channel) {
		draftText = orderedOf(ch);
		editingId = ch.id;
	}

	function commitEdit(ch: Channel) {
		if (editingId !== ch.id) return;
		editingId = null;
		// Compare with the reported value, not the 0 default, so an explicit 0 is still sent.
		if (draftText !== null && draftText !== (pending[ch.id] ?? ch.ordered)) {
			setOrdered(ch.id, draftText);
		}
	}

	function applyPreset(preset: number) {
		for (const ch of channels) setOrdered(ch.id, preset);
	}

	function toggleDisable() {
		releaseHold();
		activeId = null;
		editingId = null;
		disabled = !disabled;
	}

	onDestroy(() => {
		clearTimeout(turnTimer);
		Object.values(sendTimers).forEach(clearTimeout);
		Object.values(settleTimers).forEach(clearTimeout);
	});
</script>

<svelte:window
	onkeydown={handleWindowKeydown}
	onkeyup={handleWindowKeyup}
	onpointerdown={handleWindowPointerdown}
	onpointerup={releaseHold}
	onpointercancel={releaseHold}
	onblur={releaseHold}
/>

<svelte:document
	onpointerlockchange={handlePointerLockChange}
	onpointerlockerror={handlePointerLockError}
/>

{#if showPresets || showDisableToggle}
	<div class="toolbar">
		{#if showPresets}
			<span>SET ALL:</span>
			{#each [0, 50, 100] as preset (preset)}
				<button type="button" class="preset-btn" {disabled} onclick={() => applyPreset(preset)}>
					{preset}%
				</button>
			{/each}
		{/if}

		{#if showDisableToggle}
			<button
				type="button"
				class="disable-btn"
				class:is-disabled={disabled}
				aria-pressed={disabled}
				onclick={toggleDisable}
			>
				DISABLE: {disabled ? 'ON' : 'OFF'}
			</button>
		{/if}
	</div>
{/if}

{#each channels as ch (ch.id)}
	{@const ordered = orderedOf(ch)}
	{@const isArmed = activeId === ch.id}
	{@const isHeld = heldId === ch.id}
	<div
		class="valve-row"
		class:is-large={large}
		class:is-slewing={isChannelSlewing(ch)}
		class:is-disabled={disabled}
	>
		<div class="readouts">
			<div class="seg-box is-current" title="Live valve opening (%)">
				<span class="seg-lbl">CURRENT</span>
				<span class="seg-val">{fmt3(ch.current)}</span>
			</div>

			{#if currentAside}
				<div class="current-aside">{@render currentAside()}</div>
			{/if}

			{#if editingId === ch.id}
				<form
					class="seg-box is-ordered"
					onsubmit={(e) => {
						e.preventDefault();
						commitEdit(ch);
					}}
				>
					<span class="seg-lbl">ORDERED</span>
					<!-- svelte-ignore a11y_autofocus -->
					<input
						class="seg-input"
						type="number"
						{min}
						{max}
						aria-label="{ch.label} ordered opening"
						bind:value={draftText}
						onblur={() => commitEdit(ch)}
						onkeydown={(e) => e.key === 'Escape' && (editingId = null)}
						autofocus
					/>
				</form>
			{:else}
				<button
					type="button"
					class="seg-box is-ordered"
					class:is-adjusting={isHeld || turningId === ch.id}
					{disabled}
					title="Click to type exact opening %"
					onclick={() => startEdit(ch)}
				>
					<span class="seg-lbl">ORDERED</span>
					<span class="seg-val">{fmt3(ordered)}</span>
				</button>
			{/if}
		</div>

		<div class="encoder-group" onwheel={(e) => handleWheel(ch, e)}>
			<button
				bind:this={knobRefs[ch.id]}
				type="button"
				class="knob-btn"
				{disabled}
				aria-pressed={isArmed}
				aria-label="{ch.label} knob. Hold and drag or use A/D, Alt+A/D for ±{coarseStep}."
				onpointerdown={(e) => handleKnobPointerDown(ch, e)}
				onpointermove={(e) => handleKnobPointerMove(ch, e)}
				onpointerup={releaseHold}
				onpointercancel={releaseHold}
				onlostpointercapture={releaseHold}
			>
				<svg
					viewBox="0 0 48 48"
					width="48"
					height="48"
					aria-hidden="true"
					class:is-adjusting={isHeld || turningId === ch.id}
				>
					<circle class="knob-ring" cx="24" cy="24" r="21" fill="#0f172a" stroke-width="2" />
					{#each TICKS as deg (deg)}
						<line
							class="knob-tick"
							x1="24"
							y1="4"
							x2="24"
							y2="8"
							stroke-width="1.75"
							transform="rotate({deg} 24 24)"
						/>
					{/each}
					<circle class="knob-inner" cx="24" cy="24" r="15" fill="#1e293b" stroke-width="1.25" />
				</svg>
			</button>

			<div class="trim-stack">
				<button type="button" class="trim-btn" {disabled} onclick={() => nudge(ch, coarseStep)}>
					+{coarseStep}
				</button>
				<button type="button" class="trim-btn" {disabled} onclick={() => nudge(ch, -coarseStep)}>
					-{coarseStep}
				</button>
			</div>
		</div>

		{#if !large}
			<span class="valve-label">{ch.label}</span>
		{/if}
	</div>
{/each}

{@render footer?.(setOrdered)}

{#if error}
	<p role="alert">{error}</p>
{/if}

<style>
	.toolbar {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-start;
		align-items: center;
		gap: 6px;
		margin: 6px 0;
		color: #94a3b8;
		font-size: 10px;
		font-weight: 700;
		letter-spacing: 1px;
	}

	button {
		border: 1px solid #475569;
		border-radius: 3px;
		background: #0f172a;
		color: #cbd5e1;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
	}

	button:disabled {
		cursor: not-allowed;
	}

	.disable-btn.is-disabled {
		border-color: #f87171;
		color: #f87171;
	}

	.valve-row {
		display: grid;
		/* Fixed control columns stay aligned across rows; the label wraps in the remaining space. */
		grid-template-columns: max-content max-content 1fr;
		justify-content: start;
		align-items: center;
		gap: 4px 12px;
		margin-top: 6px;
		padding: 6px;
		border: 1px solid #334155;
		border-radius: 4px;
		background: #171c22;
		zoom: 1.35;
	}

	.valve-row.is-disabled {
		opacity: 0.45;
	}

	.valve-label {
		color: #cbd5e1;
		font-size: 12px;
		font-weight: 700;
		letter-spacing: 1px;
		text-align: left;
		text-transform: uppercase;
	}

	.readouts,
	.encoder-group {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.seg-box {
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 64px;
		margin: 0;
		padding: 3px 0;
		border: 1px solid #334155;
		border-radius: 3px;
		background: #020617;
	}

	.seg-lbl {
		color: #64748b;
		font-size: 9px;
		letter-spacing: 1px;
	}

	.seg-val,
	.seg-input {
		font-family: inherit;
		font-size: 20px;
		font-weight: 700;
		line-height: 1.2;
		font-variant-numeric: tabular-nums;
	}

	.seg-box.is-ordered {
		transition: border-color 300ms ease;
	}

	.seg-box.is-ordered.is-adjusting {
		border-color: #38bdf8;
	}

	.seg-box.is-current {
		border-color: #166534;
		background: #052e16;
	}

	.is-current .seg-lbl {
		color: #86efac;
	}

	.is-current .seg-val {
		color: #bbf7d0;
	}

	.valve-row.is-slewing .is-current .seg-val {
		color: #facc15;
	}

	.is-ordered .seg-val,
	.seg-input {
		color: #38bdf8;
	}

	.seg-input {
		width: 100%;
		padding: 0;
		border: 0;
		background: transparent;
		text-align: center;
	}

	.knob-btn {
		display: flex;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: transparent;
		cursor: grab;
		touch-action: none;
		outline: none;
	}

	/* Keep a neutral ring for keyboard navigation; blue is reserved for adjusting. */
	.knob-btn:focus-visible {
		box-shadow: 0 0 0 2px #94a3b8;
	}

	.knob-ring,
	.knob-tick,
	.knob-inner {
		stroke: #475569;
		transition: stroke 300ms ease;
	}

	.knob-inner {
		stroke: #334155;
	}

	.is-adjusting :is(.knob-ring, .knob-tick, .knob-inner) {
		stroke: #38bdf8;
	}

	.trim-stack {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.trim-btn {
		width: 36px;
		padding: 2px 0;
		font-size: 11px;
	}

	p {
		margin: 4px 0 0;
		color: #f87171;
		font-size: 12px;
		text-align: left;
	}

	.valve-row.is-large {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 16px;
		padding: 12px 6px;
		zoom: 1;
	}

	.is-large .readouts {
		display: grid;
		grid-template-columns: auto auto;
		gap: 8px;
	}

	.is-large .seg-box.is-ordered {
		grid-area: 1 / 1;
	}

	.is-large .seg-box.is-current {
		grid-area: 2 / 1;
	}

	.current-aside {
		grid-area: 2 / 2;
	}

	.is-large .seg-box {
		width: 108px;
		padding: 5px 0;
	}

	.is-large .seg-lbl {
		font-size: 11px;
	}

	.is-large .seg-val,
	.is-large .seg-input {
		font-size: 40px;
	}

	.is-large .encoder-group {
		gap: 16px;
	}

	.is-large .knob-btn svg {
		width: 112px;
		height: 112px;
	}

	.is-large .trim-btn {
		width: 54px;
		padding: 7px 0;
		font-size: 15px;
	}
</style>
