<script setup lang="ts">
import type { CartPart, Carts } from './carts';

import { computed, ref, useId } from 'vue';

import { shown } from '../course/topic';
import { cartModel, contactA, flagWidth, gapForPosition, gates } from './carts';

const props = defineProps<{ running: boolean; setup: Carts; time: number }>();
const emit = defineEmits<{ gap: [value: number] }>();
const id = useId();
const board = ref<SVGSVGElement>();
const model = computed(() => cartModel(props.setup));
const now = computed(() => model.value.at(props.time));
const left = 42;
const scale = 170;
const x = (position: number) => left + position * scale;
const paint = (suffix: string) => 'url(#' + id + suffix + ')';
const has = (p: CartPart) => props.setup.parts.includes(p);
const carts = computed(() => [
  {
    name: '甲',
    position: now.value.xa,
    mass: props.setup.a,
    velocity: now.value.va,
    side: 1,
    color: 'sea',
    distance: now.value.xa - contactA + props.setup.gap,
  },
  {
    name: '乙',
    position: now.value.xb,
    mass: props.setup.b,
    velocity: now.value.vb,
    side: -1,
    color: 'amber',
    distance: now.value.xb - 2.5,
  },
]);
function blocked(p: number) {
  return (
    has('遮光片') &&
    has('小车') &&
    carts.value.some((row) => Math.abs(row.position - p) <= flagWidth / 2)
  );
}
let handle: undefined | { offset: number; pointer: number };
function point(e: PointerEvent) {
  const matrix = board.value?.getScreenCTM();
  if (matrix) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      matrix.inverse(),
    );
    return (p.x - left) / scale;
  }
}
function start(e: PointerEvent, side: number) {
  if (side !== 1 || props.running || handle || e.button !== 0) {
    return;
  }
  const position = point(e);
  if (position !== undefined) {
    board.value?.setPointerCapture(e.pointerId);
    handle = { pointer: e.pointerId, offset: position - now.value.xa };
  }
}
function move(e: PointerEvent) {
  if (props.running || handle?.pointer !== e.pointerId) {
    return;
  }
  const p = point(e);
  if (p !== undefined) {
    emit('gap', gapForPosition(p - handle.offset));
  }
}
function stop(e: PointerEvent) {
  if (e.pointerId === handle?.pointer) {
    handle = undefined;
  }
}
</script>
<template>
  <svg
    ref="board"
    class="carts-board"
    viewBox="0 0 900 376"
    role="img"
    aria-label="向右为正，甲车从左侧出发，乙车初始静止。拖动甲车调整起点。"
    @pointermove="move"
    @pointerup="stop"
    @pointercancel="stop"
    @lostpointercapture="stop"
  >
    <defs>
      <linearGradient :id="`${id}window`" x2="0" y2="1">
        <stop stop-color="rgb(210 226 229)" />
        <stop offset=".72" stop-color="rgb(246 248 235)" />
        <stop offset="1" stop-color="rgb(174 191 190)" />
      </linearGradient>
      <linearGradient :id="`${id}alloy`" x2="0" y2="1">
        <stop stop-color="white" />
        <stop offset=".18" stop-color="rgb(186 207 214)" />
        <stop offset=".5" stop-color="rgb(110 136 147)" />
        <stop offset=".74" stop-color="rgb(226 234 235)" />
        <stop offset="1" stop-color="rgb(55 85 93)" />
      </linearGradient>
      <linearGradient :id="`${id}sea`" x2="0" y2="1">
        <stop stop-color="rgb(90 210 207)" />
        <stop offset=".5" stop-color="rgb(6 116 126)" />
        <stop offset="1" stop-color="rgb(7 76 94)" />
      </linearGradient>
      <linearGradient :id="`${id}amber`" x2="0" y2="1">
        <stop stop-color="rgb(255 195 92)" />
        <stop offset=".48" stop-color="rgb(207 94 29)" />
        <stop offset="1" stop-color="rgb(144 53 21)" />
      </linearGradient>
      <radialGradient :id="`${id}rubber`">
        <stop stop-color="rgb(15 43 49)" />
        <stop offset=".6" stop-color="rgb(87 108 114)" />
        <stop offset="1" stop-color="rgb(18 32 42)" />
      </radialGradient>
      <pattern
        :id="`${id}grid`"
        patternUnits="userSpaceOnUse"
        width="34"
        height="34"
      >
        <path d="M34 0H0V34" stroke="var(--muted)" opacity=".16" fill="none" />
      </pattern>
    </defs>
    <rect width="900" height="376" :fill="paint('window')" />
    <rect width="900" height="307" :fill="paint('grid')" />
    <rect y="308" width="900" height="68" fill="rgb(161 125 87)" />
    <path d="M0 311H900V359H0Z" fill="rgb(217 177 130)" />
    <path
      d="M0 325L900 313M0 353L900 327M60 364L900 351"
      stroke="var(--ink)"
      opacity=".15"
    />
    <ellipse
      cx="450"
      cy="340"
      rx="426"
      ry="18"
      fill="var(--ink)"
      opacity=".15"
    />
    <g v-if="has('导轨')">
      <g v-for="n in [80, 820]" :key="n" :transform="`translate(${n} 308)`">
        <rect
          x="-10"
          y="4"
          width="20"
          height="24"
          rx="3"
          :fill="paint('alloy')"
        />
        <rect x="-28" y="21" width="56" height="11" rx="4" fill="var(--ink)" />
      </g>
      <rect
        x="32"
        y="271"
        width="836"
        height="45"
        rx="4"
        :fill="paint('alloy')"
        stroke="var(--ink)"
      />
      <path
        d="M33 275H867M33 310H867"
        fill="none"
        stroke="var(--ink)"
        stroke-width="3"
      />
      <rect x="41" y="279" width="818" height="25" fill="rgb(255 240 201)" />
      <g
        v-for="n in 49"
        :key="n"
        :transform="`translate(${x((n - 1) / 10)} 279)`"
      >
        <path
          :d="(n - 1) % 5 ? 'M0 0v5' : 'M0 0v9'"
          stroke="var(--ink)"
          stroke-width="1.6"
        />
        <text v-if="(n - 1) % 5 === 0" y="23" class="mark">
          {{ (n - 1) / 10 }}
        </text>
      </g>
      <text x="840" y="301" class="mark">m</text>
      <rect
        v-for="n in [31, 858]"
        :key="n"
        :x="n"
        y="237"
        width="11"
        height="35"
        rx="2"
        fill="var(--ink)"
      />
    </g>
    <g v-if="has('光电门')">
      <g v-for="(p, i) in gates" :key="p" :transform="`translate(${x(p)} 0)`">
        <rect
          x="-8"
          y="142"
          width="16"
          height="130"
          :fill="paint('alloy')"
          stroke="var(--muted)"
        />
        <path d="M-12 268H12" stroke="var(--ink)" stroke-width="5" />
        <rect x="-20" y="136" width="40" height="32" rx="4" fill="var(--ink)" />
        <text y="159" class="white">{{ i === 0 ? 'A' : 'B' }}</text>
        <circle
          cy="176"
          r="6"
          :fill="blocked(p) ? 'var(--gold)' : 'rgb(191 46 39)'"
        />
        <path
          v-if="!blocked(p)"
          d="M0 179v34"
          stroke="rgb(196 50 37)"
          stroke-width="3"
          stroke-dasharray="4 2"
        />
      </g>
    </g>
    <g v-if="has('数字计时器')">
      <g
        v-for="(value, i) in [now.aMs, now.bMs]"
        :key="i"
        :transform="`translate(${i ? 745 : 155} 59)`"
      >
        <rect
          x="-116"
          y="-42"
          width="232"
          height="87"
          rx="12"
          fill="var(--ink)"
        />
        <rect
          x="-106"
          y="-8"
          width="212"
          height="42"
          rx="5"
          fill="rgb(7 33 34)"
        />
        <text y="-17" class="white">
          门 {{ i === 0 ? 'A' : 'B' }} · 首次遮光
        </text>
        <text y="23" class="digits">
          {{ value === undefined ? '— — —' : value.toFixed(2) }} ms
        </text>
      </g>
    </g>
    <text x="450" y="41" class="phase">
      {{ now.post ? '碰后' : '等待碰撞' }}
    </text>
    <text x="450" y="78" class="elapsed">{{ now.time.toFixed(3) }} s</text>
    <g v-if="has('小车')">
      <g
        v-for="car in carts"
        :key="car.name"
        :transform="`translate(${x(car.position)} 0)`"
        :class="{ drag: car.side === 1 && !running }"
        @pointerdown="start($event, car.side)"
      >
        <ellipse cy="269" rx="46" ry="6" opacity=".17" />
        <rect
          x="-41"
          y="217"
          width="82"
          height="35"
          rx="6"
          :fill="paint(car.color)"
          stroke="var(--ink)"
        />
        <rect
          x="-38"
          y="213"
          width="76"
          height="6"
          rx="2"
          :fill="paint('alloy')"
        />
        <path
          d="M-39 246H39"
          stroke="var(--ink)"
          opacity=".5"
          stroke-width="3"
        />
        <rect
          v-for="n in Math.round(car.mass * 2 - 1)"
          :key="n"
          x="-26"
          :y="213 - 5 * n"
          width="52"
          height="5"
          rx="1"
          :fill="paint('alloy')"
          stroke="var(--muted)"
          stroke-width=".5"
        />
        <rect
          v-if="has('遮光片')"
          :x="(-flagWidth * scale) / 2"
          y="168"
          :width="flagWidth * scale"
          :height="45 - Math.round(car.mass * 2 - 1) * 5"
          fill="var(--ink)"
        />
        <text y="240" class="white">{{ car.name }}</text>
        <g
          v-for="side in [-1, 1]"
          :key="side"
          :transform="`translate(${side * 24} 257) rotate(${(((car.distance * scale) / 14) * 180) / Math.PI})`"
        >
          <circle r="14" :fill="paint('rubber')" />
          <circle r="10" :fill="paint('alloy')" />
          <path d="M-9 0H9M0 -9V9" stroke="var(--ink)" stroke-width="2" />
          <circle r="4" :fill="paint(car.color)" stroke="white" />
        </g>
        <g :transform="`scale(${car.side},1)`">
          <template v-if="has('碰撞头')">
            <path
              d="M41 235h1l1 -6 2 12 2 -12 1 6h2"
              stroke="var(--ink)"
              stroke-width="2"
              fill="none"
            />
            <rect
              x="48"
              y="222"
              width="3"
              height="26"
              rx="1"
              fill="var(--ink)"
            />
          </template>
          <rect
            v-else-if="has('粘扣')"
            x="41"
            y="222"
            width="10"
            height="26"
            rx="2"
            fill="var(--ink)"
            stroke="var(--gold)"
            stroke-width="1"
            stroke-dasharray="3"
          />
        </g>
        <rect
          v-if="has('电子秤')"
          x="-47"
          y="111"
          width="94"
          height="29"
          rx="6"
          fill="var(--ivory)"
          stroke="var(--line)"
        />
        <text v-if="has('电子秤')" y="132" class="weigh">
          {{ shown(car.mass, 'kg') }}
        </text>
        <g
          v-if="Math.abs(car.velocity) > 0.0001"
          :transform="`translate(0 157) scale(${Math.sign(car.velocity)} 1)`"
        >
          <path
            :d="`M0 0H${Math.abs(car.velocity) * 3.5}`"
            stroke="var(--ink)"
            stroke-width="3"
          />
          <path
            d="M-6 -4L1 0L-6 4Z"
            :transform="`translate(${Math.abs(car.velocity) * 3.5} 0)`"
            fill="var(--ink)"
          />
        </g>
        <rect x="-46" y="165" width="92" height="104" fill="transparent" />
      </g>
    </g>
  </svg>
</template>
<style scoped>
.carts-board {
  display: block;
  width: 100%;
  user-select: none;
}

.drag {
  touch-action: none;
  cursor: grab;
}

.drag:active {
  cursor: grabbing;
}

text {
  font:
    600 18px system-ui,
    sans-serif;
  font-variant-numeric: tabular-nums;
  text-anchor: middle;
  fill: var(--ink);
}

.white {
  fill: var(--ivory);
}

.digits {
  font-size: 27px;
  fill: rgb(159 239 199);
}

.elapsed {
  font-size: 28px;
}

.phase {
  font-size: 22px;
  fill: var(--accent);
}

.mark {
  font-size: 14px;
}

.weigh {
  font-size: 17px;
}
</style>
