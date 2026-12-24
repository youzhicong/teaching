<script setup lang="ts">
import type { Setup } from './model';

import { computed, ref } from 'vue';

import { sample } from './model';
import { showCurrent } from './record';

const props = defineProps<{
  compare?: Setup;
  current: boolean;
  masked: boolean;
  setup: Setup;
  time: number;
}>();
const emit = defineEmits<{ seek: [time: number] }>();
const chart = ref<SVGSVGElement>();
const series = computed(() => {
  const rows = [props.setup];
  if (props.compare) {
    rows.push(props.compare);
  }
  return rows;
});
const events = computed(() => [
  ...new Set(
    series.value.flatMap((s) => s.switches.slice(1).map((p) => p.time)),
  ),
]);
const title = computed(() => (props.current ? '电流 / mA' : '电压 / V'));
const instant = computed(() => 't = ' + props.time.toFixed(1) + ' s');
const x = (t: number) => 62 + 68 * t;

// 各段电流的绝对值单调衰减，最大值在某次切换后。遮挡时使用固定满量程。
const limit = computed(() => {
  if (props.masked || !props.current) {
    return 12;
  }
  const peaks = series.value.flatMap((s) =>
    s.switches.map((p) => Math.abs(sample(s, p.time).current)),
  );
  return Math.max(1, Math.ceil(Math.max(...peaks)));
});
const ticks = computed(() =>
  props.current ? [-limit.value, 0, limit.value] : [0, 3, 6],
);
function y(value: number) {
  return props.current ? 88 - (48 * value) / limit.value : 136 - 16 * value;
}
const paths = computed(() => {
  if (props.masked) {
    return [];
  }
  return series.value.map((s, index) => {
    let path = '';
    let next = 1;
    // 采样间隔为 0.025 s，覆盖所有 0.1 s 的开关位置。用前一挡的末值画到
    // 切换点，再竖直到达新电流，避免把电流突变误画成一段斜坡。
    for (let i = 0; i <= 400; i++) {
      const t = i / 40;
      const state = sample(s, t);
      const px = x(t).toFixed(1);
      const py = y(props.current ? state.current : state.voltage).toFixed(2);
      if (props.current && s.switches[next]?.time === t) {
        const previous = sample(
          { ...s, switches: s.switches.slice(0, next) },
          t,
        );
        path += 'L' + px + ' ' + y(previous.current).toFixed(2) + 'V' + py;
        next++;
      } else {
        path += (i ? 'L' : 'M') + px + ' ' + py;
      }
    }
    return {
      s,
      path,
      color: index ? 'var(--rc-orange)' : 'var(--rc-blue)',
      dash: index ? '9 5' : undefined,
    };
  });
});
const readings = computed(() =>
  paths.value.map((line, i) => {
    const state = sample(line.s, props.time);
    const value = props.current ? state.current : state.voltage;
    const text = props.current
      ? showCurrent(value) + ' mA'
      : value.toFixed(3) + ' V';
    const prefix = props.compare ? ['① ', '② '][i] : '';
    return { ...line, value, text: prefix + text };
  }),
);
const description = computed(() =>
  [instant.value, ...readings.value.map((row) => row.text)].join('，'),
);

function move(time: number) {
  const next = Math.max(0, Math.min(100, Math.round(time * 10))) / 10;
  if (next !== props.time) {
    emit('seek', next);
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
    move((p.x - x(0)) / 68);
  }
}
function adjust(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey) {
    return;
  }
  const step = event.shiftKey ? 1 : 0.1;
  const t = props.time;
  const target: Record<string, number> = {
    ArrowLeft: t - step,
    ArrowDown: t - step,
    ArrowRight: t + step,
    ArrowUp: t + step,
    Home: 0,
    End: 10,
  };
  const next = target[event.key];
  if (next !== undefined && Number.isFinite(next)) {
    event.preventDefault();
    event.stopPropagation();
    move(next);
  }
}
</script>
<template>
  <svg
    ref="chart"
    class="rc-chart"
    viewBox="0 0 800 170"
    role="slider"
    tabindex="0"
    aria-label="电容实验时间"
    aria-valuemin="0"
    aria-valuemax="10"
    :aria-valuenow="time"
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
    <text x="12" y="23">{{ title }}</text>
    <text x="537" y="23">{{ instant }}</text>
    <text x="786" y="23" text-anchor="end" fill="var(--muted)">
      拖动取样 · 方向键微调
    </text>
    <g v-for="tick in ticks" :key="tick">
      <line
        x1="62"
        x2="749"
        :y1="y(tick)"
        :y2="y(tick)"
        :stroke="tick ? 'var(--line)' : 'var(--muted)'"
      />
      <text x="49" :y="y(tick) + 6" text-anchor="end">{{ tick }}</text>
    </g>
    <path d="M62 36V140" fill="none" stroke="var(--muted)" stroke-width="1.5" />
    <g v-for="n in 11" :key="n">
      <line
        :x1="x(n - 1)"
        :x2="x(n - 1)"
        y1="40"
        y2="139"
        stroke="var(--line)"
        stroke-dasharray="4 5"
      />
      <text :x="x(n - 1)" y="160" text-anchor="middle">{{ n - 1 }}</text>
    </g>
    <text x="790" y="160" text-anchor="end">t / s</text>
    <g v-for="t in events" :key="t" :transform="`translate(${x(t)} 0)`">
      <line
        y1="35"
        y2="141"
        stroke="var(--muted)"
        stroke-dasharray="4 3"
        stroke-width="1.6"
      />
      <path d="M-4 31H4L0 37Z" fill="var(--muted)" />
    </g>
    <path
      v-for="line in paths"
      :key="line.color"
      class="rc-trace"
      :d="line.path"
      fill="none"
      :stroke="line.color"
      :stroke-dasharray="line.dash"
      stroke-width="3.8"
      stroke-linejoin="round"
    />
    <line
      :x1="x(time)"
      :x2="x(time)"
      y1="32"
      y2="143"
      stroke="var(--ink)"
      stroke-width="2.5"
      stroke-dasharray="7 3"
    />
    <text v-if="masked" x="294" y="23" text-anchor="middle" fill="var(--muted)">
      待揭晓 · 可拖动选取时刻
    </text>
    <g v-for="(line, i) in readings" :key="line.color" :fill="line.color">
      <g :transform="`translate(${115 + i * 200} 0)`">
        <path
          d="M0 17H32"
          :stroke="line.color"
          stroke-width="4"
          :stroke-dasharray="line.dash"
        />
        <path v-if="i" d="M16 11L22 17 16 23 10 17Z" />
        <circle v-else cx="16" cy="17" r="5" />
        <text x="40" y="23" :fill="line.color">{{ line.text }}</text>
      </g>
      <g
        :transform="`translate(${x(time)} ${y(line.value)})`"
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
.rc-chart {
  --rc-blue: rgb(5 102 159);
  --rc-orange: rgb(178 74 12);

  display: block;
  width: 100%;
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  touch-action: none;
  cursor: ew-resize;
  user-select: none;
}

.rc-chart:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

text:not([fill]) {
  fill: var(--ink);
}
</style>
