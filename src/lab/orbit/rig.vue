<script setup lang="ts">
import type { Aim, Edge, Setup } from './model';

import { computed, ref, useId } from 'vue';

import {
  fieldText,
  flight,
  halfWidth,
  horizontal,
  position,
  sample,
} from './model';

const props = defineProps<{
  aim: Aim | null;
  arrows: boolean;
  measure: boolean;
  overlay?: Setup;
  readonly?: boolean;
  s: Setup;
  time: null | number;
}>();
const emit = defineEmits<{ aim: [Aim]; height: [number] }>();
const svg = ref<SVGSVGElement>();
const uid = useId();
const paint = (name: string) => 'url(#' + uid + '-' + name + ')';
const scale = 13;
const x = (value: number) => 446 + scale * value;
const y = (value: number) => 364 - scale * value;
const ceiling = computed(() => y(props.s.height));
const boundary = computed(() => 'M134 364V' + ceiling.value + 'H758V364Z');
const marker = computed(() =>
  props.aim ? position(props.s, props.aim) : null,
);
const tracks = computed(() => {
  const time = props.time;
  if (time === null) {
    return [];
  }
  const specimens = props.overlay ? [props.s, props.overlay] : [props.s];
  return specimens.map((s, i) => {
    const f = flight(s);
    const p = sample(s, time);
    const r = f.radius === null ? 0 : f.radius * scale;
    const end = x(p.x) + ' ' + y(p.y);
    const path = r
      ? 'M446 364 A' + r + ' ' + r + ' 0 0 ' + (s.outward ? 1 : 0) + ' ' + end
      : 'M446 364 L' + end;
    const color = i ? 'rgb(239 163 255)' : 'rgb(108 255 191)';
    return { f, p, path, color, center: x(f.sign * (f.radius ?? 0)) };
  });
});
const ticks = Array.from({ length: 13 }, (_, i) => i * 4 - 24);
const vertical = computed(() =>
  Array.from({ length: Math.floor(props.s.height / 4) }, (_, i) => (i + 1) * 4),
);
type Handle = 'aim' | 'wall';
let drag: undefined | { edge: Edge; id: number; offset: number };
function nearest(px: number, py: number): Edge {
  const distances: { d: number; edge: Edge }[] = [
    { edge: 'top', d: Math.abs(py - ceiling.value) },
    { edge: 'base', d: Math.abs(py - 364) },
    { edge: 'left', d: Math.abs(px - 134) },
    { edge: 'right', d: Math.abs(px - 758) },
  ];
  return distances.sort((a, b) => a.d - b.d)[0]?.edge ?? 'base';
}
function setHeight(h: number) {
  const n = Math.max(10, Math.min(22, Math.round(h)));
  if (n !== props.s.height) {
    emit('height', n);
  }
}
function pointer(e: PointerEvent, mode: Handle) {
  const m = svg.value?.getScreenCTM();
  const target = e.currentTarget as SVGGElement;
  if (!m || props.readonly || !e.isPrimary) {
    return;
  }
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  if (e.type === 'pointerdown') {
    if (e.button !== 0) {
      return;
    }
    target.focus({ preventScroll: true });
    target.setPointerCapture(e.pointerId);
    drag = {
      id: e.pointerId,
      offset: pt.y - ceiling.value,
      edge: nearest(pt.x, pt.y),
    };
  }
  if (
    !drag ||
    drag.id !== e.pointerId ||
    !target.hasPointerCapture(e.pointerId)
  ) {
    return;
  }
  if (mode === 'wall') {
    setHeight((364 - pt.y + drag.offset) / scale);
  } else {
    const edge = drag.edge;
    const value = horizontal(edge)
      ? (pt.x - 446) / scale
      : (364 - pt.y) / scale;
    const at = horizontal(edge)
      ? Math.max(-halfWidth, Math.min(halfWidth, value))
      : Math.max(0, Math.min(props.s.height, value));
    emit('aim', { edge, at: Math.round(at * 10) / 10 });
  }
}
function key(e: KeyboardEvent) {
  if (props.readonly || e.altKey || e.ctrlKey || e.metaKey) {
    return;
  }
  const h = props.s.height;
  const keys: Record<string, number> = {
    Home: 10,
    End: 22,
    ArrowUp: h + 1,
    ArrowDown: h - 1,
    ArrowLeft: h - 1,
    ArrowRight: h + 1,
  };
  const n = keys[e.key];
  if (n !== undefined && Number.isFinite(n)) {
    e.preventDefault();
    e.stopPropagation();
    setHeight(n);
  }
}
</script>
<template>
  <svg
    ref="svg"
    class="orbit-rig"
    viewBox="0 0 892 470"
    role="group"
    aria-label="质子磁偏转探测器"
  >
    <defs>
      <linearGradient :id="`${uid}-case`" x2="0" y2="1">
        <stop stop-color="rgb(24 65 83)" />
        <stop offset="1" stop-color="rgb(8 29 48)" />
      </linearGradient>
      <radialGradient :id="`${uid}-chamber`" cx=".5" cy=".82" r=".96">
        <stop stop-color="rgb(21 78 86)" />
        <stop offset="1" stop-color="rgb(6 32 50)" />
      </radialGradient>
      <pattern
        :id="`${uid}-grid`"
        x="134"
        y="364"
        width="52"
        height="52"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M52 0H0V52"
          fill="none"
          stroke="rgb(118 182 193)"
          opacity=".42"
          stroke-width="1.6"
        />
        <path
          d="M26 0V52M0 26H52"
          fill="none"
          stroke="rgb(82 140 168)"
          opacity=".16"
        />
        <g
          v-if="s.powered && !overlay"
          stroke="rgb(138 215 238)"
          stroke-width="1.8"
          fill="none"
          opacity=".76"
        >
          <g v-if="s.outward" class="outward">
            <circle cx="26" cy="26" r="8" />
            <circle cx="26" cy="26" r="2" fill="rgb(163 218 241)" />
          </g>
          <path v-else class="inward" d="M20 20L32 32M32 20L20 32" />
        </g>
      </pattern>
      <radialGradient :id="`${uid}-light`">
        <stop stop-color="white" />
        <stop offset=".25" stop-color="rgb(135 255 201)" stop-opacity=".8" />
        <stop offset="1" stop-color="rgb(43 249 190)" stop-opacity="0" />
      </radialGradient>
      <clipPath :id="`${uid}-clip`"><path :d="boundary" /></clipPath>
    </defs>
    <rect width="892" height="470" rx="23" :fill="paint('case')" />
    <text x="24" y="40" text-anchor="start" class="label">
      {{ overlay ? '两组轨迹 · 同一时刻' : fieldText(s) }}
    </text>
    <text x="868" y="40" text-anchor="end" class="label">
      质子 p⁺ · 坐标单位 cm
    </text>
    <path
      :d="boundary"
      :fill="paint('chamber')"
      stroke="rgb(6 21 34)"
      stroke-width="18"
      stroke-linejoin="round"
    />
    <path
      :d="boundary"
      :fill="paint('grid')"
      stroke="rgb(101 157 179)"
      stroke-width="8"
      stroke-linejoin="round"
    />
    <path
      :d="boundary"
      fill="none"
      stroke="rgb(206 232 235)"
      stroke-width="1.5"
    />
    <path
      :d="`M446 364V${ceiling}`"
      stroke="rgb(214 239 244)"
      opacity=".66"
      stroke-dasharray="6 7"
      stroke-width="1.6"
    />
    <g v-for="n in ticks" :key="n" :transform="`translate(${x(n)} 364)`">
      <path d="M0 3V14" stroke="var(--ice)" stroke-width="2.3" />
      <text y="38" class="tick">{{ n }}</text>
    </g>
    <g v-for="n in vertical" :key="n">
      <path
        :d="`M118 ${y(n)}h13 M761 ${y(n)}h13`"
        stroke="var(--ice)"
        stroke-width="2"
      />
      <text x="98" :y="y(n) + 7" class="tick">{{ n }}</text>
      <text x="794" :y="y(n) + 7" class="tick">{{ n }}</text>
    </g>
    <text x="45" :y="(ceiling + 364) / 2" class="tick">左壁</text>
    <text x="846" :y="(ceiling + 364) / 2" class="tick">右壁</text>
    <text x="800" y="401" class="tick">x →</text>
    <text x="62" :y="ceiling - 14" class="tick">y ↑</text>
    <path
      d="M404 459V418H488V459"
      stroke="rgb(156 212 221)"
      stroke-width="2"
      fill="rgb(26 84 103)"
    />
    <path
      d="M446 428V408M439 416L446 408L453 416"
      fill="none"
      stroke="white"
      stroke-width="3"
    />
    <text x="446" y="452">入口</text>
    <text x="236" y="446" class="tick">
      {{ overlay ? '绿线 · 第一条' : '下沿探测板' }}
    </text>
    <text v-if="overlay" x="670" y="446" fill="rgb(239 163 255)">
      紫线 · 第二条
    </text>
    <text v-else x="670" y="446" class="aim">
      {{ readonly ? '橙环 · 原预测' : '点击四边标出撞点' }}
    </text>
    <g v-for="({ p, f, color, path, center }, i) in tracks" :key="i">
      <g
        v-if="measure && f.radius !== null"
        class="radius"
        :clip-path="paint('clip')"
      >
        <path
          class="chord"
          :d="`M446 364L${x(p.x)} ${y(p.y)}`"
          stroke="rgb(132 208 255)"
          stroke-width="3.4"
          fill="none"
        />
        <path
          :d="`M446 363H${center}L${x(p.x)} ${y(p.y)}`"
          fill="none"
          stroke="rgb(255 230 141)"
          stroke-dasharray="9 6"
          stroke-width="3"
        />
        <circle :cx="center" cy="364" r="7" fill="rgb(255 230 141)" />
        <g v-if="Math.abs(f.radius) <= halfWidth">
          <text :x="center" y="345" class="aim">C</text>
        </g>
      </g>
      <g v-if="p.t > 0" :stroke="color" fill="none" stroke-linecap="round">
        <path :d="path" stroke-width="14" opacity=".14" />
        <path :d="path" stroke-width="7" opacity=".32" />
        <path
          class="orbit-line"
          :d="path"
          stroke-width="3.6"
          :stroke-dasharray="i ? '8 6' : undefined"
        />
      </g>
      <g :transform="`translate(${x(p.x)} ${y(p.y)})`">
        <circle v-if="!i" :fill="paint('light')" :r="p.done ? 28 : 19" />
        <circle
          v-if="p.done"
          class="hit"
          :stroke="color"
          stroke-width="2"
          r="11"
          fill="none"
        />
        <circle r="6" fill="white" :stroke="color" stroke-width="2" />
        <g v-if="arrows && !p.done" class="vectors">
          <path
            d="M0 0H44L35 -5M44 0L35 5"
            :transform="`rotate(${(Math.atan2(-p.vy, p.vx) * 180) / Math.PI})`"
            stroke="rgb(254 202 72)"
            stroke-width="3.8"
            fill="none"
          />
          <path
            v-if="f.radius !== null"
            d="M0 0H40L31 -5M40 0L31 5"
            :transform="`rotate(${(Math.atan2(-p.fy, p.fx) * 180) / Math.PI})`"
            stroke="rgb(255 122 130)"
            stroke-width="3.8"
            fill="none"
          />
        </g>
      </g>
    </g>
    <g v-if="arrows && !overlay" class="legend">
      <text x="280" y="36" class="aim">黄箭头 v</text>
      <text v-if="s.powered" x="592" y="36" fill="rgb(255 158 165)">
        红箭头 F
      </text>
    </g>
    <g
      :role="readonly ? undefined : 'slider'"
      :tabindex="readonly ? undefined : 0"
      aria-label="拖动上沿探测板"
      aria-valuemin="10"
      aria-valuemax="22"
      :aria-valuenow="s.height"
      aria-orientation="vertical"
      :transform="`translate(446 ${ceiling})`"
      @pointerdown.prevent="pointer($event, 'wall')"
      @pointermove="pointer($event, 'wall')"
      @pointerup="pointer($event, 'wall')"
      @pointercancel="drag = undefined"
      @lostpointercapture="drag = undefined"
      @keydown="key"
    >
      <rect
        class="handle"
        x="-104"
        y="-48"
        width="208"
        height="36"
        rx="9"
        fill="rgb(31 86 103)"
        stroke="rgb(149 220 238)"
        stroke-width="1.8"
      />
      <path
        v-if="!readonly"
        d="M-91 -33l6 -6 6 6m-12 6 6 6 6 -6M79 -33l6 -6 6 6m-12 6 6 6 6 -6"
        stroke="var(--gold)"
        stroke-width="2.5"
        fill="none"
      />
      <text y="-23">上沿 {{ s.height }} cm</text>
    </g>
    <g
      :class="{ editable: !readonly }"
      @pointerdown.prevent="pointer($event, 'aim')"
      @pointermove="pointer($event, 'aim')"
      @pointerup="pointer($event, 'aim')"
      @pointercancel="drag = undefined"
      @lostpointercapture="drag = undefined"
    >
      <path :d="boundary" fill="none" stroke="transparent" stroke-width="25" />
      <g
        v-if="marker && !overlay"
        :transform="`translate(${x(marker.x)} ${y(marker.y)})`"
      >
        <circle
          class="target"
          r="15.5"
          stroke="var(--gold)"
          stroke-width="3.6"
          fill="transparent"
        />
        <path
          d="M-23 0H-9M9 0H23M0 -23V-9M0 9V23"
          stroke="var(--gold)"
          stroke-width="2.6"
        />
      </g>
    </g>
  </svg>
</template>
<style scoped>
.orbit-rig {
  --ice: rgb(186 220 239);

  display: block;
  width: 100%;
  height: auto;
  font-size: 22px;
  font-weight: 600;
  user-select: none;
  text-anchor: middle;
  fill: white;
}

.label,
.tick {
  font-size: 20px;
  fill: var(--ice);
}

.aim {
  font-size: 20px;
  fill: var(--gold);
}

.editable {
  touch-action: none;
  cursor: crosshair;
}

g[role='slider'] {
  touch-action: none;
  cursor: ns-resize;
}

g[role]:focus {
  outline: none;
}

g[role]:is(:hover, :focus-visible) .handle {
  stroke: var(--gold);
  stroke-width: 3px;
}
</style>
