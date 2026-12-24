<script setup lang="ts">
import type { Axis, Setup } from './model';

import { computed, ref, useId } from 'vue';

const props = defineProps<{
  levels: number[];
  locked: boolean;
  masked: boolean;
  setup: Setup;
}>();
const emit = defineEmits<{ angle: [number]; middle: [number] }>();

interface Holder {
  name: string;
  knob?: Axis;
  value?: number;
  color: string;
}
const id = useId();
const plot = ref<SVGSVGElement>();
const drag = ref<{ key: Axis; pointer: number; x: number }>();
const center = 144;
const x = (i: number) => 194 + 207 * i;
const paint = (name: string) => `url(#${id}-${name})`;
const plates = computed(() => {
  const { angle, middle, placement } = props.setup;
  const first: Holder = { name: '起偏片', value: 0, color: 'var(--first)' };
  const analyzer: Holder = {
    name: '检偏片',
    knob: 'angle',
    value: angle,
    color: 'var(--analyzer)',
  };
  const extra: Holder = {
    name: '附加片',
    knob: 'middle',
    value: middle,
    color: 'var(--extra)',
  };
  const empty: Holder = { name: '空架', color: 'var(--pale)' };
  if (placement === 'after') {
    return [first, analyzer, extra];
  }
  return [first, placement === 'between' ? extra : empty, analyzer];
});

