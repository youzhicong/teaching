<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Atom, Dot, Entry, Guess, Sketch } from './model';

import { computed, nextTick, onDeactivated, ref, watch } from 'vue';

import { useIntervalFn } from '@vueuse/core';

import { useExperimentRecords } from '../workshop/experiment-records';
import { downloadLesson } from '../workshop/lesson-log';
import {
  atoms,
  code,
  collected,
  compare,
  compounds,
  evaluate,
  examples,
  fix,
  fresh,
  inspect,
  match,
  names,
  pathway,
  prediction,
  sketch,
  titleOf,
  toggle,
} from './model';
import { report, restore } from './record';
import Rig from './rig.vue';
import Space from './space.vue';
const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  lesson: Lesson;
}>();
const emit = defineEmits<{ select: [number] }>();
const { entries, selected, append, choose, empty, temporary } =
  useExperimentRecords('ganxue-isomers-v1', restore);
const s = ref<Sketch>(fresh());
const path = ref<Atom[]>([]);
const guess = ref<Guess>();
const reason = ref('');
const picked = ref<Atom>();
const tracing = ref(false);
const spatial = ref(false);
const hydrogen = ref(true);
const masked = ref(false);
const comparing = ref(false);
const enlarged = ref(false);
const clearing = ref(false);
const stacked = ref(false);
const revealing = ref(false);
const submitted = ref<Entry>();
const undo = ref<Sketch[]>([]);
const graph = computed(() => inspect(s.value.bonds));
const repair = computed(() => fix(s.value.bonds));
const library = computed(() => collected(entries.value));
const pair = computed(() =>
  selected.value.flatMap((i) => (entries.value[i] ? [entries.value[i]] : [])),
);
const summary = computed(() => {
  const [a, b] = pair.value;
  if (!a || !b) {
    return '任选两次记录，比较碳的连接关系。';
  }
  return masked.value
    ? '先判断两组是否拼出同一种分子，再揭晓。'
    : compare(a, b);
});
const mapping = computed(() => {
  const [a, b] = pair.value;
  if (!masked.value && a && b && inspect(a.bonds).valid) {
    return match(a.bonds, b.bonds);
  }
  return undefined;
});
const portion = ref(0);
const { pause, resume } = useIntervalFn(
  () => {
    portion.value = Math.min(1, portion.value + 0.02);
    if (portion.value >= 1) {
      pause();
    }
  },
  30,
  { immediate: false },
);
onDeactivated(pause);
function animate() {
  portion.value = 0;
  resume();
}
function stack() {
  stacked.value = !stacked.value;
  if (stacked.value) {
    animate();
  } else {
    pause();
  }
}
const result = computed(() => submitted.value && evaluate(submitted.value));
const ready = computed(() => guess.value && !submitted.value);
const label = computed(() => {
  if (submitted.value) {
    return '已记录 · 修改后可再答';
  }
  return masked.value ? '记录判断' : '核对并记录';
});
const hint = computed(() => {
  if (spatial.value) {
    return '拖动或按方向键旋转。按四面体键角约 109.5° 展示一种理想构象。';
  }
  if (tracing.value) {
    return '沿主链依次点碳，同一个碳只能经过一次。点已标的碳可退回。';
  }
  if (picked.value) {
    return (
      '已选 ' + picked.value + ' 号碳，再点另一个碳连键或拆键。再点原碳取消。'
    );
  }
  return '依次点两个碳连键，点键拆开。拖动只改变画法，按 1–5 也可以选碳。';
});
function invalidate() {
  submitted.value = undefined;
  revealing.value = false;
}
watch([path, guess, reason], invalidate, { flush: 'sync' });
function change(next: Sketch, remember = true) {
  if (remember) {
    undo.value = [...undo.value.slice(-39), sketch(s.value)];
  }
  if (submitted.value) {
    reason.value = '';
  }
  s.value = sketch(next);
  picked.value = undefined;
  spatial.value = false;
  path.value = [];
  tracing.value = false;
  guess.value = undefined;
  invalidate();
}
function back() {
  const before = undo.value.pop();
  if (before) {
    change(before, false);
  }
}
function reset() {
  undo.value = [];
  reason.value = '';
  change(fresh(), false);
}
watch(() => props.active, reset);
function move(i: Atom, p: Dot) {
  undo.value = [...undo.value.slice(-39), sketch(s.value)];
  s.value.dots[i] = p;
  picked.value = undefined;
  invalidate();
}
function bond(id: number) {
  if (!tracing.value) {
    change(toggle(s.value, id));
  }
}
function tap(i: Atom) {
  if (tracing.value) {
    const idx = path.value.indexOf(i);
    path.value = idx < 0 ? [...path.value, i] : path.value.slice(0, idx);
  } else if (picked.value && picked.value !== i) {
    bond(code(picked.value, i));
  } else {
    picked.value = picked.value ? undefined : i;
  }
}
function key(e: KeyboardEvent) {
  if (
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    comparing.value ||
    spatial.value ||
    e.repeat
  ) {
    return;
  }
  const target = e.target as HTMLElement;
  if (target.closest('input,textarea,select,[contenteditable=true]')) {
    return;
  }
  const i = atoms.find((a) => String(a) === e.key);
  if (i) {
    e.preventDefault();
    e.stopPropagation();
    tap(i);
  }
}
function trace() {
  spatial.value = false;
  picked.value = undefined;
  tracing.value = !tracing.value;
  revealing.value = false;
}
function switchView() {
  picked.value = undefined;
  tracing.value = false;
  spatial.value = !spatial.value;
}
function toggleMask() {
  masked.value = !masked.value;
  revealing.value = false;
  stacked.value = false;
  spatial.value = false;
  pause();
}
function history() {
  comparing.value = !comparing.value;
  enlarged.value = false;
  clearing.value = false;
  stacked.value = false;
  pause();
}
function select(i: number) {
  choose(i);
  stacked.value = false;
  clearing.value = false;
  pause();
}
function next() {
  const i = props.groups.findIndex((g) => g.slot === props.active);
  const g = props.groups[(i + 1) % props.groups.length];
  if (g) {
    emit('select', g.slot);
  }
}
function submit() {
  if (!ready.value || !guess.value) {
    return;
  }
  const row: Entry = {
    ...sketch(s.value),
    path: [...path.value],
    guess: guess.value,
    reason: reason.value.trim(),
    slot: props.active,
    group:
      props.groups.find((g) => g.slot === props.active)?.group.trim() || '本组',
  };
  submitted.value = row;
  append(row);
}
async function replay(row: Entry) {
  if (
    row.slot !== props.active &&
    props.groups.some((g) => g.slot === row.slot)
  ) {
    emit('select', row.slot);
    await nextTick();
  }
  history();
  reset();
  change(row, false);
  path.value = [...row.path];
  guess.value = row.guess;
  reason.value = row.reason;
}
function clear() {
  empty();
  reset();
  history();
}
function save() {
  downloadLesson(
    props.lesson.title + '-碳链拼搭.html',
    report(props.lesson, entries.value, pair.value),
    'text/html',
  );
}
</script>
<template>
  <section class="iso-bench" @keydown="key">
    <header class="line">
      <b>碳链拼搭</b>
      <template v-if="!comparing">
        <button
          v-for="(ex, name) in examples"
          :key="name"
          @click="
            reason = '';
            change(ex);
          "
        >
          {{ name }}
        </button>
        <button :disabled="!undo.length" @click="back">撤销</button>
      </template>
      <button class="push" :aria-pressed="masked" @click="toggleMask">
        {{ masked ? '揭晓结构' : '暂不揭晓' }}
      </button>
      <button :disabled="!entries.length" @click="history">
        {{ comparing ? '返回拼搭' : `分组对照 · ${entries.length}` }}
      </button>
      <button :disabled="!entries.length" @click="save">导出实验</button>
    </header>
    <article :class="{ wide: comparing, enlarged }">
      <template v-if="!comparing">
        <div class="line controls">
          <b>目标 C₅H₁₂</b>
          <button
            class="push"
            :aria-pressed="hydrogen"
            @click="hydrogen = !hydrogen"
          >
            {{ hydrogen ? '隐藏氢' : '显示氢' }}
          </button>
          <button :aria-pressed="tracing" @click="trace">
            {{ tracing ? '结束标记' : '标主链' }}
          </button>
          <button
            v-if="!masked"
            :disabled="!graph.valid"
            :aria-pressed="spatial"
            @click="switchView"
          >
            {{ spatial ? '返回平面' : '立体球棍' }}
          </button>
        </div>
        <div class="scene" data-experiment-snapshot>
          <div class="line state">
            <b>{{ graph.formula }}</b>
            <strong class="push" v-if="!masked && submitted">{{
              titleOf(s.bonds)
            }}</strong>
            <span v-else class="push">{{ graph.fragments.length }} 个片段</span>
          </div>
          <Space v-if="spatial" :bonds="s.bonds" :hydrogen="hydrogen" />
          <Rig
            v-else
            :s="s"
            :picked="picked"
            :trace="revealing && !masked ? graph.longest : path"
            :hydrogen="hydrogen"
            @move="move"
            @atom="tap"
            @bond="bond"
          />
          <div v-if="revealing && !masked" class="frame">
            最长链示例 · {{ pathway(graph.longest) }}
          </div>
        </div>
        <p class="tip">{{ hint }}</p>
      </template>
      <template v-else>
        <div class="line">
          <b>分组对照</b>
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
          <button v-if="pair.length && !stacked" @click="enlarged = !enlarged">
            {{ enlarged ? '显示作答' : '放大骨架' }}
          </button>
          <button v-if="mapping" class="focus" @click="stack">
            {{ stacked ? '并排查看' : '叠合验证' }}
          </button>
          <button @click="clearing = !clearing">
            {{ clearing ? '取消' : '清空拼搭记录' }}
          </button>
          <button v-if="clearing" @click="clear">确认清空</button>
        </div>
        <div
          v-if="stacked && mapping && pair[0] && pair[1]"
          class="scene"
          data-experiment-snapshot
        >
          <div class="line state">
            <b>青色 · {{ pair[0].group }}</b>
            <b class="push"
              >编号对应 ·
              {{ atoms.map((i) => `${i} ↔ ${mapping?.[i]}`).join('　') }}</b
            >
            <b class="push">紫色 · {{ pair[1].group }}</b>
          </div>
          <Rig
            :s="pair[0]"
            :trace="[]"
            :hydrogen="true"
            :overlay="{ second: pair[1], map: mapping, portion }"
            readonly
          />
        </div>
        <div v-else-if="pair.length" class="duo" data-experiment-snapshot>
          <section v-for="(row, i) in pair" :key="i">
            <div class="line state">
              <b>{{ row.group }}</b><span class="push">{{
                inspect(row.bonds).formula
              }}</span>
            </div>
            <Rig :s="row" :trace="row.path" :hydrogen="true" readonly />
            <b class="frame">{{
              masked ? prediction(row) : titleOf(row.bonds)
            }}</b>
          </section>
        </div>
        <div v-if="stacked" class="line timeline">
          <button class="focus" @click="animate">重新叠合</button>
          <input
            type="range"
            aria-label="叠合进度"
            min="0"
            max="1"
            step="0.01"
            :value="portion"
            @input="
              pause();
              portion = Number(($event.target as HTMLInputElement).value);
            "
          />
          <b>{{ Math.round(portion * 100) }}%</b>
          <button
            @click="
              pause();
              portion = 1;
            "
          >
            完全重合
          </button>
        </div>
        <p class="tip">{{ summary }}</p>
        <div v-if="!enlarged && !stacked" class="duo replies">
          <section v-for="(row, i) in pair" :key="i">
            <div class="line">
              <b>原答 · {{ prediction(row) }}</b
              ><button class="push" @click="replay(row)">恢复拼搭</button>
            </div>
            <p v-if="row.reason">理由 · {{ row.reason }}</p>
            <div
              v-if="!masked"
              class="note"
              :class="{ retry: !evaluate(row).correct }"
            >
              <p>
                {{ evaluate(row).correct ? '判断相符' : '需要复核' }} ·
                {{ evaluate(row).feedback }}
              </p>
            </div>
          </section>
        </div>
      </template>
    </article>
    <aside v-if="!comparing">
      <div class="line">
        <select
          aria-label="拼搭实验小组"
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
        <h2>这幅图是哪种戊烷？</h2>
        <div class="choices">
          <button
            type="button"
            v-for="n in names"
            :key="n"
            :aria-pressed="guess === n"
            @click="guess = n"
          >
            {{ n }}
          </button>
        </div>
        <div class="line trace">
          <span>主链</span><b>{{ pathway(path) || '可点“标主链”依次选碳' }}</b>
          <button
            v-if="path.length"
            type="button"
            class="push"
            @click="path = []"
          >
            清除
          </button>
        </div>
        <textarea
          v-model="reason"
          aria-label="拼搭判断理由"
          maxlength="300"
          rows="2"
          placeholder="写下判断依据。改变画法会产生新的异构体吗？"
        ></textarea>
        <button :disabled="!ready" class="focus">{{ label }}</button>
      </form>
      <small v-if="temporary">无法暂存，请在离开前导出实验。</small>
      <div
        v-if="result && !masked"
        class="note"
        role="status"
        :class="{ retry: !result.correct }"
      >
        <b
          >{{ result.correct ? '判断相符' : '需要复核' }} ·
          {{ result.answer.name }}</b
        >
        <p>{{ result.feedback }}</p>
        <button v-if="repair" @click="change(toggle(s, repair.id))">
          {{ graph.cyclic ? '断开' : '连接' }} {{ repair.a }}–{{ repair.b }}
          再试
        </button>
        <button
          v-else
          @click="
            spatial = false;
            tracing = false;
            revealing = !revealing;
          "
        >
          {{ revealing ? '看我的标记' : '看最长链' }}
        </button>
      </div>
      <div v-else role="status" class="note">
        <b>{{ submitted ? '已记录，可换组后揭晓' : '拼搭提示' }}</b>
        <p>
          每个碳形成四根单键，空位自动补氢。试把 5 号碳分别接在 2 号和 3 号上。
        </p>
      </div>
      <div v-if="!masked" class="line iso-list">
        <b>已拼出 {{ library.size }} / 3</b>
        <span
          v-for="n in compounds"
          :key="n"
          :class="{ found: library.has(n) }"
          >{{ n }}</span
        >
      </div>
    </aside>
  </section>
