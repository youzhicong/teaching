<script setup lang="ts">
import type { WireGauge } from './wire-gauge';

import { computed, useId } from 'vue';

import { shown } from '../course/topic';
import { gaugeState } from './wire-gauge';

const props = defineProps<{
  gap: number;
  inserted: boolean;
  left: boolean;
  right: boolean;
  setup: WireGauge;
}>();
const emit = defineEmits<{
  clip: [side: 'left' | 'right'];
  move: [gap: number];
}>();
const state = computed(() => gaugeState(props.setup));
const uid = useId();
const paint = (name: string) => 'url(#' + uid + name + ')';
const indicated = computed(() => props.gap + props.setup.offset);
const edge = computed(() => 66 + indicated.value * 0.15 + 1.3);
const jaw = computed(() => 144 + props.gap * 0.078);
const cylinder = computed(() => 435 + indicated.value * 0.078);
const ticks = computed(() => {
  const line = indicated.value / 10;
  return Array.from({ length: 17 }, (_, i) => {
    const k = Math.round(line) + i - 8;
    return { k, label: ((k % 50) + 50) % 50, y: 396 + (line - k) * 11 };
  });
});
const screens = [
  { side: 'left', x: 506 },
  { side: 'right', x: 744 },
] as const;
let drag: undefined | { gap: number; id: number; y: number };
function start(e: PointerEvent) {
  if (drag || e.button !== 0) {
    return;
  }
  drag = { id: e.pointerId, y: e.clientY, gap: props.gap };
  (e.currentTarget as SVGElement).setPointerCapture?.(e.pointerId);
}
function move(e: PointerEvent) {
  if (drag?.id !== e.pointerId) {
    return;
  }
  emit(
    'move',
    drag.gap + Math.round((drag.y - e.clientY) * (e.shiftKey ? 1 : 5)),
  );
}
function stop(e: PointerEvent) {
  if (drag?.id === e.pointerId) {
    drag = undefined;
  }
}
function key(e: KeyboardEvent) {
  const step = e.shiftKey ? 1 : 10;
  const values: Record<string, number> = {
    ArrowDown: props.gap - step,
    ArrowLeft: props.gap - step,
    ArrowUp: props.gap + step,
    ArrowRight: props.gap + step,
    Home: 0,
    End: 1500,
  };
  if (Object.hasOwn(values, e.key)) {
    e.preventDefault();
    emit('move', values[e.key] ?? props.gap);
  }
}
</script>
<template>
  <svg
    viewBox="0 0 810 525"
    class="micrometer"
    role="group"
    aria-label="金属丝直径和电阻测量装置"
  >
    <defs>
      <linearGradient :id="`${uid}steel`" x2="0" y2="1">
        <stop stop-color="var(--metal)" />
        <stop offset=".26" stop-color="var(--shine)" />
        <stop offset=".52" stop-color="var(--silver)" />
        <stop offset=".86" stop-color="var(--metal)" />
        <stop offset="1" stop-color="var(--silver)" />
      </linearGradient>
      <linearGradient :id="`${uid}wire`">
        <stop stop-color="var(--shade)" />
        <stop offset=".35" stop-color="var(--shine)" />
        <stop
          offset=".55"
          :stop-color="setup.metal ? 'var(--silver)' : 'var(--copper)'"
        />
        <stop offset="1" stop-color="var(--shade)" />
      </linearGradient>
      <linearGradient :id="`${uid}enamel`" x2="0" y2="1">
        <stop stop-color="var(--aqua)" />
        <stop offset=".4" stop-color="var(--ocean)" />
        <stop offset="1" stop-color="var(--navy)" />
      </linearGradient>
      <pattern
        :id="`${uid}grip`"
        width="10"
        height="10"
        patternUnits="userSpaceOnUse"
        :y="indicated / 3"
      >
        <path
          d="M0 0L10 10M0 10L10 0"
          stroke="var(--navy)"
          stroke-width="1.1"
          opacity=".6"
        />
      </pattern>
    </defs>
    <rect width="810" height="525" rx="12" fill="var(--night)" />
    <text x="24" y="34" class="light">螺旋测微器 · 每圈 0.5 mm</text>
    <text x="786" y="34" text-anchor="end" class="light">
      上下拖动微分筒，向下收紧
    </text>
    <g v-if="setup.parts.includes('螺旋测微器')">
      <path
        d="M93 110V169C93 248 315 248 315 169V110"
        stroke="var(--shadow)"
        stroke-width="59"
        fill="none"
      />
      <path
        d="M93 106V163C93 242 315 242 315 163V106"
        :stroke="paint('enamel')"
        stroke-width="54"
        fill="none"
      />
      <path
        d="M79 126V167C79 255 329 255 329 167V126"
        stroke="var(--aqua)"
        opacity=".4"
        stroke-width="2"
        fill="none"
      />
      <rect
        x="140"
        y="196"
        width="127"
        height="42"
        rx="17"
        fill="var(--navy)"
        stroke="var(--metal)"
      />
      <text x="204" y="224" text-anchor="middle" class="light">0.01 mm</text>
      <rect
        x="68"
        y="82"
        width="76"
        height="48"
        rx="5"
        :fill="paint('steel')"
      />
      <rect x="139" y="82" width="5" height="48" fill="var(--shine)" />
      <rect
        :x="jaw"
        y="86"
        :width="326 - jaw"
        height="40"
        :fill="paint('steel')"
      />
      <rect :x="jaw" y="86" width="5" height="40" fill="var(--shine)" />
      <rect
        x="279"
        y="66"
        width="74"
        height="80"
        rx="11"
        :fill="paint('enamel')"
      />
      <rect
        x="350"
        y="72"
        :width="cylinder - 350"
        height="68"
        :fill="paint('steel')"
      />
      <path :d="`M362 106H${cylinder}`" class="rule" />
      <path
        v-for="i in 4"
        :key="i"
        v-show="435 + (i - 1) * 39 <= cylinder"
        :d="`M${435 + (i - 1) * 39} 106v${i % 2 ? -24 : 20}`"
        class="rule"
      />
      <g v-if="inserted && setup.parts.includes('金属丝')">
        <rect
          x="144"
          y="49"
          :width="state.diameter * 0.078"
          height="124"
          rx="4"
          :fill="paint('wire')"
        />
        <ellipse
          :cx="144 + state.diameter * 0.039"
          cy="49"
          :rx="state.diameter * 0.039"
          ry="5"
          :fill="setup.metal ? 'var(--silver)' : 'var(--copper)'"
        />
      </g>
      <g
        class="handle"
        :transform="`translate(${cylinder} 106)`"
        role="slider"
        aria-label="微分筒，向下收紧，向上松开"
        tabindex="0"
        aria-valuemin="0"
        aria-valuemax="1500"
        :aria-valuenow="gap"
        :aria-valuetext="
          gap === 0 ? '测量面闭合' : '用上下方向键微调，Home 收紧，End 松开'
        "
        @pointerdown="start"
        @pointermove="move"
        @pointerup="stop"
        @pointercancel="stop"
        @lostpointercapture="stop"
        @keydown="key"
      >
        <path d="M0 -36L43 -51H142V51H43L0 36Z" :fill="paint('steel')" />
        <path
          v-for="t in ticks"
          :key="t.k"
          :d="`M0 ${(t.y - 396) * 0.38}h${t.label % 5 ? 19 : 33}`"
          class="rule"
        />
        <rect x="68" y="-51" width="74" height="102" :fill="paint('grip')" />
        <rect x="142" y="-26" width="34" height="52" :fill="paint('steel')" />
        <rect
          x="169"
          y="-34"
          width="54"
          height="68"
          rx="6"
          :fill="paint('steel')"
        />
        <rect
          x="169"
          y="-34"
          width="54"
          height="68"
          rx="6"
          :fill="paint('grip')"
        />
      </g>
      <path
        :d="`M${cylinder} 155L${cylinder} 190H400L360 253`"
        stroke="var(--gold)"
        stroke-dasharray="6 4"
        stroke-width="2"
        fill="none"
      />
      <text x="777" y="219" class="light" text-anchor="end">
        {{ inserted ? '测量试样' : '空夹校零' }}
      </text>
      <rect
        x="17"
        y="255"
        width="423"
        height="252"
        rx="14"
        fill="var(--navy)"
      />
      <text x="36" y="285" class="light">刻度放大 · 从红色基准线读数</text>
      <rect
        x="33"
        y="312"
        width="390"
        height="167"
        rx="3"
        fill="var(--scale)"
      />
      <g v-for="i in [0, 1, 2, 3]" :key="i">
        <path
          v-if="i * 500 <= indicated"
          :d="`M${66 + 75 * i} 396v${i % 2 ? 39 : -41}`"
          class="rule"
        />
        <text
          v-if="i % 2 === 0 && i * 500 <= indicated"
          :x="53 + 75 * i"
          y="345"
        >
          {{ i / 2 }}
        </text>
      </g>
      <path
        :d="`M${edge} 312 L${edge + 100} 292 H423V495H${edge + 100}L${
          edge
        } 479Z`"
        :fill="paint('steel')"
      />
      <path :d="`M${edge} 312V479`" class="rule" />
      <g v-for="t in ticks" :key="t.k">
        <path
          v-if="t.y >= 315 && t.y <= 477"
          :d="`M${edge} ${t.y}h${t.label % 5 ? 27 : 51}`"
          class="rule"
        />
        <text
          v-if="t.label % 5 === 0 && t.y > 311 && t.y < 481"
          :x="edge + 58"
          :y="t.y + 6"
        >
          {{ t.label }}
        </text>
      </g>
      <path :d="`M34 396H${edge + 50}`" class="datum" />
      <path d="M34 390L45 396L34 402Z" fill="var(--red)" />
    </g>
    <text v-else x="405" y="137" text-anchor="middle" class="light">
      待装配 · 螺旋测微器
    </text>
    <rect x="456" y="255" width="337" height="252" rx="14" fill="var(--navy)" />
    <g v-if="setup.parts.includes('电阻表')">
      <rect
        x="518"
        y="274"
        width="214"
        height="86"
        rx="12"
        fill="var(--gold)"
      />
      <rect x="531" y="284" width="188" height="45" rx="4" fill="var(--lcd)" />
      <text x="625" y="315" text-anchor="middle" class="digits">
        {{
          left && right && setup.parts.includes('金属丝')
            ? shown(state.ohms, 'Ω')
            : 'OL'
        }}
      </text>
      <text x="625" y="352" text-anchor="middle" font-size="15">电阻表</text>
    </g>
    <text v-else x="625" y="316" class="light" text-anchor="middle">
      待装配 · 电阻表
    </text>
    <g v-if="setup.parts.includes('金属丝')">
      <path
        d="M488 445H762"
        :stroke="setup.metal ? 'var(--silver)' : 'var(--copper)'"
        :stroke-width="state.diameter / 100 + 2"
        stroke-linecap="round"
      />
      <text x="625" y="491" class="light" text-anchor="middle">
        {{ state.metal.name }} · {{ setup.length }} m
      </text>
      <path
        v-if="setup.parts.includes('刻度尺')"
        d="M506 456V466H744V456M625 459V466"
        stroke="var(--light)"
        fill="none"
      />
    </g>
    <g v-for="item in screens" :key="item.side">
      <g
        v-if="
          setup.parts.includes('鳄鱼夹') &&
          setup.parts.includes('导线') &&
          setup.parts.includes('电阻表')
        "
        class="clip"
        role="button"
        tabindex="0"
        :aria-pressed="props[item.side]"
        :aria-label="item.side === 'left' ? '左接线夹' : '右接线夹'"
        @click="emit('clip', item.side)"
        @keydown.enter.prevent="emit('clip', item.side)"
        @keydown.space.prevent="emit('clip', item.side)"
      >
        <path
          :d="`M${item.side === 'left' ? 550 : 700} 348 Q${item.x} 351 ${
            item.x
          } ${props[item.side] ? 412 : 389}`"
          :stroke="item.side === 'left' ? 'var(--shadow)' : 'var(--red)'"
          stroke-width="7"
          fill="none"
        />
        <circle
          :cx="item.side === 'left' ? 550 : 700"
          cy="348"
          r="7"
          :fill="item.side === 'left' ? 'var(--shadow)' : 'var(--red)'"
        />
        <g :transform="`translate(${item.x} ${props[item.side] ? 440 : 411})`">
          <rect x="-22" y="-34" width="44" height="46" fill="transparent" />
          <path d="M-9 -22L-4 8H4L9 -22Z" :fill="paint('steel')" />
          <rect
            x="-12"
            y="-39"
            width="24"
            height="25"
            rx="6"
            :fill="item.side === 'left' ? 'var(--shadow)' : 'var(--red)'"
            stroke="var(--silver)"
          />
        </g>
      </g>
    </g>
  </svg>
</template>
<style scoped>
.micrometer {
  --night: rgb(13 36 48);
  --navy: rgb(24 58 72);
  --ocean: rgb(13 103 115);
  --metal: rgb(113 139 152);
  --silver: rgb(189 208 216);
  --shine: rgb(244 252 254);
  --aqua: rgb(66 185 184);
  --shadow: rgb(6 21 31);
  --shade: rgb(89 48 28);
  --light: rgb(218 240 245);
  --copper: rgb(210 128 73);
  --red: rgb(196 53 37);
  --scale: rgb(234 239 235);
  --lcd: rgb(184 212 182);

  display: block;
  width: 100%;
  min-width: 600px;
  font-size: 19px;
  font-weight: 600;
  user-select: none;
  fill: var(--shadow);
}

.rule {
  stroke: var(--shadow);
  stroke-width: 1.5;
}

.light {
  fill: var(--light);
}

.digits {
  font-family: monospace;
  font-size: 25px;
  font-variant-numeric: tabular-nums;
}

.datum {
  opacity: 0.8;
  stroke: var(--red);
  stroke-width: 1.6;
}

.handle {
  touch-action: none;
  cursor: ns-resize;
}

.clip {
  cursor: pointer;
}

.handle:focus-visible,
.clip:focus-visible {
  outline: 3px solid var(--gold);
}
</style>
