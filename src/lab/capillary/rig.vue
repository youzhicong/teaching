<script setup lang="ts">
import type { Marks, Setup } from './model';

import { computed, ref, useId } from 'vue';

import { range, reference, rise, tick, wetting } from './model';
const props = defineProps<{
  check: boolean;
  covered: boolean;
  fraction: number;
  lens?: boolean;
  m: Marks;
  readonly?: boolean;
  s: Setup;
}>();
const emit = defineEmits<{ mark: [keyof Marks, number] }>();
const svg = ref<SVGSVGElement>();
const id = useId();
const paint = (k: string) => 'url(#' + id + '-' + k + ')';
const y = (v: number) => 435 - 2.5 * v;
const zero = computed(() => y(props.s.level));
const ticks = Array.from({ length: range + 1 }, (_, i) => i);
const tube = computed(() => {
  const s = props.s;
  const list = [{ key: 'A', x: 266, r: 0.5, h: reference(s), cos: 1 }];
  if (!props.covered) {
    list.push({ key: 'B', x: 504, r: s.radius, h: rise(s), cos: wetting(s) });
  }
  return list.map((t) => {
    const w = t.r * 34;
    const mid = y(s.level + t.h * props.fraction);
    const bow = Math.min(13, w * 0.7) * t.cos;
    const path =
      'M' +
      (t.x - w) +
      ' ' +
      (mid - bow) +
      ' Q' +
      t.x +
      ' ' +
      (mid + bow) +
      ' ' +
      (t.x + w) +
      ' ' +
      (mid - bow);
    return { ...t, w, mid, path, fill: path + ' V430 H' + (t.x - w) + 'Z' };
  });
});
const handles = [
  { key: 'outer', x: 84, title: '外标', color: 'rgb(255 201 95)' },
  { key: 'inner', x: 818, title: '内标', color: 'rgb(162 241 183)' },
] as const;
const end = computed(() => y(props.s.level + rise(props.s)));
// 放大窗内等比例画圆弧。接触角是从浸湿的竖直壁面向液面切线转过的角。
const detail = computed(() => {
  const sin = Math.sin((props.s.angle * Math.PI) / 180);
  const cos = wetting(props.s);
  const radius = cos ? 60 / Math.abs(cos) : 0;
  const line = cos
    ? 'M72 124 A' +
      radius +
      ' ' +
      radius +
      ' 0 0 ' +
      Number(cos < 0) +
      ' 192 124'
    : 'M72 124 H192';
  return {
    line,
    tangent: 'M72 124 l' + 78 * sin + ' ' + 78 * cos,
    arc: 'M72 155 A31 31 0 0 0 ' + (72 + 31 * sin) + ' ' + (124 + 31 * cos),
  };
});
let drag: undefined | { id: number; key: keyof Marks; offset: number };
function move(e: PointerEvent, k: keyof Marks) {
  const m = svg.value?.getScreenCTM();
  const el = e.currentTarget as SVGGElement;
  if (!m || props.readonly || !e.isPrimary) {
    return;
  }
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  if (e.type === 'pointerdown') {
    if (e.button !== 0) {
      return;
    }
    el.focus({ preventScroll: true });
    el.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, key: k, offset: pt.y - y(props.m[k]) };
  }
  if (
    !drag ||
    drag.id !== e.pointerId ||
    drag.key !== k ||
    !el.hasPointerCapture(e.pointerId)
  ) {
    return;
  }
  emit('mark', k, tick((435 - pt.y + drag.offset) / 2.5));
}
function key(e: KeyboardEvent, k: keyof Marks) {
  if (props.readonly || e.altKey || e.ctrlKey || e.metaKey) {
    return;
  }
  const v = props.m[k];
  const step = e.shiftKey ? 5 : 0.5;
  const actions: Record<string, number> = {
    Home: 0,
    End: range,
    ArrowUp: v + step,
    ArrowRight: v + step,
    ArrowDown: v - step,
    ArrowLeft: v - step,
    PageUp: v + 10,
    PageDown: v - 10,
  };
  const value = actions[e.key];
  if (Number.isFinite(value) && value !== undefined) {
    e.stopPropagation();
    e.preventDefault();
    emit('mark', k, tick(value));
  }
}
</script>
<template>
  <svg
    ref="svg"
    class="cap-rig"
    role="group"
    aria-label="双管毛细现象测量台"
    viewBox="0 0 904 496"
  >
    <defs>
      <linearGradient :id="`${id}-wall`" x2=".3" y2="1">
        <stop stop-color="rgb(29 72 94)" />
        <stop offset="1" stop-color="rgb(5 26 43)" />
      </linearGradient>
      <linearGradient :id="`${id}-liquid`" x2="0" y2="1">
        <stop stop-color="rgb(64 213 238)" stop-opacity=".74" />
        <stop offset="1" stop-color="rgb(18 93 159)" stop-opacity=".85" />
      </linearGradient>
      <linearGradient :id="`${id}-glass`">
        <stop stop-color="rgb(86 148 171)" />
        <stop offset=".34" stop-color="white" />
        <stop offset="1" stop-color="rgb(145 206 223)" />
      </linearGradient>
      <linearGradient :id="`${id}-water`">
        <stop stop-color="rgb(18 146 198)" />
        <stop offset=".27" stop-color="rgb(131 244 253)" />
        <stop offset="1" stop-color="rgb(18 162 219)" />
      </linearGradient>
      <pattern
        :id="`${id}-grid`"
        width="25"
        height="25"
        x="4"
        y="10"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M25 0H0V25"
          stroke="rgb(100 168 202)"
          opacity=".25"
          fill="none"
          stroke-width="1.4"
        />
      </pattern>
    </defs>
    <rect width="904" height="496" rx="22" :fill="paint('wall')" />
    <rect x="155" y="58" width="488" height="382" :fill="paint('grid')" />
    <path
      d="M95 452H733"
      stroke="rgb(3 21 34)"
      stroke-width="15"
      stroke-linecap="round"
    />
    <path
      d="M101 446H725"
      stroke="rgb(107 163 175)"
      stroke-width="4"
      stroke-linecap="round"
    />
    <text x="267" y="32">A · r 0.5 mm · 0°</text>
    <text x="504" y="32" class="accent">
      B · r {{ s.radius.toFixed(1) }} mm · {{ s.angle }}°
    </text>
    <text x="684" y="32">mm</text>
    <path :d="`M160 ${zero}H620V437H160Z`" :fill="paint('liquid')" />
    <path
      d="M149 252H157V439Q157 443 164 443H616Q623 443 623 439V252H631"
      fill="none"
      stroke="rgb(175 217 229)"
      stroke-width="6"
      stroke-linecap="round"
    />
    <path
      d="M166 254V432H614V254"
      stroke="white"
      opacity=".26"
      fill="none"
      stroke-width="2"
    />
    <path
      :d="`M161 ${zero}H619`"
      stroke="rgb(153 242 255)"
      stroke-width="3.4"
    />
    <g v-for="t in tube" :key="t.key" class="tube">
      <rect
        :x="t.x - t.w"
        y="54"
        :width="t.w * 2"
        height="376"
        fill="rgb(13 49 70)"
        opacity=".96"
      />
      <path :d="t.fill" :fill="paint('water')" />
      <path
        class="meniscus"
        :d="t.path"
        fill="none"
        stroke="rgb(232 255 255)"
        stroke-width="3.3"
        stroke-linecap="round"
      />
      <g v-for="d in [-1, 1]" :key="d">
        <rect
          :x="t.x + d * (t.w + 4) - 3.5"
          y="53"
          width="7"
          height="377"
          rx="2.5"
          :fill="paint('glass')"
        />
        <path :d="`M${t.x + d * t.w} 54V428`" stroke="white" opacity=".85" />
      </g>
      <ellipse
        :cx="t.x"
        cy="54"
        :rx="t.w + 7"
        ry="4"
        fill="rgb(14 52 70)"
        stroke="rgb(196 239 251)"
        stroke-width="2"
      />
      <circle :cx="t.x" :cy="t.mid" r="3.1" fill="white" />
    </g>
    <g v-if="covered" class="screen">
      <rect
        x="428"
        y="46"
        width="152"
        height="388"
        rx="7"
        :fill="paint('wall')"
        stroke="rgb(129 184 207)"
        stroke-width="2.4"
      />
      <text x="504" y="216" class="accent">B 管已遮挡</text>
      <text x="504" y="250" class="small">先写预测</text>
    </g>
    <g v-if="check && !covered && fraction >= 1" class="proof">
      <path
        :d="`M331 ${zero}H429M331 ${end}H429M380 ${zero}V${end}`"
        stroke="var(--gold)"
        stroke-width="3"
        fill="none"
      />
      <text x="380" :y="Math.min(zero, end) - 12" class="accent">h</text>
      <path
        :d="`M504 ${end}H649M174 ${zero}H328`"
        stroke="white"
        stroke-dasharray="4 4"
        stroke-width="2.5"
        fill="none"
      />
    </g>
    <g v-if="lens && !covered" class="lens">
      <rect
        x="26"
        y="46"
        width="202"
        height="180"
        rx="16"
        fill="rgb(9 34 55)"
        stroke="rgb(130 201 221)"
        stroke-width="2"
      />
      <text x="127" y="74" class="small">B 管 · 液体侧 {{ s.angle }}°</text>
      <path :d="`${detail.line} V211H72Z`" :fill="paint('liquid')" />
      <path :d="detail.line" fill="none" stroke="white" stroke-width="3" />
      <path
        d="M68 88V211 M196 88V211"
        stroke="rgb(171 213 224)"
        stroke-width="7"
      />
      <path d="M72 124V210" stroke="var(--gold)" stroke-width="3" />
      <path
        :d="detail.tangent"
        class="tangent"
        stroke="var(--gold)"
        stroke-width="3"
        stroke-dasharray="6 4"
      />
      <path
        v-if="s.angle"
        :d="detail.arc"
        stroke="var(--gold)"
        stroke-width="3"
        fill="none"
      />
      <circle cx="72" cy="124" r="5" fill="var(--gold)" />
    </g>
    <g class="scale">
      <rect
        x="649"
        y="47"
        width="79"
        height="401"
        rx="5"
        fill="rgb(232 237 222)"
      />
      <g v-for="i in ticks" :key="i">
        <path
          :d="`M649 ${y(i)}h${i % 5 ? 10 : 20}`"
          stroke="rgb(44 75 83)"
          :stroke-width="i % 5 ? 0.9 : 1.8"
        />
        <text v-if="i % 10 === 0" x="697" :y="y(i) + 6.5" class="num">
          {{ i }}
        </text>
      </g>
    </g>
    <g
      v-for="g in handles"
      :key="g.key"
      :transform="`translate(0 ${y(m[g.key])})`"
      class="cursor"
    >
      <path
        :d="g.key === 'outer' ? 'M149 0H410' : 'M445 0H648M729 0H753'"
        :stroke="g.color"
        stroke-width="2.4"
        stroke-dasharray="7 4"
        fill="none"
      />
      <g
        :role="readonly ? undefined : 'slider'"
        :tabindex="readonly ? undefined : 0"
        :aria-label="`${g.title}游标`"
        :aria-valuenow="m[g.key]"
        aria-valuemin="0"
        :aria-valuemax="range"
        aria-orientation="vertical"
        :transform="`translate(${g.x} 0)`"
        @pointerdown.prevent="move($event, g.key)"
        @pointermove="move($event, g.key)"
        @pointerup="move($event, g.key)"
        @pointercancel="drag = undefined"
        @lostpointercapture="drag = undefined"
        @keydown="key($event, g.key)"
      >
        <rect x="-69" y="-20" width="138" height="40" rx="11" :fill="g.color" />
        <path
          v-if="!readonly"
          d="M-61 -3l5 -6 5 6m-10 6 5 6 5 -6"
          stroke="rgb(33 54 56)"
          stroke-width="2.4"
          fill="none"
        />
        <text x="8" y="7" class="num">
          {{ g.title }} {{ m[g.key].toFixed(1) }}
        </text>
      </g>
    </g>
    <text x="266" y="481" class="small">A 参照管</text>
    <text x="504" y="481" class="accent">B 待测管</text>
    <text x="736" y="481" class="small">管宽与弯月面放大示意</text>
  </svg>
</template>
<style scoped>
.cap-rig {
  display: block;
  width: 100%;
  font: 600 21px sans-serif;
  user-select: none;
  text-anchor: middle;
  fill: rgb(219 240 246);
}

.accent {
  fill: var(--gold);
}

.num {
  font-size: 19px;
  font-variant-numeric: tabular-nums;
  fill: rgb(19 51 55);
}

.small {
  font-size: 18px;
  fill: rgb(185 220 235);
}

g[role='slider'] {
  touch-action: none;
  cursor: ns-resize;
  outline: none;
}

g[role='slider']:is(:hover, :focus-visible) rect {
  stroke: white;
  stroke-width: 3.5;
}
</style>
