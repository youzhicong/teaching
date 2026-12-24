<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Direction, Entry, Mode, Setup } from './model';

import { computed, onDeactivated, ref, watch } from 'vue';

import { useIntervalFn } from '@vueuse/core';

import { validNumber } from '../investigate/model';
import { useExperimentRecords } from '../workshop/experiment-records';
import { downloadLesson } from '../workshop/lesson-log';
import Chart from './chart.vue';
import Circuit from './circuit.vue';
import {
  capacitances,
  compare,
  directions,
  evaluate,
  fresh,
  initials,
  modes,
  resistances,
  sample,
  toggle,
} from './model';
import {
  apparatus,
  explanation,
  reading,
  report,
  restore,
  sequence,
  settings,
} from './record';

const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  lesson: Lesson;
}>();
const emit = defineEmits<{ select: [number] }>();
const { entries, selected, temporary, append, choose, empty } =
  useExperimentRecords('ganxue-capacitor-v1-' + props.lesson.scene, restore);
const setup = ref<Setup>(fresh());
const masked = ref(false);
const current = ref(false);
const comparing = ref(false);
const enlarged = ref(false);
const clearing = ref(false);
const held = ref(false);
const time = ref(2);
const replay = ref(0);
const cursor = computed(() => (comparing.value ? replay.value : time.value));
const undo = ref<{ switches: Setup['switches']; time: number }[]>([]);
const timeline = ref<HTMLElement>();
const activeSwitch = computed(() =>
  setup.value.switches.findLast((e) => e.time <= time.value),
);
const mode = computed(() => sample(setup.value, time.value).mode);
const answer = ref('');
const prediction = ref<'' | Direction>('');
const reason = ref('');
const submitted = ref<Entry>();
const feedback = computed(() => submitted.value && evaluate(submitted.value));
const pair = computed(() =>
  selected.value.flatMap((i) => {
    const row = entries.value[i];
    return row ? [{ i, row, result: evaluate(row) }] : [];
  }),
);
const summary = computed(() => {
  if (masked.value) {
    return '先按同一时刻比较开关位置，再揭晓两组读数。';
  }
  const [a, b] = pair.value;
  return a && b
    ? compare(a.row, b.row)
    : '选择两条记录，同步回看电压与电流的变化。';
});

