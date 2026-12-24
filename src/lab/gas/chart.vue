<script setup lang="ts">
import type { Setup } from './model';

import { computed, ref } from 'vue';

import { scale } from '../course/plot/graph';
import { numberText } from '../course/topic';
import { sample } from './model';
import { instant } from './record';

const props = defineProps<{
  compare?: Setup;
  masked: boolean;
  quantity: 'molar' | 'pressure' | 'temperature' | 'volume';
  setup: Setup;
  time: null | number;
}>();
const emit = defineEmits<{ seek: [time: null | number] }>();
const chart = ref<SVGSVGElement>();
const axis = computed(() => {
  const axes = {
    molar: { key: 'vm', name: '摩尔体积', unit: 'L/mol' },
    pressure: { key: 'p', name: '压强', unit: 'kPa' },
    temperature: { key: 'temp', name: '温度', unit: 'K' },
    volume: {
      key: 'v',
      name: '总体积',
      unit: props.setup.scene === 'idealvolume' ? 'L' : 'mL',
    },
  } as const;
  return axes[props.quantity];
});
function x(t: null | number) {
  return t === null ? 751 : 72 + 61 * t;
}
function value(s: Setup, t: null | number) {
  return sample(s, t)[axis.value.key];
}

// 两组使用同一纵轴。理想模型单调趋稳，起点和极限包围所有读数。
const curves = computed(() => {
  if (props.masked) {
    return [];
  }
  const setups = props.compare ? [props.setup, props.compare] : [props.setup];
  return setups.map((s, i) => ({
    s,
    start: value(s, 0),
    end: value(s, null),
    color: i ? 'var(--gas-orange)' : 'var(--gas-blue)',
    dash: i ? '9 6' : undefined,
    name: props.compare ? ['① ', '② '][i] : '',
  }));
});
const grid = computed(() => {
  const edges = curves.value.flatMap(({ start, end }) => [start, end]);
  if (!edges.length) {
    return scale([0, 1], 130, 43);
  }
  const lo = Math.min(...edges);
  const hi = Math.max(...edges);
  const room = Math.max((hi - lo) * 0.09, 0.5);
  return scale([Math.max(0, lo - room), hi + room], 130, 43);
});
const ticks = computed(() => {
  const marks = grid.value.ticks;
  return marks.length > 4 ? marks.filter((_, i) => i % 2 === 0) : marks;
});
const paths = computed(() =>
  curves.value.map((line) => {
    let path = 'M72 ' + grid.value.at(line.start);
    for (let i = 1; i <= 100; i++) {
      const t = i / 10;
      path +=
        'L' +
        x(t).toFixed(1) +
        ' ' +
        grid.value.at(value(line.s, t)).toFixed(2);
    }
    // 时间轴断开，充分稳定单独标点，不将 10 s 读数当作极限。
    const endY = grid.value.at(line.end);
    return { ...line, path: path + 'M728 ' + endY + 'H775', endY };
  }),
);
const readings = computed(() =>
  paths.value.map((line) => {
    const v = value(line.s, props.time);
    return {
      ...line,
      y: grid.value.at(v),
      label: line.name + v.toFixed(2) + ' ' + axis.value.unit,
    };
  }),
);
const description = computed(() =>
  [
    instant(props.time),
    axis.value.name,
    ...readings.value.map(({ label }) => label),
  ].join('，'),
);

