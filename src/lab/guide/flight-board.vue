<script setup lang="ts">
import type { FlightSetup } from './flight';

import { computed, useId } from 'vue';

import { numberText } from '../course/topic';
import { seconds } from '../drop/model';
import { flightPoint } from './flight';

const props = defineProps<{
  expose: boolean;
  frame: number;
  interval: number;
  project: boolean;
  setup: FlightSetup;
}>();
const uid = useId();
const paint = (id: string) => 'url(#' + uid + id + ')';
const origin = { x: 172, y: 96 };
const current = computed(() => flightPoint(props.setup, props.frame));
// 以目标帧确定整次拍摄的取景范围，横纵采用相同米尺，播放中不变焦。
const scale = computed(() => {
  const end = flightPoint(props.setup);
  return Math.min(536 / Math.max(end.x, 0.25), 298 / Math.max(end.y, 0.1));
});
const unit = computed(
  () =>
    [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 3, 4, 5].find(
      (n) => n * scale.value >= 58,
    ) ?? 10,
);
const gap = computed(() => unit.value * scale.value);
const px = (n: number) => origin.x + n * scale.value;
const py = (n: number) => origin.y + n * scale.value;
const marks = computed(() => {
  if (!props.expose) {
    return [];
  }
  return Array.from(
    { length: Math.floor(props.frame / props.interval) + 1 },
    (_, i) => flightPoint(props.setup, i * props.interval),
  );
});
// 匀速水平运动与匀加速下落的合轨迹恰是二次贝塞尔曲线。
const arc = computed(() =>
  [
    'M',
    origin.x,
    origin.y,
    'Q',
    px(current.value.x / 2),
    origin.y,
    px(current.value.x),
    py(current.value.y),
  ].join(' '),
);
</script>

