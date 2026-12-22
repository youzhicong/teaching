<script setup lang="ts">
import type { Series } from './data';

import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
  watchEffect,
} from 'vue';

import {
  axes,
  difference,
  reading,
  repeats,
  seriesLabel,
  sourceNames,
  summary,
} from './data';
import { graph } from './graph';

const props = defineProps<{ series: Series[] }>();
const emit = defineEmits<{ close: []; replay: [number]; table: [] }>();
const record = defineModel<number>('selected', { required: true });
const covered = defineModel<boolean>('covered', { required: true });
const current = ref(
  Math.max(
    0,
    props.series.findIndex((s) =>
      s.points.some((p) => p.index === record.value),
    ),
  ),
);
const chart = computed(() => props.series[current.value] ?? props.series[0]);
const selected = computed(
  () =>
    chart.value?.points.find((p) => p.index === record.value) ??
    chart.value?.points.at(-1),
);
const host = ref<HTMLDivElement>();
const repeated = computed(() => {
  if (chart.value && selected.value) {
    return repeats(chart.value).get(selected.value.x);
  }
  return '';
});
const height = ref(336);
let resize: ResizeObserver | undefined;
onMounted(() => {
  if (host.value) {
    resize = new ResizeObserver(([box]) => {
      const bounds = box?.contentRect;
      if (bounds?.width) {
        height.value = Math.max(
          310,
          Math.min(530, Math.floor((860 * bounds.height) / bounds.width)),
        );
      }
    });
    resize.observe(host.value);
  }
  if (selected.value) {
    record.value = selected.value.index;
  }
});
onBeforeUnmount(() => resize?.disconnect());
const other = computed(() =>
  props.series.reduce(
    (n, s) => n + (s === chart.value ? 0 : s.points.length),
    0,
  ),
);
watch(current, () => {
  if (chart.value?.source === 'model') {
    covered.value = false;
  }
  record.value = chart.value?.points.at(-1)?.index ?? -1;
});
watchEffect(() => {
  const s = chart.value;
  if (!host.value || !s) {
    return;
  }
  const svg = graph(
    document,
    s,
    selected.value?.index,
    covered.value,
    height.value,
  );
  for (const item of svg.querySelectorAll('[data-point]')) {
    item.addEventListener('click', () => {
      record.value = Number(item.getAttribute('data-point'));
    });
  }
  host.value.replaceChildren(svg);
});
</script>
<template>
  <section v-if="chart && selected" class="desk class-graph">
    <div class="graph-title">
      <h2>分组数据图</h2>
      <button
        v-if="chart.source !== 'model'"
        :aria-pressed="covered"
        @click="covered = !covered"
      >
        {{ covered ? '叠加模型' : '只画小组值' }}
      </button>
      <button @click="emit('table')">看数据表</button>
      <button @click="emit('close')">回到实验台</button>
    </div>
    <select aria-label="对照条件" v-model.number="current">
      <option v-for="(s, i) in series" :value="i" :key="i">
        {{ i + 1 }} · {{ seriesLabel(s) }} · {{ s.question }}
      </option>
    </select>
    <p>
      {{ covered ? '先比较各组的输入，选一个点说说理由。' : summary(chart)
      }}<span v-if="other"
        >另有 {{ other }} 次按问题、固定条件或来源分开显示。</span
      >
    </p>
    <div class="plot-view" ref="host"></div>
    <p v-if="repeated" aria-live="polite">{{ repeated }}</p>
    <div class="points" aria-label="图上记录">
      <button
        v-for="pt in chart.points"
        :key="pt.index"
        :aria-pressed="pt.index === selected.index"
        @click="record = pt.index"
      >
        {{ pt.index + 1 }} · {{ pt.group }}
      </button>
    </div>
    <footer>
      <div aria-live="polite">
        <strong>{{ selected.index + 1 }} · {{ selected.group }}</strong>
        <span
          >{{ axes(chart.topic, chart.lock).changing[0] }}
          {{
            reading(selected.x, axes(chart.topic, chart.lock).changing[1])
          }}</span
        >
        <span v-if="selected.input !== undefined"
          >{{ sourceNames[chart.source] }}
          {{ reading(selected.input, chart.topic.unit) }}</span
        >
        <span v-if="!covered"
          >模型 {{ reading(selected.model, chart.topic.unit) }}</span
        >
        <span v-if="!covered && selected.input !== undefined"
          >差值
          {{
            difference(selected.input, selected.model, chart.topic.unit)
          }}</span
        >
      </div>
      <button @click="emit('replay', selected.index)">复现实验</button>
    </footer>
  </section>
</template>
<style scoped>
.class-graph {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  padding: clamp(12px, 1.6vw, 24px);
  overflow: auto;
}

h2,
p {
  margin: 0;
}

h2 {
  margin-right: auto;
  font-size: 1.25em;
}

.graph-title,
footer,
.points,
footer div {
  display: flex;
  gap: 8px;
  align-items: center;
}

button,
select {
  padding: 7px 12px;
  font: inherit;
  font-weight: 600;
  color: var(--ink);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

select {
  width: 100%;
  text-overflow: ellipsis;
  color: var(--accent);
}

p {
  font-size: 0.94em;
  color: var(--muted);
}

p span {
  margin-left: 0.5em;
}

.plot-view {
  flex: 1;
  min-height: 205px;
}

.plot-view :deep(svg) {
  display: block;
  width: 100%;
  height: 100%;
}

.plot-view :deep(g[data-point]) {
  cursor: pointer;
}

.points {
  flex-shrink: 0;
  padding: 2px;
  overflow: auto;
}

button {
  white-space: nowrap;
}

button:hover {
  border-color: var(--accent);
}

button[aria-pressed='true'],
footer button {
  color: var(--ivory);
  background: var(--accent);
}

footer {
  justify-content: space-between;
  padding: 12px;
  background: var(--mint);
  border-radius: var(--small);
}

footer div {
  flex-wrap: wrap;
  gap: 5px 15px;
  font-size: 0.96em;
  overflow-wrap: anywhere;
}

footer strong {
  color: var(--accent);
}

@media (max-height: 775px), (max-width: 1150px) {
  .class-graph {
    gap: 8px;
    padding: 12px;
    font-size: 15px;
  }

  button,
  select {
    padding: 6px 9px;
  }

  footer {
    padding: 9px;
  }
}
</style>
