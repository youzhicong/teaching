<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Entry, Phase, Setup } from './model';

import { computed, onDeactivated, ref, watch } from 'vue';

import { useIntervalFn } from '@vueuse/core';

import { signed } from '../impact/model';
import { validNumber } from '../investigate/model';
import { useExperimentRecords } from '../workshop/experiment-records';
import { downloadLesson } from '../workshop/lesson-log';
import Curve from './curve.vue';
import { bracket } from './measurement';
import { compare, evaluate, fresh, observe, phases } from './model';
import {
  apparatus,
  approximation,
  current,
  measurements,
  reading,
  report,
  restore,
  settings,
} from './record';
import Tube from './tube.vue';

const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  lesson: Lesson;
}>();
const emit = defineEmits<{ select: [number] }>();
const setup = ref<Setup>(fresh());
const readingNow = computed(() => observe(setup.value));
const presets = [
  { label: '低频强光', values: { ...fresh(), intensity: 10 } },
  {
    label: '高频反压',
    values: { ...fresh(), frequency: 800, intensity: 10, voltage: -1.5 },
  },
  { label: '高频正压', values: { ...fresh(), frequency: 800, intensity: 10 } },
];
const controls = [
  {
    key: 'frequency',
    title: '频率',
    unit: 'THz',
    min: 400,
    max: 1000,
    step: 1,
  },
  { key: 'work', title: '逸出功', unit: 'eV', min: 1, max: 4, step: 0.1 },
  { key: 'intensity', title: '相对光强', unit: '', min: 1, max: 10, step: 1 },
  { key: 'voltage', title: '阳极电压', unit: 'V', min: -4, max: 2, step: 0.01 },
] as const;
const masked = ref(false);
const paused = ref(false);
const measuring = ref(false);
const points = ref<number[]>([]);
const bounds = computed(() => bracket(setup.value, points.value));
const canMeasure = computed(() =>
  ['flow', 'stopped'].includes(readingNow.value.phase),
);
const measureHint = computed(() => {
  if (!canMeasure.value) {
    return '此时没有电子逸出。先让 0 V 时电流不为零，再测遏止电压。';
  }
  if (setup.value.voltage > 0) {
    return '先把阳极电压调到 0 V，再逐渐加大反压。';
  }
  const { interval, adjacent } = bounds.value;
  if (interval) {
    return (
      interval + (adjacent ? ' · 已精确到相邻刻度' : ' · 在区间内继续取点')
    );
  }
  return '各记一次有电流和零电流的读数，自动保留最靠近分界的两个点。';
});
function mark() {
  if (masked.value || setup.value.voltage > 0 || !canMeasure.value) {
    return;
  }
  points.value = bracket(setup.value, [
    ...points.value,
    setup.value.voltage,
  ]).points;
  submitted.value = undefined;
}
function step(delta: number) {
  adjust(
    'voltage',
    Math.max(
      -4,
      Math.min(2, (Math.round(setup.value.voltage * 100) + delta) / 100),
    ),
  );
}
const history = ref(false);
const clearing = ref(false);
const answer = ref('');
const prediction = ref<'' | Phase>('');
const reason = ref('');
const submitted = ref<Entry>();
const feedback = computed(() => submitted.value && evaluate(submitted.value));
const key = 'ganxue-photoelectric-v1-' + props.lesson.scene;
const { entries, selected, temporary, append, choose, empty } =
  useExperimentRecords(key, restore);
const pair = computed(() =>
  selected.value.flatMap((i) => {
    const row = entries.value[i];
    return row ? [{ i, row, result: evaluate(row) }] : [];
  }),
);
const summary = computed(() => {
  if (masked.value) {
    return '先核对两组的条件与理由，猜一猜哪些电子能到达阳极。';
  }
  const [a, b] = pair.value;
  return a && b
    ? compare(a.row, b.row)
    : '选择两条记录，对照同一坐标系中的电流曲线。';
});