<template>
  <div class="board">
    <svg
      viewBox="0 0 780 468"
      role="img"
      :aria-label="`平抛与自由落体对照，${current.t.toFixed(
        2,
      )} 秒。平抛球向右 ${numberText(current.x)} 米，两球都下落 ${numberText(
        current.y,
      )} 米。`"
    >
      <defs>
        <linearGradient :id="`${uid}rail`" x2="0%" y2="100%">
          <stop stop-color="var(--shine)" />
          <stop offset=".18" stop-color="var(--steel)" />
          <stop offset=".42" stop-color="var(--shine)" />
          <stop offset="1" stop-color="var(--steel)" />
        </linearGradient>
        <linearGradient :id="`${uid}post`">
          <stop stop-color="var(--steel)" />
          <stop offset=".48" stop-color="var(--shine)" />
          <stop offset="1" stop-color="var(--steel)" />
        </linearGradient>
        <radialGradient
          v-for="kind in ['amber', 'teal']"
          :id="uid + kind"
          :key="kind"
          cx="30%"
          cy="25%"
          r="80%"
        >
          <stop stop-color="var(--shine)" />
          <stop
            offset=".33"
            :stop-color="kind === 'amber' ? 'var(--gold)' : 'var(--sea)'"
          />
          <stop
            offset=".8"
            :stop-color="kind === 'amber' ? 'var(--rust)' : 'var(--accent)'"
          />
          <stop offset="1" stop-color="var(--deep)" />
        </radialGradient>
        <pattern
          :id="`${uid}grid`"
          :width="gap"
          :height="gap"
          :x="origin.x"
          :y="origin.y"
          patternUnits="userSpaceOnUse"
        >
          <g stroke="var(--steel)" stroke-opacity=".2">
            <path
              v-for="i in 4"
              :key="i"
              :d="`M${(i * gap) / 5} 0V${gap}M0 ${(i * gap) / 5}H${gap}`"
            />
          </g>
          <path
            :d="`M${gap} 0H0V${gap}`"
            fill="none"
            stroke="var(--steel)"
            stroke-opacity=".65"
            stroke-width="2"
          />
        </pattern>
        <pattern
          :id="`${uid}cloth`"
          width="11"
          height="11"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M0 5L5 0M5 11L11 5"
            stroke="var(--sea)"
            stroke-opacity=".4"
            stroke-width="2"
          />
        </pattern>
      </defs>

      <rect width="780" height="468" fill="var(--deep)" />
      <g fill="var(--shine)">
        <circle cx="28" cy="24" r="10" :fill="paint('teal')" />
        <text x="46" y="31">自由落体</text>
        <circle cx="182" cy="24" r="10" :fill="paint('amber')" />
        <text x="200" y="31">平抛</text>
        <text x="764" y="31" text-anchor="end">
          大格 {{ unit }} m · {{ current.t.toFixed(2) }} s
        </text>
      </g>
      <rect x="12" y="48" width="756" height="380" rx="10" fill="var(--wash)" />
      <rect x="27" y="72" width="50" height="341" rx="12" fill="var(--lane)" />
      <path d="M52 96V408" stroke="var(--accent)" stroke-dasharray="4 6" />
      <rect x="172" y="96" width="574" height="314" :fill="paint('grid')" />
      <g fill="var(--ink)">
        <path
          d="M172 409V96H749"
          stroke="var(--ink)"
          stroke-width="2"
          fill="none"
        />
        <path d="M754 96L742 91V101Z" />
        <text x="172" y="78" text-anchor="middle">0</text>
        <text x="751" y="78" text-anchor="end">x</text>
        <text x="138" y="409">y ↓</text>
        <g v-for="i in Math.floor(546 / gap)" :key="`x${i}`">
          <path
            :d="`M${origin.x + i * gap} 87V96`"
            stroke="var(--ink)"
            stroke-width="2"
          />
          <text :x="origin.x + i * gap" y="78" text-anchor="middle">
            {{ numberText(i * unit) }}
          </text>
        </g>
        <g v-for="i in Math.floor(282 / gap)" :key="`y${i}`">
          <path
            :d="`M164 ${origin.y + i * gap}h8`"
            stroke="var(--ink)"
            stroke-width="2"
          />
          <text
            x="158"
            :y="origin.y + i * gap + 6"
            text-anchor="end"
            class="reading"
          >
            {{ numberText(i * unit) }}
          </text>
        </g>
      </g>
      <g stroke="var(--steel)" stroke-width="1.5">
        <rect
          x="90"
          y="61"
          width="13"
          height="348"
          rx="4"
          :fill="paint('post')"
        />
        <rect
          x="42"
          y="65"
          width="65"
          height="12"
          rx="4"
          :fill="paint('rail')"
        />
        <path
          :d="frame ? 'M42 73l-9 10M62 73l9 10' : 'M43 73v15M61 73v15'"
          stroke="var(--ink)"
          stroke-width="4"
        />
        <rect
          x="97"
          y="108"
          width="75"
          height="12"
          rx="3"
          :fill="paint('rail')"
        />
        <rect
          x="84"
          y="102"
          width="28"
          height="24"
          rx="5"
          :fill="paint('post')"
        />
        <circle cx="98" cy="114" r="7" fill="var(--ink)" />
        <path d="M94 118L102 110" stroke="var(--shine)" />
        <rect x="70" y="406" width="57" height="10" rx="3" fill="var(--ink)" />
      </g>
      <path
        d="M172 96V410"
        stroke="var(--rust)"
        stroke-dasharray="5 5"
        stroke-width="2"
      />
      <path
        d="M172 393L163 405L172 420L181 405Z"
        :fill="paint('post')"
        stroke="var(--steel)"
      />
      <rect
        x="196"
        y="410"
        width="560"
        height="13"
        rx="6"
        fill="var(--accent)"
      />
      <rect
        x="196"
        y="410"
        width="560"
        height="13"
        rx="6"
        :fill="paint('cloth')"
      />

      <g v-if="project">
        <path
          :d="`M52 ${py(current.y)}H84M166 ${py(current.y)}H${px(current.x)}V96`"
          stroke="var(--accent)"
          stroke-width="2.5"
          fill="none"
          stroke-dasharray="7 5"
        />
        <path
          :d="`M172 96H${px(current.x)}`"
          stroke="var(--rust)"
          stroke-width="4"
        />
        <circle
          :cx="px(current.x)"
          cy="96"
          r="7"
          fill="var(--gold)"
          stroke="var(--rust)"
          stroke-width="2"
        />
      </g>
      <path
        v-if="expose"
        :d="arc"
        stroke="var(--rust)"
        stroke-opacity=".65"
        fill="none"
        stroke-width="2.5"
      />
      <g v-for="point in marks" :key="point.t" class="exposure">
        <circle cx="52" :cy="py(point.y)" r="5" fill="var(--accent)" />
        <rect
          v-if="project"
          :x="px(point.x) - 3"
          y="92"
          width="6"
          height="8"
          fill="var(--rust)"
        />
        <circle
          :cx="px(point.x)"
          :cy="py(point.y)"
          r="6"
          :fill="paint('amber')"
          stroke="var(--rust)"
        />
      </g>
      <g :transform="`translate(0 ${py(current.y)})`">
        <circle cx="52" r="12" :fill="paint('teal')" />
        <circle :cx="px(current.x)" r="12" :fill="paint('amber')" />
      </g>
      <g fill="var(--shine)" font-size="18">
        <text x="18" y="455">铅垂线 ↓</text>
        <text x="762" y="455" text-anchor="end">
          {{
            expose ? `曝光间隔 ${seconds(interval).toFixed(2)} s` : '曝光关闭'
          }}
          · {{ project ? '分运动投影' : '仅看双球' }}
        </text>
      </g>
    </svg>
  </div>
</template>
<style scoped>
.board {
  --deep: rgb(19 50 56);
  --shine: rgb(255 255 255);
  --steel: rgb(83 115 126);
  --lane: rgb(208 232 225);
  --rust: rgb(158 68 20);
  --sea: rgb(90 231 209);
}

.reading {
  stroke: var(--wash);
  stroke-width: 3px;
  paint-order: stroke;
}

svg {
  display: block;
  width: 100%;
  font-size: 20px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
</style>
