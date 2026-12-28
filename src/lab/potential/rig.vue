<script setup lang="ts">
import type { Setup } from './model';

import { computed, ref, useId } from 'vue';

import { MathUtils } from 'three';

import { signed } from '../beam/model';
import { journey, sample, snap } from './model';

const props = defineProps<{
  fraction: number;
  masked: boolean;
  readonly?: boolean;
  s: Setup;
}>();
const emit = defineEmits<{ move: [Partial<Setup>]; seek: [number] }>();
const id = useId();
const svg = ref<SVGSVGElement>();
const origin = 224;
const scale = 4.5;
const path = computed(() => journey(props.s));
const current = computed(() => sample(props.s, props.fraction, path.value));
const radius = (r: number) => scale * r;
function point(r: number, angle: number) {
  const a = MathUtils.degToRad(angle);
  return {
    x: origin + radius(r) * Math.cos(a),
    y: origin - radius(r) * Math.sin(a),
  };
}
const pos = computed(() => {
  const { a, b, via, alpha, beta } = props.s;
  const A = point(a, alpha);
  const B = point(b, beta);
  const C = point(via, alpha);
  const D = point(via, beta);
  const r = radius(via);
  const arc = path.value.sweep
    ? ` A${r} ${r} 0 ${path.value.sweep > 180 ? 1 : 0} 0 ${D.x} ${D.y}`
    : '';
  const d = `M${A.x} ${A.y} L${C.x} ${C.y}${arc} L${B.x} ${B.y}`;
  // 测点靠得很近时，错开标签，保留白点标记真实位置。
  const minGap = Math.sqrt(Math.max(0, 34 ** 2 - (A.y - B.y) ** 2));
  const offset =
    Math.max(0, (minGap - Math.abs(A.x - B.x)) / 2) * (A.x > B.x ? -1 : 1);
  return {
    d,
    C,
    D,
    handles: [
      {
        ...A,
        name: 'A',
        color: 'var(--sky)',
        r: a,
        angle: alpha,
        offset: -offset,
      },
      {
        ...B,
        name: 'B',
        color: 'var(--sun)',
        r: b,
        angle: beta,
        offset,
      },
    ],
  };
});
const cursor = computed(() => point(current.value.r, current.value.angle));
const x = (t: number) => 550 + 350 * t;
function scrub(e: PointerEvent) {
  const m = svg.value?.getScreenCTM();
  const el = e.currentTarget as SVGRectElement;
  if (!m || !e.isPrimary || !path.value.length) {
    return;
  }
  if (e.type === 'pointerdown' && e.button === 0) {
    el.setPointerCapture(e.pointerId);
  }
  if (el.hasPointerCapture(e.pointerId)) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    emit('seek', MathUtils.clamp((p.x - x(0)) / (x(1) - x(0)), 0, 1));
  }
}
const graph = computed(() => {
  const p = path.value;
  // 各段独立取样，接近整圈时也保留很短的径向段。
  const points = [0];
  let last = 0;
  for (const stop of [p.firstStop, p.secondStop, 1]) {
    if (stop > last) {
      for (let i = 1; i < 40; i++) {
        points.push(last + ((stop - last) * i) / 40);
      }
      points.push(stop);
    }
    last = stop;
  }
  const high = Math.max(p.total, p.first, 0);
  const low = Math.min(p.total, p.first, 0);
  const span = high - low || 2;
  const y = (work: number) => 147 - (140 * (work - (high + low) / 2)) / span;
  const ticks = [0];
  for (const n of [high, low]) {
    if (Math.abs(n) / span > 0.2) {
      ticks.push(n);
    }
  }
  const d = points
    .map((t) => x(t) + ',' + y(sample(props.s, t, p).work))
    .join(' ');
  return { ticks, y, d };
});
const stages = computed(() => [
  { name: '首段', value: path.value.first },
  { name: '圆弧', value: 0 },
  { name: '末段', value: path.value.second },
]);
function update(name: string, radius: number, degrees: number) {
  const { r, angle } = snap(radius, degrees);
  const s = props.s;
  if (name === 'A') {
    if (r !== s.a || angle !== s.alpha) {
      emit('move', { a: r, alpha: angle });
    }
  } else if (r !== s.b || angle !== s.beta) {
    emit('move', { b: r, beta: angle });
  }
}
let grip: { dx: number; dy: number };
function move(e: PointerEvent, h: (typeof pos.value.handles)[number]) {
  const m = svg.value?.getScreenCTM();
  const el = e.currentTarget as SVGGElement;
  if (!m || props.readonly || !e.isPrimary) {
    return;
  }
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  if (e.type === 'pointerdown') {
    if (e.button !== 0) {
      return;
    }
    grip = { dx: p.x - h.x, dy: p.y - h.y };
    el.setPointerCapture(e.pointerId);
    el.focus();
    return;
  }
  if (!el.hasPointerCapture(e.pointerId) || !grip) {
    return;
  }
  const dx = p.x - grip.dx - origin;
  const dy = origin + grip.dy - p.y;
  const r = Math.hypot(dx, dy) / scale;
  update(h.name, r, r < 1 ? h.angle : MathUtils.radToDeg(Math.atan2(dy, dx)));
}
function key(e: KeyboardEvent, h: (typeof pos.value.handles)[number]) {
  const { name, r, angle } = h;
  const choices: Record<string, [number, number]> = {
    ArrowLeft: [r, angle + 5],
    ArrowRight: [r, angle - 5],
    ArrowUp: [r + 1, angle],
    ArrowDown: [r - 1, angle],
    Home: [5, angle],
    End: [40, angle],
  };
  const choice = choices[e.key];
  if (!props.readonly && choice) {
    e.preventDefault();
    e.stopPropagation();
    update(name, ...choice);
  }
}
</script>
<template>
  <svg
    ref="svg"
    class="pt-rig"
    viewBox="0 0 940 448"
    aria-label="点电荷电场、移动路径与电场力做功曲线"
  >
    <defs>
      <radialGradient :id="`${id}bg`" cx="24%" cy="50%" r="80%">
        <stop stop-color="rgb(25 75 85)" />
        <stop offset="0.55" stop-color="rgb(14 43 59)" />
        <stop offset="1" stop-color="rgb(10 32 48)" />
      </radialGradient>
      <radialGradient :id="`${id}q`" cx="33%" cy="20%" r="79%">
        <stop stop-color="white" />
        <stop
          offset="0.37"
          :stop-color="s.source > 0 ? 'rgb(255 144 103)' : 'rgb(108 201 255)'"
        />
        <stop
          offset="1"
          :stop-color="s.source > 0 ? 'rgb(203 55 55)' : 'rgb(32 101 216)'"
        />
      </radialGradient>
      <clipPath :id="`${id}clip`">
        <rect x="540" y="65" :width="x(fraction) - 540" height="166" />
      </clipPath>
    </defs>
    <rect width="940" height="448" rx="21" :fill="`url(#${id}bg)`" />
    <g transform="translate(224,224)">
      <g v-for="i in 16" :key="i" :transform="`rotate(${i * 22.5})`">
        <line
          x1="19"
          x2="199"
          stroke="var(--edge)"
          stroke-width="1.4"
          opacity=".52"
        />
        <path
          v-for="u in [70, 156]"
          :key="u"
          :transform="`translate(${u},0) scale(${Math.sign(s.source)},1)`"
          d="M-6 -4L5 0L-6 4Z"
          fill="var(--edge)"
        />
      </g>
      <circle
        v-for="r in [10, 20, 30, 40]"
        :key="r"
        :r="radius(r)"
        fill="none"
        stroke="var(--edge)"
        opacity=".8"
        stroke-dasharray="3 5"
      />
      <circle
        :r="radius(s.via)"
        stroke="var(--sky)"
        fill="none"
        stroke-dasharray="7 7"
        opacity=".72"
        stroke-width="2"
      />
      <circle r="17" :fill="`url(#${id}q)`" />
      <text text-anchor="middle" y="8" fill="white" font-size="26">
        {{ s.source > 0 ? '+' : '−' }}
      </text>
    </g>
    <g fill="none" stroke-linejoin="round">
      <path
        :d="pos.d"
        stroke="var(--sun)"
        stroke-width="5"
        stroke-dasharray="7 4"
        opacity=".82"
      />
      <path
        v-if="path.length && fraction"
        :d="pos.d"
        pathLength="1"
        stroke="var(--sun)"
        stroke-width="6"
        :stroke-dasharray="`${fraction} 1`"
      />
    </g>
    <circle
      v-for="(p, i) in [pos.C, pos.D]"
      :key="i"
      :cx="p.x"
      :cy="p.y"
      r="5"
      fill="var(--sun)"
    />
    <g :transform="`translate(${cursor.x},${cursor.y})`" pointer-events="none">
      <g
        :transform="`rotate(${
          s.source > 0 ? -current.angle : 180 - current.angle
        })`"
      >
        <path
          d="M0 0H31M24 -5L31 0L24 5"
          stroke="var(--sky)"
          stroke-width="3.5"
          fill="none"
        />
      </g>
      <circle
        r="20"
        fill="none"
        stroke="white"
        opacity=".72"
        stroke-width="2.3"
      />
      <circle r="11" fill="white" />
      <text text-anchor="middle" y="7" fill="var(--dark)">
        {{ s.probe > 0 ? '+' : '−' }}
      </text>
    </g>
    <g
      v-for="h in pos.handles"
      :key="h.name"
      :transform="`translate(${h.x},${h.y})`"
      :role="readonly ? undefined : 'slider'"
      :tabindex="readonly ? undefined : 0"
      :aria-label="`${h.name} 点位置`"
      :aria-valuenow="h.r"
      aria-valuemin="5"
      aria-valuemax="40"
      :aria-valuetext="`${h.r} 厘米，${h.angle} 度`"
      @pointerdown="move($event, h)"
      @pointermove="move($event, h)"
      @keydown="key($event, h)"
    >
      <circle :cx="h.offset" r="21" fill="transparent" />
      <circle
        :cx="h.offset"
        r="15.5"
        :fill="h.color"
        stroke="var(--dark)"
        stroke-width="2.5"
      />
      <text :x="h.offset" y="7" text-anchor="middle" fill="var(--dark)">
        {{ h.name }}
      </text>
    </g>
    <g v-if="pos.handles[0]?.offset" fill="white">
      <circle
        v-for="h in pos.handles"
        :key="h.name"
        :cx="h.x"
        :cy="h.y"
        r="3.5"
        pointer-events="none"
      />
    </g>
    <text x="19" y="32" class="minor">灰圈间距 10 cm</text>
    <text x="430" y="32" text-anchor="end" class="minor">
      Q {{ s.source > 0 ? '+' : '' }}{{ s.source }} nC
    </text>
    <text x="19" y="430" class="minor">
      电场 E {{ s.source > 0 ? '向外' : '向内' }}
    </text>
    <text x="430" y="430" text-anchor="end" fill="var(--sun)">
      q {{ s.probe > 0 ? '+1' : '−1' }} pC
    </text>
    <rect
      x="448"
      y="12"
      width="480"
      height="424"
      rx="16"
      fill="var(--dark)"
      fill-opacity=".62"
    />
    <text x="472" y="48">累计电场力做功</text>
    <text x="903" y="48" text-anchor="end" fill="var(--sun)" font-size="26">
      {{ masked ? '待揭晓' : `${signed(current.work)} pJ` }}
    </text>
    <template v-if="!masked">
      <g v-for="v in graph.ticks" :key="v">
        <text x="540" :y="graph.y(v) + 6" text-anchor="end" class="minor">
          {{ Number(v.toFixed(1)) }}
        </text>
        <line
          x1="550"
          x2="900"
          :y1="graph.y(v)"
          :y2="graph.y(v)"
          :stroke="v ? 'var(--edge)' : 'white'"
          stroke-dasharray="4 6"
        />
      </g>
      <line
        v-for="(v, i) in [0, path.firstStop, path.secondStop, 1]"
        :key="i"
        :x1="x(v)"
        :x2="x(v)"
        y1="68"
        y2="224"
        stroke="var(--edge)"
        opacity=".68"
      />
      <polyline
        :points="graph.d"
        stroke="var(--sun)"
        opacity=".48"
        stroke-width="3"
        fill="none"
        stroke-dasharray="6 5"
      />
      <polyline
        :points="graph.d"
        :clip-path="`url(#${id}clip)`"
        stroke="var(--sun)"
        stroke-width="5"
        fill="none"
      />
      <circle
        :cx="x(fraction)"
        :cy="graph.y(current.work)"
        r="7"
        fill="var(--sun)"
        stroke="white"
        stroke-width="2.5"
      />
    </template>
    <g v-else text-anchor="middle">
      <text x="690" y="120" fill="var(--sky)">先预测 B 点电势与全程做功</text>
      <text x="690" y="168" class="minor">哪一段力与位移垂直？</text>
    </g>
    <rect
      v-if="!readonly && !masked && path.length"
      class="scrub"
      x="541"
      y="68"
      width="368"
      height="161"
      fill="transparent"
      @pointerdown="scrub"
      @pointermove="scrub"
    />
    <text x="550" y="251" class="minor" text-anchor="middle">A</text>
    <text x="725" y="251" class="minor" text-anchor="middle">
      路程 {{ (path.length * fraction).toFixed(1) }} /
      {{ path.length.toFixed(1) }} cm
    </text>
    <text x="900" y="251" class="minor" text-anchor="middle">B</text>
    <g
      v-for="(stage, i) in stages"
      :key="i"
      :transform="`translate(${532 + i * 156},0)`"
      text-anchor="middle"
    >
      <rect
        x="-72"
        y="270"
        width="144"
        height="76"
        rx="10"
        fill="var(--edge)"
        fill-opacity=".13"
        :stroke="current.stage === i ? 'var(--sun)' : 'none'"
      />
      <text y="299" class="minor">{{ stage.name }} / pJ</text>
      <text y="330" fill="var(--sun)">
        {{ masked ? '？' : signed(stage.value) }}
      </text>
    </g>
    <text x="470" y="382" fill="var(--sky)">
      {{ current.leg }} · {{ current.r.toFixed(1) }} cm
    </text>
    <text x="906" y="382" text-anchor="end">
      φ {{ masked ? '？' : signed(current.voltage) }} V
    </text>
    <text x="470" y="417" class="minor">
      电场力{{ s.probe * s.source > 0 ? '向外' : '向内' }}
    </text>
    <text x="906" y="417" text-anchor="end" class="minor">
      E {{ masked ? '？' : Number(current.field.toFixed(1)) }} V/m
    </text>
  </svg>
</template>
<style scoped>
.pt-rig {
  --sky: rgb(113 235 248);
  --sun: rgb(255 202 93);
  --edge: rgb(94 154 179);
  --dark: rgb(6 25 38);

  display: block;
  width: 100%;
  font: 600 21px sans-serif;
  font-variant-numeric: tabular-nums;
  user-select: none;
  fill: rgb(240 250 252);
}

.minor {
  font-size: 18px;
  fill: rgb(187 221 236);
}

.scrub {
  touch-action: none;
  cursor: ew-resize;
}

g[role='slider'] {
  touch-action: none;
  cursor: grab;
  outline: none;
}

g[role='slider']:active {
  cursor: grabbing;
}

g[role='slider']:is(:hover, :focus-visible) circle:last-of-type {
  stroke: white;
  stroke-width: 3px;
}
</style>
