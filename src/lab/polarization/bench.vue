<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Axis, Entry, Placement, Prediction, Setup } from './model';

import { computed, onDeactivated, ref, watch } from 'vue';

import { useIntervalFn } from '@vueuse/core';

import { validNumber } from '../investigate/model';
import { downloadLesson } from '../workshop/lesson-log';
import Curve from './curve.vue';
import {
  brightness,
  compare,
  equation,
  evaluate,
  fresh,
  gaps,
  output,
  placements,
  predictions,
  show,
} from './model';
import Pathway from './pathway.vue';
import { apparatus, report, restore } from './record';

const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  lesson: Lesson;
}>();
const emit = defineEmits<{ select: [number] }>();
const setup = ref<Setup>(fresh());
const axis = ref<Axis>('angle');
const answer = ref('');
const prediction = ref<'' | Prediction>('');
const reason = ref('');
const submitted = ref<Entry>();
const masked = ref(false);
const comparing = ref(false);
const confirm = ref(false);
const key = 'ganxue-polarization-v1-' + props.lesson.scene;
const temporary = ref(false);
const entries = ref<Entry[]>([]);
try {
  entries.value = restore(sessionStorage.getItem(key));
} catch {
  temporary.value = true;
}
const selected = ref<number[]>([]);
function recent() {
  const n = entries.value.length;
  selected.value = Array.from(
    { length: Math.min(2, n) },
    (_, i) => Math.max(0, n - 2) + i,
  );
}
recent();
const pair = computed(() =>
  selected.value.flatMap((i) => {
    const row = entries.value[i];
    return row ? [{ i, row, result: review(row) }] : [];
  }),
);
const comparison = computed(() => {
  const [a, b] = pair.value;
  if (masked.value) {
    return '先比较两次摆放和学生预测，再揭晓光路。';
  }
  if (a && b) {
    return compare(a.row, b.row);
  }
  return '任选两条记录，比较各片角度、摆放顺序与透射强度。';
});
function persist() {
  try {
    sessionStorage.setItem(key, JSON.stringify(entries.value));
    temporary.value = false;
  } catch {
    temporary.value = true;
  }
}
const { pause, resume, isActive } = useIntervalFn(
  () => {
    setup.value[axis.value]++;
    if (setup.value[axis.value] >= 180) {
      pause();
    }
  },
  40,
  { immediate: false },
);
onDeactivated(pause);
function scan() {
  if (isActive.value) {
    pause();
    return;
  }
  if (setup.value[axis.value] === 180) {
    setup.value[axis.value] = 0;
  }
  resume();
}
function rotate(which: Axis, value: number) {
  pause();
  if (which === 'middle' && setup.value.placement === 'out') {
    return;
  }
  axis.value = which;
  setup.value[which] = value;
}
function arrange(place: Placement) {
  pause();
  setup.value.placement = place;
  axis.value = place === 'out' ? 'angle' : 'middle';
}
function resetAnswers() {
  answer.value = '';
  reason.value = '';
  prediction.value = '';
  submitted.value = undefined;
}
watch(setup, resetAnswers, { deep: true, flush: 'sync' });
watch(
  () => props.active,
  () => {
    pause();
    resetAnswers();
  },
);
watch(
  [prediction, answer, reason],
  () => {
    submitted.value = undefined;
  },
  { flush: 'sync' },
);
function next() {
  const i = props.groups.findIndex((g) => g.slot === props.active);
  const g = props.groups[(i + 1) % props.groups.length];
  if (g) {
    emit('select', g.slot);
  }
}
const ready = computed(
  () =>
    !isActive.value &&
    !submitted.value &&
    !!prediction.value &&
    validNumber(answer.value) &&
    Number(answer.value) >= 0,
);
const label = computed(() => {
  if (submitted.value) {
    return '已记录 · 修改后可再试';
  }
  return masked.value ? '记录预测' : '核对并记录';
});
function review(entry: Entry) {
  return evaluate(entry, entry.answer, entry.prediction);
}
const feedback = computed(() => submitted.value && review(submitted.value));
function submit() {
  if (!ready.value || !prediction.value) {
    return;
  }
  const row: Entry = {
    ...setup.value,
    group:
      props.groups.find((g) => g.slot === props.active)?.group.trim() || '本组',
    prediction: prediction.value,
    answer: Number(answer.value),
    reason: reason.value.trim(),
  };
  submitted.value = row;
  entries.value.push(row);
  recent();
  persist();
}
function start(s: Setup) {
  pause();
  comparing.value = false;
  confirm.value = false;
  setup.value = apparatus(s);
  axis.value = s.placement === 'out' ? 'angle' : 'middle';
}
function correct() {
  start({ ...setup.value, placement: 'between', angle: 90, middle: 45 });
}
function history() {
  pause();
  comparing.value = !comparing.value;
  confirm.value = false;
}
function choose(i: number) {
  selected.value = selected.value.includes(i)
    ? selected.value.filter((n) => n !== i)
    : [...selected.value.slice(-1), i];
}
function clear() {
  entries.value = [];
  recent();
  persist();
  resetAnswers();
  history();
}
function save() {
  downloadLesson(
    props.lesson.title + '-偏振实操.html',
    report(props.lesson, entries.value),
    'text/html',
  );
}
const difference = computed(() => {
  const prefix =
    setup.value.placement === 'out' ? '透振轴夹角 ' : '相邻轴夹角依次为 ';
  return prefix + gaps(setup.value).join('° 和 ') + '°';
});
const chartLimit = computed(() =>
  comparing.value
    ? Math.max(1, ...pair.value.map(({ row }) => row.source))
    : setup.value.source,
);
const pairAxis = computed<Axis>(() =>
  pair.value.every(({ row }) => row.placement !== 'out') ? 'middle' : 'angle',
);
</script>
<template>
  <section class="polarization">
    <header>
      <b>偏振实操</b>
      <template v-if="!comparing">
        <button
          v-for="place in placements"
          :key="place.key"
          :aria-pressed="setup.placement === place.key"
          @click="arrange(place.key)"
        >
          {{ place.name }}
        </button>
        <button @click="start(fresh())">复位光路</button>
      </template>
      <button class="cover" :aria-pressed="masked" @click="masked = !masked">
        {{ masked ? '揭晓结果' : '暂不揭晓' }}
      </button>
      <button class="log" :disabled="!entries.length" @click="history">
        {{ comparing ? '回到光台' : `分组对照 · ${entries.length}` }}
      </button>
      <button :disabled="!entries.length" @click="save">导出实验</button>
    </header>
    <template v-if="!comparing">
      <article class="main">
        <h2>两片正交时，再加一片能让屏幕亮起来吗？</h2>
        <Pathway
          :setup="setup"
          :masked="masked"
          @angle="rotate('angle', $event)"
          @middle="rotate('middle', $event)"
        />
        <div class="angles">
          <label
            >检偏片
            <input
              type="range"
              min="0"
              max="180"
              aria-label="检偏片角度"
              :value="setup.angle"
              @input="
                rotate(
                  'angle',
                  ($event.target as HTMLInputElement).valueAsNumber,
                )
              "
            />
            <b>{{ setup.angle }}°</b>
          </label>
          <label :class="{ inactive: setup.placement === 'out' }"
            >附加片
            <input
              type="range"
              min="0"
              max="180"
              aria-label="附加片角度"
              :value="setup.middle"
              :disabled="setup.placement === 'out'"
              @input="
                rotate(
                  'middle',
                  ($event.target as HTMLInputElement).valueAsNumber,
                )
              "
            />
            <b>{{ setup.middle }}°</b>
          </label>
        </div>
        <div class="scan">
          <select v-model="axis" aria-label="扫描对象" @change="pause()">
            <option value="angle">转动检偏片</option>
            <option value="middle" :disabled="setup.placement === 'out'">
              转动附加片
            </option>
          </select>
          <button
            v-for="value in [0, 45, 90, 135, 180]"
            :key="value"
            :aria-pressed="setup[axis] === value"
            @click="rotate(axis, value)"
          >
            {{ value }}°
          </button>
          <button class="run" @click="scan">
            {{ isActive ? '暂停扫描' : '自动扫描' }}
          </button>
        </div>
        <Curve
          v-if="!masked"
          :axis="axis"
          :setup="setup"
          :limit="chartLimit"
          @turn="rotate(axis, $event)"
        />
        <div v-else class="mask">
          <b>先预测，再观察</b>
          <p>
            {{ difference }}。各组先写下屏上强度与判断依据，再由老师揭晓光路。
          </p>
        </div>
      </article>
      <aside>
        <div class="line">
          <select
            aria-label="偏振实验小组"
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
        <div class="source">
          <div class="line">
            <button
              :aria-pressed="!setup.natural"
              @click="
                pause();
                setup.natural = false;
              "
            >
              水平线偏振光
            </button>
            <button
              :aria-pressed="setup.natural"
              @click="
                pause();
                setup.natural = true;
              "
            >
              自然光
            </button>
          </div>
          <label
            >光源强度<input
              v-model.number="setup.source"
              type="range"
              aria-label="光源强度"
              min="1"
              max="10"
              @input="pause()"
            /><b>{{ setup.source }}</b></label
          >
        </div>
        <form @submit.prevent="submit">
          <h3>屏上光强与起偏片后相比</h3>
          <div class="fields">
            <label
              >亮度变化
              <select
                v-model="prediction"
                :disabled="isActive"
                aria-label="预测亮度"
              >
                <option value="" disabled>请选择</option>
                <option v-for="n in predictions" :key="n" :value="n">
                  {{ n }}
                </option>
              </select>
            </label>
            <label
              >屏上相对强度
              <input
                v-model.trim="answer"
                :disabled="isActive"
                aria-label="预测屏上强度"
                inputmode="decimal"
                maxlength="20"
                placeholder="保留两位小数"
              />
            </label>
          </div>
          <textarea
            v-model="reason"
            :disabled="isActive"
            rows="2"
            aria-label="偏振实验理由"
            maxlength="300"
            placeholder="说说每片之后，光的偏振方向如何变化…"
          ></textarea>
          <button class="primary" :disabled="!ready">{{ label }}</button>
        </form>
        <p v-if="temporary" role="status">此标签页无法暂存，请在离开前导出。</p>
        <div aria-live="polite">
          <p v-if="masked">
            已遮挡光路、接收屏和读数，切换小组会保留装置设置。
          </p>
          <div
            v-else-if="feedback"
            class="feedback"
            :class="{ retry: !feedback.pass }"
          >
            <strong
              >{{ brightness(setup) }} · 屏上 {{ show(output(setup)) }} ·
              {{ feedback.pass ? '两项正确' : '再试一次' }}</strong
            >
            <p>{{ equation(setup) }}</p>
            <p>{{ feedback.message }}</p>
            <button v-if="output(setup) === 0" @click="correct">
              {{
                setup.angle === 90
                  ? '中间插 45° 片复测'
                  : '恢复正交，插 45° 片复测'
              }}
            </button>
          </div>
          <p v-else>
            拖动圆盘或曲线调整角度，方向键可微调
            1°。各偏振片按理想模型计算，屏上明暗仅作示意。<br />{{
              difference
            }}。
          </p>
        </div>
      </aside>
    </template>
    <article v-else class="history">
      <div class="line">
        <h2>两组光路对照</h2>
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
        <button @click="confirm = !confirm">
          {{ confirm ? '取消' : '清空偏振记录' }}
        </button>
        <button v-if="confirm" @click="clear">确认清空</button>
      </div>
      <p>{{ comparison }}</p>
      <div class="pair">
        <section v-for="{ i, row, result } in pair" :key="i">
          <div class="line">
            <b
              >{{ i + 1 }} · {{ row.group }} ·
              {{ row.natural ? '自然光' : '水平线偏振光' }}</b
            >
            <button @click="start(row)">恢复摆法</button>
          </div>
          <Pathway :setup="row" :masked="masked" locked />
          <Curve
            v-if="!masked"
            :setup="row"
            :axis="pairAxis"
            :limit="chartLimit"
            locked
          />
          <p>
            预测 {{ row.prediction }} · {{ row.answer }}
            <span v-if="row.reason"> · {{ row.reason }}</span>
          </p>
          <div v-if="!masked" class="feedback" :class="{ retry: !result.pass }">
            <b
              >{{ result.predictionOK ? '判断正确' : '再看亮度' }} ·
              {{ result.amountOK ? '强度正确' : '再算强度' }}</b
            >
            <p>{{ equation(row) }}</p>
            <p>{{ result.message }}</p>
          </div>
        </section>
      </div>
    </article>
  </section>
