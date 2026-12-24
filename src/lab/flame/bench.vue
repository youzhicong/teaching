<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Action, Answer, Entry, Setup } from './model';

import { computed, ref, watch } from 'vue';

import { useExperimentRecords } from '../workshop/experiment-records';
import { downloadLesson } from '../workshop/lesson-log';
import Apparatus from './apparatus.vue';
import {
  act,
  answers,
  canNote,
  challenge,
  evaluate,
  initial,
  observations,
  samples,
  setup,
  title,
  view,
} from './model';
import Pair from './pair.vue';
import { report, restore } from './record';

const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  lesson: Lesson;
}>();
const emit = defineEmits<{ select: [number] }>();
const { entries, selected, append, choose, empty, temporary } =
  useExperimentRecords('ganxue-flame-v1', restore);
const current = ref<Setup>(initial('mix'));
const bottles = ref<Setup[]>([]);
const masked = ref(false);
const paused = ref(false);
const comparing = ref(false);
const reason = ref('');
const answer = ref<'' | Answer>('');
const submitted = ref<Entry>();
const feedback = computed(() => submitted.value && evaluate(submitted.value));
const observed = computed(() => observations(current.value));
const activeGroup = computed(
  () =>
    props.groups.find((g) => g.slot === props.active)?.group.trim() || '本组',
);
let serial = entries.value.reduce((n, row) => Math.max(n, row.blind), 0);

function resetReply() {
  submitted.value = undefined;
  answer.value = '';
  reason.value = '';
}
function start(s: Setup) {
  if (!bottles.value.some((item) => item.blind === s.blind)) {
    bottles.value = [];
  }
  current.value = setup(s);
  resetReply();
  comparing.value = false;
}
function beginPair() {
  const pair = challenge(serial + 1);
  serial += 2;
  bottles.value = pair;
  masked.value = true;
  start(pair[0]);
}
function leavePair() {
  masked.value = false;
  start(initial('mix'));
}
function draw() {
  const sample = samples[Math.floor(Math.random() * samples.length)] ?? 'k';
  serial += 1;
  masked.value = true;
  start(initial(sample, serial));
}
function next() {
  const i = props.groups.findIndex((g) => g.slot === props.active);
  const group = props.groups[(i + 1) % props.groups.length];
  if (group) {
    const other = bottles.value.find(
      (item) => item.blind !== current.value.blind,
    );
    if (other) {
      start(other);
    }
    emit('select', group.slot);
  }
}
watch(
  () => props.active,
  () => {
    const s = current.value;
    start(initial(s.sample, s.blind));
  },
);
watch(
  [reason, answer],
  () => {
    submitted.value = undefined;
  },
  { flush: 'sync' },
);

