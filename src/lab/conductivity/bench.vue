<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Entry, Lamp, State } from './model';

import { computed, nextTick, ref, watch } from 'vue';

import { useExperimentRecords } from '../workshop/experiment-records';
import { downloadLesson } from '../workshop/lesson-log';
import Apparatus from './apparatus.vue';
import {
  align,
  answers,
  change,
  compare,
  detail,
  evaluate,
  lamps,
  limits,
  lower,
  names,
  reading,
  samples,
  snapshot,
  standard,
  status,
  wash,
} from './model';
import { report, restore } from './record';

const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  lesson: Lesson;
}>();
const emit = defineEmits<{ select: [number] }>();
const { entries, selected, append, choose, empty, temporary } =
  useExperimentRecords('ganxue-conduct-v1', restore);
const s = ref<State>(standard('salt'));
const answer = ref<'' | Entry['answer']>('');
const prediction = ref<'' | Lamp>('');
const reason = ref('');
const submitted = ref<Entry>();
const result = computed(() => submitted.value && evaluate(submitted.value));
const masked = ref(false);
const micro = ref(false);
const comparing = ref(false);
const enlarged = ref(false);
const clearing = ref(false);
const help = ref(false);
const attempt = ref(false);
const modes = ['原始记录', '统一接线与位置', '洁净标准复测'] as const;
const mode = ref<(typeof modes)[number]>('原始记录');
const pair = computed(() =>
  selected.value.flatMap((i) => {
    const row = entries.value[i];
    return row ? [row] : [];
  }),
);
const views = computed(() =>
  pair.value.map((row) => {
    let shot = snapshot(row);
    if (!masked.value) {
      if (mode.value === '统一接线与位置') {
        shot = align(row);
      }
      if (mode.value === '洁净标准复测') {
        shot = standard(row.sample);
      }
    }
    return { row, shot, check: evaluate(row) };
  }),
);
const summary = computed(() => {
  const [a, b] = views.value;
  if (!a || !b) {
    return '任选两条实验记录并排对照。';
  }
  if (masked.value) {
    return '两组的灯态能直接比较吗？留意电流、开关、探头位置和残液。';
  }
  return compare(a.shot, b.shot);
});
const hint = computed(() => {
  if (s.value.sample === 'solid') {
    return '干盐用单独的干电极。拖动探头接触盐粒，再与食盐水对照。';
  }
  if (s.value.carry !== null) {
    return '这杯已经混入残液。先只洗探头，再换同种新样，比较两次读数。';
  }
  if (s.value.tip !== null) {
    return '探头带液。直接下移或洗净后再测，读数会相同吗？';
  }
  if (s.value.depth <= 0) {
    return '向下拖动探头，或点「插入 2 cm」。用方向键也能调深度。';
  }
  return '上下拖动探头，点击仪表开关。换样时探头会带出上杯残液。';
});

