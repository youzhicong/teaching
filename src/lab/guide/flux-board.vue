<script setup lang="ts">
import type { FluxSetup } from './flux';

import { computed, ref, useId } from 'vue';

import { signed } from '../impact/model';
import { fluxRun, span } from './flux';

const props = defineProps<{
  ms: number;
  run: ReturnType<typeof fluxRun>;
  saved: boolean;
  setup: FluxSetup;
}>();
const emit = defineEmits<{ seek: [ms: number] }>();
const id = useId();
const paint = (part: string) => 'url(#' + id + part + ')';
const svg = ref<SVGSVGElement>();
const active = ref<{ graph: boolean; offset: number; pointer: number }>();
const live = computed(() => props.run.at(props.ms));
const position = (x: number) => 320 + x * 2.2;
const left = 104;
const right = 604;
const x = (ms: number) => left + (ms * (right - left)) / span;
const yFlux = (value: number) => 258 - value * 3.3;
const limit = computed(() => Math.max(1, Math.ceil(props.run.peak)));
const yEmf = (value: number) => 344 - (value * 34) / limit.value;
const coil = computed(() => {
  const count = 5 + Math.ceil(props.setup.turns / 12);
  return Array.from({ length: count }, (_, i) => 250 + (i * 140) / (count - 1));
});
const traces = computed(() => {
  const flux = [];
  const emf = [];
  for (let ms = 0; ms <= span; ms++) {
    const p = props.run.at(ms);
    flux.push(x(ms) + ',' + yFlux(p.flux).toFixed(2));
    emf.push(x(ms) + ',' + yEmf(p.emf).toFixed(2));
  }
  return { flux: flux.join(' '), emf: emf.join(' ') };
});
function point(e: PointerEvent) {
  const rect = svg.value?.getBoundingClientRect();
  if (rect?.width) {
    return ((e.clientX - rect.left) * 640) / rect.width;
  }
}
function begin(e: PointerEvent, graph: boolean) {
  const at = point(e);
  const { start, end } = props.run.path;
  if (
    at === undefined ||
    active.value ||
    e.button !== 0 ||
    (!graph && start === end)
  ) {
    return;
  }
  active.value = {
    pointer: e.pointerId,
    graph,
    offset: graph ? 0 : at - position(live.value.position),
  };
  svg.value?.setPointerCapture?.(e.pointerId);
  move(e);
}
function move(e: PointerEvent) {
  const state = active.value;
  const at = point(e);
  if (!state || e.pointerId !== state.pointer || at === undefined) {
    return;
  }
  const { start, end } = props.run.path;
  if (state.graph) {
    emit('seek', ((at - left) * span) / (right - left));
  } else if (start !== end) {
    emit(
      'seek',
      ((at - state.offset - position(start)) * span) /
        (position(end) - position(start)),
    );
  }
}
function stop(e: PointerEvent) {
  if (active.value?.pointer === e.pointerId) {
    active.value = undefined;
  }
}
</script>

