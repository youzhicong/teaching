<script setup lang="ts">
import { computed, ref, useId } from 'vue';

import { topics } from '../course/catalog';
import { numberText } from '../course/topic';
import { fixed } from '../flask/model';

const props = defineProps<{ a: number; b: number; fraction: number }>();
const id = useId();
const paint = (key: string) => 'url(#' + id + key + ')';
const half = ref(false);
const cycles = computed(() => 4 * props.fraction);
const wavelength = computed(() => topics.wave!.read(props.a, props.b));
// 先选 12 m，让课堂三档共用同一把尺。其余条件下画面至少容纳两个完整波长。
const span = computed(() => {
  const length = wavelength.value;
  return (
    [12, 4, 1.6, 0.8, 0.4, 24, 48].find(
      (m) => m >= 2 * length && m <= 8 * length,
    ) ?? 48
  );
});
const origin = 84;
const width = 528;
const pitch = computed(() => (wavelength.value * width) / span.value);
const separation = computed(() => wavelength.value * (half.value ? 0.5 : 1));
const pointA = origin + width / 4;
const pointB = computed(() => pointA + (separation.value * width) / span.value);
// 横坐标保持不变，只按相位改变绳上质点的竖直位移。
function y(x: number) {
  const phase = cycles.value - (x - origin) / pitch.value;
  return 150 - 55 * Math.sin(2 * Math.PI * phase);
}
const rope = computed(() =>
  Array.from({ length: width / 2 + 1 }, (_, i) => {
    const x = origin + i * 2;
    return x + ',' + y(x).toFixed(2);
  }).join(' '),
);
const crests = computed(() => {
  const first = (cycles.value + 0.75) % 1;
  return Array.from(
    { length: 9 },
    (_, i) => origin + (first + i) * pitch.value,
  ).filter((x) => x <= origin + width);
});
</script>

