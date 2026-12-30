<script setup lang="ts">
import type { PlotLine } from './plot';

import { computed, ref, watch } from 'vue';

import { useElementSize } from '@vueuse/core';

import { downloadLesson } from '../workshop/lesson-log';
import {
  emissionLine,
  fitSummary,
  plotNumber as format,
  hasNonEmission,
  isBeamSpeed,
  isRateTime,
  isScopeTime,
  linearFit,
  plotHint,
} from './line-fit';
import { noteCondition } from './notebook';
import { plotCsv, scaleFor, transformLine, trendOf } from './plot';
import { parseScope, scopeReading } from './scope';
import { plotSheet } from './worksheet';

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
const axisMode = ref<'inverse' | 'inverse-square' | 'raw' | 'square'>('raw');
function toggleAxis(mode: 'inverse' | 'inverse-square' | 'square') {
  axisMode.value = axisMode.value === mode ? 'raw' : mode;
}
const fitted = ref(false);
const picture = ref<SVGSVGElement>();
const canSquareX = computed(() => base.value?.points.every((p) => p.x >= 0));
const verticalMode = ref<'log' | 'raw' | 'square'>('raw');
function toggleVertical(mode: 'log' | 'square') {
  verticalMode.value = verticalMode.value === mode ? 'raw' : mode;
}
const connected = ref(false);
const zero = ref(false);
const selected = ref(0);
const canInvert = computed(() => base.value?.points.every((p) => p.x > 0));
const onlyEmission = ref(false);
const positiveLine = computed(() => base.value && emissionLine(base.value));
const visibleData = computed(() =>
  onlyEmission.value && positiveLine.value ? positiveLine.value : base.value,
);
const line = computed(
  () =>
    visibleData.value &&
    transformLine(
      visibleData.value,
      axisMode.value === 'inverse',
      verticalMode.value === 'square',
      axisMode.value === 'square',
      verticalMode.value === 'log',
      axisMode.value === 'inverse-square',
    ),
);
const graph = ref<HTMLElement>();
const { width } = useElementSize(graph);
const frame = computed(() => Math.max(355, Math.round(width.value || 680)));
const overlay = ref(false);
const probeTime = ref(0);
watch(base, () => {
  onlyEmission.value = false;
  fitted.value = false;
  axisMode.value = 'raw';
  verticalMode.value = 'raw';
});
watch(
  line,
  (next, old) => {
    overlay.value = false;
    if (next && isScopeTime(next)) {
      const [a, b] = next.points;
      if (a && b) {
        probeTime.value = (a.x + b.x) / 2;
      }
    }
    const previous = old?.points[selected.value]?.url;
    const index = next?.points.findIndex((p) => p.url === previous);
    selected.value = Math.max(0, index ?? 0);
  },
  { immediate: true },
);
const availableFit = computed(() => {
  if (!line.value || !visibleData.value || hasNonEmission(visibleData.value)) {
    return undefined;
  }
  return linearFit(line.value.points);
});
const fit = computed(() => (fitted.value ? availableFit.value : undefined));
const hint = computed(() => line.value && plotHint(line.value, fit.value));
// 波形按课堂模型独立生成，测点、拟合和 CSV 始终只用学生已记录的数据。
const wave = computed(() => {
  const l = line.value;
  const first = l?.points[0];
  const last = l?.points.at(-1);
  if (!overlay.value || !l || !isScopeTime(l) || !first || !last) {
    return;
  }
  const { peak } = parseScope(first.url.slice(1));
  const end = last.x > 20 ? 40 : 20;
  const samples = Array.from({ length: end * 5 + 1 }, (_, i) => ({
    x: i / 5,
    y: scopeReading(i / 5, peak),
  }));
  return { samples, peak, min: first.x, max: last.x };
});
const chart = computed(() => {
  const l = line.value;
  if (!l) {
    return;
  }
  const samples = wave.value?.samples ?? [];
  const extent = [...l.points, ...samples];
  const x = scaleFor(
    extent.map((p) => p.x),
    zero.value,
  );
  const bounds = extent.map((p) => p.y);
  const model = fit.value;
  const first = l.points[0];
  const last = l.points.at(-1);
  const limits =
    model && first && last
      ? [first.x, last.x].map((x) => ({ x, y: model.predict(x) }))
      : [];
  bounds.push(...limits.map((p) => p.y));
  const y = scaleFor(bounds, zero.value);
  const right = frame.value - 32;
  const left = 74;
  const px = (v: number) => left + x.ratio(v) * (right - left);
  const py = (v: number) => 220 - y.ratio(v) * 194;
  const points = l.points.map((p) => ({
    ...p,
    cx: px(p.x),
    cy: py(p.y),
    fittedY: model ? py(model.predict(p.x)) : undefined,
  }));
  return {
    points,
    right,
    left,
    px,
    py,
    curve: samples.map((p) => px(p.x) + ',' + py(p.y)).join(' '),
    regression: limits.map((p) => px(p.x) + ',' + py(p.y)).join(' '),
    trace: points.map((p) => p.cx + ',' + p.cy).join(' '),
    xs: x.ticks.map((v) => ({ x: px(v), label: format(v) })),
    ys: y.ticks.map((v) => ({ y: py(v), label: format(v) })),
  };
});
const probe = computed(() => {
  const c = chart.value;
  if (!c || !wave.value) {
    return;
  }
  const time = probeTime.value;
  const value = scopeReading(time, wave.value.peak);
  return {
    cx: c.px(time),
    cy: c.py(value),
    value,
    prediction: fit.value?.predict(time),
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
      plotCsv(l, fit.value),
      'text/csv',
    );
  }
}
function printChart() {
  const l = line.value;
  const first = l?.points[0];
  if (l && first && picture.value) {
    const title = props.title(first.url);
    downloadLesson(
      title + '-关系图.html',
      plotSheet(picture.value, title, l, fit.value),
      'text/html',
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
          ref="picture"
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
          <polyline v-if="wave" class="waveform" :points="chart.curve" />
          <polyline v-if="connected" :points="chart.trace" class="trace" />
          <polyline v-if="fit" :points="chart.regression" class="regression" />
          <line
            v-if="fit"
            :x1="current.cx"
            :x2="current.cx"
            :y1="current.cy"
            :y2="current.fittedY"
            class="residual"
          />
          <g v-if="probe" class="wave-probe">
            <line :x1="probe.cx" :x2="probe.cx" y1="26" y2="220" />
            <circle :cx="probe.cx" :cy="probe.cy" r="5" />
          </g>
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
            ><input
              aria-label="横轴取倒数"
              :checked="axisMode === 'inverse'"
              @change="toggleAxis('inverse')"
              type="checkbox"
            />横轴取倒数</label
          >
          <label v-if="base && isBeamSpeed(base)"
            ><input
              aria-label="横轴取平方倒数"
              type="checkbox"
              :checked="axisMode === 'inverse-square'"
              @change="toggleAxis('inverse-square')"
            />横轴取平方倒数</label
          >
          <label v-if="canSquareX"
            ><input
              :checked="axisMode === 'square'"
              @change="toggleAxis('square')"
              type="checkbox"
              aria-label="横轴平方"
            />横轴平方</label
          >
          <label
            ><input
              :checked="verticalMode === 'square'"
              @change="toggleVertical('square')"
              type="checkbox"
            />纵轴平方</label
          >
          <label v-if="base && isRateTime(base)" class="fit-control"
            ><input
              :checked="verticalMode === 'log'"
              @change="toggleVertical('log')"
              aria-label="浓度取对数"
              type="checkbox"
            />浓度取对数</label
          >
          <label v-if="isScopeTime(line)" class="fit-control">
            <input
              type="checkbox"
              aria-label="叠加理论波形"
              v-model="overlay"
            />叠加理论波形
          </label>
          <label v-if="positiveLine" class="fit-control"
            ><input
              v-model="onlyEmission"
              type="checkbox"
              aria-label="只看逸出区"
            />只看逸出区</label
          >
          <label v-if="availableFit" class="fit-control"
            ><input
              v-model="fitted"
              type="checkbox"
              aria-label="拟合直线"
            />拟合直线</label
          >
        </div>
      </div>
      <div v-if="probe && wave" class="wave-panel">
        <label
          >拖动游标对照 · {{ probeTime }} ms<input
            v-model.number="probeTime"
            type="range"
            aria-label="波形对照时刻"
            :min="wave.min"
            :max="wave.max"
            step="0.25"
        /></label>
        <b
          >正弦模型 {{ probe.value.toFixed(3) }} A
          <template v-if="probe.prediction !== undefined">
            · 直线预测 {{ probe.prediction.toFixed(3) }} A</template
          ></b
        >
        <p>
          点划线为 50 Hz
          正弦模型，圆点为已记录的读数。游标只做对照，不增加测点。
        </p>
      </div>
      <div v-if="fit" class="fit-result" aria-live="polite">
        <div class="heading">
          <b>最小二乘拟合</b><strong>{{ fitSummary(fit) }}</strong>
        </div>
        <div class="metrics">
          <span
            >斜率 k<b>{{ format(fit.slope) }}</b></span
          >
          <span
            >截距 b<b>{{ format(fit.intercept) }}</b></span
          >
          <span
            >本点拟合值<b>{{ format(fit.predict(current.x)) }}</b></span
          >
          <span
            >本点残差<b>{{ format(fit.residual(current)) }}</b></span
          >
        </div>
        <p>
          残差为读数减去拟合值。R² 越接近
          1，这组点越接近直线。请结合实验条件判断规律。
        </p>
      </div>
      <p v-if="hint" class="hint">{{ hint }}</p>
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
          <button class="print-chart" @click="printChart">
            下载可打印图表
          </button>
          <button class="save" @click="download">导出图表数据 CSV</button>
        </div>
      </div>
      <p role="status">{{ summary }}</p>
      <p>
        只绘制同一装置下改变一项数值的记录。虚线仅帮助辨认顺序。至少有三个不同的横坐标时可拟合直线。导出保留当前坐标变换。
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

.waveform {
  fill: none;
  stroke: var(--ink);
  stroke-width: 2;
  stroke-dasharray: 9 2 2 2;
}

.wave-probe {
  pointer-events: none;
  fill: var(--ivory);
  stroke: var(--accent);
  stroke-width: 2;
}

.wave-panel {
  display: grid;
  gap: 6px;
  padding: 12px;
  background: var(--mint);
  border-radius: var(--small);
}

.wave-panel input {
  width: 100%;
  accent-color: var(--accent);
}

.regression {
  fill: none;
  stroke: var(--gold);
  stroke-width: 3;
}

.residual {
  stroke: var(--ink);
  stroke-width: 2;
  stroke-dasharray: 3 2;
}

.fit-control,
.hint {
  font-weight: 700;
  color: var(--accent);
}

.fit-result {
  display: grid;
  gap: 8px;
  padding: 12px;
  font-variant-numeric: tabular-nums;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-inline-start: 4px solid var(--gold);
  border-radius: var(--small);
}

.metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}

.metrics b {
  display: block;
  font-size: 1.12em;
  color: var(--ink);
}

.fit-result p {
  font-size: 14px;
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
  .metrics,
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
