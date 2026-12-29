<script setup lang="ts">
import type { PlotLine } from './plot';

import { computed, ref, watch } from 'vue';

import { useElementSize } from '@vueuse/core';

import { downloadLesson } from '../workshop/lesson-log';
import { noteCondition } from './notebook';
import { plotCsv, scaleFor, transformLine, trendOf } from './plot';

const props = defineProps<{
  last?: string;
  lines: PlotLine[];
  title: (url: string) => string;
}>();
const emit = defineEmits<{ open: [url: string] }>();
const family = ref('');
const horizontal = ref('');
const vertical = ref('');
const group = ref(0);
const families = computed(() => [...new Set(props.lines.map((l) => l.family))]);
const same = computed(() =>
  props.lines.filter((l) => l.family === family.value),
);
const xs = computed(() => [...new Set(same.value.map((l) => l.x))]);
const ys = computed(() => [
  ...new Set(
    same.value.filter((l) => l.x === horizontal.value).map((l) => l.y),
  ),
]);
const options = computed(() =>
  same.value.filter((l) => l.x === horizontal.value && l.y === vertical.value),
);
watch(
  families,
  (v) => {
    family.value = v[0] ?? '';
  },
  { immediate: true },
);
watch(
  xs,
  (v) => {
    horizontal.value = v[0] ?? '';
  },
  { immediate: true },
);
watch(
  ys,
  (v) => {
    vertical.value = v[0] ?? '';
  },
  { immediate: true },
);
watch(options, () => {
  group.value = 0;
});
const base = computed(() => options.value[group.value]);
const inverse = ref(false);
const square = ref(false);
const connected = ref(false);
const zero = ref(false);
const selected = ref(0);
const canInvert = computed(() => base.value?.points.every((p) => p.x > 0));
const line = computed(
  () => base.value && transformLine(base.value, inverse.value, square.value),
);
const graph = ref<HTMLElement>();
const { width } = useElementSize(graph);
const frame = computed(() => Math.max(355, Math.round(width.value || 680)));
watch(base, () => {
  inverse.value = false;
  square.value = false;
});
watch(line, () => {
  selected.value = 0;
});
function format(n: number) {
  if (Math.abs(n) < 1e-12) {
    return '0';
  }
  return String(Number(n.toPrecision(6)));
}
const chart = computed(() => {
  const l = line.value;
  if (!l) {
    return;
  }
  const x = scaleFor(
    l.points.map((p) => p.x),
    zero.value,
  );
  const y = scaleFor(
    l.points.map((p) => p.y),
    zero.value,
  );
  const right = frame.value - 32;
  const left = 74;
  const px = (v: number) => left + x.ratio(v) * (right - left);
  const py = (v: number) => 220 - y.ratio(v) * 194;
  const points = l.points.map((p) => ({ ...p, cx: px(p.x), cy: py(p.y) }));
  return {
    points,
    right,
    left,
    trace: points.map((p) => p.cx + ',' + p.cy).join(' '),
    xs: x.ticks.map((v) => ({ x: px(v), label: format(v) })),
    ys: y.ticks.map((v) => ({ y: py(v), label: format(v) })),
  };
});
const current = computed(() => chart.value?.points[selected.value]);
const summary = computed(() => (line.value ? trendOf(line.value.points) : ''));
function download() {
  const l = line.value;
  const p = l?.points[0];
  if (l && p) {
    downloadLesson(
      props.title(p.url) + '-关系图数据.csv',
      plotCsv(l),
      'text/csv',
    );
  }
}
</script>
<template>
  <section class="plot" aria-label="记录绘图">
    <template v-if="line && chart && current">
      <div class="filters">
        <label
          >实验<select aria-label="绘图实验" v-model="family">
            <option v-for="id in families" :key="id" :value="id">
              {{ title(`#diy/${id}`) }}
            </option>
          </select></label
        >
        <label
          >横轴<select aria-label="横轴" v-model="horizontal">
            <option v-for="x in xs" :key="x">{{ x }}</option>
          </select></label
        >
        <label
          >纵轴<select aria-label="纵轴" v-model="vertical">
            <option v-for="y in ys" :key="y">{{ y }}</option>
          </select></label
        >
        <label v-if="options.length > 1" class="wide"
          >保持不变的条件<select aria-label="保持不变的条件" v-model="group">
            <option v-for="(opt, i) in options" :key="i" :value="i">
              {{ opt.points.length }} 点 · {{ opt.fixed }}
            </option>
          </select></label
        >
      </div>
      <p v-if="line.fixed" class="fixed">控制条件 · {{ line.fixed }}</p>
      <div class="graph" ref="graph">
        <div class="heading">
          <b>{{ line.y }}</b><span>{{ line.points.length }} 个测点</span>
        </div>
        <svg
          :viewBox="`0 0 ${frame} 264`"
          role="group"
          :aria-label="`${line.y}随${line.x}变化的散点图`"
        >
          <g class="grid">
            <g v-for="tick in chart.ys" :key="tick.y">
              <line
                :x1="chart.left"
                :x2="chart.right"
                :y1="tick.y"
                :y2="tick.y"
              />
              <text :x="chart.left - 9" :y="tick.y + 4" text-anchor="end">
                {{ tick.label }}
              </text>
            </g>
            <g v-for="(tick, i) in chart.xs" :key="tick.x">
              <line :x1="tick.x" :x2="tick.x" y1="26" y2="220" />
              <text
                :x="tick.x"
                :y="frame < 530 && i % 2 ? 256 : 240"
                text-anchor="middle"
              >
                {{ tick.label }}
              </text>
            </g>
          </g>
          <path :d="`M${chart.left} 26V220H${chart.right}`" class="axis" />
          <polyline v-if="connected" :points="chart.trace" class="trace" />
          <path
            class="mark"
            :d="`M${chart.left} ${current.cy}H${current.cx}V220`"
          />
          <g
            v-for="(point, i) in chart.points"
            :key="point.url"
            tabindex="0"
            role="button"
            :aria-label="`第${i + 1}点，${line.x} ${format(point.x)}，${
              line.y
            } ${format(point.y)}`"
            :aria-pressed="i === selected"
            class="dot"
            @click="selected = i"
            @keydown.enter.prevent="selected = i"
            @keydown.space.prevent="selected = i"
          >
            <circle :cx="point.cx" :cy="point.cy" r="12" fill="transparent" />
            <circle
              :cx="point.cx"
              :cy="point.cy"
              :r="i === selected ? 7 : 5"
              class="pin"
            />
          </g>
        </svg>
        <b class="caption">{{ line.x }}</b>
        <div class="options">
          <label><input v-model="zero" type="checkbox" />包含原点</label>
          <label><input v-model="connected" type="checkbox" />虚线连点</label>
          <label v-if="canInvert"
            ><input v-model="inverse" type="checkbox" />横轴取倒数</label
          >
          <label><input v-model="square" type="checkbox" />纵轴平方</label>
        </div>
      </div>
      <div class="details">
        <div class="heading">
          <button :disabled="selected === 0" @click="selected--">上一点</button>
          <strong
            >第 {{ selected + 1 }} 点 ({{ format(current.x) }},
            {{ format(current.y) }})</strong
          >
          <button
            :disabled="selected + 1 === line.points.length"
            @click="selected++"
          >
            下一点
          </button>
        </div>
        <p>{{ noteCondition(current.url) }}</p>
        <div class="heading">
          <button @click="emit('open', current.url)">复现这个测点</button>
          <button class="save" @click="download">导出图表数据 CSV</button>
        </div>
      </div>
      <p role="status">{{ summary }}</p>
      <p>
        只绘制同一装置下改变一项数值的记录。虚线仅帮助辨认顺序，点与点之间没有实测数据。导出保留当前坐标变换。
      </p>
    </template>
    <div v-else class="instructions">
      <h3>再测一组，只改变一个数值</h3>
      <p>
        例如在液体压强台保持液体密度和探头方向不变，依次把探头放到 10、20 和 30
        cm 深处，每次点“记录本次”。
      </p>
      <p>
        至少需要两组可比较的数值记录。纯文字观察、同时改变多项条件、缺少有效读数的记录不会连成图。
      </p>
      <button v-if="last" @click="emit('open', last)">
        继续上次实验 · {{ title(last) }}
      </button>
      <button @click="emit('open', '#diy/manometer')">去液体压强台试试</button>
    </div>
  </section>
</template>
<style scoped>
.plot,
.details,
.instructions,
.graph,
.filters,
label {
  display: grid;
  gap: 10px;
  min-width: 0;
}

.plot {
  flex: 1 0 auto;
  font-size: 15px;
  overflow-wrap: anywhere;
}

.filters {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.wide {
  grid-column: 1/-1;
}

label {
  gap: 4px;
  font-size: 14px;
  color: var(--muted);
}

.options,
.options label,
.heading {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.heading {
  justify-content: space-between;
}

.options {
  gap: 8px 16px;
}

button,
select {
  min-width: 0;
  padding: 7px 10px;
  font: inherit;
  color: var(--ink);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button:hover,
select:hover {
  border-color: var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.5;
}

.save {
  color: var(--ivory);
  background: var(--accent);
}

p,
h3 {
  margin: 0;
}

p,
span {
  color: var(--muted);
}

.graph,
.details,
.instructions {
  padding: 12px;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

.details,
.instructions {
  background: var(--mint);
}

.graph {
  gap: 4px;
}

.caption {
  text-align: center;
}

svg {
  display: block;
  width: 100%;
  overflow: visible;
}

text {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  fill: var(--ink);
}

.grid line {
  stroke: var(--line);
}

.axis,
.trace,
.mark {
  fill: none;
  stroke: var(--muted);
  stroke-width: 1.4;
}

.trace {
  stroke: var(--accent);
  stroke-width: 2;
  stroke-dasharray: 6 4;
}

.mark {
  stroke-dasharray: 2 4;
}

.dot {
  cursor: pointer;
}

.pin {
  fill: var(--accent);
  stroke: var(--ivory);
  stroke-width: 2;
}

.dot[aria-pressed='true'] .pin,
.dot:focus .pin,
.dot:hover .pin {
  fill: var(--gold);
  stroke: var(--ink);
}

@media (max-width: 580px) {
  .filters {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .filters label:first-child {
    grid-column: 1/-1;
  }

  .heading strong {
    font-size: 13px;
  }

  .details,
  .graph {
    padding: 8px;
  }
}
</style>
