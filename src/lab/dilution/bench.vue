<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Entry, Setup, Trend } from './model';

import { computed, onDeactivated, ref, watch } from 'vue';

import { useIntervalFn } from '@vueuse/core';

import { validNumber } from '../investigate/model';
import { useExperimentRecords } from '../workshop/experiment-records';
import { downloadLesson } from '../workshop/lesson-log';
import {
  compare,
  evaluate,
  fresh,
  maxSteps,
  move,
  original,
  originalVolume,
  show,
  snapshot,
  standard,
  status,
  targetVolume,
  trends,
} from './model';
import { apparatus, report, restore } from './record';
import Sample from './sample.vue';

const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  lesson: Lesson;
}>();
const emit = defineEmits<{ select: [number] }>();
const { entries, selected, temporary, append, choose, empty } =
  useExperimentRecords('ganxue-dilution-v1-' + props.lesson.scene, restore);
const setup = ref<Setup>(fresh());
const masked = ref(false);
const comparing = ref(false);
const confirm = ref(false);
const dose = ref(10);
const trend = ref<'' | Trend>('');
const answer = ref('');
const reason = ref('');
const submitted = ref<Entry>();
const frame = ref(0);
const current = computed(() => snapshot(setup.value));
const goal = computed(() => targetVolume(setup.value));
const target = computed(() => snapshot(standard(setup.value)));
const hasRemoved = computed(() =>
  setup.value.steps.some((step) => step.kind === 'remove'),
);
const pair = computed(() =>
  selected.value.flatMap((i) => {
    const row = entries.value[i];
    return row ? [{ i, row, result: review(row) }] : [];
  }),
);
const total = computed(() =>
  comparing.value
    ? Math.max(0, ...pair.value.map(({ row }) => row.steps.length))
    : setup.value.steps.length,
);
const { pause, resume, isActive } = useIntervalFn(
  () => {
    frame.value = Math.min(total.value, frame.value + 1);
    if (frame.value >= total.value) {
      pause();
    }
  },
  1550,
  { immediate: false },
);
const complete = computed(() => frame.value === total.value && !isActive.value);
function seek(i: number) {
  pause();
  frame.value = i;
}
function finish() {
  seek(total.value);
}
onDeactivated(finish);
function replay() {
  if (isActive.value) {
    pause();
    return;
  }
  if (frame.value >= total.value) {
    frame.value = 0;
  }
  resume();
}
function cut(s: Setup) {
  return { ...s, steps: s.steps.slice(0, frame.value) };
}
const visible = computed(() => cut(setup.value));
const comparison = computed(() => {
  const [a, b] = pair.value;
  if (masked.value) {
    return '比较两组的加水和取液步骤，读完预测再揭晓。';
  }
  if (!complete.value) {
    return '按相同步数回放。先完成的小组保留末步状态。';
  }
  return a && b
    ? compare(a.row, b.row)
    : '任选两条记录，比较相同液面下的浓度。';
});
const locked = computed(() => !complete.value || total.value >= maxSteps);
const canDose = computed(
  () => Number.isInteger(dose.value) && dose.value >= 1 && dose.value <= 190,
);
const atLimit = computed(() => total.value >= maxSteps);
const canFill = computed(
  () =>
    canDose.value && current.value.volume + dose.value <= current.value.limit,
);
const canRemove = computed(
  () => canDose.value && current.value.volume - dose.value >= originalVolume,
);
const note = computed(() => {
  if (!complete.value) {
    return '回看中，回到末步可继续操作。';
  }
  if (atLimit.value) {
    return '已到 60 步。请先记录，再重新取样。';
  }
  if (!canDose.value) {
    return '操作量请输入 1 至 190 的整数。';
  }
  if (!canFill.value) {
    return (
      '本次最多加水 ' +
      (current.value.limit - current.value.volume) +
      ' mL，模型最多稀释 20 倍。'
    );
  }
  if (current.value.limit < goal.value) {
    return '继续加水会受 20 倍上限限制，无法到达目标刻线。';
  }
  return '向上拖加水，向下拖取出混合液。每步后视为已混匀，至少保留 10 mL。';
});
function resetAnswers() {
  answer.value = '';
  trend.value = '';
  reason.value = '';
  submitted.value = undefined;
}
function start(s: Setup) {
  comparing.value = false;
  confirm.value = false;
  setup.value = apparatus(s);
  resetAnswers();
  finish();
}
function change(volume: number) {
  if (locked.value) {
    return;
  }
  const next = move(setup.value, volume);
  if (next !== setup.value) {
    start(next);
  }
}
function undo() {
  start({ ...setup.value, steps: setup.value.steps.slice(0, -1) });
}
function next() {
  const i = props.groups.findIndex((g) => g.slot === props.active);
  const group = props.groups[(i + 1) % props.groups.length];
  if (group) {
    emit('select', group.slot);
  }
}
watch(
  () => props.active,
  () => start(original(setup.value)),
);
watch(
  [trend, answer, reason],
  () => {
    submitted.value = undefined;
  },
  { flush: 'sync' },
);
watch(() => [setup.value.stock, setup.value.target], resetAnswers);
const ready = computed(
  () =>
    complete.value &&
    !submitted.value &&
    !!trend.value &&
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
  return evaluate(entry, entry.answer, entry.trend);
}
const feedback = computed(() => submitted.value && review(submitted.value));
function submit() {
  if (!ready.value || !trend.value) {
    return;
  }
  const row: Entry = {
    ...apparatus(setup.value),
    group:
      props.groups.find((g) => g.slot === props.active)?.group.trim() || '本组',
    trend: trend.value,
    answer: Number(answer.value),
    reason: reason.value.trim(),
  };
  submitted.value = row;
  append(row);
}
function history() {
  comparing.value = !comparing.value;
  confirm.value = false;
  finish();
}
function toggle(i: number) {
  choose(i);
  finish();
}
function clear() {
  empty();
  resetAnswers();
  history();
}
function save() {
  downloadLesson(
    props.lesson.title + '-稀释实操.html',
    report(props.lesson, entries.value),
    'text/html',
  );
}
</script>
<template>
  <section class="dilution">
    <header>
      <b>稀释实操</b>
      <template v-if="!comparing">
        <button @click="start(original(setup))">重新取样</button>
        <button :disabled="!complete || !total" @click="undo">撤销一步</button>
      </template>
      <button class="cover" :aria-pressed="masked" @click="masked = !masked">
        {{ masked ? '揭晓结果' : '暂不揭晓' }}
      </button>
      <button class="log" :disabled="!entries.length" @click="history">
        {{ comparing ? '回到量筒' : `分组对照 · ${entries.length}` }}
      </button>
      <button :disabled="!entries.length" @click="save">导出实验</button>
    </header>
    <article :class="comparing ? 'history' : 'main'">
      <div v-if="comparing" class="line">
        <h2>两组稀释对照</h2>
        <div class="choices">
          <button
            v-for="(row, i) in entries"
            :key="i"
            :aria-pressed="selected.includes(i)"
            @click="toggle(i)"
          >
            {{ i + 1 }} · {{ row.group }}
          </button>
        </div>
        <button @click="confirm = !confirm">
          {{ confirm ? '取消' : '清空稀释记录' }}
        </button>
        <button v-if="confirm" @click="clear">确认清空</button>
      </div>
      <h2 v-else>
        取 10 mL 弱酸原液，稀释 {{ setup.target }} 倍
        <span>目标 {{ goal }} mL</span>
      </h2>
      <template v-if="!comparing">
        <Sample
          :setup="visible"
          :masked="masked"
          :locked="locked"
          @move="change"
        />
        <div class="dose line">
          <label
            >每次<input
              v-model.number="dose"
              type="number"
              aria-label="每次操作量"
              min="1"
              max="190"
              step="1"
              :disabled="locked"
            />
            mL</label
          >
          <button
            class="primary"
            :disabled="locked || !canFill"
            @click="change(current.volume + dose)"
          >
            加水
          </button>
          <button
            :disabled="locked || !canRemove"
            @click="change(current.volume - dose)"
          >
            取出混合液
          </button>
          <button
            :disabled="
              locked || current.volume === goal || goal > current.limit
            "
            @click="change(goal)"
          >
            {{ current.volume > goal ? '取液到刻线' : '加水至刻线' }}
          </button>
        </div>
        <p role="status">{{ note }}</p>
      </template>
      <p v-else>{{ comparison }}</p>
      <div class="line replay">
        <button :disabled="!total" @click="replay">
          {{ isActive ? '暂停回放' : '逐步回放' }}
        </button>
        <input
          type="range"
          aria-label="回看稀释步骤"
          min="0"
          :max="total"
          :value="frame"
          :disabled="!total"
          @input="seek(Number(($event.target as HTMLInputElement).value))"
        />
        <span>{{ frame }} / {{ total }} 步</span>
        <button :disabled="complete" @click="finish">回到末步</button>
      </div>
      <p v-if="!comparing" class="formula">
        一元弱酸 · Kₐ = 1.8×10⁻⁵，忽略水的电离。Kₐ = cα²/(1−α)，c 用 mol/L，α
        用小数。
      </p>
      <div v-if="comparing" class="pair">
        <section v-for="{ i, row, result } in pair" :key="i">
          <div class="line">
            <b
              >{{ i + 1 }} · {{ row.group }} · {{ row.stock }} mmol/L →
              {{ row.target }} 倍</b
            >
            <button @click="start(row)">恢复操作</button>
          </div>
          <Sample :setup="cut(row)" :masked="masked" locked />
          <p>
            预测电离度 {{ row.answer }}% · c(H⁺) {{ row.trend }}
            <span v-if="row.reason"> · {{ row.reason }}</span>
          </p>
          <div
            v-if="!masked && complete"
            class="feedback"
            :class="{ retry: !result.pass }"
          >
            <b
              >{{ result.goalOK ? '配制达标' : '配制未达标' }} ·
              {{ result.degreeOK ? '电离度正确' : '重算电离度' }} ·
              {{ result.trendOK ? '趋势正确' : '再看趋势' }}</b
            >
            <p>{{ result.message }}</p>
          </div>
        </section>
      </div>
    </article>
    <aside v-if="!comparing">
      <div class="line">
        <select
          aria-label="稀释实验小组"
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
        <label
          >原液浓度<input
            v-model.number="setup.stock"
            type="range"
            aria-label="原液浓度"
            min="1"
            max="50"
            :disabled="!!total"
          /><b>{{ setup.stock }} mmol/L</b></label
        >
        <label
          >目标倍数<input
            v-model.number="setup.target"
            type="range"
            aria-label="目标倍数"
            min="2"
            max="20"
            :disabled="!!total"
          /><b>{{ setup.target }} 倍</b></label
        >
        <small>换组或重新取样会保留原液浓度和目标。</small>
      </div>
      <form @submit.prevent="submit">
        <h3>预测实际结果，与原液比较</h3>
        <div class="fields">
          <label
            >c(H⁺) 变化<select
              v-model="trend"
              aria-label="氢离子浓度变化"
              :disabled="!complete"
            >
              <option value="" disabled>请选择</option>
              <option v-for="t in trends" :key="t" :value="t">{{ t }}</option>
            </select></label
          >
          <label
            >电离度 α（%）<input
              v-model.trim="answer"
              :disabled="!complete"
              aria-label="预测电离度"
              inputmode="decimal"
              maxlength="20"
              placeholder="保留两位小数"
          /></label>
        </div>
        <textarea
          v-model="reason"
          rows="2"
          aria-label="稀释实验理由"
          :disabled="!complete"
          maxlength="300"
          placeholder="写下预测理由，比如取液带走了什么…"
        ></textarea>
        <button class="primary" :disabled="!ready">{{ label }}</button>
      </form>
      <p v-if="temporary" role="status">此标签页无法暂存，请在离开前导出。</p>
      <div v-if="complete" aria-live="polite">
        <div v-if="masked" class="feedback">
          已遮住浓度、曲线和判断。请各组依次操作并记录，再点「分组对照」。
        </div>
        <div
          v-else
          class="feedback"
          :class="{
            retry: feedback
              ? !feedback.pass
              : current.volume > goal || hasRemoved,
          }"
        >
          <b v-if="feedback"
            >{{ feedback.pass ? '三项正确' : '请再检查' }} · 电离度
            {{ show(current.degree) }}%</b
          >
          <b v-else>目标浓度 {{ show(target.concentration) }} mmol/L</b>
          <p>{{ feedback?.message ?? status(setup) }}</p>
          <button v-if="hasRemoved" @click="start(standard(setup))">
            重新取样并加水至刻线
          </button>
        </div>
      </div>
    </aside>
  </section>
