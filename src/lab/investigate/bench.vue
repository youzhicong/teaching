<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Trial, Verdict, Work } from './model';

import { computed, ref, shallowRef, watch } from 'vue';

import LiftBench from '../lift/bench.vue';
import { downloadLesson } from '../workshop/lesson-log';
import { assess, challenge, describe, modes, ready } from './model';
import { report, restore } from './record';
import Workspace from './workspace.vue';

const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  lesson: Lesson;
}>();
const emit = defineEmits<{ select: [number] }>();
const scene = props.lesson.scene;
const liftOpen = ref(false);
const storageKey = 'ganxue-investigate-v1-' + scene;
const initial = challenge(scene, 0);
const tasks = [initial, challenge(scene, 1), challenge(scene, 2)];
const task = shallowRef(initial.m);
function copy(w: Work): Work {
  return {
    version: w.version,
    a: w.a,
    b: w.b,
    marks: [...w.marks],
    answer: '',
    reason: '',
  };
}
const work = ref(copy(initial.w));
const feedback = ref<Verdict>();
const covered = ref(false);
const submitLabel = computed(() => {
  if (feedback.value) {
    return '已记录 · 修改后可再试';
  }
  return covered.value ? '记录回答' : '核对并记录';
});
const rows = ref<Trial[]>([]);
const compare = ref(false);
const confirm = ref(false);
const temporary = ref(false);
const revision = ref(0);
try {
  rows.value = restore(scene, sessionStorage.getItem(storageKey));
} catch {
  temporary.value = true;
}
const selected = ref<number[]>([]);
function lastPair() {
  selected.value = rows.value.map((_, i) => i).slice(-2);
}
lastPair();
const pair = computed(() =>
  selected.value.flatMap((i) => {
    const r = rows.value[i];
    const m = r && tasks[r.version]?.m;
    if (!r || !m) {
      return [];
    }
    return [{ i, r, m, result: assess(m, r) }];
  }),
);
function persist() {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(rows.value));
    temporary.value = false;
  } catch {
    temporary.value = true;
  }
}
const group = computed(
  () => props.groups.find((g) => g.slot === props.active)?.group ?? '全班',
);
const expression = computed(() => {
  switch (task.value.kind) {
    case 'archive':
      return '说明两份材料如何互证';
    case 'budget':
      return '说明优先保障谁，为什么';
    case 'match':
      return task.value.version === 2
        ? '说明纠正的依据'
        : '说说你的依据（选填）';
    case 'verse':
      return '写出你们的句子';
    default:
      return '说说你的依据（选填）';
  }
});
const notice = computed(() => {
  switch (task.value.kind) {
    case 'archive':
      return '选两份材料。系统只核对证据，论证由师生评议。';
    case 'budget':
      return '系统只核对预算条件，方案取舍由全班评议。';
    case 'field':
      return '请选满四格，再输入你们的计算结果。';
    case 'match':
      return task.value.version === 2
        ? '调整两项，写下依据后核对。'
        : '先选左侧，再选右侧。完成三组配对后核对。';
    case 'target':
      return '分别记录预测和实测。以滑块实测结果判定是否达标。';
    case 'verse':
      return '选两处景物。系统只核对选景，句子由全班评议。';
    default:
      return '由学生上台操作，或由老师代录口头回答。';
  }
});
function choose(v: number, previous?: Trial) {
  const next = tasks[v];
  if (!next) {
    return;
  }
  task.value = next.m;
  work.value = copy(previous ?? next.w);
  revision.value++;
  compare.value = false;
  confirm.value = false;
}
function submit() {
  if (!ready(task.value, work.value) || feedback.value) {
    return;
  }
  const trial = {
    ...work.value,
    marks: [...work.value.marks],
    slot: props.active,
    group: group.value,
  };
  rows.value.push(trial);
  feedback.value = assess(task.value, trial);
  lastPair();
  persist();
}
function toggleRow(i: number) {
  const list = selected.value;
  selected.value = list.includes(i)
    ? list.filter((k) => k !== i)
    : [...list.slice(-1), i];
}
function clear() {
  rows.value = [];
  selected.value = [];
  feedback.value = undefined;
  persist();
  choose(task.value.version);
}
function save() {
  downloadLesson(
    props.lesson.title + '-小组探究.html',
    report(props.lesson, rows.value),
    'text/html',
  );
}
function nextGroup() {
  const next =
    props.groups[
      (props.groups.findIndex((g) => g.slot === props.active) + 1) %
        props.groups.length
    ];
  if (next) {
    emit('select', next.slot);
  }
}
watch(
  () => props.active,
  () => choose(task.value.version),
);
watch(
  work,
  () => {
    feedback.value = undefined;
  },
  { deep: true, flush: 'sync' },
);
</script>
<template>
  <LiftBench
    v-if="liftOpen"
    v-model:masked="covered"
    :active="active"
    :groups="groups"
    :lesson="lesson"
    @select="emit('select', $event)"
    @back="liftOpen = false"
  />
  <section v-else class="investigation" aria-label="小组探究">
    <header>
      <b>{{ modes[task.kind] }}</b>
      <button
        v-for="({ m }, v) in tasks"
        :key="m.version"
        :aria-pressed="!compare && v === task.version"
        @click="choose(v)"
      >
        任务 {{ v + 1 }}
      </button>
      <span class="spacer"></span>
      <button v-if="scene === 'weight'" class="submit" @click="liftOpen = true">
        升降机实操
      </button>
      <button :aria-pressed="covered" @click="covered = !covered">
        {{ covered ? '揭晓结果' : '暂不揭晓' }}
      </button>
      <button
        :disabled="!rows.length"
        :aria-pressed="compare"
        @click="
          compare = !compare;
          confirm = false;
        "
      >
        {{ compare ? '继续探究' : `分组对照 · ${rows.length}` }}
      </button>
      <button :disabled="!rows.length" @click="save">导出探究</button>
    </header>
    <p v-if="temporary" role="status">
      浏览器暂时无法保存，请在离开前导出本课记录。
    </p>
    <div v-show="!compare" class="stage">
      <article>
        <div class="topic">
          <h2>{{ task.title }}</h2>
          <button @click="choose(task.version)">重置</button>
        </div>
        <Workspace
          :key="revision"
          v-model="work"
          :task="task"
          :reveal="!covered"
        />
        <p class="hint">{{ task.hint }}</p>
      </article>
      <form @submit.prevent="submit">
        <div class="group">
          <select
            aria-label="探究小组"
            :value="active"
            @change="
              emit('select', Number(($event.target as HTMLSelectElement).value))
            "
          >
            <option v-for="g in groups" :key="g.slot" :value="g.slot">
              {{ g.group }}
            </option>
          </select>
          <button v-if="groups.length > 1" type="button" @click="nextGroup">
            下一组接手 →
          </button>
        </div>
        <p>{{ notice }}</p>
        <label v-if="task.input"
          >{{ task.input }}
          <input
            v-model.trim="work.answer"
            maxlength="26"
            inputmode="decimal"
            aria-label="探究答案"
            placeholder="输入数值"
            autocomplete="off"
          />
        </label>
        <label
          >{{ expression }}
          <textarea
            v-model="work.reason"
            aria-label="探究理由"
            rows="3"
            maxlength="360"
            placeholder="在这里输入学生的表达…"
          ></textarea>
        </label>
        <button class="submit" :disabled="!ready(task, work) || !!feedback">
          {{ submitLabel }}
        </button>
        <div aria-live="polite">
          <p v-if="covered">
            只展示操作和回答。收齐后点「分组对照」，再点「揭晓结果」。
          </p>
          <div
            v-else-if="feedback"
            class="feedback"
            :class="{ retry: !feedback.pass }"
          >
            <b
              >{{ feedback.pass ? '任务条件满足' : '需要再试' }} · 第
              {{ rows.length }} 次记录</b
            >
            <p>{{ feedback.message }}</p>
          </div>
        </div>
      </form>
    </div>
    <div v-if="compare" class="history">
      <div class="listing">
        <h3>对照两次操作</h3>
        <p>任选一到两条，点已选记录可取消。</p>
        <div class="attempts">
          <button
            v-for="({ group: name, version }, i) in rows"
            :key="i"
            :aria-pressed="selected.includes(i)"
            @click="toggleRow(i)"
          >
            {{ i + 1 }} · {{ name }} · 任务 {{ version + 1 }}
          </button>
        </div>
        <button v-if="!confirm" @click="confirm = true">
          清空本课探究记录
        </button>
        <div v-else>
          <button @click="clear">确认清空</button>
          <button @click="confirm = false">取消</button>
        </div>
      </div>
      <article v-for="{ i, r, m, result } in pair" :key="i" class="previous">
        <div class="topic">
          <h3>{{ i + 1 }} · {{ r.group }} · 任务 {{ r.version + 1 }}</h3>
          <button @click="choose(r.version, r)">恢复条件</button>
        </div>
        <p>{{ m.title }}</p>
        <Workspace :model-value="r" :task="m" readonly :reveal="!covered" />
        <p v-if="m.kind !== 'match'">{{ describe(m, r) }}</p>
        <b v-if="m.input">{{ m.input }} · {{ r.answer }}</b>
        <p v-if="r.reason" class="quote">{{ r.reason }}</p>
        <div v-if="!covered" class="feedback" :class="{ retry: !result.pass }">
          <b>{{ result.pass ? '任务条件满足' : '需要再试' }}</b>
          {{ result.message }}
        </div>
      </article>
    </div>
  </section>
