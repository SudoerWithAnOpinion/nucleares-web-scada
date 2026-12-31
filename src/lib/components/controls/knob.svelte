<script lang="ts">
  type StepCount = 2 | 3;
  type ControlColor = 'orange' | 'amber' | 'yellow' | 'red' | 'green' | 'blue' | 'cyan' | 'slate';
  // pending: selected but not at an end stop; moving: travelling; complete: end stop reached.
  type Lamp = 'pending' | 'moving' | 'complete';

  interface Props {
    steps?: StepCount;
    value?: number; // 0..steps-1
    labels?: string[];
    offsets?: number[]; // LED height of each step relative to the knob centre, positive is down
    handleColor?: ControlColor | string;
    title?: string;
    showLeds?: boolean;
    lamp?: Lamp; // state of the selected step's LED; all LEDs are dark when unset
    disabled?: boolean;
    onchange?: (value: number) => void;
  }

  let {
    steps = 3,
    value = $bindable(),
    labels,
    offsets,
    handleColor = 'amber',
    title = '',
    showLeds = true,
    lamp,
    disabled = false,
    onchange
  }: Props = $props();

  const PALETTE: Record<string, { fill: string; cap: string }> = {
    orange: { fill: '#f97316', cap: '#ffedd5' },
    amber:  { fill: '#f59e0b', cap: '#fef3c7' },
    yellow: { fill: '#eab308', cap: '#fef9c3' },
    red:    { fill: '#ef4444', cap: '#fee2e2' },
    green:  { fill: '#22c55e', cap: '#dcfce7' },
    blue:   { fill: '#3b82f6', cap: '#dbeafe' },
    cyan:   { fill: '#06b6d4', cap: '#cffafe' },
    slate:  { fill: '#94a3b8', cap: '#f1f5f9' }
  };

  const handleSwatch = $derived(
    PALETTE[handleColor] ?? { fill: handleColor, cap: '#f8fafc' }
  );

  const ledFill = $derived(lamp === 'complete' ? '#22c55e' : '#facc15');

  const stepLabels = $derived(
    labels && labels.length === steps
      ? labels
      : steps === 2
        ? ['OFF', 'ON']
        : ['CLOSE', 'OFF', 'OPEN'] // bottom to top
  );

  // Unset knobs rest at Off: the middle of 3 positions, or the first of 2.
  const clampedValue = $derived(
    Math.max(0, Math.min(steps - 1, value ?? (steps === 3 ? 1 : 0)))
  );

  const CX = 158;
  const CY = 74;
  const LED_RADIUS = 62;
  const RIGHT_EDGE = 212;

  // Widen to the left when long labels would otherwise be clipped.
  const viewLeft = $derived(
    Math.min(32, 80 - Math.max(...stepLabels.map((text) => text.length)) * 8.5)
  );

  function getLedY(stepIdx: number): number {
    if (offsets?.length === steps) return CY + offsets[stepIdx];
    if (steps === 2) return stepIdx === 1 ? 46 : 102;
    return 116 - stepIdx * 42;
  }

  function getLedPos(stepIdx: number) {
    const y = getLedY(stepIdx);
    const dy = y - CY;
    const dx = -Math.sqrt(Math.max(0, LED_RADIUS * LED_RADIUS - dy * dy));
    return { x: CX + dx, y };
  }

  const pointerAngleDeg = $derived.by(() => {
    const pos = getLedPos(clampedValue);
    const rad = Math.atan2(pos.y - CY, pos.x - CX);
    return (rad * 180) / Math.PI;
  });

  const ticks = Array.from({ length: 16 }, (_, i) => i * (360 / 16));

  function setStep(next: number) {
    if (disabled) return;
    const clamped = Math.max(0, Math.min(steps - 1, next));
    value = clamped;
    onchange?.(clamped);
  }

  // One step toward the clicked half: top raises, bottom lowers, clamped at the ends.
  function onKnobClick(e: MouseEvent & { currentTarget: Element }) {
    const { top, height } = e.currentTarget.getBoundingClientRect();
    const next = clampedValue + (e.clientY < top + height / 2 ? 1 : -1);
    if (next >= 0 && next < steps) setStep(next);
  }

  function onKeydown(e: KeyboardEvent) {
    if (disabled) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      setStep(clampedValue + 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      setStep(clampedValue - 1);
    }
  }
