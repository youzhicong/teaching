<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Entry, State } from './model';

import { computed, onDeactivated, ref, watch } from 'vue';

import { useIntervalFn } from '@vueuse/core';

import { useExperimentRecords } from '../workshop/experiment-records';
import { downloadLesson } from '../workshop/lesson-log';
import Apparatus from './apparatus.vue';
import {
  answers,
  capture,
  evaluate,
  evidence,
  fresh,
  names,
  observation,
  phase,
  samples,
  setting,
  state,
  title,
} from './model';
import { report, restore } from './record';

const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  lesson: Lesson;
}>();
const emit = defineEmits<{ select: [number] }>();
const { entries, selected, choose, append, empty, temporary } =
  useExperimentRecords('ganxue-tyndall-v1', restore);
const s = ref<State>(fresh('sol'));
const masked = ref(false);
const comparing = ref(false);
const enlarged = ref(false);
const clearing = ref(false);
const reason = ref('');
const answer = ref<'' | Entry['answer']>('');
const submitted = ref<Entry>();
const result = computed(() => submitted.value && evaluate(submitted.value));
const pair = computed(() =>
  selected.value.flatMap((i) => (entries.value[i] ? [entries.value[i]] : [])),
);
const sync = ref<null | number>(null);
const normalize = ref(false);
const replay = ref<0 | 100 | null>(null);
const retaking = ref(false);
function recorded(r: State, n: 0 | 100) {
  return n === 0 ? r.before : r.after;
}
function review(n: 0 | 100) {
  pause();
  if (comparing.value) {
    normalize.value = false;
    replay.value = n;
    sync.value = n;
  } else {
    const snap = recorded(s.value, n);
    if (snap) {
      adjust({ ...snap, progress: n });
    }
  }
}
const frames = computed(() =>
  pair.value.map((r) => {
    const shot = state(r);
    if (replay.value !== null) {
      Object.assign(shot, recorded(r, replay.value));
    }
    if (sync.value !== null) {
      shot.progress = sync.value;
    }
    if (normalize.value) {
      shot.lit = true;
      shot.level = 50;
      shot.screen = false;
    }
    return shot;
  }),
);
const cursor = computed(() => {
  if (!comparing.value) {
    return s.value.progress;
  }
  if (sync.value !== null) {
    return sync.value;
  }
  const first = pair.value[0]?.progress;
  return pair.value.every((r) => r.progress === first) ? (first ?? null) : null;
});
const { pause, resume, isActive } = useIntervalFn(
  () => {
    const t = (cursor.value ?? 0) + 1;
    point(t);
    if (t >= 100) {
      pause();
    }
  },
  55,
  { immediate: false },
);
onDeactivated(pause);
function point(n: number) {
  if (comparing.value) {
    replay.value = null;
    sync.value = n;
  } else {
    s.value.progress = n;
  }
}
function seek(n: number) {
  pause();
  point(n);
}
function play() {
  if (isActive.value) {
    pause();
    return;
  }
  if (cursor.value === null || cursor.value === 100) {
    point(0);
  }
  resume();
}
function reset() {
  pause();
  retaking.value = false;
  submitted.value = undefined;
  reason.value = '';
  answer.value = '';
}
function start(v: State) {
  s.value = state(v);
  reset();
  comparing.value = false;
  clearing.value = false;
  enlarged.value = false;
}
let serial = entries.value.reduce((n, row) => Math.max(n, row.blind), 0);
function draw() {
  serial += 1;
  masked.value = true;
  start(
    fresh(
      samples[Math.floor(Math.random() * samples.length)] ?? 'salt',
      serial,
    ),
  );
}
function adjust(patch: Partial<State>) {
  pause();
  s.value = { ...s.value, ...patch };
}
function history() {
  original();
  clearing.value = false;
  enlarged.value = false;
  comparing.value = !comparing.value;
}
function original() {
  pause();
  replay.value = null;
  sync.value = null;
  normalize.value = false;
}
function select(i: number) {
  original();
  clearing.value = false;
  choose(i);
  if (!selected.value.length) {
    enlarged.value = false;
    original();
  }
}
function clear() {
  empty();
  history();
  start(fresh(s.value.sample, s.value.blind));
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
  () => start(fresh(s.value.sample, s.value.blind)),
);
watch(
  [reason, answer],
  () => {
    submitted.value = undefined;
  },
  { flush: 'sync' },
);
const canCapture = computed(
  () => !isActive.value && [0, 100].includes(s.value.progress),
);
const label = computed(() => {
  if (!canCapture.value) {
    return '等待静置';
  }
  return s.value.progress === 0 ? '记录混匀现象' : '记录静置现象';
});
function note() {
  if (!canCapture.value) {
    return;
  }
  s.value = capture(s.value);
  retaking.value = false;
  submitted.value = undefined;
}
const prompt = computed(() => {
  if (!canCapture.value) {
    return '拖动进度条或等待静置结束，比较液层与杯底。';
  }
  if (retaking.value) {
    return (
      '复测条件已就位。点「' +
      label.value +
      '」更新本次观察，原答仍保留在分组对照。'
    );
  }
  if (s.value.screen) {
    return '接收光屏上能看到什么？它能反映液体内部的光路吗？';
  }
  if (s.value.before && s.value.after) {
    return '已保留两次观察。改变条件后，可再次记录以替换对应现象。';
  }
  if (!s.value.before) {
    return '先选「刚混匀」，在需要的视角记录现象。';
  }
  return '点「加速静置」或「静置后」，再次记录。';
});
const submitText = computed(() => {
  if (submitted.value) {
    return '已记录 · 修改后可再答';
  }
  return masked.value ? '记录判断' : '核对并记录';
});
function submit() {
  if (submitted.value || !answer.value || isActive.value) {
    return;
  }
  const row: Entry = {
    ...state(s.value),
    group:
      props.groups.find((g) => g.slot === props.active)?.group.trim() || '本组',
    answer: answer.value,
    reason: reason.value.trim(),
  };
  submitted.value = row;
  append(row);
}
function retry() {
  const patch = result.value?.patch;
  if (patch) {
    start({ ...s.value, ...patch });
    retaking.value = true;
  } else {
    draw();
  }
}
function save() {
  downloadLesson(
    props.lesson.title + '-散射实操.html',
    report(props.lesson, entries.value, pair.value),
    'text/html',
  );
}
</script>
<template>
  <section class="scatter-bench">
    <header class="line">
      <b>散射实操</b>
      <template v-if="!comparing">
        <button
          v-for="item in samples"
          :key="item"
          :aria-pressed="!s.blind && s.sample === item"
          @click="start(fresh(item))"
        >
          {{ names[item] }}对照
        </button>
        <button :aria-pressed="!!s.blind" @click="draw">抽取盲样</button>
      </template>
      <button
        class="push"
        :aria-pressed="masked"
        @click="
          pause();
          masked = !masked;
        "
      >
        {{ masked ? '揭晓判断' : '暂不揭晓' }}
      </button>
      <button :disabled="!entries.length" @click="history">
        {{ comparing ? '返回实操' : `分组对照 · ${entries.length}` }}
      </button>
      <button :disabled="!entries.length" @click="save">导出实验</button>
    </header>
    <article :class="{ wide: comparing, enlarged }">
      <template v-if="!comparing">
        <div class="line settings">
          <button @click="adjust({ lit: !s.lit })">
            {{ s.lit ? '关闭光源' : '开启光源' }}
          </button>
          <button :aria-pressed="!s.screen" @click="adjust({ screen: false })">
            杯侧观察
          </button>
          <button :aria-pressed="s.screen" @click="adjust({ screen: true })">
            只看光屏
          </button>
          <button :aria-pressed="s.level === 90" @click="adjust({ level: 90 })">
            照高了
          </button>
          <button :aria-pressed="s.level === 50" @click="adjust({ level: 50 })">
            对准液层
          </button>
        </div>
        <div class="scene" data-experiment-snapshot>
          <div class="line state">
            <strong>{{ title(s) }}</strong><span>{{ phase(s.progress) }}</span
            ><span class="push">{{ setting(s) }}</span>
          </div>
          <Apparatus
            :s="s"
            @height="(level) => adjust({ level })"
            @light="adjust({ lit: !s.lit })"
            @screen="adjust({ screen: !s.screen })"
          />
        </div>
      </template>
      <template v-else>
        <div class="line">
          <b>同步观察</b>
          <div class="tabs line">
            <button
              v-for="(row, i) in entries"
              :key="i"
              :aria-pressed="selected.includes(i)"
              @click="select(i)"
            >
              {{ i + 1 }} · {{ row.group }}
            </button>
          </div>
          <template v-if="frames.length">
            <button
              v-for="n in [0, 100] as const"
              :key="n"
              :disabled="!pair.every((row) => recorded(row, n))"
              :aria-pressed="replay === n && !normalize"
              title="按各组记录时的高度、开关和观察位置重现画面"
              @click="review(n)"
            >
              {{ n === 0 ? '回看混匀' : '回看静置' }}
            </button>
          </template>
          <button v-if="frames.length" @click="enlarged = !enlarged">
            {{ enlarged ? '显示作答' : '放大样品' }}
          </button>
          <button @click="clearing = !clearing">
            {{ clearing ? '取消' : '清空散射记录' }}
          </button>
          <button v-if="clearing" @click="clear">确认清空</button>
        </div>
        <div v-if="frames.length" class="duo" data-experiment-snapshot>
          <section v-for="(frame, i) in frames" :key="i">
            <div class="line state">
              <b>{{ pair[i]?.group }} · {{ title(frame) }}</b
              ><span>{{ phase(frame.progress) }}</span
              ><span class="push">{{ setting(frame) }}</span>
            </div>
            <Apparatus :s="frame" readonly />
          </section>
        </div>
        <p v-else>选择两次记录，同屏观察。</p>
      </template>
      <div v-if="!comparing || frames.length" class="line optics">
        <button class="focus" @click="play">
          {{ isActive ? '暂停' : '加速静置' }}
        </button>
        <button :aria-pressed="cursor === 0" @click="seek(0)">刚混匀</button>
        <input
          type="range"
          aria-label="静置进度"
          :aria-valuetext="cursor === null ? '各组原始进度' : phase(cursor)"
          :value="cursor ?? 0"
          min="0"
          max="100"
          @input="seek(($event.target as HTMLInputElement).valueAsNumber)"
        />
        <button :aria-pressed="cursor === 100" @click="seek(100)">
          静置后
        </button>
        <template v-if="comparing">
          <button :aria-pressed="normalize" @click="normalize = !normalize">
            统一侧视
          </button>
          <button :aria-pressed="!normalize && sync === null" @click="original">
            原始操作
          </button>
        </template>
        <button v-else class="focus" :disabled="!canCapture" @click="note">
          {{ label }}
        </button>
      </div>
      <p v-if="!comparing" class="tip">{{ prompt }}</p>
      <template v-else-if="frames.length">
        <p class="tip">
          切换视角和静置进度只改变对照画面，判断仍依据各组提交时的记录。
        </p>
        <div v-if="!enlarged" class="duo replies">
          <section v-for="(row, i) in pair" :key="i">
            <div class="line">
              <b>{{ row.group }} · {{ answers[row.answer] }}</b
              ><button class="push" @click="start(row)">恢复条件</button>
            </div>
            <p>{{ evidence(row) }}</p>
            <p v-if="row.reason">理由 · {{ row.reason }}</p>
            <div
              v-if="!masked"
              class="note"
              :class="{ retry: !evaluate(row).correct }"
            >
              <b
                >{{ evaluate(row).correct ? '符合证据' : '建议复测' }} ·
                {{ answers[evaluate(row).answer] }}</b
              >
              <p>{{ evaluate(row).feedback }}</p>
            </div>
          </section>
        </div>
      </template>
    </article>
    <aside v-if="!comparing">
      <div class="line">
        <select
          aria-label="散射实验小组"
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
        <button
          v-for="n in [0, 100] as const"
          :key="n"
          :disabled="!recorded(s, n)"
          :aria-label="`回看${phase(n)}记录`"
          @click="review(n)"
        >
          {{ phase(n) }}<b>{{ observation(s, n) }}</b>
          <small>{{ recorded(s, n) ? '点击回看' : '尚未取样' }}</small>
        </button>
      </div>
      <form @submit.prevent="submit">
        <h2>凭记录能判断是哪种分散系吗？</h2>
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
          aria-label="散射判断理由"
          placeholder="写下依据。光路、上层液体和杯底有哪些变化？"
        ></textarea>
        <button class="focus" :disabled="!!submitted || !answer || isActive">
          {{ submitText }}
        </button>
      </form>
      <small v-if="temporary">无法暂存，请在离开前导出实验。</small>
      <div
        v-if="!masked && result"
        class="note"
        :class="{ retry: !result.correct }"
        role="status"
      >
        <b
          >{{ result.correct ? '符合证据' : '再想一想' }} ·
          {{ answers[result.answer] }}</b
        >
        <p>{{ result.feedback }}</p>
        <button @click="retry">{{ result.label }}</button>
      </div>
      <div v-else class="note" role="status">
        <b>{{
          submitted ? '已记录判断，可换组或揭晓' : '拖动光源 · 比较静置前后'
        }}</b>
        <p>
          液面刻度是
          75。检查光束照到了哪里，再比较两次记录。看不清时可以选“证据不足”。
        </p>
        <small>光屏显示投影。亮度、粒径和静置速度为教学示意。</small>
      </div>
    </aside>
  </section>