// 扫过由零到负的电压范围。减速靠近遏止点，保留相邻两个刻度供学生手动复测。
const { pause, resume, isActive } = useIntervalFn(
  () => {
    const gap = readingNow.value.kinetic + setup.value.voltage;
    const step = gap > 0.15 ? 5 : 1;
    setup.value.voltage = Math.max(
      -4,
      (Math.round(setup.value.voltage * 100) - step) / 100,
    );
    if (readingNow.value.phase !== 'flow' || setup.value.voltage <= -4) {
      pause();
    }
  },
  90,
  { immediate: false },
);
onDeactivated(pause);
function scan() {
  if (isActive.value) {
    pause();
    return;
  }
  if (masked.value || !canMeasure.value) {
    return;
  }
  if (setup.value.voltage > 0 || readingNow.value.phase === 'stopped') {
    setup.value.voltage = 0;
  }
  paused.value = false;
  resume();
}
function adjust(k: (typeof controls)[number]['key'], value: number) {
  pause();
  setup.value[k] = value;
}
function shutter() {
  pause();
  setup.value.shutter = !setup.value.shutter;
}
function clearAnswer() {
  prediction.value = '';
  answer.value = '';
  reason.value = '';
  submitted.value = undefined;
}
watch(setup, clearAnswer, { deep: true, flush: 'sync' });
watch(
  [
    () => setup.value.frequency,
    () => setup.value.work,
    () => setup.value.intensity,
    () => setup.value.shutter,
  ],
  () => {
    points.value = [];
  },
  { flush: 'sync' },
);
watch(
  () => props.active,
  () => {
    pause();
    points.value = [];
    clearAnswer();
  },
);
watch(
  [answer, prediction, reason],
  () => {
    submitted.value = undefined;
  },
  { flush: 'sync' },
);
function start(values: Setup) {
  pause();
  history.value = false;
  clearing.value = false;
  paused.value = false;
  setup.value = apparatus(values);
  points.value = [];
}
function next() {
  const i = props.groups.findIndex((g) => g.slot === props.active);
  const g = props.groups[(i + 1) % props.groups.length];
  if (g) {
    emit('select', g.slot);
  }
}
function toggleHistory() {
  pause();
  clearing.value = false;
  history.value = !history.value;
}
function clear() {
  empty();
  points.value = [];
  clearAnswer();
  toggleHistory();
}
const ready = computed(
  () =>
    !submitted.value &&
    !isActive.value &&
    !!prediction.value &&
    validNumber(answer.value) &&
    Number(answer.value) >= 0,
);
function submit() {
  if (!ready.value || !prediction.value) {
    return;
  }
  const row: Entry = {
    ...apparatus(setup.value),
    group:
      props.groups.find((g) => g.slot === props.active)?.group.trim() || '本组',
    prediction: prediction.value,
    answer: Number(answer.value),
    reason: reason.value.trim(),
    ...(!masked.value && points.value.length
      ? { points: [...points.value] }
      : {}),
  };
  append(row);
  submitted.value = row;
}
function save() {
  downloadLesson(
    props.lesson.title + '-光电实操.html',
    report(
      props.lesson,
      entries.value,
      pair.value.map(({ row }) => row),
    ),
    'text/html',
  );
}
const label = computed(() => {
  if (submitted.value) {
    return '已记录 · 修改后可再试';
  }
  return masked.value ? '记录预测' : '核对并记录';
});