<template>
  <div class="wave-board">
    <svg
      viewBox="0 0 648 336"
      role="img"
      :aria-label="`向右传播的横波，波长 ${fixed(wavelength, 3)} 米。质点 A、B 相距 ${fixed(separation, 3)} 米，沿竖直方向振动。`"
    >
      <defs>
        <linearGradient :id="`${id}rail`">
          <stop stop-color="var(--steel)" />
          <stop offset=".32" stop-color="var(--ice)" />
          <stop offset=".7" stop-color="var(--steel)" />
          <stop offset="1" stop-color="var(--shell)" />
        </linearGradient>
        <linearGradient :id="`${id}panel`" x2="0" y2="1">
          <stop stop-color="var(--shell)" />
          <stop offset="1" stop-color="var(--well)" />
        </linearGradient>
        <radialGradient :id="`${id}bead`" cx=".32" cy=".25" r=".8">
          <stop stop-color="var(--ivory)" />
          <stop offset=".56" stop-color="var(--gold)" />
          <stop offset="1" stop-color="var(--copper)" />
        </radialGradient>
      </defs>
      <rect width="648" height="336" rx="20" :fill="paint('panel')" />
      <g font-size="22" font-weight="600">
        <path d="M24 20H40L32 34Z" fill="var(--aqua)" />
        <text x="50" y="35" fill="var(--aqua)">波峰向右 →</text>
        <circle cx="246" cy="27" r="8" :fill="paint('bead')" />
        <text x="264" y="35" fill="var(--gold)">质点上下 ↕</text>
        <text x="624" y="35" text-anchor="end" fill="var(--ice)">
          t = {{ fixed(cycles / a, 3) }} s
        </text>
      </g>
      <g stroke="var(--steel)" opacity=".35">
        <path
          v-for="i in 17"
          :key="i"
          :d="`M${origin + (i - 1) * 33} 58V248`"
        />
        <path d="M84 95H612M84 205H612" />
      </g>
      <path
        d="M84 150H612"
        stroke="var(--ice)"
        opacity=".6"
        stroke-width="2"
        stroke-dasharray="7 7"
      />
      <rect
        x="20"
        y="62"
        width="45"
        height="176"
        rx="12"
        :fill="paint('rail')"
      />
      <rect x="31" y="72" width="23" height="156" rx="10" fill="var(--well)" />
      <path d="M42 81V219" stroke="var(--steel)" stroke-width="5" />
      <path d="M30 238H56V259H30ZM14 259H72V272H14Z" :fill="paint('rail')" />
      <g :transform="`translate(0 ${y(origin)})`">
        <rect x="39" y="-5" width="45" height="10" rx="4" fill="var(--ice)" />
        <rect
          x="24"
          y="-14"
          width="39"
          height="28"
          rx="6"
          fill="var(--shell)"
          stroke="var(--steel)"
          stroke-width="2"
        />
        <circle cx="42" cy="0" r="6" fill="var(--aqua)" />
      </g>
      <g v-for="(x, i) in crests" :key="i" :transform="`translate(${x} 0)`">
        <path d="M-9 64H9L0 80Z" fill="var(--aqua)" />
      </g>
      <g fill="none" stroke-linecap="round">
        <polyline
          :points="rope"
          stroke="var(--well)"
          stroke-width="11"
          transform="translate(0 3)"
        />
        <polyline :points="rope" stroke="var(--aqua)" stroke-width="6" />
        <polyline
          :points="rope"
          stroke="var(--ice)"
          stroke-width="1.5"
          transform="translate(0 -1.5)"
        />
      </g>
      <g
        v-for="(x, i) in [pointA, pointB]"
        :key="i"
        :transform="`translate(${x} 0)`"
      >
        <path
          d="M0 85V216M0 243V273"
          stroke="var(--gold)"
          stroke-dasharray="5 5"
          stroke-width="2.5"
        />
        <circle
          :cy="y(x)"
          r="11"
          :fill="paint('bead')"
          stroke="var(--well)"
          stroke-width="2"
        />
        <text
          y="239"
          text-anchor="middle"
          fill="var(--gold)"
          font-size="24"
          font-weight="700"
        >
          {{ i ? 'B' : 'A' }}
        </text>
      </g>
      <path
        :d="`M${pointA} 262V252H${pointB}V262`"
        stroke="var(--gold)"
        stroke-width="3"
        fill="none"
      />
      <rect x="80" y="272" width="536" height="23" rx="3" fill="var(--ice)" />
      <g
        v-for="i in 41"
        :key="i"
        :transform="`translate(${origin + ((i - 1) * width) / 40} 272)`"
      >
        <path
          :d="(i - 1) % 5 ? 'M0 0V8' : 'M0 0V17'"
          stroke="var(--well)"
          stroke-width="2"
        />
        <text
          v-if="(i - 1) % 10 === 0"
          text-anchor="middle"
          y="49"
          font-size="22"
          fill="var(--ice)"
        >
          {{ numberText(((i - 1) * span) / 40) }}
        </text>
      </g>
      <text
        x="43"
        y="321"
        text-anchor="middle"
        font-size="22"
        fill="var(--ice)"
      >
        m
      </text>
    </svg>
    <div class="readouts">
      <span
        >波长 λ<b>{{ fixed(wavelength, 3) }} m</b></span
      >
      <span
        >周期 T<b>{{ fixed(1 / a, 4) }} s</b></span
      >
      <span
        >两点间距<b>{{ fixed(separation, 3) }} m</b></span
      >
    </div>
    <div class="choices" role="group" aria-label="选择两质点的间距">
      <button type="button" :aria-pressed="!half" @click="half = false">
        相隔一个波长
      </button>
      <button type="button" :aria-pressed="half" @click="half = true">
        相隔半个波长
      </button>
    </div>
    <small
      >横尺量程自动调整，当前为 {{ span }} m。切换间距后观察 A 到达波峰时，B
      在哪里？</small
    >
  </div>
</template>

<style scoped>
.wave-board {
  --shell: rgb(27 64 76);
  --well: rgb(10 30 39);
  --steel: rgb(126 165 182);
  --ice: rgb(232 249 253);
  --aqua: rgb(87 229 211);
  --copper: rgb(173 93 25);

  display: grid;
  gap: 10px;
  min-width: 0;
}

svg {
  display: block;
  width: 100%;
}

.readouts,
.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: space-between;
}

.readouts {
  padding: 10px;
  font-size: 14px;
  color: var(--muted);
  background: var(--mint);
  border-radius: var(--small);
}

.readouts b {
  display: block;
  font-size: 16px;
  color: var(--ink);
}

button {
  flex: 1 0 auto;
  min-height: 44px;
  padding: 6px;
  font: inherit;
  color: var(--accent);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--accent);
  border-radius: var(--small);
}

button[aria-pressed='true'] {
  color: var(--ivory);
  background: var(--accent);
}

small {
  color: var(--muted);
}
</style>
