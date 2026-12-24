<script setup lang="ts">
import type { Axis, Setup } from './model';

import { computed, ref } from 'vue';

import { output, series, show } from './model';

const props = defineProps<{
  axis: Axis;
  limit: number;
  locked?: boolean;
  setup: Setup;
}>();
const emit = defineEmits<{ turn: [number] }>();
const chart = ref<SVGSVGElement>();
const x = (angle: number) => 60 + angle * 4.25;
const y = (value: number) => 129 - (102 * value) / props.limit;
const points = computed(() =>
  series(props.setup, props.axis)
    .map((v, i) => x(i) + ',' + y(v).toFixed(2))
    .join(' '),
);
const angle = computed(() => props.setup[props.axis]);
const live = computed(() => output(props.setup));
function seek(e: PointerEvent) {
  const svg = chart.value;
  const matrix = svg?.getScreenCTM();
  if (props.locked || !svg || !matrix) {
    return;
  }
  if (e.type === 'pointerdown' && e.button === 0) {
    svg.setPointerCapture(e.pointerId);
  }
  if (!svg.hasPointerCapture(e.pointerId)) {
    return;
  }
  const location = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    matrix.inverse(),
  );
  emit(
    'turn',
    Math.max(0, Math.min(180, Math.round((location.x - 60) / 4.25))),
  );
}
</script>
<template>
  <svg
    ref="chart"
    class="polar-curve"
    viewBox="0 0 880 161"
    :class="{ locked }"
    :aria-label="`${axis === 'middle' ? '附加片' : '检偏片'}角度与屏上强度曲线`"
    @pointerdown.prevent="seek"
    @pointermove="seek"
  >
    <rect width="880" height="161" rx="12" fill="var(--wash)" />
    <path
      d="M60 27H825 M60 78H825 M60 129H825"
      fill="none"
      stroke="var(--line)"
      stroke-width="2"
    />
    <g v-for="n in [0, 45, 90, 135, 180]" :key="n">
      <line
        :x1="x(n)"
        :x2="x(n)"
        y1="26"
        y2="129"
        stroke="var(--line)"
        stroke-dasharray="5 5"
      />
      <text :x="x(n)" y="153" text-anchor="middle">{{ n }}°</text>
    </g>
    <text x="58" y="20">
      {{ axis === 'middle' ? '附加片' : '检偏片' }}角度与屏上强度
    </text>
    <text x="825" y="20" text-anchor="end" fill="var(--amber)">
      {{ angle }}° · {{ show(live) }}
    </text>
    <text
      v-for="v in [0, limit / 2, limit]"
      :key="v"
      x="48"
      :y="y(v) + 6"
      text-anchor="end"
    >
      {{ v }}
    </text>
    <polyline
      :points="points"
      fill="none"
      stroke="var(--accent)"
      stroke-width="4"
      stroke-linejoin="round"
    />
    <line
      :x1="x(angle)"
      y1="25"
      :x2="x(angle)"
      y2="129"
      stroke="var(--amber)"
      stroke-width="2.5"
      stroke-dasharray="4 4"
    />
    <circle
      :cx="x(angle)"
      :cy="y(live)"
      r="7"
      fill="var(--amber)"
      stroke="white"
      stroke-width="2"
    />
  </svg>
</template>
<style scoped>
.polar-curve {
  display: block;
  width: 100%;
  touch-action: none;
  cursor: ew-resize;
  user-select: none;
}

.locked {
  cursor: default;
}

text {
  font-size: 18px;
  font-weight: 600;
}

text:not([fill]) {
  fill: var(--ink);
}
</style>