<template>
  <svg
    class="board"
    viewBox="0 0 640 418"
    ref="svg"
    role="img"
    :aria-label="`磁铁${run.path.name}，${ms} ms，每匝磁通量 ${signed(live.flux)} mWb，瞬时电动势 ${signed(live.emf)} V`"
    @pointermove="move"
    @pointerup="stop"
    @pointercancel="stop"
    @lostpointercapture="stop"
  >
    <defs>
      <linearGradient :id="`${id}copper`" x2="0%" y2="100%">
        <stop stop-color="var(--shadow)" />
        <stop offset=".22" stop-color="var(--copper)" />
        <stop offset=".35" stop-color="var(--shine)" />
        <stop offset=".5" stop-color="var(--copper)" />
        <stop offset=".86" stop-color="var(--shadow)" />
        <stop offset="1" stop-color="var(--copper)" />
      </linearGradient>
      <linearGradient :id="`${id}bar`" x2="0%" y2="100%">
        <stop stop-color="var(--ivory)" stop-opacity=".44" />
        <stop offset=".36" stop-color="var(--ivory)" stop-opacity="0" />
        <stop offset=".82" stop-color="var(--deep)" stop-opacity=".28" />
        <stop offset="1" stop-color="var(--deep)" stop-opacity=".65" />
      </linearGradient>
      <clipPath :id="`${id}clip`">
        <rect x="100" y="211" :width="x(ms) - 96" height="174" />
      </clipPath>
    </defs>
    <rect width="640" height="418" rx="16" fill="var(--wash)" />
    <text x="16" y="30">{{ run.path.name }} · {{ ms }} ms</text>
    <text x="320" y="30" text-anchor="middle">{{ setup.turns }} 匝</text>
    <text x="616" y="30" text-anchor="end">磁通正向 →</text>
    <ellipse
      cx="320"
      cy="168"
      rx="111"
      ry="10"
      fill="var(--ink)"
      opacity=".11"
    />
    <path
      d="M217 102 V163 H423 V102"
      stroke="var(--muted)"
      stroke-width="11"
      fill="none"
    />
    <path
      d="M250 143 C243 172 130 125 130 207 M390 143 C413 173 535 125 535 207"
      stroke="var(--shadow)"
      stroke-width="5"
      fill="none"
    />
    <rect
      x="36"
      y="92"
      width="568"
      height="16"
      rx="6"
      fill="var(--line)"
      stroke="var(--muted)"
    />
    <rect x="36" y="92" width="568" height="16" rx="6" :fill="paint('bar')" />
    <g stroke="var(--shadow)" stroke-width="6" fill="none">
      <path v-for="p in coil" :key="p" :d="`M${p} 48 c-26 0 -26 94 4 94`" />
    </g>
    <g :transform="`translate(${position(live.position)} 95)`">
      <rect
        x="-77"
        y="-22"
        width="154"
        height="44"
        rx="4"
        :fill="setup.polarity > 0 ? 'var(--blue)' : 'var(--red)'"
      />
      <path
        d="M0 -22H73 Q77 -22 77 -18V18Q77 22 73 22H0Z"
        :fill="setup.polarity > 0 ? 'var(--red)' : 'var(--blue)'"
      />
      <rect
        x="-77"
        y="-22"
        width="154"
        height="44"
        rx="4"
        :fill="paint('bar')"
        stroke="var(--deep)"
      />
      <path d="M0 -22V22" stroke="var(--ivory)" stroke-width="3" />
      <g class="poles">
        <text x="-64" y="8">{{ setup.polarity > 0 ? 'S' : 'N' }}</text>
        <text x="47" y="8">{{ setup.polarity > 0 ? 'N' : 'S' }}</text>
      </g>
    </g>
    <g :stroke="paint('copper')" stroke-width="7" fill="none">
      <path v-for="p in coil" :key="p" :d="`M${p} 48 c26 0 26 94 4 94`" />
    </g>
    <path
      d="M218 44 V148 M421 44 V148"
      stroke="var(--muted)"
      stroke-width="10"
      stroke-linecap="round"
    />
    <rect
      :x="position(live.position) - 80"
      y="56"
      width="160"
      height="86"
      fill="transparent"
      :class="{ handle: run.path.start !== run.path.end }"
      @pointerdown="begin($event, false)"
    />
    <rect x="6" y="181" width="628" height="232" rx="14" fill="var(--deep)" />
    <g v-for="p in [130, 535]" :key="p">
      <circle
        :cx="p"
        cy="196"
        r="9"
        fill="var(--muted)"
        stroke="var(--line)"
        stroke-width="2"
      />
      <circle :cx="p" cy="196" r="5" fill="var(--shadow)" />
    </g>
    <text x="320" y="205" class="screen" text-anchor="middle">
      双通道采集 · 电压传感器
    </text>
    <g stroke="var(--ivory)" opacity=".25">
      <path
        d="M104 222H604 M104 294H604 M104 308H604 M104 380H604"
        stroke-dasharray="4 5"
      />
      <path d="M104 258H604 M104 344H604" />
      <path
        v-for="i in 11"
        :key="i"
        :d="`M${x(10 * i - 10)} 220V381`"
        opacity=".6"
      />
    </g>
    <g class="labels">
      <text x="18" y="248">Φ / mWb</text>
      <text x="18" y="274">±10</text>
      <text x="18" y="334">E / V</text>
      <text x="18" y="360">±{{ limit }}</text>
      <text x="18" y="403" class="screen">t / ms</text>
      <text
        v-for="t in [0, 25, 50, 75, 100]"
        :key="t"
        :x="x(t)"
        y="403"
        text-anchor="middle"
        class="screen"
      >
        {{ t }}
      </text>
    </g>
    <g :clip-path="paint('clip')">
      <polygon :points="traces.emf" fill="var(--gold)" opacity=".2" />
      <polyline
        :points="traces.flux"
        fill="none"
        stroke="var(--signal)"
        stroke-width="3"
      />
      <polyline
        :points="traces.emf"
        fill="none"
        stroke="var(--gold)"
        stroke-width="3"
      />
    </g>
    <line
      v-if="saved"
      class="mean"
      :x1="left"
      :x2="right"
      :y1="yEmf(run.mean)"
      :y2="yEmf(run.mean)"
      stroke="var(--ivory)"
      stroke-width="2.5"
      stroke-dasharray="8 5"
    />
    <line
      :x1="x(ms)"
      :x2="x(ms)"
      y1="220"
      y2="381"
      stroke="var(--ivory)"
      stroke-width="1.5"
      stroke-dasharray="4 3"
    />
    <circle :cx="x(ms)" :cy="yFlux(live.flux)" r="5" fill="var(--signal)" />
    <circle :cx="x(ms)" :cy="yEmf(live.emf)" r="5" fill="var(--gold)" />
    <rect
      x="94"
      y="215"
      width="520"
      height="170"
      class="handle trace"
      fill="transparent"
      @pointerdown="begin($event, true)"
    />
  </svg>
</template>
<style scoped>
.board {
  --shadow: rgb(108 48 26);
  --copper: rgb(211 109 52);
  --shine: rgb(255 222 148);
  --red: rgb(195 54 38);
  --blue: rgb(28 106 160);
  --deep: rgb(20 43 49);
  --signal: rgb(110 237 192);

  display: block;
  width: 100%;
  font: 600 18px sans-serif;
  font-variant-numeric: tabular-nums;
  user-select: none;
  fill: var(--ink);
}

.handle {
  touch-action: none;
  cursor: ew-resize;
}

.poles,
.screen {
  fill: var(--ivory);
}

.poles {
  font-size: 22px;
}

.labels {
  fill: var(--gold);
}

.labels text:nth-child(-n + 2) {
  fill: var(--signal);
}
</style>
