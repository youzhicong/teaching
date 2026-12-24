<script setup lang="ts">
import type { Setup } from './model';

import { computed, ref } from 'vue';

import { sample } from './model';
import { momentName } from './record';

const props = defineProps<{
  compare?: Setup;
  masked: boolean;
  setup: Setup;
  time: null | number;
}>();
const emit = defineEmits<{ seek: [time: null | number] }>();
const chart = ref<SVGSVGElement>();
const cursor = computed(() => (props.masked ? 0 : props.time));

function x(t: null | number) {
  if (t === null) {
    return 750;
  }
  return t < 0 ? 89 : 145 + 45 * t;
}

// 一级反应在扰动后单调趋向平衡，纵轴只需考虑两端。遮挡时不读取终态。
const lines = computed(() => {
  function trace(s: Setup, key: 'a' | 'b', name: string, second: boolean) {
    const before = sample(s, -1)[key];
    const start = sample(s, 0)[key];
    const end = props.masked ? undefined : sample(s, null)[key];
    return {
      s,
      key,
      name,
      second,
      before,
      start,
      end,
      color: second ? 'var(--eq-orange)' : 'var(--eq-blue)',
      high: Math.max(before, start, end ?? 0),
    };
  }
  if (props.compare) {
    return [
      trace(props.setup, 'b', '① B', false),
      trace(props.compare, 'b', '② B', true),
    ];
  }
  return [
    trace(props.setup, 'a', 'A', false),
    trace(props.setup, 'b', 'B', true),
  ];
});
const limit = computed(() =>
  Math.max(
    1,
    Math.ceil(Math.max(...lines.value.map((line) => line.high)) * 2 - 1e-9) / 2,
  ),
);
function y(c: number) {
  return 136 - (92 * c) / limit.value;
}

// 将操作瞬间的浓度突变画成竖线，t = 12 后断轴，单独标明极限值。
const paths = computed(() =>
  lines.value.map((line) => {
    const { s, key, start, before, end } = line;
    let d = 'M56 ' + y(before) + 'H145V' + y(start);
    if (end !== undefined) {
      for (let i = 1; i <= 120; i++) {
        const t = i / 10;
        d += 'L' + x(t) + ' ' + y(sample(s, t)[key]).toFixed(2);
      }
      d += 'M731 ' + y(end) + 'H772';
    }
    return { ...line, d };
  }),
);
const readings = computed(() =>
  lines.value.map((line) => {
    const value = sample(line.s, cursor.value)[line.key];
    return { ...line, value, text: line.name + '  ' + value.toFixed(3) };
  }),
);
const description = computed(() =>
  [
    momentName(cursor.value),
    ...readings.value.map((r) => r.text + ' mol/L'),
  ].join('，'),
);

