<script setup lang="ts">
import type { tapeReading } from './tape';

import { computed, useId } from 'vue';

import { numberText } from '../course/topic';
import { frequency, names } from '../ticker/model';

const props = defineProps<{
  cursor: number;
  powered: boolean;
  reading: ReturnType<typeof tapeReading>;
  running: boolean;
  tick: number;
}>();
const emit = defineEmits<{ move: [tick: number] }>();
const uid = useId();
const paint = (id: string) => 'url(#' + uid + id + ')';
let pointer: number | undefined;
const x = (n: number) =>
  48 + (624 * (props.reading.dots[n] ?? 0)) / props.reading.total;
const travel = computed(
  () => (380 * (props.reading.dots[props.tick] ?? 0)) / props.reading.total,
);
const visible = computed(() =>
  props.reading.dots.slice(0, props.powered ? props.tick + 1 : 0),
);
const labels = computed(() =>
  names.map((name) => ({ name, tick: props.reading.model[name] })),
);
const scale = computed(() => {
  const span = props.reading.total;
  const major = [5, 10, 20, 50, 100].find((step) => span / step <= 8) ?? 100;
  return Array.from(
    { length: Math.floor((10 * span) / major) + 1 },
    (_, n) => ({
      x: 48 + (624 * n * major) / (10 * span),
      cm: (n * major) / 10,
      major: n % 10 === 0,
      half: n % 5 === 0,
    }),
  );
});
function seek(event: PointerEvent) {
  const area = event.currentTarget as SVGRectElement;
  const rect = area.getBoundingClientRect();
  if (!rect.width || props.running || !props.powered) {
    return;
  }
  const pos = 16 + (688 * (event.clientX - rect.left)) / rect.width;
  let best = 0;
  for (let n = 1; n <= props.tick; n++) {
    if (Math.abs(pos - x(n)) < Math.abs(pos - x(best))) {
      best = n;
    }
  }
  emit('move', best);
}
function start(event: PointerEvent) {
  if (
    event.button === 0 &&
    event.isPrimary !== false &&
    !props.running &&
    props.powered
  ) {
    pointer = event.pointerId;
    (event.currentTarget as SVGElement).setPointerCapture?.(event.pointerId);
    seek(event);
  }
}
function drag(event: PointerEvent) {
  if (pointer !== undefined && pointer === event.pointerId) {
    seek(event);
  }
}
function stop(event: PointerEvent) {
  if (pointer === event.pointerId) {
    pointer = undefined;
  }
}
</script>
<template>
  <svg
    viewBox="0 0 720 400"
    role="img"
    aria-label="打点计时器与匀加速小车。下方将纸带按打点先后从左到右展开，刻度单位为厘米。"
  >
    <defs>
      <linearGradient :id="`${uid}steel`" x2="0" y2="1">
        <stop stop-color="hsl(198 13% 64%)" />
        <stop offset=".28" stop-color="hsl(200 29% 94%)" />
        <stop offset=".5" stop-color="hsl(200 15% 74%)" />
        <stop offset=".55" stop-color="hsl(195 14% 48%)" />
        <stop offset="1" stop-color="hsl(204 19% 31%)" />
      </linearGradient>
      <linearGradient :id="`${uid}box`" x2=".3" y2="1">
        <stop stop-color="hsl(176 39% 42%)" />
        <stop offset="1" stop-color="hsl(183 60% 19%)" />
      </linearGradient>
      <linearGradient :id="`${uid}car`" x2="0" y2="1">
        <stop stop-color="hsl(45 98% 77%)" />
        <stop offset=".3" stop-color="hsl(37 90% 59%)" />
        <stop offset="1" stop-color="hsl(23 79% 42%)" />
      </linearGradient>
      <linearGradient :id="`${uid}ruler`" x2="0" y2="1">
        <stop stop-color="hsl(50 87% 91%)" />
        <stop offset=".85" stop-color="hsl(41 72% 79%)" />
        <stop offset="1" stop-color="hsl(35 43% 67%)" />
      </linearGradient>
      <g :id="`${uid}wheel`">
        <circle r="16" fill="var(--rubber)" />
        <circle r="11" :fill="paint('steel')" />
        <path d="M-9 0H9 M0 -9V9" stroke="var(--rubber)" stroke-width="3" />
        <circle r="4" fill="var(--paper)" />
      </g>
    </defs>
    <rect width="720" height="400" fill="var(--wash)" />
    <path d="M12 166H708V184H12z" :fill="paint('steel')" />
    <path d="M28 184h43l-5 7H33zM649 184h43l-5 7h-33z" fill="var(--rubber)" />
    <path
      d="M220 176H701"
      stroke="var(--paper)"
      stroke-width="2"
      stroke-dasharray="2 12"
    />
    <g fill="var(--ink)" font-size="17">
      <text x="226" y="32">过 A 时速度 1 m/s</text>
      <text x="694" y="32" text-anchor="end">匀加速直线运动 →</text>
    </g>
    <g :fill="paint('box')">
      <rect x="16" y="19" width="94" height="88" rx="9" />
      <rect x="117" y="148" width="98" height="18" rx="5" />
      <rect x="120" y="65" width="21" height="93" rx="5" />
      <rect x="120" y="58" width="77" height="43" rx="7" />
    </g>
    <text x="63" y="48" fill="var(--paper)" text-anchor="middle" font-size="18">
      {{ frequency }} Hz
    </text>
    <circle
      cx="62"
      cy="68"
      r="7"
      :fill="powered ? 'var(--led)' : 'var(--rubber)'"
      stroke="var(--paper)"
    />
    <path
      d="M33 90C0 90 6 55 10 28S55 9 90 9Q145 8 145 61"
      fill="none"
      stroke="var(--wire)"
      stroke-width="4"
    />
    <path
      d="M92 90C132 84 92 32 132 32Q165 31 179 60"
      fill="none"
      stroke="var(--rubber)"
      stroke-width="4"
    />
    <circle
      v-for="cx in [33, 92]"
      :key="cx"
      :cx="cx"
      cy="90"
      r="6"
      fill="var(--rubber)"
      stroke="var(--paper)"
    />
    <rect x="129" y="66" width="57" height="27" rx="4" :fill="paint('steel')" />
    <path
      d="M140 69v21m7-21v21m7-21v21m7-21v21m7-21v21m7-21v21"
      stroke="var(--copper)"
      stroke-width="5"
    />
    <path
      d="M16 126H181"
      stroke="var(--steel-edge)"
      stroke-width="2"
      fill="none"
    />
    <rect
      x="16"
      y="124"
      :width="223 + travel"
      height="14"
      rx="2"
      fill="var(--paper)"
      stroke="var(--steel-edge)"
    />
    <circle
      v-for="(d, i) in visible"
      :key="i"
      :cx="171 + travel - (380 * d) / reading.total"
      cy="131"
      r="1.9"
      fill="var(--rubber)"
    />
    <ellipse cx="171" cy="121" rx="25" ry="5" fill="var(--carbon)" />
    <path
      d="M166 101v12l5 8 5-8v-12"
      :transform="`translate(0 ${running && tick % 2 ? -6 : 0})`"
      fill="var(--rubber)"
    />
    <rect x="142" y="139" width="57" height="9" :fill="paint('steel')" />
    <g :transform="`translate(${226 + travel} 0)`">
      <path d="M0 129H111" stroke="var(--rubber)" stroke-width="11" />
      <rect
        x="4"
        y="100"
        width="99"
        height="35"
        rx="5"
        :fill="paint('car')"
        stroke="var(--copper)"
      />
      <path d="M7 103l9-8h84l3 8" :fill="paint('ruler')" />
      <rect x="15" y="110" width="36" height="13" rx="3" fill="var(--rubber)" />
      <path
        d="M24 116h18m22-2h27m-27 5h27"
        stroke="var(--paper)"
        stroke-width="2"
      />
      <use
        v-for="cx in [25, 82]"
        :key="cx"
        :href="`#${uid}wheel`"
        :transform="`translate(${cx} 150) rotate(${
          (travel * 180) / (16 * Math.PI)
        })`"
      />
    </g>
    <g font-size="18" fill="var(--ink)">
      <text x="22" y="223">纸带展开 · 按时间顺序 →</text>
      <text x="694" y="223" text-anchor="end">刻度 / cm</text>
    </g>
    <rect
      x="20"
      y="263"
      width="680"
      height="51"
      rx="3"
      fill="var(--paper)"
      stroke="var(--line)"
    />
    <path
      d="M24 289H696"
      stroke="var(--steel-edge)"
      stroke-dasharray="4 6"
      opacity=".45"
    />
    <rect
      x="20"
      y="315"
      width="680"
      height="65"
      rx="4"
      :fill="paint('ruler')"
    />
    <g
      v-for="line in scale"
      :key="line.cm"
      :transform="`translate(${line.x} 315)`"
      fill="var(--rubber)"
    >
      <path
        v-if="line.major"
        d="M0 0V31"
        stroke="var(--rubber)"
        stroke-width="2"
      />
      <path v-else-if="line.half" d="M0 0V21" stroke="var(--rubber)" />
      <path v-else d="M0 0V12" stroke="var(--rubber)" />
      <text v-if="line.major" y="53" text-anchor="middle" font-size="18">
        {{ line.cm }}
      </text>
    </g>
    <g v-if="powered">
      <circle
        v-for="(_, i) in visible"
        :key="i"
        class="dot"
        :cx="x(i)"
        cy="289"
        :r="Math.min(3, 0.39 * (x(1) - x(0)))"
        fill="var(--carbon)"
      />
      <g
        v-for="m in labels"
        :key="m.name"
        :transform="`translate(${x(m.tick)} 0)`"
      >
        <g v-if="m.tick <= tick" text-anchor="middle">
          <circle
            cy="289"
            r="6.5"
            fill="none"
            stroke="var(--copper)"
            stroke-width="2"
          />
          <path
            d="M0 263V281 M0 298V315"
            stroke="var(--copper)"
            stroke-dasharray="4 2"
            stroke-width="2"
          />
          <text y="253" fill="var(--ink)" font-size="19" font-weight="700">
            {{ m.name }} · {{ numberText(reading.dots[m.tick] ?? 0) }}
          </text>
        </g>
      </g>
      <g :transform="`translate(${x(cursor)} 289)`">
        <path d="M0 -24V-6M0 6V51" stroke="var(--wire)" stroke-width="2" />
        <path d="M-7 25L0 14 7 25z" fill="var(--wire)" />
      </g>
    </g>
    <rect
      v-if="powered && !running"
      class="probe"
      x="16"
      y="232"
      width="688"
      height="155"
      fill="transparent"
      @pointerdown="start"
      @pointermove="drag"
      @pointerup="stop"
      @pointercancel="stop"
      @lostpointercapture="stop"
    />
  </svg>
</template>
<style scoped>
svg {
  --paper: hsl(42deg 60% 99%);
  --rubber: hsl(203deg 23% 19%);
  --wire: hsl(4deg 77% 48%);
  --led: hsl(102deg 87% 65%);
  --copper: hsl(22deg 67% 38%);
  --carbon: hsl(252deg 34% 27%);
  --steel-edge: hsl(198deg 14% 60%);

  display: block;
  width: 100%;
  user-select: none;
}

.probe {
  touch-action: pan-y;
  cursor: ew-resize;
}
</style>
