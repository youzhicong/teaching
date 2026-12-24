<script setup lang="ts">
import { computed, ref, useId } from 'vue';

import { signed } from '../impact/model';

const props = defineProps<{
  closed: boolean;
  current: number;
  end: number;
  fullScale: number;
  locked: boolean;
  polarity: number;
  position: number;
  start: number;
  turns: number;
}>();
const emit = defineEmits<{ end: [number]; start: [number]; toggle: [] }>();
type Handle = 'end' | 'start';
const handles = ['start', 'end'] as const;
const id = useId();
const plot = ref<SVGSVGElement>();
const drag = ref<{
  at: number;
  key: Handle;
  magnet: boolean;
  offset: number;
  pointer: number;
}>();
const x = (value: number) => 320 + value * 2.2;
const magnet = computed(() =>
  drag.value?.magnet && !props.locked ? drag.value.at : props.position,
);
// 示意绕线的疏密随匝数变化，标牌仍显示实验所用的实际匝数。
const windingCount = computed(() =>
  Math.min(17, 6 + Math.round(props.turns / 18)),
);
const pitch = computed(() => 156 / (windingCount.value - 0.5));
const poles = computed(() => (props.polarity > 0 ? ['S', 'N'] : ['N', 'S']));
const needle = computed(
  () => 52 * Math.min(1, Math.max(-1, props.current / props.fullScale)),
);
const marks = Array.from({ length: 41 }, (_, i) => i * 5 - 100);
const snap = (v: number) =>
  Math.max(-100, Math.min(100, Math.round(v / 5) * 5));