</template>
<style scoped>
.scatter-bench {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(356px, 30vw, 540px);
  gap: clamp(8px, 1.2vh, 16px) 12px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.scatter-bench :deep(*) {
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

.settings button,
select,
.optics input {
  flex: 1;
}

.scene {
  flex: 1 0 auto;
  gap: 0.45em;
  min-height: 220px;
}

.scene :deep(.scatter-rig) {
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
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.4em;
}

.log button {
  display: flex;
  flex-direction: column;
  gap: 0.24em;
  padding: 0.55em 0;
  font-size: 0.88em;
  color: var(--muted);
  text-align: center;
  background: color-mix(in srgb, var(--mint) 53%, var(--ivory));
  border-radius: var(--small);
  opacity: 1;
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

.tabs {
  flex: 1;
  min-width: 0;
  overflow: auto;
}

.tabs button {
  flex: none;
}

.duo {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1em;
}

.duo section {
  display: flex;
  flex-direction: column;
  gap: 0.32em;
  min-width: 0;
}

.wide .state {
  font-size: 0.95em;
  white-space: nowrap;
}

.wide .note {
  gap: 0.17em;
  padding: 0.33em 0.66em;
}

.wide button {
  padding: 0.3em 0.55em;
}

.wide :deep(.scatter-rig) {
  max-height: 37vh;
}

.wide.enlarged :deep(.scatter-rig) {
  max-height: 52vh;
}

@media (max-height: 780px) {
  .wide {
    gap: 0.37em;
  }

  .wide :deep(.scatter-rig) {
    max-height: 34vh;
  }

  .replies {
    font-size: 0.94em;
  }
}

@media (max-width: 1180px) {
  .wide .state {
    font-size: 0.83em;
  }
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
  .scatter-bench {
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

  .log button {
    font-size: 0.81em;
  }

  header {
    font-size: 0.96em;
  }
}
</style>