// 每次只改变一项条件，避免把光强、光子能量与收集条件混在一起。
const change = computed(() => {
  const r = readingNow.value;
  switch (r.phase) {
    case 'below': {
      const frequency = Math.min(
        1000,
        Math.max(800, Math.ceil(r.threshold + 80)),
      );
      return {
        label: '只提高频率至 ' + frequency + ' THz',
        update: { frequency },
      };
    }
    case 'dark':
      return { label: '移开挡板复测', update: { shutter: false } };
    case 'flow': {
      const voltage = -Math.ceil(r.kinetic * 100 - 1e-9) / 100;
      return {
        label: '只调电压至 ' + signed(voltage) + ' V',
        update: { voltage },
      };
    }
    default:
      return { label: '只把电压调回 0 V', update: { voltage: 0 } };
  }
});
</script>
<template>
  <section class="photoelectric">
    <header class="line">
      <b>光电实操</b>
      <template v-if="!history">
        <button
          v-for="preset in presets"
          :key="preset.label"
          @click="start(preset.values)"
        >
          {{ preset.label }}
        </button>
        <button @click="start(fresh())">复位</button>
      </template>
      <button
        class="cover"
        :aria-pressed="masked"
        @click="
          pause();
          masked = !masked;
        "
      >
        {{ masked ? '揭晓结果' : '暂不揭晓' }}
      </button>
      <button :disabled="!entries.length" @click="toggleHistory">
        {{ history ? '回到光电管' : `分组对照 · ${entries.length}` }}
      </button>
      <button
        :disabled="!entries.length"
        title="含揭晓后的读数和判断"
        @click="save"
      >
        导出实验
      </button>
    </header>
    <template v-if="!history">
      <article class="stage">
        <div class="evidence">
          <div class="line headline">
            <h2>表针指零，一定没有电子逸出吗？</h2>
            <b
              >{{ setup.frequency }} THz · 光强 {{ setup.intensity }} · W
              {{ setup.work.toFixed(1) }} eV</b
            >
          </div>
          <Tube
            :setup="setup"
            :masked="masked"
            :paused="paused"
            @shutter="shutter"
          />
          <div v-if="measuring && !masked" class="measure">
            <div class="line">
              <b
                >仍有电流 ·
                {{
                  bounds.passing === undefined
                    ? '—'
                    : `${signed(bounds.passing)} V`
                }}</b
              >
              <b
                >电流为零 ·
                {{
                  bounds.stopped === undefined
                    ? '—'
                    : `${signed(bounds.stopped)} V`
                }}</b
              >
              <button :disabled="!points.length" @click="points = []">
                清除取点
              </button>
            </div>
            <div class="line">
              <button @click="adjust('voltage', 0)">调至 0 V</button>
              <button :disabled="setup.voltage <= -4" @click="step(-1)">
                −0.01 V
              </button>
              <button :disabled="setup.voltage >= 2" @click="step(1)">
                +0.01 V
              </button>
              <button
                class="primary"
                :disabled="
                  setup.voltage > 0 ||
                  !canMeasure ||
                  points.includes(setup.voltage)
                "
                @click="mark"
              >
                记读数
              </button>
            </div>
            <p role="status">{{ measureHint }}</p>
          </div>
          <Curve
            v-else
            :setup="setup"
            :masked="masked"
            @voltage="adjust('voltage', $event)"
          />
        </div>
        <div class="controls">
          <label v-for="p in controls" :key="p.key">
            <span>{{ p.title }}</span>
            <input
              type="range"
              :aria-label="p.title"
              :min="p.min"
              :max="p.max"
              :step="p.step"
              :value="setup[p.key]"
              @input="
                adjust(p.key, ($event.target as HTMLInputElement).valueAsNumber)
              "
            />
            <b v-if="p.key === 'voltage'">{{ signed(setup.voltage) }} V</b>
            <b v-else>{{ setup[p.key] }} {{ p.unit }}</b>
          </label>
        </div>
        <div class="line tools">
          <button :aria-pressed="setup.shutter" @click="shutter">
            {{ setup.shutter ? '恢复通光' : '挡住光源' }}
          </button>
          <button
            :aria-pressed="paused"
            @click="
              pause();
              paused = !paused;
            "
          >
            {{ paused ? '继续粒子运动' : '定格粒子' }}
          </button>
          <button
            :aria-pressed="measuring"
            @click="
              pause();
              measuring = !measuring;
            "
          >
            {{ measuring ? '显示曲线' : '自主测压' }}
          </button>
          <button
            v-if="!masked && !measuring"
            class="primary"
            :disabled="!canMeasure"
            @click="scan"
          >
            {{ isActive ? '暂停扫描' : '自动扫反压' }}
          </button>
          <small v-if="masked">先记录预测，再揭晓电流与电子去向。</small>
          <small v-else-if="measuring"
            >只调电压，改变其他条件会清除取点。</small
          >
          <small v-else-if="!canMeasure">有电子逸出后可扫反压。</small>
          <small v-else>拖动曲线调压，方向键微调 0.01 V。</small>
        </div>
      </article>
      <aside>
        <div class="line">
          <select
            aria-label="光电实验小组"
            :value="active"
            @change="
              emit('select', Number(($event.target as HTMLSelectElement).value))
            "
          >
            <option v-for="g in groups" :key="g.slot" :value="g.slot">
              {{ g.group }}
            </option>
          </select>
          <button v-if="groups.length > 1" @click="next">下一组接手 →</button>
        </div>
        <form @submit.prevent="submit">
          <h3>你认为光电子会怎样？</h3>
          <div class="options">
            <button
              v-for="(text, phase) in phases"
              :key="phase"
              type="button"
              :aria-pressed="prediction === phase"
              :disabled="isActive"
              @click="prediction = phase"
            >
              {{ text }}
            </button>
          </div>
          <label class="line energy">
            最大初动能
            <input
              v-model.trim="answer"
              :disabled="isActive"
              inputmode="decimal"
              aria-label="预测最大初动能"
              maxlength="20"
              placeholder="保留两位小数"
            />
            eV
          </label>
          <small
            >无电子逸出时填 0。hν = 0.004136 × 频率（THz），单位为 eV。</small
          >
          <textarea
            v-model="reason"
            rows="2"
            maxlength="300"
            :disabled="isActive"
            aria-label="光电实验理由"
            placeholder="说说光子能量与逸出功的关系，电压又改变了什么…"
          ></textarea>
          <button class="primary" :disabled="!ready">{{ label }}</button>
        </form>
        <p v-if="temporary" role="status">本标签页无法暂存，请在离开前导出。</p>
        <div v-if="masked" class="guide" role="status">
          <b>{{ submitted ? '预测已记录' : '等待记录预测' }}</b>
          <p>电子运动、电流表和曲线已遮挡。下一组可继续用相同条件独立判断。</p>
        </div>
        <div
          v-else-if="feedback"
          class="guide"
          :class="{ retry: !feedback.correct }"
          role="status"
        >
          <b
            >{{ feedback.correct ? '两项正确' : '再试一次' }} ·
            {{ phases[readingNow.phase] }}</b
          >
          <p>{{ reading(setup) }}</p>
          <p>{{ feedback.feedback }}</p>
          <button @click="start({ ...setup, ...change.update })">
            {{ change.label }}
          </button>
        </div>
        <div v-else-if="measuring" class="guide">
          <b>只看电表，找出分界</b>
          <p>
            从 0 V 开始，向左拖动阳极电压。电流变为零后，回调 0.01 V
            试试。把分界两侧的读数都记下来。
          </p>
          <small>用遏止电压大小估算最大初动能，提交后可对照计算值。</small>
        </div>
        <div v-else class="guide">
          <b>试一试 · 只改一个条件</b>
          <p>
            先把光强调到最大，再只提高频率。观察电子从哪一极出发、能否到达另一极。
          </p>
          <small>{{ approximation }}</small>
        </div>
      </aside>
    </template>
    <article v-else class="history">
      <div class="line">
        <h2>分组对照</h2>
        <div class="choices">
          <button
            v-for="(row, i) in entries"
            :key="i"
            :aria-pressed="selected.includes(i)"
            @click="choose(i)"
          >
            {{ i + 1 }} · {{ row.group }}
          </button>
        </div>
        <button @click="clearing = !clearing">
          {{ clearing ? '取消' : '清空光电记录' }}
        </button>
        <button v-if="clearing" @click="clear">确认清空</button>
      </div>
      <p class="comparison">{{ summary }}</p>
      <div class="pair">
        <section v-for="({ row, i, result }, idx) in pair" :key="i">
          <div class="line">
            <h3>{{ idx ? 'B' : 'A' }} · {{ row.group }} · 第 {{ i + 1 }} 次</h3>
            <button @click="start(row)">恢复条件</button>
          </div>
          <p>{{ settings(row) }}</p>
          <Tube :setup="row" readonly :masked="masked" :paused="false" />
          <p>
            预测 · {{ phases[row.prediction] }} · {{ row.answer }} eV
            <span v-if="row.reason"> · {{ row.reason }}</span>
          </p>
          <div
            v-if="!masked"
            class="verdict"
            :class="{ retry: !result.correct }"
          >
            <b
              >{{ result.correct ? '两项正确' : '建议复测' }} ·
              {{ phases[observe(row).phase] }} · 相对电流 {{ current(row) }}</b
            >
            <p v-if="row.points?.length">{{ measurements(row) }}</p>
            <p>{{ reading(row) }}{{ result.feedback }}</p>
          </div>
        </section>
      </div>
      <Curve
        v-if="pair[0]"
        :setup="pair[0].row"
        :compare="pair[1]?.row"
        :masked="masked"
        readonly
      />
    </article>
  </section>
