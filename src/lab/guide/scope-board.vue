<script setup lang="ts">
import { computed, useId } from 'vue';

import { numberText } from '../course/topic';
import { scopeReading } from './scope';
const props = defineProps<{
  cursor: number;
  peak: number;
  scale: number;
  start: number;
  state: 'frozen' | 'idle' | 'running';
  step: number;
}>();
const emit = defineEmits<{ move: [time: number] }>();
const id = useId();
const paint = (key: string) => 'url(#' + id + key + ')';
const x = (t: number) => 68 + ((t - props.start) * 56) / props.step;
const y = (a: number) => 206 - (a * 35) / props.scale;
const wave = computed(() =>
  Array.from({ length: 401 }, (_, i) => {
    const t = props.start + (i * props.step) / 40;
    return x(t) + ',' + y(scopeReading(t, props.peak));
  }).join(' '),
);
const point = computed(() => ({
  x: x(props.cursor),
  y: y(scopeReading(props.cursor, props.peak)),
}));
const stateText = { idle: '等待采集', running: '同步扫描', frozen: '已冻结' };

let pointer: number | undefined;
function seek(e: PointerEvent) {
  if (
    pointer === undefined ||
    pointer !== e.pointerId ||
    props.state !== 'frozen'
  ) {
    return;
  }
  const rect = (e.currentTarget as SVGRectElement).getBoundingClientRect();
  if (rect.width) {
    const ratio = Math.max(
      0,
      Math.min(1, (e.clientX - rect.left) / rect.width),
    );
    emit('move', props.start + ratio * 10 * props.step);
  }
}
function down(e: PointerEvent) {
  if (props.state === 'frozen' && e.button === 0 && e.isPrimary !== false) {
    pointer = e.pointerId;
    (e.currentTarget as SVGElement).setPointerCapture?.(pointer);
    seek(e);
  }
}
function up(e: PointerEvent) {
  if (e.pointerId === pointer) {
    pointer = undefined;
  }
}
</script>
<template>
  <svg
    viewBox="0 0 696 410"
    role="img"
    :aria-label="`示波器，${stateText[state]}，水平每格 ${
      step
    } 毫秒，竖直每格 ${scale} 安`"
  >
    <defs>
      <linearGradient :id="`${id}case`" x2="0" y2="1">
        <stop stop-color="var(--rim)" />
        <stop offset=".045" stop-color="var(--metal)" />
        <stop offset=".96" stop-color="var(--frame)" />
        <stop offset="1" stop-color="var(--deep)" />
      </linearGradient>
      <radialGradient :id="`${id}glass`" r=".72">
        <stop stop-color="var(--glass)" />
        <stop offset="1" stop-color="var(--deep)" />
      </radialGradient>
      <pattern
        :id="`${id}grid`"
        width="56"
        height="35"
        patternUnits="userSpaceOnUse"
        x="68"
        y="66"
      >
        <path
          d="M0 35V0H56"
          fill="none"
          stroke="var(--mark)"
          stroke-width="1.4"
        />
        <path
          v-for="j in 4"
          :key="j"
          :d="`M${11.2 * j} 0v2 M0 ${7 * j}h3`"
          stroke="var(--mark)"
        />
      </pattern>
      <clipPath :id="`${id}plot`">
        <rect x="68" y="66" width="560" height="280" />
      </clipPath>
      <clipPath v-if="state === 'running'" :id="`${id}beam`">
        <rect
          x="0"
          y="66"
          width="68"
          height="280"
          class="scan"
          :style="{ animationDuration: `${step / 2}s` }"
        />
      </clipPath>
    </defs>
    <rect x="1" y="1" width="694" height="408" rx="25" :fill="paint('case')" />
    <rect
      x="13"
      y="13"
      width="670"
      height="378"
      rx="19"
      :fill="paint('glass')"
      stroke="var(--deep)"
      stroke-width="4"
    />
    <g fill="var(--panel)">
      <circle
        cx="41"
        cy="39"
        r="6"
        :fill="state === 'idle' ? 'var(--mark)' : 'var(--trace)'"
      />
      <text x="57" y="45">{{ stateText[state] }} · CH 1</text>
      <text x="348" y="45" text-anchor="middle">{{ step }} ms/格</text>
      <text x="656" y="45" text-anchor="end">{{ scale }} A/格</text>
      <text
        v-for="i in 5"
        :key="`y${i}`"
        x="57"
        :y="66 + (i - 1) * 70 + 6"
        text-anchor="end"
      >
        {{ (3 - i) * 2 * scale }}
      </text>
      <text
        v-for="i in 6"
        :key="`x${i}`"
        :x="68 + (i - 1) * 112"
        y="373"
        text-anchor="middle"
      >
        {{ numberText(start + 2 * (i - 1) * step) }}
      </text>
      <text x="654" y="72">A</text>
      <text x="654" y="373">ms</text>
    </g>
    <rect
      x="68"
      y="66"
      width="560"
      height="280"
      :fill="paint('grid')"
      stroke="var(--mark)"
    />
    <path d="M68 206H628" stroke="var(--panel)" stroke-width="2" />
    <path d="M58 202L66 206L58 210Z" fill="var(--trace)" />
    <g
      v-if="state !== 'idle'"
      :clip-path="paint('plot')"
      fill="none"
      stroke="var(--trace)"
    >
      <polyline :points="wave" stroke-width="10" opacity=".12" />
      <polyline :points="wave" stroke-width="5" opacity=".26" />
      <polyline :points="wave" stroke-width="2.5" class="wave" />
      <polyline
        v-if="state === 'running'"
        :points="wave"
        stroke="var(--white)"
        stroke-width="3.5"
        :clip-path="paint('beam')"
        class="beam"
      />
    </g>
    <g v-if="state === 'frozen'" stroke="var(--gold)" stroke-width="2">
      <line
        :x1="point.x"
        :x2="point.x"
        y1="66"
        y2="346"
        stroke-dasharray="5 4"
      />
      <path :d="`M${point.x} 72l-8 -12h16Z`" fill="var(--gold)" />
      <template v-if="point.y >= 66 && point.y <= 346">
        <line
          :x1="68"
          :x2="point.x"
          :y1="point.y"
          :y2="point.y"
          stroke-dasharray="5 4"
        />
        <circle
          :cx="point.x"
          :cy="point.y"
          r="6"
          fill="var(--deep)"
          stroke-width="3"
        />
      </template>
      <rect
        class="probe"
        x="68"
        y="66"
        width="560"
        height="280"
        fill="transparent"
        stroke="none"
        @pointerdown="down"
        @pointermove="seek"
        @pointerup="up"
        @pointercancel="up"
        @lostpointercapture="up"
      />
    </g>
  </svg>
</template>
<style scoped>
svg {
  --rim: hsl(194deg 15% 79%);
  --metal: hsl(193deg 14% 47%);
  --frame: hsl(194deg 18% 28%);
  --deep: hsl(205deg 46% 8%);
  --glass: hsl(191deg 52% 16%);
  --mark: hsl(184deg 27% 37%);
  --trace: hsl(153deg 98% 63%);
  --panel: hsl(172deg 58% 87%);
  --white: hsl(169deg 100% 96%);

  display: block;
  width: 100%;
  font-size: 18px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.probe {
  touch-action: none;
  cursor: crosshair;
}

.scan {
  animation: scan linear infinite;
}

@keyframes scan {
  to {
    transform: translateX(628px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .scan {
    animation: none;
  }

  .beam {
    display: none;
  }
}
</style>