function apply(action: Action) {
  const nextState = act(current.value, action);
  // 观察角度和铂丝位置只影响画面，补记证据时才允许再次提交。
  if (action === 'toggle') {
    current.value = nextState;
  } else if (action === 'note') {
    submitted.value = undefined;
    current.value = nextState;
  } else {
    start(nextState);
  }
}
function position(value: number) {
  current.value.glass = value;
}
const aligned = computed(() => [0, 100].includes(current.value.glass));
const collected = computed(() => {
  const s = current.value;
  return s.glass === 0 ? s.directSeen : s.filterSeen;
});
const noteLabel = computed(() => {
  if (!aligned.value) {
    return '请对准玻璃';
  }
  const text = current.value.glass === 0 ? '直视' : '滤光';
  return collected.value ? text + '已记录' : '记录' + text;
});
const prompt = computed(() => {
  const s = current.value;
  if (!s.loaded) {
    if (!s.blank) {
      return '先检验未蘸样的铂丝，也可以跳过检验直接蘸样。';
    }
    return s.dirty
      ? '空白出现特征色。换丝复查，或继续观察干扰。'
      : '空白无特征色，可以蘸样观察。';
  }
  if (!s.inserted) {
    return '铂丝已移出。点击铂丝或「放入火焰」继续观察。';
  }
  if (!aligned.value) {
    return '半遮时可以比较两侧。移开或完全盖住火焰后再记录。';
  }
  if (!collected.value) {
    return '看清颜色后点「' + noteLabel.value + '」，将此视角加入证据。';
  }
  if (s.directSeen && s.filterSeen) {
    return '两种视角已记录。请根据空白与两次观察作答。';
  }
  return s.directSeen
    ? '直视已记录。可先判断，或加钴玻璃再记一次。'
    : '滤光已记录。可先判断，或移开玻璃补记直视。';
});
const choices = [
  { value: 0, label: '移开玻璃' },
  { value: 50, label: '半遮对照' },
  { value: 100, label: '加钴玻璃' },
];
const retry = computed(() => {
  const s = current.value;
  if (!s.blank || s.dirty) {
    return {
      label: s.dirty ? '换丝验空白' : '补做空白检验',
      run: () => start(act(act(s, 'clean'), 'blank')),
    };
  }
  if (!s.loaded) {
    return { label: '蘸样复测', run: () => apply('load') };
  }
  if (!s.directSeen || !s.filterSeen) {
    return {
      label: s.directSeen ? '加钴玻璃复测' : '移开玻璃复测',
      run: () => start({ ...s, inserted: true, glass: s.directSeen ? 100 : 0 }),
    };
  }
  return { label: '换一份盲样', run: draw };
});
const submitText = computed(() => {
  if (submitted.value) {
    return '已记录 · 修改后可再答';
  }
  return masked.value ? '记录判断' : '核对并记录';
});
function submit() {
  if (!answer.value || submitted.value) {
    return;
  }
  const row: Entry = {
    ...setup(current.value),
    group: activeGroup.value,
    reason: reason.value.trim(),
    answer: answer.value,
  };
  submitted.value = row;
  append(row);
}
function clear() {
  empty();
  start(initial(current.value.sample, current.value.blind));
}
function save() {
  const pair = selected.value.flatMap((i) =>
    entries.value[i] ? [entries.value[i]] : [],
  );
  downloadLesson(
    props.lesson.title + '-焰色实操.html',
    report(props.lesson, entries.value, pair),
    'text/html',
  );
}
</script>
<template>
  <section class="flame-bench">
    <header class="line">
      <b>焰色实操</b>
      <template v-if="!comparing && bottles.length">
        <button
          v-for="item in bottles"
          :key="item.blind"
          :aria-pressed="current.blind === item.blind"
          @click="current.blind !== item.blind && start(item)"
        >
          {{ title(item) }}
        </button>
        <button @click="beginPair">重抽双样</button>
        <button @click="leavePair">退出双样</button>
      </template>
      <template v-else-if="!comparing">
        <button
          v-for="item in samples"
          :key="item"
          :aria-pressed="!current.blind && item === current.sample"
          @click="start(initial(item))"
        >
          {{ answers[item] }}
        </button>
        <button :aria-pressed="!!current.blind" @click="draw">抽取盲样</button>
        <button @click="beginPair">双样挑战</button>
      </template>
      <button class="push" :aria-pressed="paused" @click="paused = !paused">
        {{ paused ? '继续焰光' : '定格焰光' }}
      </button>
      <button :aria-pressed="masked" @click="masked = !masked">
        {{ masked ? '揭晓判断' : '暂不揭晓' }}
      </button>
      <button :disabled="!entries.length" @click="comparing = !comparing">
        {{ comparing ? '返回实操' : `分组对照 · ${entries.length}` }}
      </button>
      <button :disabled="!entries.length" @click="save">导出实验</button>
    </header>
    <Pair
      v-if="comparing"
      class="wide"
      :entries="entries"
      :selected="selected"
      :masked="masked"
      :paused="paused"
      @choose="choose"
      @restore="start"
      @clear="clear"
    />
    <template v-else>
      <article>
        <div class="line tools-wire">
          <button @click="apply('clean')">换洁净丝</button>
          <button :aria-pressed="current.dirty" @click="apply('dirty')">
            模拟残钠
          </button>
          <button
            :class="{ focus: !current.blank && !current.loaded }"
            title="清除本次蘸样和观察记录，用空铂丝检验"
            @click="apply('blank')"
          >
            检验空白
          </button>
          <button
            :class="{ focus: current.blank && !current.loaded }"
            title="重新蘸样并从直视开始观察"
            @click="apply('load')"
          >
            蘸样入焰
          </button>
          <button @click="apply('toggle')">
            {{ current.inserted ? '移出火焰' : '放入火焰' }}
          </button>
        </div>
        <div class="scene" data-experiment-snapshot>
          <div class="line state">
            <strong>{{ title(current) }}</strong><span
              >{{ current.loaded ? '已蘸样' : '空铂丝' }} ·
              {{ current.inserted ? '焰中' : '焰外' }}</span
            >
            <span class="push">钴玻璃 {{ current.glass }}%</span>
          </div>
          <Apparatus
            v-bind="view(current)"
            :glass="current.glass"
            :inserted="current.inserted"
            :paused="paused"
            @glass="position"
            @insert="apply('toggle')"
          />
        </div>
        <div class="line optics">
          <button
            v-for="opt in choices"
            :key="opt.value"
            :aria-pressed="current.glass === opt.value"
            @click="position(opt.value)"
          >
            {{ opt.label }}
          </button>
          <input
            aria-label="移动钴玻璃"
            type="range"
            min="0"
            max="100"
            :value="current.glass"
            @input="position(($event.target as HTMLInputElement).valueAsNumber)"
          />
          <button
            class="focus"
            :disabled="!canNote(current) || collected"
            @click="apply('note')"
          >
            {{ noteLabel }}
          </button>
        </div>
        <p class="tip">{{ prompt }}</p>
      </article>
      <aside>
        <div class="line group">
          <select
            aria-label="焰色实验小组"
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
        <div class="log" aria-label="观察记录" aria-live="polite">
          <span
            >空白<b>{{ observed.blank }}</b></span
          >
          <span
            >直视<b>{{ observed.direct }}</b></span
          >
          <span
            >滤光<b>{{ observed.filter }}</b></span
          >
        </div>
        <form @submit.prevent="submit">
          <h2>只凭记录，能确定是哪一瓶吗？</h2>
          <div class="options">
            <button
              v-for="(name, key) in answers"
              :key="key"
              type="button"
              :aria-pressed="answer === key"
              @click="answer = key"
            >
              {{ name }}
            </button>
          </div>
          <textarea
            v-model="reason"
            rows="2"
            maxlength="300"
            aria-label="焰色判断理由"
            placeholder="写下理由。哪些颜色支持你的判断？还缺什么证据？"
          ></textarea>
          <button class="focus" :disabled="!answer || !!submitted">
            {{ submitText }}
          </button>
        </form>
        <small v-if="temporary">本页无法暂存，请在离开前导出实验。</small>
        <div
          v-if="submitted && feedback && !masked"
          role="status"
          class="note"
          :class="{ retry: !feedback.correct }"
        >
          <b
            >{{ feedback.correct ? '判断正确' : '再想一想' }} ·
            {{ answers[feedback.answer] }}</b
          >
          <p>{{ feedback.feedback }}</p>
          <button @click="retry.run()">{{ retry.label }}</button>
        </div>
        <div v-else class="note" role="status">
          <b v-if="bottles.length">{{
            submitted
              ? '已记录 · 下一组接手时换瓶'
              : '双样挑战 · 两瓶有什么不同？'
          }}</b>
          <b v-else-if="submitted">判断已记录，可换组或揭晓</b>
          <b v-else>{{
            current.blind
              ? '盲样挑战 · 四种候选样品'
              : '明样对照 · 可拖动钴玻璃'
          }}</b>
          <p>按已记录的现象判断。若还不能排除其他候选，选“证据不足”。</p>
          <small>焰色为示意。真实样品不能单凭颜色确定全部组成。</small>
        </div>
      </aside>
    </template>
  </section>