</template>
<style scoped>
.investigation {
  --paper: rgb(244 246 236);
  --orange: rgb(185 80 18);
  --blue: rgb(29 96 156);

  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.investigation :deep(*) {
  box-sizing: border-box;
}

header,
.topic,
.group {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
}

header > b {
  margin-right: 1em;
  font:
    700 1.32em STZhongsong,
    SimSun,
    serif;
}

.spacer {
  flex: 1;
}

button,
input,
textarea,
select {
  padding: 0.55em 0.9em;
  font: inherit;
  color: var(--ink);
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
button.submit {
  color: white;
  background: var(--accent);
  border-color: var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.62;
}

button:hover:enabled {
  border-color: var(--accent);
  box-shadow: inset 0 0 0 2px var(--line);
}

.stage,
.history {
  display: grid;
  flex: 1;
  grid-template-columns: minmax(0, 1fr) clamp(330px, 28vw, 540px);
  gap: 16px;
  min-height: 0;
}

article,
form,
.listing {
  display: flex;
  flex-direction: column;
  gap: 1em;
  min-width: 0;
  padding: clamp(16px, 1.55vw, 32px);
  overflow: auto;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

h2,
h3,
p {
  margin: 0;
}

h2 {
  font-size: 1.35em;
}

p {
  line-height: 1.65;
  color: var(--muted);
}

article {
  justify-content: safe center;
}

.hint {
  padding: 0.7em 1em;
  background: var(--paper);
  border-left: 4px solid var(--accent);
}

form label {
  display: grid;
  gap: 6px;
  font-weight: 700;
}

input,
textarea,
select {
  min-width: 0;
  background: var(--paper);
}

input {
  font-size: 1.16em;
}

textarea {
  font-weight: 400;
  resize: vertical;
}

select {
  flex: 1;
  text-overflow: ellipsis;
}

.feedback {
  padding: 0.9em 1em;
  color: var(--accent);
  background: var(--mint);
  border-radius: var(--small);
}

.feedback p {
  margin-top: 0.3em;
  color: var(--ink);
}

.feedback.retry {
  color: var(--orange);
  background: rgb(255 240 220);
}

.history {
  grid-template-columns: clamp(198px, 17vw, 310px) repeat(2, minmax(0, 1fr));
}

.attempts {
  display: grid;
  flex: 1;
  gap: 0.5em;
  align-content: start;
  overflow: auto;
}

.attempts button {
  overflow-wrap: anywhere;
  white-space: normal;
}

.previous {
  gap: 0.6em;
  justify-content: flex-start;
  font-size: 0.97em;
  overflow-wrap: anywhere;
}

.previous p {
  color: var(--ink);
}

.quote {
  padding: 0.7em 1em;
  white-space: pre-wrap;
  background: var(--paper);
}

@media (max-height: 790px) {
  .investigation {
    gap: 9px;
  }

  article,
  form,
  .listing {
    gap: 11px;
    padding: 14px 18px;
  }

  textarea {
    height: 4.4em;
  }

  header button {
    padding: 0.42em 0.8em;
  }
}
</style>
