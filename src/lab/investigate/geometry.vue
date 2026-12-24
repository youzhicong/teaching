<script setup lang="ts">
import type { Mission, Work } from './model';

import { computed, ref } from 'vue';

const props = defineProps<{
  readonly: boolean;
  task: Mission;
}>();
const w = defineModel<Work>({ required: true });
const plot = ref<SVGSVGElement>();
const drag = ref(false);
const scene = props.task.scene;
const circle = props.task.kind === 'circle';
const dot = scene === 'dot';
const freq = scene === 'frequency';
const cosine = scene === 'cosine';
const fnName = cosine ? 'r cos θ' : 'r sin θ';
const centre = circle ? 179 : 283;
const mid = circle ? 169 : 229;
const length = computed(() => {
  if (circle) {
    return freq ? 118 : (140 * w.value.b) / (w.value.b + 0.5);
  }
  return w.value.b * (dot ? 27 : 17);
});
const angle = computed(() => (Math.PI * w.value.a) / 180);
const first = computed(() => (dot ? 54 : length.value));
const x = computed(() => centre + length.value * Math.cos(angle.value));
const y = computed(() => mid - length.value * Math.sin(angle.value));
const ordinate = (a: number) => {
  const theta = (a * Math.PI) / 180;
  if (cosine) {
    return Math.cos(theta);
  }
  return Math.sin(theta * (freq ? w.value.b : 1));
};
const trace = computed(() =>
  Array.from(
    { length: 361 },
    (_, i) => 370 + i * 1.23 + ',' + (mid - length.value * ordinate(i)),
  ).join(' '),
);
const at = computed(() => 370 + w.value.a * 1.23);
const wave = ref(false);
function follow(e: PointerEvent) {
  if (!drag.value || props.readonly) {
    return;
  }
  const matrix = plot.value?.getScreenCTM();
  if (!matrix) {
    return;
  }
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    matrix.inverse(),
  );
  if (e.type === 'pointerdown') {
    wave.value = circle && pt.x >= 345;
  }
  if (wave.value) {
    w.value.a = Math.min(
      360,
      Math.max(0, Math.round((pt.x - 370) / 1.23 / 5) * 5),
    );
    return;
  }
  const deg = (Math.atan2(mid - pt.y, pt.x - centre) * 180) / Math.PI;
  let next = Math.round(deg / 5) * 5;
  if (circle) {
    if (next < 0) {
      next += 360;
    }
  } else if (pt.y > mid) {
    next = pt.x >= centre ? 0 : 180;
  }
  w.value.a = next;
}
function start(e: PointerEvent) {
  if (e.button !== 0 || props.readonly) {
    return;
  }
  plot.value?.setPointerCapture(e.pointerId);
  drag.value = true;
  follow(e);
}
</script>
<template>
  <svg
    ref="plot"
    class="geometry"
    viewBox="0 0 860 340"
    aria-label="可拖动端点的坐标图"
    @pointerdown.prevent="start"
    @pointermove="follow"
    @lostpointercapture="drag = false"
  >
    <rect x="2" y="2" width="856" height="336" rx="18" fill="var(--paper)" />
    <g stroke="var(--line)" stroke-width="1">
      <line
        v-for="i in 28"
        :key="i"
        :x1="i * 30"
        y1="14"
        :x2="i * 30"
        y2="326"
      />
      <line
        v-for="i in 11"
        :key="i"
        x1="14"
        :y1="i * 29"
        x2="846"
        :y2="i * 29"
      />
    </g>
    <g v-if="circle">
      <circle
        cx="179"
        :cy="mid"
        :r="length"
        fill="var(--mint)"
        fill-opacity=".8"
        stroke="var(--accent)"
        stroke-width="2"
      />
      <circle
        v-if="!freq && w.b > 1"
        cx="179"
        :cy="mid"
        :r="length / w.b"
        stroke="var(--accent)"
        stroke-dasharray="4 3"
        fill="none"
      />
      <path
        d="M30 169H328M179 24V312 M361 169H836 M370 33V307"
        stroke="currentColor"
        stroke-width="2"
        fill="none"
      />
      <polyline
        :points="trace"
        fill="none"
        stroke="var(--accent)"
        stroke-width="4"
      />
      <path
        :d="`M${at} 169V${mid - length * ordinate(w.a)}`"
        stroke="var(--orange)"
        stroke-width="3"
      />
      <circle
        :cx="at"
        :cy="mid - length * ordinate(w.a)"
        r="7"
        fill="var(--orange)"
      />
      <g v-if="!freq">
        <line
          :x1="x"
          :y1="y"
          :x2="cosine ? x : centre"
          :y2="cosine ? mid : y"
          stroke="var(--orange)"
          stroke-dasharray="6 4"
          stroke-width="2.5"
        />
        <line
          :x1="centre"
          :y1="mid"
          :x2="cosine ? x : centre"
          :y2="cosine ? mid : y"
          stroke="var(--orange)"
          stroke-width="6"
        />
      </g>
      <text x="26" y="32">θ = {{ w.a }}°</text>
      <text x="390" y="32">{{ freq ? `sin(${w.b}θ)` : fnName }}</text>
      <text
        v-for="n in [0, 90, 180, 270, 360]"
        :key="n"
        :x="370 + n * 1.23"
        y="321"
        text-anchor="middle"
      >
        {{ n }}°
      </text>
      <text x="28" y="317">{{ freq ? '相位示意' : `半径 ${w.b}` }}</text>
    </g>
    <g v-else>
      <path
        d="M60 229 H670 M283 38V282"
        stroke="var(--line)"
        stroke-width="2"
        fill="none"
      />
      <path
        v-if="!dot"
        :d="`M283 229L${x} ${y}h${first}L${283 + first} 229Z`"
        fill="var(--mint)"
        stroke="var(--accent)"
        stroke-width="2.4"
        stroke-dasharray="8 5"
      />
      <path
        v-else
        :d="`M${x} ${y}V229H283`"
        stroke="var(--orange)"
        stroke-width="3"
        stroke-dasharray="5 5"
        fill="none"
      />
      <g
        transform="translate(283 229)"
        fill="var(--accent)"
        stroke="var(--accent)"
      >
        <line :x2="first" stroke-width="6" />
        <path :d="`M${first} 0l-15 -8v16Z`" />
      </g>
      <g
        v-if="!dot && w.a !== 180"
        transform="translate(283 229)"
        fill="var(--orange)"
        stroke="var(--orange)"
      >
        <line :x2="x + first - centre" :y2="y - mid" stroke-width="5" />
        <path
          :transform="`translate(${x + first - centre},${y - mid}) rotate(${
            -w.a / 2
          })`"
          d="M0 0l-15 -8v16Z"
        />
      </g>
      <text x="38" y="39">θ = {{ w.a }}°</text>
      <text x="655" y="58" fill="var(--accent)">
        {{ dot ? '|a| = 2' : `F₁ = ${w.b} N` }}
      </text>
      <text x="655" y="95" fill="var(--blue)">
        {{ dot ? `|b| = ${w.b}` : `F₂ = ${w.b} N` }}
      </text>
      <text x="655" y="132" fill="var(--orange)">
        {{ dot ? '投影' : '合力' }}
      </text>
      <text x="282" y="264" text-anchor="middle">O</text>
      <text x="430" y="307" text-anchor="middle">
        {{
          dot
            ? '投影在原点左侧时，数量积为负。'
            : '两支箭头的起点相同，橙色对角线表示合力。'
        }}
      </text>
    </g>
    <line
      :x1="centre"
      :y1="mid"
      :x2="x"
      :y2="y"
      stroke="var(--blue)"
      stroke-width="5"
    />
    <path
      v-if="!circle"
      :transform="`translate(${x},${y}) rotate(${-w.a})`"
      d="M0 0l-16 -9v18Z"
      fill="var(--blue)"
    />
    <circle
      :cx="x"
      :cy="y"
      r="10"
      fill="var(--blue)"
      stroke="white"
      stroke-width="3"
    />
    <circle :cx="x" :cy="y" r="19" fill="var(--blue)" opacity=".16" />
    <circle :cx="centre" :cy="mid" r="4" fill="currentColor" />
  </svg>
</template>
<style scoped>
.geometry {
  touch-action: none;
  cursor: crosshair;
}

text {
  font-size: 20px;
  font-weight: 600;
}

text:not([fill]) {
  fill: currentcolor;
}
</style>