</template>
<style scoped>
.photoelectric {
  --warm: rgb(255 239 218);
  --rust: rgb(154 67 14);

  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(348px, 29vw, 540px);
  gap: clamp(8px, 1.35vh, 16px);
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.photoelectric :deep(*) {
  box-sizing: border-box;
}

header,
.history {
  grid-column: 1/-1;
}

h2,
h3,
p {
  margin: 0;
  overflow-wrap: anywhere;
}

h2,
header > b {
  font-size: 1.2em;
}

h3 {
  font-size: 1.08em;
}

p,
small {
  line-height: 1.52;
  color: var(--muted);
}

small {
  font-size: 0.91em;
}

.line,
.controls label,
.choices {
  display: flex;
  gap: 0.6em;
  align-items: center;
}

.line {
  justify-content: space-between;
}

header > b {
  margin-right: 0.4em;
}

.cover {
  margin-left: auto;
}

button,
select,
input,
textarea {
  min-width: 0;
  padding: 0.45em 0.68em;
  font: inherit;
  color: inherit;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button,
select {
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

button:disabled {
  cursor: default;
  opacity: 0.52;
}

button[aria-pressed='true'],
button:enabled:hover {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

button.primary {
  color: var(--ivory);
  background: var(--accent);
  border-color: var(--accent);
}

button.primary:enabled:hover {
  color: var(--ivory);
  background: var(--ink);
}

article,
aside,
form,
.evidence,
.guide,
.pair section {
  display: flex;
  flex-direction: column;
  gap: 0.65em;
  min-width: 0;
}

article,
aside {
  gap: clamp(9px, 1.4vh, 22px);
  padding: clamp(13px, 1.2vw, 24px);
  overflow: auto;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

.stage {
  justify-content: safe center;
}

.stage > *,
.history > *,
aside > *,
.evidence > * {
  flex-shrink: 0;
}

.headline b {
  font-size: 0.97em;
  color: var(--accent);
}

.evidence {
  gap: clamp(5px, 0.8vh, 12px);
}

.evidence :deep(.photo-tube) {
  max-height: 34vh;
}

.evidence :deep(.photo-curve) {
  max-height: 17vh;
}

.controls,
.pair,
.options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5em;
}

.controls {
  gap: 0.55em 1.75em;
}

.controls label {
  font-weight: 600;
  white-space: nowrap;
}

.controls span {
  min-width: 4em;
}

.controls b {
  min-width: 5.1em;
  color: var(--accent);
  text-align: right;
}

select,
input,
.choices {
  flex: 1;
}

input[type='range'] {
  padding: 0;
  margin: 0;
  accent-color: var(--accent);
  cursor: pointer;
}

.measure {
  display: grid;
  gap: 0.4em;
  padding: 0.55em 1em;
  background: var(--mint);
  border-radius: var(--small);
}

.measure .line {
  justify-content: center;
}

.measure b {
  min-width: 10em;
  color: var(--accent);
}

.measure p {
  color: var(--ink);
  text-align: center;
}

.measure button {
  padding: 0.27em 0.75em;
}

.tools {
  justify-content: flex-start;
}

.tools small {
  margin-left: auto;
}

.energy {
  font-weight: 600;
}

.energy input {
  text-align: center;
}

textarea {
  resize: vertical;
}

.guide,
.verdict,
.comparison {
  padding: 0.8em;
  color: var(--accent);
  background: var(--mint);
  border-radius: var(--small);
}

.guide p,
.verdict p {
  color: var(--ink);
}

.retry {
  color: var(--rust);
  background: var(--warm);
}

.choices {
  overflow: auto;
}

.pair {
  gap: 1.2em;
}

.pair section {
  gap: 0.35em;
}

.pair :deep(.photo-tube) {
  max-height: 21vh;
}

.history :deep(.photo-curve) {
  max-height: 17vh;
}

.history .comparison {
  padding: 0.45em 0.8em;
}

.verdict {
  padding: 0.55em 0.8em;
}

@media (max-width: 1180px) {
  .photoelectric {
    grid-template-columns: minmax(0, 1fr) 326px;
  }

  button,
  select {
    padding: 0.43em 0.45em;
  }

  .headline b,
  .tools small {
    font-size: 0.85em;
  }

  .headline h2 {
    font-size: 1.06em;
  }

  .controls {
    column-gap: 0.85em;
  }

  .controls label {
    gap: 0.3em;
  }
}

@media (max-height: 780px) {
  .photoelectric {
    gap: 8px 12px;
  }

  article,
  aside {
    gap: 9px;
    padding: 13px;
  }

  aside form,
  .guide {
    gap: 0.48em;
  }

  .pair :deep(.photo-tube) {
    max-height: 19vh;
  }

  .history :deep(.photo-curve) {
    max-height: 16vh;
  }
}
</style>