</template>
<style scoped>
.dilution {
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

.dilution :deep(*) {
  box-sizing: border-box;
}

header,
.line,
.choices,
.dose label,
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

button:disabled {
  cursor: default;
  opacity: 0.54;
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

.formula {
  padding: 0.45em 0.6em;
  text-align: center;
  border-top: 1px solid var(--line);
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

.line {
  justify-content: space-between;
}

.line > select,
.choices,
.dose button {
  flex: 1;
}

.source label {
  min-width: 0;
  white-space: nowrap;
}

.source b {
  min-width: 5em;
  text-align: right;
}

.dose input {
  width: 5.1em;
  padding-inline: 0.5em;
}

h2 span {
  margin-left: 0.6em;
  color: var(--accent);
}

small {
  line-height: 1.45;
  color: var(--muted);
}

.replay {
  padding: 0.5em 0.75em;
  background: var(--wash);
  border-radius: var(--small);
}

.replay span {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

input[type='range'] {
  flex: 1;
  min-width: 0;
  padding: 0;
  accent-color: var(--accent);
}

.source,
.feedback {
  padding: 0.9em;
  background: var(--wash);
  border-radius: var(--small);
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

.pair :deep(.sample) {
  grid-template-columns: minmax(0, 0.83fr) minmax(0, 1.17fr);
  gap: 0.6em;
  font-size: 0.94em;
}

.pair :deep(.dilution-glass) {
  max-height: 30vh;
}

.pair :deep(.trace) {
  max-height: 7vh;
}

.pair :deep(.analysis) {
  gap: 0.25em;
}

.pair :deep(.values) {
  padding: 0.35em 0.44em;
}

.pair .feedback {
  padding: 0.55em 0.68em;
}

@media (max-height: 820px) {
  .dilution {
    gap: 9px 12px;
  }

  article,
  aside {
    gap: 10px;
    padding: 12px 15px;
  }

  .main {
    gap: 0.64em;
  }

  .history {
    gap: 7px;
    padding-block: 9px;
  }

  .source,
  form,
  .fields {
    gap: 0.55em;
  }

  .feedback,
  .source {
    padding: 0.62em;
  }

  .pair section {
    gap: 0.3em;
    padding: 0.42em 0.65em;
  }

  .line button,
  .choices button {
    padding: 0.4em 0.65em;
  }

  .pair :deep(.trace) {
    max-height: 6.4vh;
  }

  .replay {
    padding-block: 0.35em;
  }
}

@media (max-width: 1160px) {
  header,
  .line,
  .dose label {
    gap: 6px;
  }

  header button,
  .line button,
  .dose label {
    padding-inline: 0.45em;
  }

  .pair .line,
  .pair :deep(.sample) {
    font-size: 0.9em;
  }

  .pair :deep(.sample) {
    grid-template-columns: minmax(0, 0.7fr) minmax(0, 1.3fr);
    gap: 0.25em;
  }
}
</style>