const { resume, pause, isActive } = useIntervalFn(
  () => {
    const next = Math.min(10, Math.round(cursor.value * 10 + 1) / 10);
    setTime(next);
    if (next >= 10) {
      pause();
    }
  },
  100,
  { immediate: false },
);
onDeactivated(pause);
watch(
  [activeSwitch, timeline],
  () => {
    const list = timeline.value;
    if (list && list.scrollWidth > list.clientWidth) {
      list
        .querySelector('[aria-current="true"]')
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  },
  { flush: 'post' },
);
function setTime(t: number) {
  if (comparing.value) {
    replay.value = t;
  } else {
    time.value = t;
  }
}
function seek(t: number) {
  pause();
  setTime(t);
}
function play() {
  if (isActive.value) {
    pause();
    return;
  }
  if (cursor.value >= 10) {
    setTime(0);
  }
  held.value = false;
  resume();
}
function step(ticks: number) {
  seek(Math.min(10, Math.max(0, (Math.round(cursor.value * 10) + ticks) / 10)));
}
function reset() {
  prediction.value = '';
  answer.value = '';
  reason.value = '';
  submitted.value = undefined;
}
watch(
  setup,
  () => {
    pause();
    reset();
  },
  { deep: true, flush: 'sync' },
);
watch(
  time,
  () => {
    if (submitted.value) {
      reset();
    }
  },
  { flush: 'sync' },
);
watch(
  () => props.active,
  () => {
    pause();
    reset();
  },
);
watch(
  [prediction, reason, answer],
  () => {
    submitted.value = undefined;
  },
  { flush: 'sync' },
);

function load(s: Setup, t: number) {
  pause();
  held.value = false;
  comparing.value = false;
  clearing.value = false;
  setup.value = apparatus(s);
  time.value = t;
  undo.value = [];
}
function preset(which: Mode) {
  const base = fresh();
  if (which === 'charge') {
    load(base, 2);
  } else {
    load(toggle(base, 2, which), 4);
  }
}
function changeSwitch(next: Mode, t = time.value) {
  pause();
  if (next === sample(setup.value, t).mode) {
    return;
  }
  undo.value = [
    ...undo.value.slice(-29),
    { switches: apparatus(setup.value).switches, time: time.value },
  ];
  setup.value = toggle(setup.value, t, next);
}
function undoSwitch() {
  const last = undo.value.pop();
  if (last) {
    setup.value.switches = last.switches;
    time.value = last.time;
  }
}
function followUp() {
  const action = activeSwitch.value;
  if (!action) {
    return;
  }
  if (action.mode === 'charge') {
    changeSwitch('open');
    return;
  }
  changeSwitch(action.mode === 'open' ? 'drain' : 'open', action.time);
}
const followLabel = computed(() => {
  switch (mode.value) {
    case 'drain':
      return '同一时刻改为断开';
    case 'open':
      return '同一时刻改接放电支路';
    default:
      return '在取样时刻断开';
  }
});
function next() {
  const i = props.groups.findIndex((g) => g.slot === props.active);
  const g = props.groups[(i + 1) % props.groups.length];
  if (g) {
    emit('select', g.slot);
  }
}
function history() {
  pause();
  enlarged.value = false;
  clearing.value = false;
  comparing.value = !comparing.value;
  if (comparing.value) {
    replay.value = pair.value[0]?.row.time ?? 0;
  }
}
function selectEntry(i: number) {
  pause();
  choose(i);
  if (!selected.value.length) {
    enlarged.value = false;
  }
}
function clear() {
  empty();
  reset();
  history();
}
const ready = computed(
  () =>
    !submitted.value &&
    !isActive.value &&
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
function record() {
  if (!ready.value || !prediction.value) {
    return;
  }
  const row: Entry = {
    ...apparatus(setup.value),
    time: time.value,
    group:
      props.groups.find((g) => g.slot === props.active)?.group.trim() || '本组',
    prediction: prediction.value,
    answer: Number(answer.value),
    reason: reason.value.trim(),
  };
  submitted.value = row;
  append(row);
}
function save() {
  downloadLesson(
    props.lesson.title + '-充放电实操.html',
    report(
      props.lesson,
      entries.value,
      pair.value.map(({ row }) => row),
    ),
    'text/html',
  );
}
</script>
<template>
  <section class="capacitor">
    <header class="line">
      <b>充放电实操</b>
      <template v-if="!comparing">
        <button @click="preset('charge')">连续充电</button>
        <button @click="preset('open')">2 s 断开</button>
        <button @click="preset('drain')">2 s 放电</button>
        <button @click="load({ ...fresh(), initial: 3 }, 2)">带电起步</button>
      </template>
      <button
        class="push"
        :aria-pressed="masked"
        @click="
          pause();
          masked = !masked;
        "
      >
        {{ masked ? '揭晓结果' : '暂不揭晓' }}
      </button>
      <button :disabled="!entries.length" @click="history">
        {{ comparing ? '回到电路' : `分组对照 · ${entries.length}` }}
      </button>
      <button
        :disabled="!entries.length"
        title="含所有小组的预测与实测读数"
        @click="save"
      >
        导出实验
      </button>
    </header>
    <article :class="{ history: comparing, enlarged }">
      <div v-if="comparing" class="line">
        <h2>同步回放</h2>
        <div class="line clips">
          <button
            v-for="(row, i) in entries"
            :key="i"
            :aria-pressed="selected.includes(i)"
            @click="selectEntry(i)"
          >
            {{ i + 1 }} · {{ row.group }}
          </button>
        </div>
        <button
          v-if="pair.length"
          :aria-pressed="enlarged"
          @click="enlarged = !enlarged"
        >
          {{ enlarged ? '显示作答' : '放大电路' }}
        </button>
        <button @click="clearing = !clearing">
          {{ clearing ? '取消' : '清空充放电记录' }}
        </button>
        <button v-if="clearing" @click="clear">确认清空</button>
      </div>
      <div
        v-if="!comparing || pair.length"
        class="evidence"
        data-experiment-snapshot
      >
        <template v-if="!comparing">
          <div class="line headline">
            <b>{{ settings(setup) }}</b>
            <strong class="push"
              >{{ time.toFixed(1) }} s · {{ modes[mode] }}</strong
            >
          </div>
          <Circuit
            :setup="setup"
            :time="time"
            :masked="masked"
            :paused="held"
            @switch="changeSwitch"
          />
          <Chart
            :setup="setup"
            :time="time"
            :masked="masked"
            :current="current"
            @seek="seek"
          />
        </template>
        <template v-else>
          <div class="pair">
            <section v-for="({ row, i }, n) in pair" :key="i">
              <div class="line headline">
                <b>{{ n ? '②' : '①' }} {{ row.group }}</b>
                <span>{{ settings(row) }}</span>
                <strong>{{ modes[sample(row, replay).mode] }}</strong>
              </div>
              <Circuit
                :setup="row"
                :time="replay"
                :masked="masked"
                :paused="held"
                readonly
              />
            </section>
          </div>
          <Chart
            v-if="pair[0]"
            :setup="pair[0].row"
            :compare="pair[1]?.row"
            :time="replay"
            :masked="masked"
            :current="current"
            @seek="seek"
          />
        </template>
      </div>
      <div v-if="!comparing || pair.length" class="line player">
        <button class="primary" @click="play">
          {{ isActive ? '暂停' : '播放' }}
        </button>
        <button @click="seek(0)">回到起点</button>
        <button
          :disabled="cursor <= 0"
          aria-label="上一个时刻"
          @click="step(-1)"
        >
          −0.1
        </button>
        <b>{{ cursor.toFixed(1) }} s</b>
        <button
          :disabled="cursor >= 10"
          aria-label="下一个时刻"
          @click="step(1)"
        >
          +0.1
        </button>
        <button class="push" :aria-pressed="!current" @click="current = false">
          电压曲线
        </button>
        <button :aria-pressed="current" @click="current = true">
          电流曲线
        </button>
        <button
          :aria-pressed="held"
          @click="
            pause();
            held = !held;
          "
        >
          {{ held ? '继续动画' : '定格动画' }}
        </button>
      </div>
      <template v-if="!comparing">
        <div class="line schedule">
          <b>开关</b>
          <button
            v-for="(name, id) in modes"
            :key="id"
            :aria-pressed="mode === id"
            @click="changeSwitch(id)"
          >
            {{ name }}
          </button>
          <div ref="timeline" class="line clips" aria-label="开关操作">
            <button
              v-for="e in setup.switches"
              :key="e.time"
              :aria-current="activeSwitch?.time === e.time"
              @click="seek(e.time)"
            >
              {{ e.time.toFixed(1) }} s {{ modes[e.mode] }}
            </button>
          </div>
          <button :disabled="!undo.length" @click="undoSwitch">撤销切换</button>
        </div>
        <div class="line controls">
          <label
            >电阻
            <select v-model.number="setup.resistance" aria-label="电阻">
              <option v-for="r in resistances" :key="r" :value="r">
                {{ r }} kΩ
              </option>
            </select>
          </label>
          <label
            >电容
            <select v-model.number="setup.capacitance" aria-label="电容">
              <option v-for="c in capacitances" :key="c" :value="c">
                {{ c }} μF
              </option>
            </select>
          </label>
          <label
            >初始电压
            <select v-model.number="setup.initial" aria-label="初始电压">
              <option v-for="v in initials" :key="v" :value="v">
                {{ v }} V
              </option>
            </select>
          </label>
        </div>
      </template>
      <template v-else>
        <p class="summary">{{ summary }}</p>
        <div v-if="!enlarged" class="pair replies">
          <section v-for="{ row, i, result } in pair" :key="i">
            <div class="line">
              <b
                >{{ row.group }} · {{ directions[row.prediction] }} ·
                {{ row.answer }} V</b
              >
              <button class="push" @click="seek(row.time)">
                {{ row.time.toFixed(1) }} s 取样
              </button>
              <button @click="load(row, row.time)">恢复电路</button>
            </div>
            <p>{{ sequence(row) }}</p>
            <p v-if="row.reason">理由 · {{ row.reason }}</p>
            <div
              v-if="!masked"
              class="note"
              :class="{ retry: !result.correct }"
            >
              <b
                >{{ result.correct ? '两项正确' : '建议复测' }} ·
                {{ reading(row) }}</b
              >
              <p>{{ result.feedback }}</p>
            </div>
          </section>
        </div>
      </template>
    </article>
    <aside v-if="!comparing">
      <div class="line">
        <select
          aria-label="充放电实验小组"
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
      <form @submit.prevent="record">
        <h2>{{ time.toFixed(1) }} s 时，电流方向怎样？</h2>
        <p>电流方向按正电荷移动方向判断。恰好切换时，以新挡位为准。</p>
        <div class="line options">
          <button
            v-for="(name, id) in directions"
            :key="id"
            type="button"
            :aria-pressed="prediction === id"
            @click="prediction = id"
          >
            {{ name }}
          </button>
        </div>
        <label class="line"
          >电容端电压
          <input
            v-model.trim="answer"
            aria-label="预测电容电压"
            maxlength="20"
            inputmode="decimal"
            placeholder="保留两位小数"
          />
          V
        </label>
        <textarea
          v-model="reason"
          aria-label="充放电实验理由"
          rows="2"
          maxlength="300"
          placeholder="电荷有没有通路？切换前的电压对结果有什么影响？"
        ></textarea>
        <button class="primary" :disabled="!ready">
          {{ isActive ? '暂停后可记录' : label }}
        </button>
      </form>
      <small v-if="temporary">暂存不可用，请在离开前导出。</small>
      <div v-if="masked" class="note" role="status">
        <b>{{ submitted ? '已保留预测' : '先做预测，暂不显示读数' }}</b>
        <p>
          两组分别试「2 s 断开」和「2 s 放电」，都在 4 s
          取样。两次的电流和电压会一样吗？
        </p>
      </div>
      <div
        v-else-if="submitted && feedback"
        class="note"
        :class="{ retry: !feedback.correct }"
        role="status"
      >
        <b
          >{{ feedback.correct ? '两项正确' : '再试一次' }} ·
          {{ reading(submitted) }}</b
        >
        <p>{{ feedback.feedback }}</p>
        <button @click="followUp">{{ followLabel }}</button>
      </div>
      <div v-else class="note">
        <b>断开电源，电压就会归零吗？</b>
        <p>
          在曲线上拖到指定时刻，点击电路开关。换挡会保留后面的操作，点时间标签可回看。
        </p>
        <small>{{ explanation }}</small>
      </div>
    </aside>
  </section>
</template>
<style scoped>
.capacitor {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(350px, 30vw, 535px);
  gap: clamp(8px, 1.1vh, 16px) 14px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.capacitor :deep(*) {
  box-sizing: border-box;
}

header,
.history {
  grid-column: 1/-1;
}

.line,
.controls label {
  display: flex;
  gap: 0.55em;
  align-items: center;
}

.push {
  margin-left: auto;
}

h2,
p {
  margin: 0;
  overflow-wrap: anywhere;
}

header > b,
h2 {
  font-size: 1.15em;
}

p,
small {
  line-height: 1.5;
  color: var(--muted);
}

small {
  font-size: 0.91em;
}

button,
select,
input,
textarea {
  min-width: 0;
  padding: 0.43em 0.64em;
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
  opacity: 0.5;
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
.note,
.replies section {
  display: flex;
  flex-direction: column;
  gap: 0.65em;
  min-width: 0;
}

article,
aside {
  padding: clamp(12px, 1.15vw, 22px);
  overflow: auto;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

article:not(.history) {
  justify-content: safe center;
}

article > *,
aside > *,
.evidence > * {
  flex-shrink: 0;
}

.evidence {
  gap: 0.36em;
}

.headline {
  justify-content: space-between;
  color: var(--accent);
}

.headline strong {
  padding: 0.12em 0.65em;
  white-space: nowrap;
  background: var(--mint);
  border-radius: var(--small);
}

.evidence :deep(.rc-circuit) {
  max-height: 34vh;
}

.evidence :deep(.rc-chart) {
  max-height: 18.8vh;
}

.player b {
  min-width: 3.55em;
  text-align: center;
}

.line button {
  flex-shrink: 0;
}

.clips {
  flex: 1;
  min-width: 0;
  overflow: auto;
}

.schedule .clips {
  padding: 0.18em 0.3em;
  background: rgb(240 244 235);
  border-radius: var(--small);
}

.schedule .clips button {
  padding: 0.3em 0.38em;
  font-size: 0.92em;
  background: transparent;
  border-color: transparent;
}

.schedule .clips button[aria-current='true'] {
  color: var(--accent);
  background: var(--ivory);
  border-color: var(--line);
}

.controls {
  gap: 1.3em;
}

label {
  font-weight: 600;
  white-space: nowrap;
}

input,
select,
.options button,
.controls label {
  flex: 1;
}

input {
  text-align: center;
}

textarea {
  resize: vertical;
}

.options {
  gap: 0.32em;
}

.options button {
  padding: 0.5em 0.24em;
}

.note,
.summary {
  padding: 0.8em;
  color: var(--accent);
  background: var(--mint);
  border-radius: var(--small);
}

.note p {
  color: var(--ink);
}

.note.retry {
  color: rgb(148 59 12);
  background: rgb(255 239 218);
}

.pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.15em;
}

.pair section {
  min-width: 0;
}

.history {
  gap: 0.35em;
  padding-block: 0.7em;
}

.history :deep(.rc-circuit) {
  max-height: 21vh;
}

.history :deep(.rc-chart) {
  max-height: 16vh;
}

.replies section,
.replies .note {
  gap: 0.15em;
}

.replies .note,
.summary {
  padding: 0.35em 0.65em;
}

.history button {
  padding: 0.28em 0.5em;
}

@media (max-height: 780px) {
  article,
  aside {
    gap: 0.5em;
    padding: 12px;
  }

  .history {
    gap: 0.25em;
  }

  .history :deep(.rc-circuit) {
    max-height: 19vh;
  }

  .history :deep(.rc-chart) {
    max-height: 15vh;
  }

  .replies {
    font-size: 0.96em;
  }
}

@media (max-width: 1180px) {
  .capacitor {
    grid-template-columns: minmax(0, 1fr) 323px;
    column-gap: 9px;
  }

  button,
  select {
    padding: 0.4em 0.45em;
  }

  .line,
  .controls label {
    gap: 0.36em;
  }

  .history .headline {
    font-size: 0.9em;
  }

  .controls label {
    font-size: 0.95em;
  }
}

.history.enlarged :deep(.rc-circuit) {
  max-height: 30vh;
}

.history.enlarged :deep(.rc-chart) {
  max-height: 27vh;
}
</style>