// 明暗仅供定性观察，所有工位使用同一最大强度；遮挡时不绘制第一片后的光束。
const beams = computed(() =>
  [74, ...plates.value.map((_, i) => x(i))].map((left, i) => {
    const level = props.levels[i] ?? 0;
    const hidden = props.masked && i > 0;
    const brightness = hidden
      ? 0
      : Math.sqrt(Math.min(1, Math.max(0, level) / 10));
    return { left, width: (i === 3 ? 762 : x(i)) - left, brightness };
  }),
);
const spot = computed(() => beams.value[3]?.brightness ?? 0);
function change(key: Axis, value: number) {
  const n = Math.max(0, Math.min(180, value));
  if (props.locked || props.setup[key] === n) {
    return;
  }
  if (key === 'middle') {
    emit('middle', n);
  } else {
    emit('angle', n);
  }
}
function turn(e: PointerEvent) {
  const state = drag.value;
  const matrix = plot.value?.getScreenCTM();
  if (!state || props.locked || e.pointerId !== state.pointer || !matrix) {
    return;
  }
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    matrix.inverse(),
  );
  const dx = p.x - state.x;
  const dy = center - p.y;
  if (Math.hypot(dx, dy) < 8) {
    return;
  }
  // 透振轴为直线，拨动下半圈时映射到同一条直线的上半圈读数。
  const angle = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
  if (angle === -180) {
    change(state.key, 180);
    return;
  }
  change(state.key, angle < 0 ? angle + 180 : angle);
}
function begin(e: PointerEvent, key: Axis | undefined, i: number) {
  if (!key || props.locked || drag.value || e.button !== 0) {
    return;
  }
  drag.value = { key, pointer: e.pointerId, x: x(i) };
  plot.value?.setPointerCapture(e.pointerId);
  turn(e);
}
function finish(e: PointerEvent) {
  if (e.pointerId === drag.value?.pointer) {
    drag.value = undefined;
  }
}
function step(e: KeyboardEvent, key: Axis | undefined) {
  if (!key || props.locked) {
    return;
  }
  const angle = props.setup[key];
  const values: Record<string, number> = {
    ArrowLeft: angle - 1,
    ArrowDown: angle - 1,
    ArrowRight: angle + 1,
    ArrowUp: angle + 1,
    Home: 0,
    End: 180,
    PageUp: angle + 15,
    PageDown: angle - 15,
  };
  const target = values[e.key];
  if (target !== undefined) {
    e.preventDefault();
    change(key, target);
  }
}
</script>
<template>
  <svg
    ref="plot"
    class="polar-rail"
    viewBox="0 0 900 330"
    role="group"
    aria-label="光从左向右传播，透振轴按正视图绘制"
    @pointermove="turn"
    @pointerup="finish"
    @pointercancel="finish"
    @lostpointercapture="finish"
  >
    <defs>
      <linearGradient :id="`${id}-back`" x2="0" y2="1">
        <stop stop-color="var(--case)" />
        <stop offset=".67" stop-color="var(--night)" />
        <stop offset=".68" stop-color="var(--rim)" />
        <stop offset="1" stop-color="var(--night)" />
      </linearGradient>
      <linearGradient :id="`${id}-steel`" x2=".35" y2="1">
        <stop stop-color="var(--shine)" />
        <stop offset=".25" stop-color="var(--steel)" />
        <stop offset=".46" stop-color="var(--rim)" />
        <stop offset=".8" stop-color="var(--steel)" />
        <stop offset="1" stop-color="var(--shine)" />
      </linearGradient>
      <linearGradient :id="`${id}-post`">
        <stop stop-color="var(--rim)" />
        <stop offset=".36" stop-color="var(--shine)" />
        <stop offset=".58" stop-color="var(--steel)" />
        <stop offset="1" stop-color="var(--rim)" />
      </linearGradient>
      <linearGradient :id="`${id}-glass`" x2=".35" y2="1">
        <stop stop-color="var(--glass)" />
        <stop offset=".34" stop-color="var(--case)" />
        <stop offset="1" stop-color="var(--night)" />
      </linearGradient>
      <linearGradient :id="`${id}-glow`" x2="0" y2="1">
        <stop stop-color="var(--ray)" stop-opacity="0" />
        <stop offset=".37" stop-color="var(--ray)" stop-opacity=".3" />
        <stop offset=".5" stop-color="var(--light)" stop-opacity=".8" />
        <stop offset=".63" stop-color="var(--ray)" stop-opacity=".3" />
        <stop offset="1" stop-color="var(--ray)" stop-opacity="0" />
      </linearGradient>
      <radialGradient :id="`${id}-spot`">
        <stop stop-color="var(--light)" />
        <stop offset=".35" stop-color="var(--ray)" />
        <stop offset=".42" stop-color="var(--ray)" stop-opacity=".62" />
        <stop offset="1" stop-color="var(--ray)" stop-opacity="0" />
      </radialGradient>
    </defs>
    <rect width="900" height="330" rx="17" :fill="paint('back')" />
    <g fill="none" stroke="var(--steel)" stroke-opacity=".18">
      <path
        v-for="i in 14"
        :key="i"
        :d="`M${i * 60} 224l${(i - 7.5) * 3} 56`"
      />
      <path d="M0 236H900M0 252H900" />
    </g>
    <g :fill="paint('steel')">
      <rect x="14" y="264" width="872" height="17" rx="3" />
      <rect x="14" y="268" width="872" height="9" fill="var(--night)" />
      <path
        v-for="n in 86"
        :key="n"
        :d="`M${15 + n * 10} 276v${n % 5 === 0 ? -7 : -4}`"
        stroke="var(--steel)"
        stroke-width="2"
      />
    </g>
    <g
      v-for="cx in [50, x(0), x(1), x(2), 818]"
      :key="cx"
      :transform="`translate(${cx} 0)`"
    >
      <rect x="-9" y="166" width="18" height="92" :fill="paint('post')" />
      <rect
        x="-15"
        y="229"
        width="30"
        height="20"
        rx="3"
        :fill="paint('post')"
      />
      <path d="M-29 247H29L35 255H-35Z" :fill="paint('steel')" />
      <rect
        x="-35"
        y="254"
        width="70"
        height="11"
        rx="2"
        fill="var(--night)"
        stroke="var(--steel)"
      />
      <circle
        v-for="dx in [-24, 24]"
        :key="dx"
        :cx="dx"
        cy="259"
        r="3"
        fill="var(--steel)"
      />
    </g>
    <g
      v-for="beam in beams"
      :key="beam.left"
      :transform="`translate(${beam.left} ${center})`"
    >
      <g v-if="beam.brightness" :opacity="beam.brightness">
        <rect y="-29" :width="beam.width" height="58" :fill="paint('glow')" />
        <line :x2="beam.width" stroke="var(--light)" stroke-width="4" />
      </g>
    </g>
    <g transform="translate(50 144)">
      <rect
        x="-35"
        y="-42"
        width="58"
        height="84"
        rx="8"
        :fill="paint('steel')"
      />
      <rect x="-28" y="-35" width="45" height="70" rx="5" fill="var(--night)" />
      <rect
        x="14"
        y="-25"
        width="22"
        height="50"
        rx="3"
        :fill="paint('steel')"
      />
      <ellipse cx="36" rx="5" ry="21" fill="var(--ray)" />
      <g transform="translate(-7 0)" stroke="var(--ray)" stroke-width="3">
        <path d="M-16 0H16" />
        <path
          v-if="setup.natural"
          d="M0 -16V16 M-11 -11L11 11 M11 -11L-11 11"
        />
      </g>
    </g>
    <text x="53" y="40">{{ setup.natural ? '自然光' : '线偏振光' }}</text>
    <g
      v-for="(plate, i) in plates"
      :key="i"
      :transform="`translate(${x(i)} ${center})`"
    >
      <text y="-104" :fill="plate.color">
        {{ plate.name }}
        <tspan v-if="plate.value !== undefined" dx="9">
          {{ plate.value }}°
        </tspan>
      </text>
      <g v-if="plate.value === undefined" fill="none" stroke="var(--steel)">
        <circle r="73" stroke-width="3" stroke-dasharray="7 7" />
        <path
          d="M-42 63Q0 92 42 63"
          :stroke="paint('steel')"
          stroke-width="10"
        />
      </g>
      <g
        v-else
        :data-knob="plate.knob"
        :class="{ turnable: plate.knob && !locked }"
        :role="plate.knob ? 'slider' : 'img'"
        :aria-label="plate.knob ? `${plate.name}转盘` : '起偏片固定在 0°'"
        :aria-valuenow="plate.knob ? plate.value : undefined"
        :aria-valuetext="plate.knob ? `${plate.value}°` : undefined"
        :aria-valuemin="plate.knob ? 0 : undefined"
        :aria-valuemax="plate.knob ? 180 : undefined"
        :aria-disabled="plate.knob ? locked : undefined"
        :tabindex="plate.knob && !locked ? 0 : -1"
        @pointerdown.prevent="begin($event, plate.knob, i)"
        @keydown="step($event, plate.knob)"
      >
        <title v-if="plate.knob && !locked">
          拖动{{ plate.name }}，方向键微调 1°
        </title>
        <circle
          r="80"
          fill="var(--night)"
          stroke="var(--rim)"
          stroke-width="3"
        />
        <circle
          class="focus"
          r="76"
          :stroke="paint('steel')"
          stroke-width="6"
          fill="var(--night)"
        />
        <g stroke="var(--shine)">
          <path
            v-for="k in 72"
            :key="k"
            :transform="`rotate(${k * 5})`"
            :d="k % 3 === 0 ? 'M0 -73v10' : 'M0 -73v5'"
            :stroke-width="k % 3 === 0 ? 2.5 : 1"
          />
        </g>
        <circle
          r="60"
          :fill="paint('glass')"
          :stroke="plate.color"
          stroke-width="1.5"
        />
        <path
          d="M-49 -24Q-26 -62 17 -51Q-18 -38 -49 -24"
          fill="white"
          fill-opacity=".17"
        />
        <path
          d="M-57 0H57M0 -57V57"
          stroke="white"
          stroke-dasharray="3 4"
          stroke-opacity=".38"
          fill="none"
        />
        <g
          :transform="`rotate(${-plate.value})`"
          :stroke="plate.color"
          stroke-linecap="round"
        >
          <line
            v-for="k in [-4, -3, -2, -1, 1, 2, 3, 4]"
            :key="k"
            :x1="-Math.sqrt(3025 - (k * 11) ** 2)"
            :x2="Math.sqrt(3025 - (k * 11) ** 2)"
            :y1="k * 11"
            :y2="k * 11"
            stroke-width="2"
            opacity=".24"
          />
          <path d="M-62 0H62" stroke-width="5" />
          <circle cx="-62" r="5" :fill="plate.color" />
          <g v-if="plate.knob">
            <circle cx="62" r="16" :fill="plate.color" opacity=".23" />
            <circle
              cx="62"
              r="10"
              :fill="plate.color"
              stroke="white"
              stroke-width="2"
            />
            <circle cx="62" r="4" fill="var(--night)" stroke="none" />
          </g>
        </g>
      </g>
    </g>
    <g transform="translate(818 144)">
      <text y="-104">接收屏</text>
      <rect
        x="-67"
        y="-78"
        width="134"
        height="156"
        rx="9"
        :fill="paint('steel')"
      />
      <rect
        x="-60"
        y="-71"
        width="120"
        height="142"
        rx="5"
        fill="var(--night)"
      />
      <g v-if="!masked">
        <g stroke="var(--rim)" fill="none">
          <circle r="38" stroke-dasharray="3 6" />
          <path d="M-51 0H-32M32 0H51M0 -51V-32M0 32V51" />
        </g>
        <circle
          v-if="spot"
          data-spot="screen"
          :opacity="spot"
          :fill="paint('spot')"
          r="59"
        />
      </g>
      <g v-else>
        <rect
          x="-55"
          y="-66"
          width="110"
          height="132"
          rx="3"
          fill="var(--rim)"
        />
        <text y="7">已遮挡</text>
      </g>
    </g>
    <g fill="var(--pale)" font-size="19">
      <text x="450" y="314">水平向右为 0°，逆时针为正</text>
      <text x="75" y="314">光路方向</text>
      <path
        d="M128 307H240L230 300M240 307L230 314"
        stroke="var(--ray)"
        stroke-width="3"
        fill="none"
      />
    </g>
  </svg>
</template>
<style scoped>
.polar-rail {
  --night: rgb(9 22 31);
  --case: rgb(29 56 66);
  --glass: rgb(57 104 117);
  --rim: rgb(43 65 77);
  --steel: rgb(134 163 171);
  --shine: rgb(225 240 238);
  --ray: rgb(255 195 74);
  --light: rgb(255 255 216);
  --pale: rgb(184 206 208);
  --first: rgb(162 213 252);
  --extra: rgb(255 173 114);
  --analyzer: rgb(83 243 193);

  display: block;
  width: 100%;
  height: auto;
  font-size: 21px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  touch-action: none;
  user-select: none;
  text-anchor: middle;
  fill: var(--shine);
}

.turnable {
  cursor: grab;
}

.turnable:active {
  cursor: grabbing;
}

.turnable:focus-visible .focus,
.turnable:hover .focus {
  stroke: var(--shine);
}
</style>