</script>

<div
  class="scada-knob-wrap"
  class:is-disabled={disabled}
  role="group"
  aria-label={title || `${steps}-position selector knob`}
>
  {#if title}
    <span class="knob-title" style:background={handleSwatch.fill}>{title}</span>
  {/if}
  <svg viewBox="{viewLeft} 0 {RIGHT_EDGE - viewLeft} 148" width={RIGHT_EDGE - viewLeft} height="148">
    {#each [...stepLabels].reverse() as text, revIdx (revIdx)}
      {@const stepIdx = steps - 1 - revIdx}
      {@const pos = getLedPos(stepIdx)}
      {@const active = clampedValue === stepIdx}
      <!-- Mouse shortcut only; keyboard users operate the slider below. -->
      <g class="step-hit" role="presentation" onclick={() => setStep(stepIdx)}>
        <text
          x={pos.x - 14}
          y={pos.y + 4}
          text-anchor="end"
          class="step-lbl"
          fill={active ? '#f8fafc' : '#64748b'}
        >
          {text}
        </text>
        {#if showLeds}
          <circle
            cx={pos.x}
            cy={pos.y}
            r="6"
            fill={active && lamp ? ledFill : '#1e293b'}
            stroke={active && lamp ? '#f8fafc' : '#475569'}
            stroke-width="1.5"
          />
          {#if active && lamp === 'moving'}
            <circle
              cx={pos.x}
              cy={pos.y}
              r="10"
              class="led-spinner"
              class:is-closing={stepIdx === 0}
            />
          {/if}
        {/if}
      </g>
    {/each}

    <g
      class="knob-hit"
      transform="translate({CX}, {CY})"
      tabindex={disabled ? -1 : 0}
      role="slider"
      aria-label={title || 'Selector'}
      aria-valuemin={0}
      aria-valuemax={steps - 1}
      aria-valuenow={clampedValue}
      aria-valuetext={stepLabels[clampedValue]}
      onclick={onKnobClick}
      onkeydown={onKeydown}
    >
      <circle cx="0" cy="0" r="46" fill="#0f172a" stroke="#334155" stroke-width="2" />
      {#each ticks as deg (deg)}
        <line
          x1="0"
          y1="-42"
          x2="0"
          y2="-46"
          stroke="#475569"
          stroke-width="2"
          transform="rotate({deg})"
        />
      {/each}

      <circle cx="0" cy="0" r="36" fill="#1e293b" stroke="#475569" stroke-width="1.5" />

      <g transform="rotate({pointerAngleDeg})">
        <rect
          x="-28"
          y="-8"
          width="60"
          height="16"
          rx="3"
          fill={handleSwatch.fill}
          stroke="#0f172a"
          stroke-width="1.5"
        />
        <rect x="14" y="-4" width="14" height="8" rx="1.5" fill={handleSwatch.cap} />
      </g>
    </g>
  </svg>
</div>

<style>
  .scada-knob-wrap {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
    min-width: 0;
    user-select: none;
  }

  svg {
    max-width: 100%;
    height: auto;
  }

  .knob-title {
    font-family: inherit;
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 1px;
    width: 100%;
    box-sizing: border-box;
    padding: 6px 4px;
    border-radius: 3px;
    text-align: center;
    color: #0f172a;
  }

  .scada-knob-wrap.is-disabled {
    opacity: 0.45;
    pointer-events: none;
  }

  .led-spinner {
    fill: none;
    stroke: #facc15;
    stroke-width: 2;
    /* quarter arc of the r=10 circle */
    stroke-dasharray: 15.7 47.1;
    transform-box: fill-box;
    transform-origin: center;
    animation: led-spin 700ms linear infinite;
  }

  .led-spinner.is-closing {
    animation-direction: reverse;
  }

  @keyframes led-spin {
    to {
      transform: rotate(360deg);
    }
  }

  .step-hit,
  .knob-hit {
    cursor: pointer;
  }

  .knob-hit:focus-visible {
    outline: 2px solid #38bdf8;
    outline-offset: 4px;
  }

  .step-lbl {
    font-family: inherit;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 1px;
  }
</style>