</template>
<style scoped>
.polarization {
  --wash: rgb(241 246 236);
  --amber: rgb(176 72 12);
  --peach: rgb(255 239 218);

  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(336px, 29vw, 545px);
  gap: 14px 16px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.polarization :deep(*) {
  box-sizing: border-box;
}

header,
.line,
.angles,
.scan,
.choices,
.angles label,
.source label {
  display: flex;
  gap: 0.65em;
  align-items: center;
}

header,
.history {
  grid-column: 1/-1;
}

header > b {
  margin-right: 0.6em;
  font:
    700 1.3em STZhongsong,
    SimSun,
    serif;
}

.cover {
  margin-left: auto;
}

button,
select,
input,
textarea {
  padding: 0.55em 0.77em;
  font: inherit;
  color: inherit;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

input,
textarea,
select {
  min-width: 0;
}

button,
select {
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

button:disabled,
.inactive {
  cursor: default;
  opacity: 0.54;
}

button[aria-pressed='true'],
button:enabled:hover {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

button.primary,
button.run {
  color: var(--ivory);
  background: var(--accent);
  border-color: var(--accent);
}

button.primary:enabled:hover,
button.run:hover {
  color: var(--ivory);
  background: var(--ink);
}

article,
aside {
  display: flex;
  flex-direction: column;
  gap: 1em;
  min-width: 0;
  padding: clamp(16px, 1.4vw, 30px);
  overflow: auto;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

.main {
  gap: 0.72em;
  justify-content: safe center;
}

.main > * {
  flex-shrink: 0;
}

.main :deep(.polar-rail) {
  max-height: 34vh;
}

.main :deep(.polar-curve) {
  max-height: 16vh;
}

h2,
h3,
p {
  margin: 0;
}

h2 {
  font-size: 1.25em;
}

h3 {
  font-size: 1.1em;
}

p {
  line-height: 1.55;
  color: var(--muted);
  overflow-wrap: anywhere;
}

.line,
.angles,
.scan {
  justify-content: space-between;
}

.line > select,
.choices,
.angles label,
.source button {
  flex: 1;
}

.angles label,
.source label {
  min-width: 0;
  white-space: nowrap;
}

input[type='range'] {
  flex: 1;
  min-width: 0;
  padding: 0;
  accent-color: var(--accent);
}

.angles b {
  min-width: 2.5em;
  text-align: right;
}

.scan button:not(.run) {
  flex: 1;
  padding-inline: 0.38em;
}

.scan button,
.scan select {
  padding-block: 0.4em;
}

.source,
.feedback,
.mask {
  padding: 0.9em;
  background: var(--wash);
  border-radius: var(--small);
}

.mask {
  border-left: 4px solid var(--accent);
}

.source,
form,
.fields {
  display: grid;
  gap: 0.75em;
}

.fields {
  grid-template-columns: minmax(0, 0.82fr) minmax(0, 1.18fr);
}

.fields label {
  display: grid;
  gap: 0.35em;
  font-weight: 600;
}

.fields input,
.fields select,
textarea {
  background: var(--wash);
}

textarea {
  min-height: 3em;
  resize: vertical;
}

.feedback {
  color: var(--accent);
  background: var(--mint);
}

.feedback.retry {
  color: var(--amber);
  background: var(--peach);
}

.feedback p {
  margin-top: 0.3em;
  color: var(--ink);
}

.feedback button {
  padding: 0.33em 0.65em;
  margin-top: 0.5em;
}

.history > .line {
  flex-shrink: 0;
}

.choices {
  overflow: auto;
}

.pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.8em;
}

.pair section {
  display: flex;
  flex-direction: column;
  gap: 0.5em;
  min-width: 0;
  padding: 0.72em;
  overflow-wrap: anywhere;
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.pair :deep(.polar-rail) {
  max-height: 23vh;
}

.pair :deep(.polar-curve) {
  max-height: 11.2vh;
}

.pair .feedback {
  padding: 0.55em 0.68em;
}

@media (max-height: 820px) {
  .polarization {
    gap: 9px 12px;
  }

  article,
  aside {
    gap: 10px;
    padding: 12px 15px;
  }

  .main {
    gap: 0.5em;
  }

  .history {
    gap: 7px;
    padding-block: 9px;
  }

  .main :deep(.polar-rail) {
    max-height: 33vh;
  }

  .main :deep(.polar-curve) {
    max-height: 16.5vh;
  }

  .source,
  form,
  .fields {
    gap: 0.6em;
  }

  .feedback,
  .source {
    padding: 0.65em;
  }

  .pair section {
    gap: 0.33em;
    padding: 0.45em 0.65em;
  }

  .line button,
  .choices button {
    padding: 0.4em 0.65em;
  }
}

@media (max-width: 1160px) {
  header,
  .angles,
  .scan,
  .line {
    gap: 6px;
  }

  header button,
  .line button,
  .scan select,
  .scan button {
    padding-inline: 0.54em;
  }

  .angles {
    font-size: 0.96em;
  }

  .angles label {
    gap: 0.4em;
  }

  .pair .line {
    font-size: 0.95em;
  }
}
</style>
