<script lang="ts">
  type ControlColor = 'yellow' | 'red' | 'green' | 'blue' | 'cyan' | 'amber' | 'slate';

  interface Props {
    checked?: boolean;
    color?: ControlColor | string;
    label?: string;
    onLabel?: string;
    offLabel?: string;
    disabled?: boolean;
    onchange?: (checked: boolean) => void;
  }

  let {
    checked = $bindable(false),
    color = 'yellow',
    label = '',
    onLabel = 'ON',
    offLabel = 'OFF',
    disabled = false,
    onchange
  }: Props = $props();

  const PALETTE: Record<string, { face: string; lit: string; shade: string; border: string }> = {
    yellow: { face: '#eab308', lit: '#fde047', shade: '#a16207', border: '#fef08a' },
    red:    { face: '#dc2626', lit: '#f87171', shade: '#7f1d1d', border: '#fca5a5' },
    green:  { face: '#16a34a', lit: '#4ade80', shade: '#14532d', border: '#86efac' },
    blue:   { face: '#2563eb', lit: '#60a5fa', shade: '#1e3a8a', border: '#93c5fd' },
    cyan:   { face: '#06b6d4', lit: '#22d3ee', shade: '#164e63', border: '#67e8f9' },
    amber:  { face: '#d97706', lit: '#fbbf24', shade: '#78350f', border: '#fcd34d' },
    slate:  { face: '#64748b', lit: '#94a3b8', shade: '#334155', border: '#cbd5e1' }
  };

  const swatch = $derived(
    PALETTE[color] ?? {
      face: color,
      lit: color,
      shade: '#0f172a',
      border: '#cbd5e1'
    }
  );

  function toggle() {
    if (disabled) return;
    checked = !checked;
    onchange?.(checked);
  }
</script>

<button
  type="button"
  role="switch"
  aria-checked={checked}
  aria-label={label || 'Toggle switch'}
  {disabled}
  onclick={toggle}
  class="scada-switch"
  class:is-on={checked}
  class:is-disabled={disabled}
>
  <svg viewBox="0 0 76 128" width="76" height="128" aria-hidden="true">
    <rect x="4" y="4" width="68" height="120" rx="4" fill="#0f172a" stroke="#334155" stroke-width="2" />

    <text
      x="38"
      y="22"
      text-anchor="middle"
      class="legend"
      fill={checked ? swatch.lit : '#64748b'}
    >{onLabel}</text>
    <text
      x="38"
      y="114"
      text-anchor="middle"
      class="legend"
      fill={!checked ? '#e2e8f0' : '#64748b'}
    >{offLabel}</text>

    <rect x="16" y="29" width="44" height="70" rx="3" fill="#1e293b" stroke="#94a3b8" stroke-width="1.5" />

    {#if checked}
      <rect x="20" y="33" width="36" height="36" rx="2" fill={swatch.lit} stroke={swatch.border} stroke-width="1" />
      <rect x="20" y="65" width="36" height="30" rx="2" fill={swatch.face} />
      <line x1="22" y1="65" x2="54" y2="65" stroke={swatch.shade} stroke-width="2" />
    {:else}
      <rect x="20" y="33" width="36" height="30" rx="2" fill={swatch.shade} />
      <rect x="20" y="59" width="36" height="36" rx="2" fill={swatch.face} stroke="#475569" stroke-width="1" />
      <line x1="22" y1="63" x2="54" y2="63" stroke={swatch.lit} stroke-width="1.5" stroke-opacity="0.55" />
    {/if}
  </svg>
</button>

<style>
  .scada-switch {
    display: inline-flex;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    user-select: none;
  }

  .scada-switch:focus-visible {
    outline: 2px solid #38bdf8;
    outline-offset: 2px;
    border-radius: 4px;
  }

  .scada-switch.is-disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .legend {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 1px;
  }
</style>