</template>
<style scoped>
.flame-bench {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(356px, 30vw, 540px);
  gap: clamp(8px, 1.2vh, 16px) 12px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.flame-bench :deep(*) {
  box-sizing: border-box;
}

header,
.wide {
  grid-column: 1/-1;
}

.line {
  display: flex;
  gap: 0.5em;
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

h2,
header > b {
  font-size: 1.12em;
}

button,
select,
textarea {
  min-width: 0;
  padding: 0.43em 0.69em;
  margin: 0;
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

button[aria-pressed='true'],
button:enabled:hover {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

button.focus {
  color: var(--ivory);
  background: var(--accent);
  border-color: var(--accent);
}

button.focus:enabled:hover {
  color: var(--ivory);
  background: var(--ink);
}

button:disabled {
  cursor: default;
  opacity: 0.55;
}

article,
aside,
form,
.scene,
.note {
  display: flex;
  flex-direction: column;
  gap: 0.64em;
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

article > *,
aside > * {
  flex-shrink: 0;
}

.tools-wire button,
select,
.optics input {
  flex: 1;
}

.scene {
  flex: 1 0 auto;
  gap: 0.45em;
  min-height: 220px;
}

.scene :deep(.flame-apparatus) {
  display: block;
  flex: 1;
  width: 100%;
  height: 0;
  min-height: 0;
}

.state {
  gap: 0.8em;
  color: var(--muted);
}

.state strong {
  font-size: 1.13em;
  color: var(--accent);
}

.optics input {
  min-width: 0;
  accent-color: var(--accent);
  cursor: pointer;
}

.tip {
  font-size: 0.96em;
  color: var(--accent);
  text-align: center;
}

.log {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.4em;
}

.log span {
  display: flex;
  flex-direction: column;
  gap: 0.24em;
  padding: 0.55em 0;
  font-size: 0.88em;
  color: var(--muted);
  text-align: center;
  background: color-mix(in srgb, var(--mint) 53%, var(--ivory));
  border-radius: var(--small);
}

.log b {
  font-size: 1.12em;
  color: var(--ink);
}

.options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.4em;
}

.options button:last-child {
  grid-column: 1/-1;
}

textarea {
  resize: vertical;
}

.note {
  gap: 0.32em;
  padding: 0.7em 0.85em;
  color: var(--accent);
  background: var(--mint);
  border-radius: var(--small);
}

.note p {
  color: var(--ink);
}

.note.retry {
  color: rgb(145 65 15);
  background: rgb(255 240 219);
}

small {
  font-size: 0.87em;
  line-height: 1.4;
  color: var(--muted);
}

@media (max-height: 780px) {
  article,
  aside,
  form {
    gap: 0.48em;
  }

  .note {
    padding: 0.55em 0.7em;
    font-size: 0.94em;
  }

  button,
  select {
    padding-block: 0.38em;
  }
}

@media (max-width: 1180px) {
  .flame-bench {
    grid-template-columns: minmax(0, 1fr) 320px;
    column-gap: 9px;
  }

  button,
  select {
    padding-inline: 0.49em;
  }

  .line {
    gap: 0.37em;
  }

  .log span {
    font-size: 0.81em;
  }

  header {
    font-size: 0.96em;
  }
}
</style>