function read(e: PointerEvent) {
  const matrix = plot.value?.getScreenCTM();
  if (!matrix) {
    return;
  }
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    matrix.inverse(),
  );
  return (pt.x - 320) / 2.2;
}
function update(key: Handle, value: number) {
  const next = snap(value);
  if (props.locked || next === props[key]) {
    return;
  }
  if (key === 'start') {
    emit('start', next);
  } else {
    emit('end', next);
  }
}
function begin(e: PointerEvent, key: Handle, bar = false) {
  if (props.locked || e.button !== 0 || drag.value) {
    return;
  }
  const point = read(e);
  if (point === undefined) {
    return;
  }
  const at = bar ? props.position : props[key];
  drag.value = {
    pointer: e.pointerId,
    key,
    at,
    magnet: bar,
    offset: at - point,
  };
  plot.value?.setPointerCapture(e.pointerId);
}
function move(e: PointerEvent) {
  const state = drag.value;
  if (!state || props.locked || e.pointerId !== state.pointer) {
    return;
  }
  const point = read(e);
  if (point === undefined) {
    return;
  }
  state.at = snap(point + state.offset);
  update(state.key, state.at);
}
function finish(e: PointerEvent) {
  if (drag.value?.pointer === e.pointerId) {
    drag.value = undefined;
  }
}
function step(e: KeyboardEvent, key: Handle) {
  if (props.locked) {
    return;
  }
  const value = props[key];
  const targets: Record<string, number> = {
    ArrowLeft: value - 5,
    ArrowRight: value + 5,
    ArrowUp: value + 5,
    ArrowDown: value - 5,
    Home: -100,
    End: 100,
  };
  const target = targets[e.key];
  if (target !== undefined) {
    e.preventDefault();
    update(key, target);
  }
}
function toggle() {
  if (!props.locked) {
    emit('toggle');
  }
}
</script>
<template>
  <svg
    ref="plot"
    class="induction-apparatus"
    :class="{ locked }"
    viewBox="0 0 900 315"
    role="group"
    aria-label="条形磁铁、螺线管和双向电流表"
    @pointermove="move"
    @pointerup="finish"
    @pointercancel="finish"
    @lostpointercapture="finish"
  >
    <defs>
      <linearGradient :id="`${id}-wire`" x2="0" y2="1">
        <stop stop-color="var(--copper-dark)" />
        <stop offset=".18" stop-color="var(--copper)" />
        <stop offset=".3" stop-color="var(--glint)" />
        <stop offset=".49" stop-color="var(--copper)" />
        <stop offset=".8" stop-color="var(--copper-shadow)" />
        <stop offset="1" stop-color="var(--copper)" />
      </linearGradient>
      <linearGradient :id="`${id}-shine`" x2="0" y2="1">
        <stop stop-color="white" stop-opacity=".22" />
        <stop offset=".45" stop-color="white" stop-opacity="0" />
        <stop offset="1" stop-color="black" stop-opacity=".26" />
      </linearGradient>
      <linearGradient :id="`${id}-case`" x2="1" y2="1">
        <stop stop-color="var(--frame)" />
        <stop offset=".72" stop-color="var(--ink)" />
      </linearGradient>
    </defs>
    <rect
      x="1"
      y="1"
      width="898"
      height="313"
      rx="18"
      fill="var(--surface)"
      stroke="var(--line)"
    />
    <g fill="none" stroke-linecap="round">
      <path
        d="M242 74C135 71 138 20 215 20H536Q610 20 639 57"
        stroke="var(--ink)"
        stroke-width="7"
      />
      <path
        d="M242 72C135 69 138 18 215 18H536Q610 18 639 55"
        stroke="white"
        stroke-opacity=".3"
        stroke-width="2"
      />
      <path
        d="M398 180Q416 180 431 188H460M524 188H639"
        stroke="var(--north)"
        stroke-width="7"
      />
      <path
        d="M398 178Q416 178 431 186H460M524 186H639"
        stroke="white"
        stroke-opacity=".35"
        stroke-width="2"
      />
      <path d="M26 126H612" stroke="var(--muted)" stroke-dasharray="6 6" />
    </g>
    <g font-size="19" fill="var(--ink)">
      <text x="88" y="45">磁通正向</text>
      <path
        d="M37 60H135L124 52M135 60L124 68"
        stroke="var(--accent)"
        stroke-width="3"
        fill="none"
      />
      <text x="320" y="55" font-weight="bold">线圈 {{ turns }} 匝</text>
      <text x="515" y="55">相对位置 {{ Math.round(magnet) }}</text>
    </g>
    <!-- 前后两层绕线分别绘制，磁铁从中间穿过。 -->
    <rect x="230" y="172" width="178" height="23" rx="5" fill="var(--frame)" />
    <rect x="216" y="189" width="205" height="12" rx="5" fill="var(--ink)" />
    <rect x="225" y="191" width="185" height="3" fill="white" opacity=".3" />
    <rect
      x="242"
      y="74"
      width="156"
      height="106"
      fill="var(--frame)"
      opacity=".14"
    />
    <ellipse
      v-for="cx in [242, 398]"
      :key="cx"
      :cx="cx"
      cy="127"
      rx="17"
      ry="56"
      stroke="var(--frame)"
      stroke-width="4"
      fill="var(--surface)"
      fill-opacity=".7"
    />
    <path
      v-for="n in windingCount - 1"
      :key="n"
      :transform="`translate(${242 + (n - 0.5) * pitch} 180)`"
      :d="`M0 0 C20 0 20 -106 ${pitch / 2} -106`"
      fill="none"
      stroke="var(--copper-dark)"
      stroke-width="8"
    />
    <g
      class="movable"
      data-magnet="bar"
      :transform="`translate(${x(magnet)} 102)`"
      @pointerdown.prevent="begin($event, 'end', true)"
    >
      <title>拖动磁铁设置终点</title>
      <rect
        x="-73"
        y="4"
        width="146"
        height="45"
        rx="4"
        fill="var(--ink)"
        opacity=".16"
      />
      <g
        v-for="(pole, i) in poles"
        :key="pole"
        :transform="`translate(${(i - 1) * 73} 0)`"
        :fill="pole === 'N' ? 'var(--north)' : 'var(--south)'"
      >
        <path d="M0 4L8 -4H81L73 4Z" />
        <path d="M0 4L8 -4H81L73 4Z" fill="white" opacity=".35" />
        <path v-if="i" d="M73 4L81 -4V37L73 45Z" />
        <path v-if="i" d="M73 4L81 -4V37L73 45Z" fill="black" opacity=".35" />
        <rect y="4" width="73" height="41" />
      </g>
      <rect x="-73" y="4" width="146" height="41" :fill="`url(#${id}-shine)`" />
      <path d="M-72 5H72" stroke="white" stroke-opacity=".6" stroke-width="2" />
      <path d="M0 5V45" stroke="white" stroke-opacity=".62" />
    </g>
    <g
      v-for="n in windingCount"
      :key="`front${n}`"
      :transform="`translate(${242 + (n - 1) * pitch} 74)`"
      fill="none"
      stroke-linecap="round"
      pointer-events="none"
    >
      <path
        :d="`M0 0 C-19 0 -19 106 ${pitch / 2} 106`"
        stroke="var(--copper-dark)"
        stroke-width="9"
      />
      <path
        :d="`M0 0 C-19 0 -19 106 ${pitch / 2} 106`"
        :stroke="`url(#${id}-wire)`"
        stroke-width="6.5"
      />
    </g>
    <!-- 极性标识始终浮在线圈前，便于投影辨认。 -->
    <g pointer-events="none" :transform="`translate(${x(magnet)} 126)`">
      <g
        v-for="(pole, i) in poles"
        :key="pole"
        :transform="`translate(${i * 100 - 50} 0)`"
      >
        <circle
          r="16"
          :fill="pole === 'N' ? 'var(--north)' : 'var(--south)'"
          stroke="white"
          stroke-opacity=".58"
        />
        <text y="8" fill="white" font-size="22" font-weight="bold">
          {{ pole }}
        </text>
      </g>
    </g>
    <g
      data-switch="circuit"
      class="switch"
      role="switch"
      :aria-checked="closed"
      aria-label="电路开关"
      :aria-disabled="locked"
      :tabindex="locked ? -1 : 0"
      @click="toggle"
      @keydown.space.prevent="toggle"
      @keydown.enter.prevent="toggle"
    >
      <title>{{ closed ? '点击断开电路' : '点击闭合电路' }}</title>
      <rect
        x="442"
        y="153"
        width="163"
        height="55"
        rx="11"
        fill="transparent"
      />
      <rect x="446" y="176" width="92" height="26" rx="6" fill="var(--frame)" />
      <g
        stroke-linecap="round"
        :transform="closed ? '' : 'rotate(-26 460 188)'"
      >
        <path d="M460 188H524" stroke="var(--copper-dark)" stroke-width="10" />
        <path d="M460 186H524" stroke="var(--glint)" stroke-width="4" />
      </g>
      <circle
        v-for="cx in [460, 524]"
        :key="cx"
        :cx="cx"
        cy="188"
        r="7"
        fill="var(--glint)"
        stroke="var(--copper-shadow)"
        stroke-width="3"
      />
      <text
        x="573"
        y="178"
        font-size="18"
        font-weight="bold"
        :fill="closed ? 'var(--accent)' : 'var(--north)'"
      >
        {{ closed ? '闭合' : '断开' }}
      </text>
    </g>
    <g font-size="17" fill="var(--muted)">
      <line x1="100" x2="540" y1="261" y2="261" stroke="var(--muted)" />
      <g v-for="v in marks" :key="v" :transform="`translate(${x(v)} 261)`">
        <line
          v-if="v % 50 !== 0"
          :y1="v % 10 === 0 ? -7 : -3"
          y2="5"
          stroke="var(--muted)"
          stroke-width="1.5"
        />
        <g v-else>
          <rect x="-21" y="-10" width="42" height="20" fill="var(--surface)" />
          <text y="6">{{ v }}</text>
        </g>
      </g>
    </g>
    <g
      v-for="(key, i) in handles"
      :key="key"
      class="movable handle"
      :data-handle="key"
      :transform="`translate(${x(props[key])} ${i ? 293 : 229})`"
      :fill="i ? 'var(--orange-marker)' : 'var(--accent)'"
      :tabindex="locked ? -1 : 0"
      role="slider"
      :aria-label="i ? '运动终点' : '运动起点'"
      :aria-valuemin="-100"
      :aria-valuemax="100"
      :aria-valuenow="props[key]"
      :aria-disabled="locked"
      @pointerdown.prevent="begin($event, key)"
      @keydown="step($event, key)"
    >
      <rect x="-40" y="-15" rx="8" width="80" height="30" />
      <path :d="i ? 'M-8 -14H8L0 -22Z' : 'M-8 14H8L0 22Z'" />
      <text y="6" font-size="18" fill="white" font-weight="bold">
        {{ i ? '终' : '起' }} {{ props[key] }}
      </text>
    </g>
    <!-- 表针正向向右。读数始终跟随播放帧，暂停时不做额外插值。 -->
    <g
      transform="translate(761 0)"
      :aria-label="`电流 ${signed(current)} 毫安`"
    >
      <rect
        x="-119"
        y="22"
        width="238"
        height="275"
        rx="18"
        fill="var(--ink)"
        opacity=".22"
      />
      <rect
        x="-119"
        y="17"
        width="238"
        height="274"
        rx="18"
        :fill="`url(#${id}-case)`"
        stroke="var(--ink)"
        stroke-width="2"
      />
      <rect
        x="-106"
        y="31"
        width="212"
        height="171"
        rx="10"
        fill="var(--ivory)"
      />
      <g
        v-for="(cy, i) in [57, 188]"
        :key="cy"
        :transform="`translate(-122 ${cy})`"
      >
        <circle
          r="12"
          :fill="i ? 'var(--north)' : 'var(--ink)'"
          stroke="var(--surface)"
          stroke-width="2"
        />
        <text y="6" fill="white" font-size="18" font-weight="bold">
          {{ i ? '+' : '−' }}
        </text>
      </g>
      <g transform="translate(0 163)" fill="var(--ink)">
        <path
          d="M-75 -58.5 A95 95 0 0 1 75 -58.5"
          fill="none"
          stroke="var(--ink)"
          stroke-width="2.5"
        />
        <line
          v-for="n in 21"
          :key="n"
          :transform="`rotate(${(n - 11) * 5.2})`"
          y1="-95"
          :y2="(n - 1) % 5 === 0 ? -80 : -88"
          stroke="var(--ink)"
          :stroke-width="(n - 1) % 5 === 0 ? 2.8 : 1.6"
        />
        <g font-size="16" font-weight="bold">
          <text x="-79" y="-83">−{{ fullScale }}</text>
          <text y="-103">0</text>
          <text x="79" y="-83">+{{ fullScale }}</text>
        </g>
        <path
          class="needle"
          :transform="`rotate(${needle})`"
          d="M-3 11L-1 -94Q0 -100 1 -94L3 11Z"
          fill="var(--north)"
        />
        <circle
          r="8"
          fill="var(--frame)"
          stroke="var(--ink)"
          stroke-width="3"
        />
        <text y="29" font-size="19">mA</text>
      </g>
      <rect x="-94" y="217" width="188" height="54" rx="9" fill="var(--mint)" />
      <text y="253" font-size="27" font-weight="bold" fill="var(--ink)">
        {{ signed(current) }} mA
      </text>
    </g>
  </svg>
</template>
<style scoped>
.induction-apparatus {
  --surface: rgb(239 245 237);
  --frame: rgb(71 101 99);
  --north: rgb(197 54 46);
  --south: rgb(31 95 169);
  --orange-marker: rgb(172 74 20);
  --copper: rgb(225 136 64);
  --copper-dark: rgb(113 56 27);
  --copper-shadow: rgb(158 79 35);
  --glint: rgb(255 218 142);

  display: block;
  width: 100%;
  height: auto;
  font-variant-numeric: tabular-nums;
  touch-action: none;
  user-select: none;
  text-anchor: middle;
}

.switch {
  cursor: pointer;
}

.movable {
  cursor: ew-resize;
}

.locked {
  pointer-events: none;
}

.handle:focus-visible rect,
.switch:focus-visible rect:first-of-type {
  stroke: var(--ink);
  stroke-width: 3;
}

.switch:hover,
.handle:hover {
  filter: brightness(1.12);
}
</style>
