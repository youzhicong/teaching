<script setup lang="ts">
import type { Setup } from './model';

import { computed, ref } from 'vue';

import { signed } from '../impact/model';
import { observe } from './model';
import { current } from './record';

const props = defineProps<{
  compare?: Setup;
  masked: boolean;
  readonly?: boolean;
  setup: Setup;
}>();
const emit = defineEmits<{ voltage: [number] }>();
const chart = ref<SVGSVGElement>();
const locked = computed(() => !!props.compare || props.readonly);
const x = (voltage: number) => 508 + voltage * 113;
const y = (value: number) => 116 - (74 * value) / limit.value;

// 只用通光且有逸出的曲线确定纵轴上限，遮蔽时不通过刻度泄露结果。
function trace(s: Setup, second: boolean) {
  const reading = props.masked ? undefined : observe(s);
  const emits = reading && ['flow', 'stopped'].includes(reading.phase);
  const stop = emits ? -reading.kinetic : undefined;
  const peak = emits ? reading.flux : 0;
  let text = signed(s.voltage) + ' V';
  if (props.compare) {
    text = (second ? 'B  ' : 'A  ') + text;
  }
  if (reading) {
    text += ' I ' + current(s);
    if (stop !== undefined) {
      text += ' 遏止点 ' + signed(stop, 4) + ' V';
    } else {
      text += '　无逸出';
    }
  } else {
    text += '　待揭晓';
  }
  return {
    second,
    text,
    stop,
    peak,
    value: reading?.current ?? 0,
    u: x(s.voltage),
    color: second ? 'var(--other)' : 'var(--accent)',
  };
}
const series = computed(() => {
  const rows = [trace(props.setup, false)];
  if (props.compare) {
    rows.push(trace(props.compare, true));
  }
  return rows;
});
const limit = computed(() =>
  Math.max(1, ...series.value.map((row) => Math.ceil(row.peak))),
);
const description = computed(() =>
  series.value.map((row) => row.text).join('，'),
);

function change(voltage: number) {
  const next = Math.max(-4, Math.min(2, Math.round(voltage * 100) / 100));
  if (!locked.value && next !== props.setup.voltage) {
    emit('voltage', next);
  }
}
function seek(event: PointerEvent) {
  const svg = chart.value;
  const matrix = svg?.getScreenCTM();
  if (locked.value || !svg || !matrix || !event.isPrimary) {
    return;
  }
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
    matrix.inverse(),
  );
  if (event.type === 'pointerdown') {
    if (event.button !== 0 || point.y < 29 || point.y > 156) {
      return;
    }
    svg.focus({ preventScroll: true });
    svg.setPointerCapture(event.pointerId);
  }
  if (svg.hasPointerCapture(event.pointerId)) {
    change((point.x - x(0)) / 113);
  }
}
function adjust(event: KeyboardEvent) {
  if (locked.value || event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }
  const step = event.shiftKey ? 0.1 : 0.01;
  const voltage = props.setup.voltage;
  const options: Record<string, number> = {
    ArrowLeft: voltage - step,
    ArrowRight: voltage + step,
    ArrowDown: voltage - step,
    ArrowUp: voltage + step,
    Home: -4,
    End: 2,
  };
  const target = options[event.key];
  if (target !== undefined && Number.isFinite(target)) {
    event.preventDefault();
    event.stopPropagation();
    change(target);
  }
}
</script>
<template>
  <svg
    ref="chart"
    class="photo-curve"
    viewBox="0 0 800 156"
    :role="locked ? 'img' : 'slider'"
    :tabindex="locked ? undefined : 0"
    :aria-label="locked ? `光电流与电压曲线，${description}` : '光电管电压'"
    :aria-valuemin="locked ? undefined : -4"
    :aria-valuemax="locked ? undefined : 2"
    :aria-valuenow="locked ? undefined : setup.voltage"
    :aria-valuetext="locked ? undefined : description"
    @pointerdown="seek"
    @pointermove="seek"
    @keydown="adjust"
  >
    <rect
      width="800"
      height="156"
      rx="12"
      fill="var(--wash, rgb(241 246 236))"
    />
    <text x="12" y="22">相对光电流</text>
    <text v-if="!locked" x="785" y="22" text-anchor="end" fill="var(--muted)">
      拖动调压 · 方向键微调
    </text>
    <path d="M56 42H734 M56 79H734" stroke="var(--line)" fill="none" />
    <g v-for="v in [-4, -3, -2, -1, 0, 1, 2]" :key="v">
      <line
        :x1="x(v)"
        :x2="x(v)"
        y1="34"
        y2="120"
        :stroke="v ? 'var(--line)' : 'var(--muted)'"
        :stroke-dasharray="v ? '4 4' : undefined"
      />
      <text :x="x(v)" y="149" text-anchor="middle">{{ signed(v, 0) }}</text>
    </g>
    <path
      d="M56 116H750L743 112M750 116L743 120"
      fill="none"
      stroke="var(--muted)"
      stroke-width="2"
    />
    <text x="792" y="102" text-anchor="end">U / V</text>
    <text
      v-for="v in masked ? [0] : [0, limit / 2, limit]"
      :key="v"
      x="43"
      :y="y(v) + 6"
      text-anchor="end"
    >
      {{ v }}
    </text>
    <g v-for="(row, i) in series" :key="i" :fill="row.color">
      <g :transform="`translate(${114 + 336 * i}, 0)`">
        <path
          d="M0 16H24"
          :stroke="row.color"
          stroke-width="4"
          :stroke-dasharray="row.second ? '6 4' : undefined"
        />
        <text x="31" y="22" :fill="row.color">{{ row.text }}</text>
      </g>
      <line
        :x1="row.u"
        :x2="row.u"
        y1="32"
        y2="121"
        :stroke="row.color"
        :stroke-width="row.second ? 2 : 3"
        :stroke-dasharray="row.second ? '4 4' : '9 3'"
      />
      <template v-if="!masked">
        <!-- 仅在理论遏止点及零电压处折转，避免逐点采样抹平阈值附近的短斜段。 -->
        <path
          :d="`M56 116H${x(row.stop ?? 0)}L508 ${y(row.peak)}H734`"
          fill="none"
          :stroke="row.color"
          :stroke-width="row.second ? 3.5 : 4"
          stroke-linejoin="round"
          :stroke-dasharray="row.second ? '9 6' : undefined"
        />
        <path
          v-if="row.stop !== undefined"
          :transform="`translate(${x(row.stop)}, 117)`"
          :d="row.second ? 'M0 5L5 14H-5Z' : 'M0 1L8 12H-8Z'"
        />
      </template>
    </g>
    <!-- 工作点重合时用外圈和内菱形保留两组颜色。 -->
    <g v-if="!masked">
      <g
        v-for="(row, i) in series"
        :key="i"
        :transform="`translate(${row.u},${y(row.value)})`"
        stroke="var(--ivory)"
        :fill="row.color"
        stroke-width="2"
      >
        <path v-if="row.second" d="M0 -7L7 0L0 7L-7 0Z" />
        <circle v-else :r="compare ? 10 : 7" />
      </g>
    </g>
  </svg>
</template>
<style scoped>
.photo-curve {
  --other: var(--rust, rgb(173 71 13));

  display: block;
  width: 100%;
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  user-select: none;
}

.photo-curve[role='slider'] {
  touch-action: none;
  cursor: ew-resize;
}

.photo-curve:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

text:not([fill]) {
  fill: var(--ink);
}
</style>