</template>
<style scoped>
.iso-bench {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(356px, 30vw, 540px);
  gap: clamp(8px, 1.2vh, 16px) 12px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.iso-bench :deep(*) {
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

.timeline input,
select {
  flex: 1;
}

.scene {
  flex: 1 1 0;
  gap: 0.45em;
  min-height: 220px;
}

.scene :deep(.iso-rig) {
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

.timeline input {
  min-width: 0;
  accent-color: var(--accent);
  cursor: pointer;
}

.tip {
  font-size: 0.96em;
  color: var(--accent);
  text-align: center;
}

.choices {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.4em;
}

.choices button {
  padding-inline: 0.18em;
}

.timeline b {
  min-width: 4.5em;
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.frame {
  color: var(--accent);
  text-align: center;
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

.wide .duo :deep(.iso-rig) {
  max-height: 37vh;
}

.wide.enlarged .duo :deep(.iso-rig) {
  max-height: 52vh;
}

@media (max-height: 780px) {
  .wide {
    gap: 0.37em;
  }

  .wide .duo :deep(.iso-rig) {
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
  .iso-bench {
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

  .timeline,
  .choices,
  .state,
  .controls {
    font-size: 0.91em;
  }

  header {
    font-size: 0.9em;
  }
}

.trace,
.iso-list {
  font-size: 0.94em;
  color: var(--muted);
}

.trace {
  min-height: 2.45em;
}

.iso-list {
  gap: 0.15em;
  justify-content: space-between;
}

.iso-list span {
  padding: 0.3em;
  background: var(--line);
  border-radius: var(--small);
}

.iso-list span.found {
  color: var(--ivory);
  background: var(--accent);
}

@media (max-height: 780px) {
  .trace button {
    padding-block: 0.22em;
  }
}
</style>
