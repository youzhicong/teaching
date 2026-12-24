<script setup lang="ts">
import type { Mission, Work } from './model';

import { computed } from 'vue';

import { shown } from '../course/topic';
import { prediction } from './model';

const props = defineProps<{ readonly: boolean; task: Mission }>();
const w = defineModel<Work>({ required: true });
const t = props.task.topic;
const list = props.task.plot ?? [];
const xs = list.map((p) => p.x);
const ys = list.map((p) => p.y);
const min = Math.min(...ys);
const max = Math.max(...ys);
const project = (i: number) => 94 + (697 * i) / Math.max(list.length - 1, 1);
const height = (y: number) => 273 - (221 * (y - min)) / (max - min || 1);
const points = list
  .map((v, i) => [project(i), height(v.y)].join(','))
  .join(' ');
const current = computed(() => Math.max(0, xs.indexOf(w.value.a)));
const y = computed(() => ys[current.value] ?? 0);
const predicted = computed(() => prediction(props.task, w.value));
function set(e: Event) {
  const index = Number((e.target as HTMLInputElement).value);
  w.value.a = xs[index] ?? w.value.a;
}
function drag(e: PointerEvent) {
  const svg = e.currentTarget as SVGSVGElement;
  if (props.readonly) {
    return;
  }
  if (e.type === 'pointerdown' && e.button === 0) {
    svg.setPointerCapture(e.pointerId);
  }
  const matrix = svg.getScreenCTM();
  if (!matrix || !svg.hasPointerCapture(e.pointerId)) {
    return;
  }
  const { x } = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    matrix.inverse(),
  );
  const index = Math.round(
    Math.min(1, Math.max(0, (x - 94) / 697)) * (xs.length - 1),
  );
  w.value.a = xs[index] ?? w.value.a;
}
</script>
<template>
  <div v-if="t" class="graph">
    <svg
      viewBox="0 0 860 327"
      aria-label="横轴条件与目标值对照曲线"
      @pointerdown="drag"
      @pointermove="drag"
    >
      <rect width="860" height="327" rx="18" fill="var(--paper)" />
      <text x="94" y="32">{{ t.output }} / {{ t.unit || '数值' }}</text>
      <text x="786" y="32" text-anchor="end" fill="var(--orange)">
        目标 {{ shown(task.target ?? 0, t.unit) }}
      </text>
      <g v-for="n in [0, 1, 2, 3, 4]" :key="n">
        <line
          x1="94"
          x2="792"
          :y1="53 + n * 55"
          :y2="53 + n * 55"
          stroke="var(--line)"
        />
        <text
          v-if="n === 0 || n === 4"
          x="86"
          :y="58 + n * 55"
          text-anchor="end"
        >
          {{ shown(n === 0 ? max : min, '') }}
        </text>
      </g>
      <polyline
        :points="points"
        fill="none"
        stroke="var(--accent)"
        stroke-width="4"
      />
      <line
        x1="94"
        x2="792"
        :y1="height(task.target ?? 0)"
        :y2="height(task.target ?? 0)"
        stroke="var(--orange)"
        stroke-width="2.7"
        stroke-dasharray="8 5"
      />
      <line
        :x1="project(current)"
        :x2="project(current)"
        :y1="height(y)"
        y2="275"
        stroke="var(--blue)"
        stroke-width="2"
      />
      <circle
        :cx="project(current)"
        :cy="height(y)"
        r="8"
        stroke="white"
        stroke-width="3"
        fill="var(--blue)"
      />
      <text x="94" y="306">{{ shown(xs[0] ?? 0, t.x[1]) }}</text>
      <text x="440" y="306" text-anchor="middle">{{ t.x[0] }}</text>
      <text x="792" y="306" text-anchor="end">
        {{ shown(xs.at(-1) ?? 0, t.x[1]) }}
      </text>
    </svg>
    <label
      >{{ t.x[0] }}
      <input
        type="range"
        min="0"
        :max="list.length - 1"
        step="1"
        :disabled="readonly"
        :value="current"
        aria-label="调整反推条件"
        @input="set"
      />
      <b>{{ shown(w.a, t.x[1]) }}</b></label
    >
    <div class="result">
      <p>
        当前{{ t.output }}为 <b>{{ shown(y, t.unit) }}</b><span v-if="!readonly"
          >，在图上拖动蓝点至橙色目标线。</span
        >
      </p>
      <button
        v-if="!readonly"
        :disabled="!predicted"
        @click="w.a = predicted?.x ?? w.a"
      >
        代入预测值
      </button>
    </div>
    <p v-if="!readonly && w.answer && !predicted">
      预测值不在可选刻度内，范围 {{ shown(xs[0] ?? 0, t.x[1]) }} 至
      {{ shown(xs.at(-1) ?? 0, t.x[1]) }}，每格
      {{ shown(t.x[5] ?? 1, t.x[1]) }}。
    </p>
  </div>
</template>
<style scoped>
.graph {
  display: grid;
  gap: 12px;
}

.result {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
}

.result button {
  white-space: nowrap;
}

.result button:disabled {
  cursor: default;
  opacity: 0.55;
}

svg {
  touch-action: none;
  cursor: ew-resize;
}

text {
  font-size: 18px;
  font-weight: bold;
}

text:not([fill]) {
  fill: currentcolor;
}
</style>
