<script setup lang="ts">
import type { Setup } from './model';

import { computed, ref } from 'vue';

import { scale } from '../course/plot/graph';
import { numberText } from '../course/topic';
import { sample } from './model';

const props = defineProps<{
  amps: boolean;
  masked: boolean;
  pair: boolean;
  rows: Setup[];
  time: number;
}>();
const emit = defineEmits<{ seek: [time: number] }>();
const svg = ref<SVGSVGElement>();
const unit = computed(() => (props.amps ? 'mA' : 'V'));
const curves = computed(() => {
  const lines: { key: 'load' | 'output' | 'source'; name: string; s: Setup }[] =
    [];
  const s = props.rows[0];
  if (!s) {
    return [];
  }
  if (!props.pair && !props.amps) {
    lines.push({ key: 'source', s, name: '原边' });
  }
  if (!props.masked) {
    for (const [index, row] of props.rows.entries()) {
      const name = props.amps ? '负载' : '副边';
      lines.push({
        key: props.amps ? 'load' : 'output',
        s: row,
        name: props.pair ? ['① ', '② '][index] + name : name,
      });
    }
  }
  return lines.map((line, i) => ({
    ...line,
    color: i ? 'var(--orange)' : 'var(--blue)',
  }));
});
const grid = computed(() => {
  const peak = Math.max(
    1,
    ...curves.value.map((c) => Math.abs(sample(c.s, 5)[c.key])),
  );
  return scale([-peak * 1.1, peak * 1.1], 150, 38);
});
const x = (ms: number) => 78 + 18.5 * ms;
const paths = computed(() =>
  curves.value.map((c) => {
    const points = Array.from({ length: 161 }, (_, i) => {
      const t = i / 4;
      return x(t) + ' ' + grid.value.at(sample(c.s, t)[c.key]).toFixed(2);
    });
    return 'M' + points.join('L');
  }),
);
const read = computed(() =>
  curves.value.map((c) => {
    const value = sample(c.s, props.time)[c.key];
    return {
      ...c,
      y: grid.value.at(value),
      label: c.name + ' ' + value.toFixed(2) + ' ' + unit.value,
    };
  }),
);
const label = computed(() =>
  [props.time + ' ms', ...read.value.map((c) => c.label)].join('，'),
);
const ticks = Array.from({ length: 9 }, (_, i) => i * 5);
function pointer(e: PointerEvent) {
  const chart = svg.value;
  const matrix = chart?.getScreenCTM();
  if (!chart || !matrix || !e.isPrimary) {
    return;
  }
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    matrix.inverse(),
  );
  if (e.type === 'pointerdown') {
    if (e.button !== 0 || p.y < 30 || p.y > 179) {
      return;
    }
    chart.focus({ preventScroll: true });
    chart.setPointerCapture(e.pointerId);
  }
  if (chart.hasPointerCapture(e.pointerId)) {
    emit('seek', Math.min(40, Math.max(0, Math.round((p.x - 78) / 9.25) / 2)));
  }
}
function key(e: KeyboardEvent) {
  if (e.ctrlKey || e.altKey || e.metaKey) {
    return;
  }
  const step = e.shiftKey ? 5 : 0.5;
  const controls: Record<string, number> = {
    Home: 0,
    End: 40,
    ArrowRight: props.time + step,
    ArrowLeft: props.time - step,
    ArrowUp: props.time + step,
    ArrowDown: props.time - step,
  };
  const t = controls[e.key];
  if (t !== undefined && Number.isFinite(t)) {
    e.preventDefault();
    e.stopPropagation();
    emit('seek', Math.min(40, Math.max(0, t)));
  }
}
</script>
<template>
  <svg
    ref="svg"
    class="tx-scope"
    viewBox="0 0 860 184"
    role="slider"
    aria-label="波形取样时刻"
    aria-valuemin="0"
    aria-valuemax="40"
    :aria-valuenow="time"
    :aria-valuetext="label"
    tabindex="0"
    @pointerdown.prevent="pointer"
    @pointermove="pointer"
    @pointerup="pointer"
    @keydown="key"
  >
    <rect width="860" height="184" rx="13" fill="rgb(240 247 244)" />
    <text x="16" y="25" text-anchor="start">瞬时值 / {{ unit }}</text>
    <g v-for="t in ticks" :key="t">
      <path :d="`M${x(t)} 38V152`" stroke="var(--line)" />
      <text :x="x(t)" y="174">{{ t }}</text>
    </g>
    <text x="846" y="174" font-size="16">ms</text>
    <g v-if="curves.length">
      <g v-for="tick in grid.ticks" :key="tick">
        <path
          :d="`M78 ${grid.at(tick)}H818`"
          :stroke="tick ? 'var(--line)' : 'var(--muted)'"
        />
        <text :y="grid.at(tick) + 6" x="65" text-anchor="end">
          {{ numberText(tick) }}
        </text>
      </g>
    </g>
    <path
      :d="`M${x(time)} 35V153`"
      stroke="var(--ink)"
      stroke-width="2"
      stroke-dasharray="4 3"
    />
    <g v-for="(line, i) in read" :key="i" :fill="line.color">
      <path
        :d="paths[i]"
        :stroke="line.color"
        class="tx-trace"
        :stroke-dasharray="i ? '11 6' : undefined"
        stroke-width="3.6"
        fill="none"
      />
      <path
        :d="`M${185 + 240 * i} 18h36`"
        :stroke="line.color"
        :stroke-dasharray="i ? '11 6' : undefined"
        stroke-width="4"
      />
      <text :x="230 + 240 * i" y="25" text-anchor="start">
        {{ line.label }}
      </text>
      <circle
        :cx="x(time)"
        :cy="line.y"
        :r="i ? 5 : 9"
        stroke="white"
        stroke-width="1.5"
      />
    </g>
    <text v-if="masked" x="544" y="25" fill="var(--muted)">副边待揭晓</text>
    <text x="842" y="25" text-anchor="end">
      拖动 · {{ time.toFixed(1) }} ms
    </text>
  </svg>
</template>
<style scoped>
.tx-scope {
  --orange: rgb(180 73 15);
  --blue: rgb(0 93 157);

  display: block;
  width: 100%;
  height: auto;
  font-size: 19px;
  font-weight: 600;
  touch-action: none;
  cursor: ew-resize;
  user-select: none;
  text-anchor: middle;
  fill: var(--ink);
}

.tx-scope:focus-visible {
  outline: 2px solid var(--accent);
  border-radius: var(--small);
}
</style>
