<script setup lang="ts">
import type { Fringe, Reading } from './fringe';

import { computed, ref, useId } from 'vue';

import { beamColour, screenIntensity } from './fringe';

const props = defineProps<{
  bound: number;
  covered: boolean;
  reading: Reading;
  setup: Fringe;
}>();
const emit = defineEmits<{ move: [side: Side, x: number] }>();
type Side = keyof Reading;
const uid = useId();
const paint = (id: string) => 'url(#' + uid + id + ')';
const colour = computed(() => beamColour(props.setup.nm));
const sides = ['left', 'right'] as const;
const board = ref<SVGSVGElement>();
const pos = (x: number) => 360 + (x * 324) / props.bound;
const screenX = computed(
  () => 480 + Math.round((props.setup.distance - 0.5) * 168),
);
const split = computed(() => 7 + props.setup.slit * 15);
const marks = computed(() =>
  Array.from({ length: 4 * props.bound + 1 }, (_, i) => i / 2 - props.bound),
);
const samples = computed(() => {
  const intensity = screenIntensity(props.setup, props.covered);
  const levels = Array.from({ length: 811 }, (_, i) =>
    intensity((i / 405 - 1) * props.bound),
  );
  const curve = levels
    .map((y, i) => [36 + i * 0.8, 469 - 68 * y].join(','))
    .join(' ');
  return { levels, curve };
});
let dragging: undefined | { id: number; offset: number; side: Side };
function coordinate(e: PointerEvent) {
  const matrix = board.value?.getScreenCTM?.();
  if (matrix) {
    const px = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      matrix.inverse(),
    ).x;
    return (props.bound * (px - 360)) / 324;
  }
}
function start(e: PointerEvent, marker?: Side) {
  if (e.button !== 0 || dragging || props.covered) {
    return;
  }
  const x = coordinate(e);
  if (x === undefined) {
    return;
  }
  const side =
    marker ??
    (Math.abs(props.reading.left - x) < Math.abs(props.reading.right - x)
      ? 'left'
      : 'right');
  dragging = {
    id: e.pointerId,
    offset: marker ? props.reading[side] - x : 0,
    side,
  };
  board.value?.setPointerCapture?.(e.pointerId);
  if (!marker) {
    emit('move', side, x);
  }
}
function drag(e: PointerEvent) {
  if (!dragging || dragging.id !== e.pointerId || props.covered) {
    return;
  }
  const x = coordinate(e);
  if (x !== undefined) {
    emit('move', dragging.side, x + dragging.offset);
  }
}
function end(e: PointerEvent) {
  if (dragging?.id === e.pointerId) {
    dragging = undefined;
  }
}
function key(e: KeyboardEvent, side: Side) {
  if (
    props.covered ||
    !['ArrowLeft', 'ArrowRight', 'End', 'Home'].includes(e.key)
  ) {
    return;
  }
  e.preventDefault();
  const step = e.shiftKey ? 0.1 : 0.01;
  let x = props.reading[side] + (e.key === 'ArrowLeft' ? -step : step);
  if (e.key === 'Home') {
    x = -props.bound;
  } else if (e.key === 'End') {
    x = props.bound;
  }
  emit('move', side, x);
}
</script>
<template>
  <svg
    ref="board"
    class="fringe-board"
    viewBox="0 0 720 498"
    role="group"
    aria-label="双缝光路、毫米标尺与相对光强曲线"
    :style="{ '--beam': colour }"
    @pointermove="drag"
    @pointerup="end"
    @pointercancel="end"
    @lostpointercapture="end"
  >
    <defs>
      <linearGradient :id="`${uid}metal`" x2="0" y2="1">
        <stop stop-color="var(--rim)" />
        <stop offset=".2" stop-color="var(--rail)" />
        <stop offset=".52" stop-color="var(--deep)" />
        <stop offset=".7" stop-color="var(--rail)" />
        <stop offset="1" stop-color="var(--night)" />
      </linearGradient>
      <linearGradient :id="`${uid}band`">
        <stop
          v-for="(v, i) in samples.levels"
          :key="i"
          :offset="i / 810"
          stop-color="var(--beam)"
          :stop-opacity="Math.sqrt(v)"
        />
      </linearGradient>
      <linearGradient :id="`${uid}edge`" x2="0" y2="1">
        <stop stop-color="var(--night)" stop-opacity=".85" />
        <stop offset=".5" stop-color="var(--night)" stop-opacity="0" />
        <stop offset="1" stop-color="var(--night)" stop-opacity=".85" />
      </linearGradient>
      <radialGradient :id="`${uid}source`">
        <stop stop-color="var(--ivory)" />
        <stop offset=".23" stop-color="var(--beam)" stop-opacity=".85" />
        <stop offset="1" stop-color="var(--beam)" stop-opacity="0" />
      </radialGradient>
    </defs>
    <rect width="720" height="498" fill="var(--deep)" />
    <g fill="var(--rim)" text-anchor="middle">
      <text x="78" y="28">光源</text>
      <text x="166" y="28">滤光片</text>
      <text x="236" y="28">单缝</text>
      <text x="313" y="28">双缝</text>
      <text :x="screenX" y="28">光屏</text>
    </g>
    <rect x="24" y="89" width="672" height="26" rx="5" :fill="paint('metal')" />
    <rect x="24" y="100" width="672" height="5" fill="var(--night)" />
    <g
      v-for="x in [165, 236, 313, screenX]"
      :key="x"
      :transform="`translate(${x} 102)`"
    >
      <rect
        x="-21"
        y="-18"
        width="42"
        height="36"
        rx="5"
        :fill="paint('metal')"
        stroke="var(--rail)"
      />
      <circle cx="-13" cy="12" r="3" fill="var(--night)" />
      <circle cx="13" cy="12" r="3" fill="var(--night)" />
    </g>
    <rect
      x="30"
      y="74"
      width="83"
      height="56"
      rx="11"
      :fill="paint('metal')"
      stroke="var(--rim)"
    />
    <rect x="111" y="82" width="19" height="40" rx="4" :fill="paint('metal')" />
    <path
      d="M126 94 L165 74 V130 L126 110Z"
      fill="var(--ivory)"
      opacity=".52"
    />
    <rect
      x="159"
      y="59"
      width="12"
      height="86"
      rx="6"
      fill="var(--beam)"
      stroke="var(--rim)"
    />
    <path d="M172 74 L236 98 V106 L172 130Z" fill="var(--beam)" opacity=".64" />
    <path
      d="M230 59V99 M230 105V145 M313 53V151"
      stroke="var(--rim)"
      stroke-width="9"
    />
    <path d="M236 102 L310 62 V142Z" fill="var(--beam)" opacity=".26" />
    <g
      v-for="i in [-1, 1]"
      :key="i"
      :transform="`translate(313 ${102 + i * split})`"
    >
      <rect x="-7" y="-4" width="14" height="8" fill="var(--night)" />
      <template v-if="i === -1 || !covered">
        <path
          :d="`M0 0 L${screenX - 313} ${-48 - i * split} v96 Z`"
          fill="var(--beam)"
          opacity=".21"
        />
        <line
          :x2="screenX - 313"
          :y2="-i * split"
          stroke="var(--beam)"
          stroke-width="2"
        />
        <circle r="14" :fill="paint('source')" />
      </template>
      <rect
        v-else
        x="-9"
        y="-8"
        width="18"
        height="16"
        fill="var(--gold)"
        rx="2"
      />
    </g>
    <g :transform="`translate(${screenX} 102)`">
      <rect x="-4" y="-55" width="12" height="110" fill="var(--rim)" rx="4" />
      <rect
        x="-7"
        y="-48"
        width="6"
        height="96"
        fill="var(--beam)"
        :opacity="covered ? 0.36 : 0.85"
      />
    </g>
    <path
      :d="`M313 163V181 M313 172 H${screenX} m0-9v18`"
      stroke="var(--rim)"
      stroke-width="1.4"
    />
    <rect
      :x="(313 + screenX) / 2 - 45"
      y="160"
      width="90"
      height="23"
      fill="var(--deep)"
    />
    <text
      :x="(313 + screenX) / 2"
      y="178"
      fill="var(--ivory)"
      text-anchor="middle"
    >
      {{ setup.distance.toFixed(1) }} m
    </text>
    <text x="34" y="177" fill="var(--rim)">光路俯视 · 缝距已放大</text>
    <rect
      x="19"
      y="195"
      width="682"
      height="290"
      rx="12"
      fill="var(--night)"
      stroke="var(--rail)"
    />
    <text x="36" y="221" fill="var(--ivory)">光屏 · {{ setup.nm }} nm</text>
    <text x="684" y="221" fill="var(--rim)" text-anchor="end">位置 / mm</text>
    <rect x="36" y="238" width="648" height="102" :fill="paint('band')" />
    <rect x="36" y="238" width="648" height="102" :fill="paint('edge')" />
    <g
      v-for="mark in marks"
      :key="mark"
      :transform="`translate(${pos(mark)} 340)`"
    >
      <path
        :d="Number.isInteger(mark) ? 'M0 0V12' : 'M0 0V6'"
        stroke="var(--rim)"
        stroke-width="1.5"
      />
      <text
        v-if="mark % (bound === 12 ? 2 : 1) === 0"
        y="33"
        fill="var(--rim)"
        text-anchor="middle"
      >
        {{ mark }}
      </text>
    </g>
    <g stroke="var(--rail)" stroke-dasharray="4 5">
      <line
        v-for="y in [401, 435, 469]"
        :key="y"
        x1="36"
        x2="684"
        :y1="y"
        :y2="y"
      />
    </g>
    <text x="36" y="396" fill="var(--rim)">相对光强</text>
    <polyline
      :points="samples.curve"
      fill="none"
      stroke="var(--beam)"
      stroke-width="2.6"
      stroke-linejoin="round"
    />
    <g v-if="!covered" class="measure" @pointerdown.prevent="start">
      <rect x="24" y="225" width="672" height="256" fill="transparent" />
      <g
        v-for="(side, i) in sides"
        :key="side"
        :transform="`translate(${pos(reading[side])} 0)`"
        class="cursor"
        role="slider"
        tabindex="0"
        :aria-label="i ? 'B 测量线' : 'A 测量线'"
        :aria-valuenow="reading[side]"
        :aria-valuetext="`${reading[side].toFixed(2)} mm`"
        :aria-valuemin="i ? reading.left + 0.01 : -bound"
        :aria-valuemax="i ? bound : reading.right - 0.01"
        :fill="i ? 'var(--cyan)' : 'var(--gold)'"
        @pointerdown.stop.prevent="start($event, side)"
        @keydown="key($event, side)"
      >
        <rect x="-26" y="227" width="52" height="253" fill="transparent" />
        <path d="M-10 258H10L0 271Z M-1 268H1V351H-1Z M-1 399H1V470H-1Z" />
        <circle cy="246" r="14" stroke="var(--ivory)" />
        <text
          y="252"
          fill="var(--night)"
          font-weight="700"
          text-anchor="middle"
        >
          {{ i ? 'B' : 'A' }}
        </text>
      </g>
    </g>
  </svg>
</template>
<style scoped>
.fringe-board {
  --deep: rgb(18 43 52);
  --night: rgb(4 13 22);
  --rail: rgb(89 116 133);
  --rim: rgb(208 225 231);
  --cyan: rgb(101 230 255);

  display: block;
  width: 100%;
  font-size: 18px;
  user-select: none;
}

.measure {
  touch-action: none;
  cursor: crosshair;
}

.cursor {
  touch-action: none;
  cursor: ew-resize;
}

.cursor:focus-visible circle {
  stroke-width: 4;
}
</style>