function change(value: null | number) {
  if (!props.masked && value !== props.time) {
    emit('seek', value);
  }
}
function seek(event: PointerEvent) {
  const svg = chart.value;
  const matrix = svg?.getScreenCTM();
  if (props.masked || !svg || !matrix || !event.isPrimary) {
    return;
  }
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
    matrix.inverse(),
  );
  if (event.type === 'pointerdown') {
    if (event.button !== 0 || point.y < 30 || point.y > 173) {
      return;
    }
    svg.focus({ preventScroll: true });
    svg.setPointerCapture(event.pointerId);
  }
  if (!svg.hasPointerCapture(event.pointerId)) {
    return;
  }
  if (point.x < 117) {
    change(-1);
  } else if (point.x > 717) {
    change(null);
  } else {
    change(Math.max(0, Math.min(12, Math.round((point.x - 145) / 4.5) / 10)));
  }
}
function adjust(event: KeyboardEvent) {
  if (props.masked || event.altKey || event.ctrlKey || event.metaKey) {
    return;
  }
  const t = props.time;
  const step = event.shiftKey ? 10 : 1;
  let next: null | number;
  switch (event.key) {
    case 'ArrowDown':
    case 'ArrowLeft':
      next = t === null ? 12 : Math.max(0, Math.round(t * 10) - step) / 10;
      if (t !== null && t <= 0) {
        next = -1;
      }
      break;
    case 'ArrowRight':
    case 'ArrowUp':
      next =
        t === null || t >= 12
          ? null
          : Math.max(0, Math.min(120, Math.round(t * 10) + step)) / 10;
      break;
    case 'End':
      next = null;
      break;
    case 'Home':
      next = -1;
      break;
    default:
      return;
  }
  event.preventDefault();
  event.stopPropagation();
  change(next);
}
</script>
<template>
  <svg
    ref="chart"
    class="eq-curve"
    viewBox="0 0 800 173"
    :role="masked ? 'img' : 'slider'"
    :tabindex="masked ? undefined : 0"
    aria-label="平衡进程"
    :aria-valuemin="masked ? undefined : -1"
    :aria-valuemax="masked ? undefined : 13"
    :aria-valuenow="masked ? undefined : (cursor ?? 13)"
    :aria-valuetext="masked ? undefined : description"
    @pointerdown="seek"
    @pointermove="seek"
    @keydown="adjust"
  >
    <rect
      width="800"
      height="173"
      rx="12"
      fill="var(--wash, rgb(242 247 241))"
    />
    <text x="12" y="23">浓度 / (mol/L)</text>
    <text x="496" y="23">{{ momentName(cursor) }}</text>
    <text x="784" y="23" text-anchor="end" fill="var(--muted)">
      {{ masked ? '待揭晓' : '相对时间 · 拖动回看' }}
    </text>
    <g v-for="c in [0, limit / 2, limit]" :key="c">
      <text x="47" :y="y(c) + 6" text-anchor="end">{{ c }}</text>
      <path :d="`M56 ${y(c)}H772`" stroke="var(--line)" fill="none" />
    </g>
    <path
      d="M56 37V136H702 M729 136H776 M708 141L714 131M718 141L724 131"
      fill="none"
      stroke="var(--muted)"
      stroke-width="1.5"
    />
    <g v-for="t in [0, 2, 4, 6, 8, 10, 12]" :key="t">
      <line
        :x1="x(t)"
        :x2="x(t)"
        y1="36"
        y2="141"
        :stroke="t ? 'var(--line)' : 'var(--muted)'"
        stroke-dasharray="4 4"
      />
      <text :x="x(t)" y="162" text-anchor="middle">{{ t }}</text>
    </g>
    <text x="89" y="162" text-anchor="middle">原平衡</text>
    <text x="750" y="162" text-anchor="middle">新平衡</text>
    <g v-for="line in paths" :key="line.name" :stroke="line.color" fill="none">
      <path
        :d="line.d"
        :stroke-width="line.second ? 3.5 : 4"
        :stroke-dasharray="line.second ? '8 5' : undefined"
        stroke-linejoin="round"
      />
      <g
        v-if="line.end !== undefined && cursor !== null"
        :transform="`translate(750 ${y(line.end)})`"
        stroke-width="2.5"
      >
        <path v-if="line.second" d="M0 -5L5 0 0 5 -5 0Z" />
        <circle v-else r="8" />
      </g>
    </g>
    <text v-if="masked" x="448" y="95" text-anchor="middle" fill="var(--muted)">
      先比较操作前后的浓度，再预测变化方向
    </text>
    <line
      :x1="x(cursor)"
      :x2="x(cursor)"
      y1="33"
      y2="141"
      stroke="var(--ink)"
      stroke-width="2"
      stroke-dasharray="6 3"
    />
    <g v-for="(line, i) in readings" :key="line.name" :fill="line.color">
      <g :transform="`translate(${162 + 165 * i} 0)`">
        <path
          d="M0 17H32"
          :stroke="line.color"
          stroke-width="4"
          :stroke-dasharray="line.second ? '8 5' : undefined"
        />
        <path v-if="line.second" d="M16 11L22 17 16 23 10 17Z" />
        <circle v-else cx="16" cy="17" r="5" />
        <text x="40" y="23" :fill="line.color">{{ line.text }}</text>
      </g>
      <g
        :transform="`translate(${x(cursor)} ${y(line.value)})`"
        stroke="var(--ivory)"
        stroke-width="2"
      >
        <path v-if="line.second" d="M0 -7L7 0 0 7 -7 0Z" />
        <circle v-else r="10" />
      </g>
    </g>
  </svg>
</template>
<style scoped>
.eq-curve {
  --eq-blue: rgb(5 102 159);
  --eq-orange: rgb(178 74 12);

  display: block;
  width: 100%;
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  user-select: none;
}

.eq-curve[role='slider'] {
  touch-action: none;
  cursor: ew-resize;
}

.eq-curve:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

text:not([fill]) {
  fill: var(--ink);
}
</style>
