<script setup lang="ts">
import type { Setup } from './model';

import { computed, ref } from 'vue';

import { extent, intensity, move, source } from './model';

const props = defineProps<{ readonly?: boolean }>();
const s = defineModel<Setup>({ required: true });
const plot = ref<SVGSVGElement>();
const drag = ref<'left' | 'right'>();
const sides = ['left', 'right'] as const;
const pos = (x: number) => 480 + x * 36;
const marks = Array.from({ length: 49 }, (_, i) => i / 2 - extent);
const scan = computed(() => {
  const { single, covered, slit, distance, light } = s.value;
  const setup = { single, covered, slit, distance, light, left: 0, right: 0 };
  const values = Array.from({ length: 1001 }, (_, i) =>
    intensity(setup, (i / 500 - 1) * extent),
  );
  const curve = values
    .map((v, i) => [48 + i * 0.864, 347 - 86 * v].join(','))
    .join(' ');
  const stripes = values.map((v, i) => ({
    value: Math.sqrt(v),
    x: 48 + i * 0.864,
  }));
  return { curve, stripes };
});
function coordinate(e: PointerEvent) {
  const svg = plot.value;
  const matrix = svg?.getScreenCTM();
  if (!matrix) {
    return 0;
  }
  return (
    (new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse()).x -
      480) /
    36
  );
}
function start(e: PointerEvent, side?: 'left' | 'right') {
  if (props.readonly || e.button !== 0) {
    return;
  }
  const x = coordinate(e);
  const nearer =
    Math.abs(s.value.left - x) < Math.abs(s.value.right - x) ? 'left' : 'right';
  drag.value = side ?? nearer;
  plot.value?.setPointerCapture(e.pointerId);
  if (!side) {
    move(s.value, drag.value, x);
  }
}
function slide(e: PointerEvent) {
  if (drag.value) {
    move(s.value, drag.value, coordinate(e));
  }
}
function step(e: KeyboardEvent, side: 'left' | 'right') {
  if (props.readonly || !['ArrowLeft', 'ArrowRight'].includes(e.key)) {
    return;
  }
  e.preventDefault();
  const delta = e.shiftKey ? 0.1 : 0.01;
  move(
    s.value,
    side,
    s.value[side] + (e.key === 'ArrowRight' ? delta : -delta),
  );
}
</script>
<template>
  <svg
    ref="plot"
    class="fringe-screen"
    :class="{ static: readonly }"
    viewBox="0 0 960 375"
    aria-label="光屏、毫米刻度和相对光强曲线"
    @pointerdown.prevent="start"
    @pointermove="slide"
    @lostpointercapture="drag = undefined"
  >
    <defs>
      <linearGradient id="gx-band-fade" x2="0" y2="1">
        <stop stop-color="black" stop-opacity=".83" />
        <stop offset=".48" stop-color="black" stop-opacity="0" />
        <stop offset="1" stop-color="black" stop-opacity=".83" />
      </linearGradient>
    </defs>
    <rect width="960" height="375" rx="15" fill="rgb(12 31 38)" />
    <g fill="rgb(215 234 233)" font-size="18">
      <text x="48" y="30">
        {{ s.single ? '单缝衍射' : '双缝干涉' }} · {{ source(s).name }}
        {{ s.covered ? ' · 已遮住一缝' : '' }}
      </text>
      <text x="910" y="30" text-anchor="end">光屏位置 / mm</text>
    </g>
    <rect x="48" y="46" width="864" height="138" fill="rgb(1 6 9)" />
    <g :fill="source(s).colour">
      <rect
        v-for="(v, i) in scan.stripes"
        :key="i"
        :x="v.x"
        y="46"
        width=".87"
        height="138"
        :opacity="v.value"
        shape-rendering="crispEdges"
      />
    </g>
    <rect x="48" y="46" width="864" height="138" fill="url(#gx-band-fade)" />
    <g
      v-for="mark in marks"
      :key="mark"
      :transform="`translate(${pos(mark)},184)`"
    >
      <line
        :y2="Number.isInteger(mark) ? 14 : 7"
        stroke="rgb(219 236 233)"
        stroke-width="1.5"
      />
      <text
        v-if="mark % 2 === 0"
        y="37"
        font-size="18"
        fill="white"
        text-anchor="middle"
      >
        {{ mark }}
      </text>
    </g>
    <g stroke="rgb(218 248 236 / 20%)" stroke-dasharray="5 6">
      <line
        v-for="i in 3"
        :key="i"
        x1="48"
        x2="912"
        :y1="218 + 43 * i"
        :y2="218 + 43 * i"
      />
    </g>
    <text x="48" y="251" font-size="17" fill="rgb(193 216 222)">相对光强</text>
    <text x="30" y="267" font-size="16" fill="white">1</text>
    <text x="30" y="352" font-size="16" fill="white">0</text>
    <polyline
      :points="scan.curve"
      :stroke="source(s).colour"
      fill="none"
      stroke-width="2.8"
      stroke-linejoin="round"
    />
    <g
      v-for="(side, i) in sides"
      :key="side"
      :transform="`translate(${pos(s[side])},0)`"
      :tabindex="readonly ? -1 : 0"
      role="slider"
      :aria-readonly="readonly"
      :aria-label="i ? '右游标' : '左游标'"
      :aria-valuenow="s[side]"
      :aria-valuemin="i ? s.left + 0.01 : -extent"
      :aria-valuemax="i ? extent : s.right - 0.01"
      :fill="i ? 'rgb(100 207 255)' : 'rgb(255 202 93)'"
      class="cursor"
      @pointerdown.prevent.stop="start($event, side)"
      @keydown="step($event, side)"
    >
      <rect x="-14" width="28" y="37" height="332" fill="transparent" />
      <path d="M-11 36H11L0 50Z" />
      <rect x="-1" y="48" width="2" height="301" />
      <circle cy="350" r="13" stroke="white" />
      <text
        y="356"
        text-anchor="middle"
        font-size="17"
        font-weight="bold"
        fill="rgb(8 34 45)"
      >
        {{ i ? 'B' : 'A' }}
      </text>
    </g>
  </svg>
</template>
<style scoped>
.fringe-screen {
  display: block;
  width: 100%;
  margin: auto;
  touch-action: none;
  cursor: crosshair;
  user-select: none;
}

.cursor {
  cursor: ew-resize;
}

.static {
  pointer-events: none;
}

.cursor:focus-visible circle {
  stroke-width: 4;
}
</style>