function clearDraft() {
  answer.value = '';
  prediction.value = '';
  reason.value = '';
  submitted.value = undefined;
}
function adjust(v: State) {
  s.value = snapshot(v);
  clearDraft();
  attempt.value = false;
}
function move(depth: number) {
  const v = lower(s.value, depth);
  if (v.depth !== s.value.depth) {
    adjust(v);
  }
}
function toggle() {
  adjust({ ...s.value, closed: !s.value.closed });
}
function reset() {
  adjust(standard(s.value.sample));
  help.value = false;
  micro.value = false;
}
watch(() => props.active, reset);
watch(
  [answer, prediction, reason],
  () => {
    submitted.value = undefined;
  },
  { flush: 'sync' },
);
function next() {
  const i = props.groups.findIndex((g) => g.slot === props.active);
  const group = props.groups[(i + 1) % props.groups.length];
  if (group) {
    emit('select', group.slot);
  }
}
function history() {
  comparing.value = !comparing.value;
  enlarged.value = false;
  clearing.value = false;
  mode.value = '原始记录';
}
function mask() {
  masked.value = !masked.value;
  mode.value = '原始记录';
  micro.value = false;
  help.value = false;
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
  adjust(row);
}
function retest() {
  adjust(standard(s.value.sample));
  attempt.value = true;
}
const submitText = computed(() => {
  if (submitted.value) {
    return '已记录 · 修改后可再答';
  }
  return masked.value ? '记录判断' : '核对并记录';
});
function submit() {
  if (submitted.value || !answer.value || !prediction.value) {
    return;
  }
  const row: Entry = {
    ...snapshot(s.value),
    slot: props.active,
    group:
      props.groups.find((g) => g.slot === props.active)?.group.trim() || '本组',
    answer: answer.value,
    prediction: prediction.value,
    reason: reason.value.trim(),
  };
  submitted.value = row;
  append(row);
}
function clear() {
  empty();
  reset();
  history();
}
function save() {
  downloadLesson(
    props.lesson.title + '-导电实操.html',
    report(props.lesson, entries.value, pair.value),
    'text/html',
  );
}
</script>
<template>
  <section class="conduct-bench">
    <header class="line">
      <b>导电实操</b>
      <template v-if="!comparing">
        <button
          v-for="sample in samples"
          :key="sample"
          :aria-pressed="s.sample === sample"
          @click="sample !== s.sample && adjust(change(s, sample))"
        >
          {{ names[sample] }}
        </button>
      </template>
      <template v-else-if="!masked">
        <button
          v-for="item in modes"
          :key="item"
          :aria-pressed="mode === item"
          @click="mode = item"
        >
          {{ item }}
        </button>
      </template>
      <button class="push" :aria-pressed="masked" @click="mask">
        {{ masked ? '揭晓判断' : '暂不揭晓' }}
      </button>
      <button :disabled="!entries.length" @click="history">
        {{ comparing ? '返回实操' : `分组对照 · ${entries.length}` }}
      </button>
      <button :disabled="!entries.length" @click="save">导出实验</button>
    </header>
    <article :class="{ wide: comparing, enlarged }">
      <template v-if="!comparing">
        <div class="line tools">
          <button @click="toggle">
            {{ s.closed ? '断开开关' : '闭合开关' }}
          </button>
          <button :disabled="s.sample === 'solid'" @click="adjust(wash(s))">
            洗净探头
          </button>
          <button @click="adjust(change(s, s.sample))">换同种新样</button>
          <button @click="move(2)">插入 2 cm</button>
          <button
            class="push"
            :disabled="masked"
            :aria-pressed="micro"
            @click="micro = !micro"
          >
            {{ micro ? '显示阈值' : '微观观察' }}
          </button>
        </div>
        <div class="scene" data-experiment-snapshot>
          <div class="line state">
            <strong>{{ names[s.sample] }}</strong><span>{{
              detail[s.sample]
            }}</span>
            <b class="push">{{ status(s) }} · 板距 {{ s.gap }} cm</b>
          </div>
          <Apparatus
            :s="s"
            :micro="micro && !masked"
            @depth="move"
            @power="toggle"
          />
        </div>
        <div class="line controls">
          <label class="line"
            >探头深度<input
              type="range"
              min="-1"
              max="3"
              step="0.5"
              :value="s.depth"
              aria-label="探头深度"
              @input="move(Number(($event.target as HTMLInputElement).value))"
          /></label>
          <b>板距</b>
          <button
            v-for="d in [1, 2, 3]"
            :key="d"
            :aria-pressed="s.gap === d"
            @click="s.gap !== d && adjust({ ...s, gap: d })"
          >
            {{ d }} cm
          </button>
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
              @click="
                choose(i);
                clearing = false;
              "
            >
              {{ i + 1 }} · {{ row.group }}
            </button>
          </div>
          <button v-if="!masked" :aria-pressed="micro" @click="micro = !micro">
            {{ micro ? '显示阈值' : '微观观察' }}
          </button>
          <button v-if="pair.length" @click="enlarged = !enlarged">
            {{ enlarged ? '显示作答' : '放大仪表' }}
          </button>
          <button @click="clearing = !clearing">
            {{ clearing ? '取消' : '清空导电记录' }}
          </button>
          <button v-if="clearing" @click="clear">确认清空</button>
        </div>
        <div v-if="views.length" class="duo" data-experiment-snapshot>
          <section v-for="({ row, shot }, i) in views" :key="i">
            <div class="line state">
              <b>{{ row.group }} · {{ names[shot.sample] }}</b
              ><span class="push">{{
                mode === '原始记录' ? mode : `推演 · ${mode}`
              }}</span>
            </div>
            <Apparatus :s="shot" :micro="micro && !masked" readonly />
            <div class="line state">
              <span>{{ status(shot) }} · 板距 {{ shot.gap }} cm</span
              ><strong class="push">{{ reading(shot) }}</strong>
            </div>
          </section>
        </div>
        <p class="tip">{{ summary }}</p>
        <div v-if="!enlarged" class="duo replies">
          <section v-for="({ row, check }, i) in views" :key="i">
            <div class="line">
              <b>原答 · {{ answers[row.answer] }} · 预测{{ row.prediction }}</b
              ><button class="push" @click="replay(row)">恢复条件</button>
            </div>
            <p v-if="row.reason">理由 · {{ row.reason }}</p>
            <div v-if="!masked" class="note" :class="{ retry: !check.correct }">
              <b
                >{{ check.verdict }} · 原测 {{ reading(row) }} · 复测
                {{ reading(check.control) }}</b
              >
              <p>{{ check.feedback }}</p>
            </div>
          </section>
        </div>
      </template>
    </article>
    <aside v-if="!comparing">
      <div class="line">
        <select
          aria-label="导电实验小组"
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
        <h2>能从这次读数判断原样吗？</h2>
        <div class="choices">
          <button
            v-for="(label, key) in answers"
            :key="key"
            type="button"
            :aria-pressed="answer === key"
            @click="answer = key"
          >
            {{ label }}
          </button>
        </div>
        <h2>预测洁净复测的灯态</h2>
        <p>洗净、换同种新样，闭合开关，深度和板距都调到 2 cm。</p>
        <div class="line settings">
          <button
            v-for="l in lamps"
            :key="l"
            type="button"
            :aria-pressed="prediction === l"
            @click="prediction = l"
          >
            {{ l }}
          </button>
        </div>
        <textarea
          v-model="reason"
          rows="2"
          aria-label="导电判断理由"
          maxlength="300"
          placeholder="写下电流和理由。灯不亮就说明没有可移动的离子吗？"
        ></textarea>
        <button class="focus" :disabled="!answer || !prediction || !!submitted">
          {{ submitText }}
        </button>
      </form>
      <small v-if="temporary">无法暂存，请在离开前导出实验。</small>
      <div
        v-if="result && !masked"
        role="status"
        class="note"
        :class="{ retry: !result.correct }"
      >
        <b>{{ result.verdict }} · {{ answers[result.expected] }}</b>
        <p>{{ result.feedback }}</p>
        <button @click="retest">
          洁净标准复测 · {{ reading(result.control) }}
        </button>
      </div>
      <div v-else class="note" role="status">
        <b v-if="submitted">本组原答已保存，可换组后统一揭晓。</b>
        <b v-else-if="attempt">已换洁净新样，原始读数保留在分组对照。</b>
        <p v-else>
          试一试，先测食盐水，再不洗探头测蔗糖水。灯亮能说明蔗糖电离了吗？
        </p>
        <button @click="help = !help">
          {{ help ? '收起仪表说明' : '查看仪表说明' }}
        </button>
        <small v-if="help">{{ limits }}</small>
      </div>
    </aside>
  </section>
</template>
<style scoped>
.conduct-bench {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(356px, 30vw, 540px);
  gap: clamp(8px, 1.2vh, 16px) 12px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.conduct-bench :deep(*) {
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
.controls label,
select,
.controls input {
  flex: 1;
}

.scene {
  flex: 1 1 0;
  gap: 0.45em;
  min-height: 220px;
}

.scene :deep(.conduct-rig) {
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

.controls input {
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

.choices button:last-child {
  grid-column: 1/-1;
}

.controls label {
  min-width: 0;
  margin-right: 1em;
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

.wide :deep(.conduct-rig) {
  max-height: 37vh;
}

.wide.enlarged :deep(.conduct-rig) {
  max-height: 52vh;
}

@media (max-height: 780px) {
  .wide {
    gap: 0.37em;
  }

  .wide :deep(.conduct-rig) {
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
  .conduct-bench {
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

  .tools,
  .choices,
  .state,
  .controls {
    font-size: 0.91em;
  }

  header {
    font-size: 0.9em;
  }
}
</style>