function change(t: null | number) {
  if (t !== props.time) {
    emit('seek', t);
  }
}
function seek(event: PointerEvent) {
  const svg = chart.value;
  const matrix = svg?.getScreenCTM();
  if (!svg || !matrix || !event.isPrimary) {
    return;
  }
  const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(
    matrix.inverse(),
  );
  if (event.type === 'pointerdown') {
    if (event.button !== 0 || p.y < 30 || p.y > 170) {
      return;
    }
    svg.focus({ preventScroll: true });
    svg.setPointerCapture(event.pointerId);
  }
  if (svg.hasPointerCapture(event.pointerId)) {
    change(
      p.x > 715
        ? null
        : Math.min(100, Math.max(0, Math.round((p.x - x(0)) / 6.1))) / 10,
    );
  }
}
function adjust(event: KeyboardEvent) {
  if (event.altKey || event.metaKey || event.ctrlKey) {
    return;
  }
  const t = props.time;
  const step = event.shiftKey ? 10 : 1;
  let target: null | number;
  switch (event.key) {
    case 'ArrowDown':
    case 'ArrowLeft':
      target = t === null ? 10 : Math.max(0, Math.round(t * 10) - step) / 10;
      break;
    case 'ArrowRight':
    case 'ArrowUp':
      target =
        t === null || t === 10
          ? null
          : Math.min(100, Math.round(t * 10) + step) / 10;
      break;
    case 'End':
      target = null;
      break;
    case 'Home':
      target = 0;
      break;
    default:
      return;
  }
  event.preventDefault();
  event.stopPropagation();
  change(target);
}
</script>
<template>
  <svg
    ref="chart"
    class="gas-chart"
    viewBox="0 0 800 170"
    role="slider"
    tabindex="0"
    aria-label="气体观测时间"
    aria-valuemin="0"
    aria-valuemax="11"
    :aria-valuenow="time ?? 11"
    :aria-valuetext="description"
    @pointerdown="seek"
    @pointermove="seek"
    @keydown="adjust"
  >
    <rect
      width="800"
      height="170"
      rx="12"
      fill="var(--wash, rgb(241 247 242))"
    />
    <text x="12" y="23">{{ axis.name }} / {{ axis.unit }}</text>
    <text x="544" y="23">{{ instant(time) }}</text>
    <text x="787" y="23" text-anchor="end" fill="var(--muted)">
      拖动取样 · 方向键微调
    </text>
    <g v-for="tick in ticks" :key="tick">
      <path :d="`M72 ${grid.at(tick)}H775`" stroke="var(--line)" />
      <text v-if="!masked" x="60" :y="grid.at(tick) + 6" text-anchor="end">
        {{ numberText(tick) }}
      </text>
    </g>
    <path
      d="M72 35V138H699 M726 138H777 M704 143L710 133M714 143L720 133"
      fill="none"
      stroke="var(--muted)"
      stroke-width="1.5"
    />
    <g v-for="n in 11" :key="n">
      <line
        :x1="x(n - 1)"
        :x2="x(n - 1)"
        y1="36"
        y2="140"
        stroke="var(--line)"
        stroke-dasharray="4 5"
      />
      <text :x="x(n - 1)" y="161" text-anchor="middle">{{ n - 1 }}</text>
    </g>
    <text x="12" y="161">t / s</text>
    <text x="751" y="161" text-anchor="middle">稳定</text>
    <g
      v-for="(line, i) in paths"
      :key="line.color"
      :stroke="line.color"
      fill="none"
    >
      <path
        class="gas-trace"
        :d="line.path"
        :stroke-dasharray="line.dash"
        stroke-width="4"
        stroke-linejoin="round"
      />
      <g
        v-if="time !== null"
        :transform="`translate(751 ${line.endY})`"
        stroke-width="2.5"
      >
        <path v-if="i" d="M0 -5L5 0 0 5 -5 0Z" />
        <circle v-else r="8" />
      </g>
    </g>
    <line
      :x1="x(time)"
      :x2="x(time)"
      y1="33"
      y2="142"
      stroke-dasharray="6 3"
      stroke="var(--ink)"
      stroke-width="2.4"
    />
    <text v-if="masked" x="335" y="23" text-anchor="middle" fill="var(--muted)">
      待揭晓 · 可拖动选取时刻
    </text>
    <g v-for="(line, i) in readings" :key="line.color" :fill="line.color">
      <g :transform="`translate(${156 + i * 193} 0)`">
        <path
          d="M0 17H32"
          :stroke="line.color"
          stroke-width="4"
          :stroke-dasharray="line.dash"
        />
        <path v-if="i" d="M16 11L22 17 16 23 10 17Z" />
        <circle v-else cx="16" cy="17" r="5" />
        <text x="40" y="23" :fill="line.color">{{ line.label }}</text>
      </g>
      <g
        :transform="`translate(${x(time)} ${line.y})`"
        stroke="var(--ivory)"
        stroke-width="2"
      >
        <path v-if="i" d="M0 -7L7 0 0 7 -7 0Z" />
        <circle v-else r="10" />
      </g>
    </g>
  </svg>
</template>
<style scoped>
.gas-chart {
  --gas-blue: rgb(5 102 159);
  --gas-orange: rgb(178 74 12);

  display: block;
  width: 100%;
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  touch-action: none;
  cursor: ew-resize;
  user-select: none;
}

.gas-chart:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

text:not([fill]) {
  fill: var(--ink);
}
</style>
