<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Entry, Point, Setup } from './model';

import { computed, nextTick, onDeactivated, ref, watch } from 'vue';

import { useIntervalFn } from '@vueuse/core';

import { validNumber } from '../investigate/model';
import { useExperimentRecords } from '../workshop/experiment-records';
import { downloadLesson } from '../workshop/lesson-log';
import {
  compare,
  dilutions,
  drops,
  evaluate,
  grid,
  initial,
  settings,
  setup,
  sizes,
  tally,
} from './model';
import { report, restore } from './record';
import Tray from './tray.vue';

const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  lesson: Lesson;
}>();
const emit = defineEmits<{ select: [number] }>();
const { entries, selected, append, choose, empty, temporary } =
  useExperimentRecords('ganxue-film-v1', restore);
const s = ref<Setup>(setup(initial));
const marked = ref<number[]>([]);
const undo = ref<number[][]>([]);
const reason = ref('');
const volume = ref('');
const diameter = ref('');
const submitted = ref<Entry>();
const masked = ref(false);
const comparing = ref(false);
const probe = ref<Point>();
const enlarged = ref(false);
const clearing = ref(false);
const checking = ref(false);
const guide = ref(false);
const sheet = computed(() => grid(s.value));
const stats = computed(() => tally(s.value, marked.value, sheet.value));
const result = computed(
  () => submitted.value && evaluate(submitted.value, sheet.value),
);
const pair = computed(() =>
  selected.value.flatMap((i) => {
    const row = entries.value[i];
    if (!row) {
      return [];
    }
    const paper = grid(row);
    return [{ row, paper, check: evaluate(row, paper) }];
  }),
);
const summary = computed(() => {
  const [a, b] = pair.value;
  if (!a || !b) {
    return '任选两次实验对照。';
  }
  return masked.value
    ? '比较两组的油量、格纸和边缘取舍，再揭晓核对结果。'
    : compare(a.row, b.row);
});
const reveal = computed(() => checking.value && !masked.value);
const progress = ref(1);
const { pause, resume, isActive } = useIntervalFn(
  () => {
    progress.value = Math.min(1, progress.value + 0.025);
    if (progress.value >= 1) {
      pause();
    }
  },
  35,
  { immediate: false },
);
onDeactivated(() => {
  pause();
  progress.value = 1;
});
function reset() {
  guide.value = false;
  pause();
  progress.value = 1;
  marked.value = [];
  undo.value = [];
  checking.value = false;
  submitted.value = undefined;
  reason.value = '';
  volume.value = '';
  diameter.value = '';
}
function start(v: Setup, marks: number[] = []) {
  reset();
  s.value = setup(v);
  marked.value = [...marks];
  comparing.value = false;
  enlarged.value = false;
  clearing.value = false;
}
async function retry(row: Entry) {
  // 先让讲台切回原组，再恢复标记，避免换组时的重置清掉旧格纸。
  if (
    row.slot !== props.active &&
    props.groups.some((g) => g.slot === row.slot)
  ) {
    emit('select', row.slot);
    await nextTick();
  }
  start(row, row.marked);
}
function spread() {
  if (isActive.value) {
    return;
  }
  const from = s.value.early ? Math.SQRT1_2 : 0.07;
  start({ ...s.value, early: false });
  progress.value = from;
  resume();
}
function next() {
  const i = props.groups.findIndex((g) => g.slot === props.active);
  const group = props.groups[(i + 1) % props.groups.length];
  if (group) {
    emit('select', group.slot);
  }
}
watch(() => props.active, reset);
watch(
  [reason, volume, diameter],
  () => {
    submitted.value = undefined;
  },
  { flush: 'sync' },
);
function update(items: number[]) {
  marked.value = items;
  submitted.value = undefined;
}
function paint(items: number[]) {
  if (isActive.value) {
    return;
  }
  undo.value = [...undo.value.slice(-79), marked.value];
  update(items);
}
function revert() {
  const previous = undo.value.pop();
  if (previous) {
    update(previous);
  }
}
function automatic(edge: boolean) {
  paint(
    sheet.value.cells
      .filter((c) => (edge ? c.ratio > 0 : c.ratio === 1))
      .map((c) => c.i),
  );
}
const ready = computed(
  () =>
    !submitted.value &&
    !isActive.value &&
    marked.value.length > 0 &&
    [volume.value, diameter.value].every(
      (v) => validNumber(v) && Number(v) > 0,
    ),
);
const submitText = computed(() => {
  if (submitted.value) {
    return '已记录 · 修改后可再答';
  }
  if (!marked.value.length) {
    return '请先标记方格';
  }
  return masked.value ? '记录估算' : '核对并记录';
});
function submit() {
  if (!ready.value) {
    return;
  }
  const row: Entry = {
    ...setup(s.value),
    slot: props.active,
    marked: [...marked.value],
    group:
      props.groups.find((g) => g.slot === props.active)?.group.trim() || '本组',
    volume: Number(volume.value),
    diameter: Number(diameter.value),
    reason: reason.value.trim(),
  };
  submitted.value = row;
  checking.value = true;
  append(row);
}
function history() {
  probe.value = undefined;
  comparing.value = !comparing.value;
  enlarged.value = false;
  clearing.value = false;
}
function clear() {
  empty();
  reset();
  history();
}
function save() {
  downloadLesson(
    props.lesson.title + '-油膜实操.html',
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
  <section class="oil-bench">
    <header class="line">
      <b>油膜实操</b>
      <template v-if="!comparing">
        <label class="line"
          >1 mL
          <select
            aria-label="每毫升滴数"
            :value="s.count"
            @change="
              start({
                ...s,
                count: Number(
                  ($event.target as HTMLSelectElement).value,
                ) as Setup['count'],
              })
            "
          >
            <option v-for="n in drops" :key="n" :value="n">{{ n }} 滴</option>
          </select>
        </label>
        <label class="line"
          >体积分数
          <select
            aria-label="纯油体积分数"
            :value="s.dilution"
            @change="
              start({
                ...s,
                dilution: Number(
                  ($event.target as HTMLSelectElement).value,
                ) as Setup['dilution'],
              })
            "
          >
            <option v-for="n in dilutions" :key="n" :value="n">
              1/{{ n }}
            </option>
          </select>
        </label>
        <button
          :disabled="isActive"
          :aria-pressed="s.early"
          @click="start({ ...s, early: true })"
        >
          提前描边
        </button>
        <button :disabled="isActive" @click="spread">
          {{ s.early ? '继续铺展' : '重新滴入' }}
        </button>
      </template>
      <button class="push" :aria-pressed="masked" @click="masked = !masked">
        {{ masked ? '揭晓结果' : '暂不揭晓' }}
      </button>
      <button :disabled="!entries.length || isActive" @click="history">
        {{ comparing ? '返回实操' : `分组对照 · ${entries.length}` }}
      </button>
      <button :disabled="!entries.length" @click="save">导出实验</button>
    </header>
    <article :class="{ wide: comparing, enlarged }">
      <template v-if="!comparing">
        <div class="line tools">
          <button
            v-for="n in sizes"
            :key="n"
            :aria-pressed="s.size === n"
            :disabled="isActive"
            @click="s.size !== n && start({ ...s, size: n })"
          >
            {{ n }} cm 格纸
          </button>
          <button class="push" :disabled="isActive" @click="automatic(false)">
            只数整格
          </button>
          <button :disabled="isActive" @click="automatic(true)">
            沾边全算
          </button>
          <button :disabled="!undo.length" @click="revert">撤销</button>
          <button :disabled="!marked.length" @click="paint([])">
            清除标记
          </button>
        </div>
        <div class="scene" data-experiment-snapshot>
          <div class="line state">
            <b v-if="isActive">油膜铺展中</b
            ><b v-else>{{ s.early ? '提前描边 · 尚未铺开' : '充分铺展' }}</b>
            <span>{{ s.count }} 滴/mL · 1/{{ s.dilution }}</span>
            <strong class="push"
              >{{ marked.length }} 格 × {{ s.size * s.size }} cm² =
              {{ stats.measured }} cm²</strong
            >
          </div>
          <Tray
            :key="settings(s)"
            :sheet="sheet"
            :marked="marked"
            :readonly="isActive"
            :expansion="isActive ? progress : undefined"
            :reveal="reveal"
            @paint="paint"
          />
        </div>
        <div class="line footer" v-if="reveal">
          <b class="miss">＋ 漏计 {{ stats.missing.length }} 格</b>
          <b class="extra">× 多计 {{ stats.extra.length }} 格</b>
          <button
            class="push"
            :disabled="!stats.missing.length && !stats.extra.length"
            @click="paint([...sheet.reference])"
          >
            按半格规则修正
          </button>
          <button @click="checking = false">隐藏标注</button>
        </div>
        <p v-else class="tip">
          覆盖至少一半计 1 格。按住鼠标拖动可连选，从已选格开始拖动可擦除。
        </p>
      </template>
      <template v-else>
        <div class="line">
          <b>分组对照</b>
          <div class="line tabs">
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
          <button v-if="pair.length" @click="enlarged = !enlarged">
            {{ enlarged ? '显示作答' : '放大格纸' }}
          </button>
          <button @click="clearing = !clearing">
            {{ clearing ? '取消' : '清空油膜记录' }}
          </button>
          <button v-if="clearing" @click="clear">确认清空</button>
        </div>
        <div v-if="pair.length" class="duo" data-experiment-snapshot>
          <section v-for="({ row, paper, check }, i) in pair" :key="i">
            <div class="line state">
              <b>{{ row.group }}</b><span class="push">{{
                settings(row)
              }}</span>
            </div>
            <Tray
              :sheet="paper"
              :marked="row.marked"
              :probe="probe"
              @probe="probe = $event"
              :reveal="!masked"
              readonly
            />
            <div class="line checks">
              <b>{{ row.marked.length }} 格 · {{ check.measured }} cm²</b>
              <template v-if="!masked">
                <b class="push miss">＋ 漏 {{ check.missing.length }}</b>
                <b class="extra">× 多 {{ check.extra.length }}</b>
              </template>
            </div>
          </section>
        </div>
        <p class="tip">{{ summary }}</p>
        <div v-if="!enlarged" class="duo replies">
          <section v-for="({ row, check }, i) in pair" :key="i">
            <div class="line">
              <b>原答 {{ row.volume }} nL · {{ row.diameter }} nm</b
              ><button class="push" @click="retry(row)">恢复标格</button>
            </div>
            <p v-if="row.reason">理由 · {{ row.reason }}</p>
            <div v-if="!masked" class="note" :class="{ retry: !check.correct }">
              <b
                >按所标面积 {{ check.estimate?.toFixed(2) }} nm · 按半格规则
                {{ check.reference.toFixed(2) }} nm</b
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
          aria-label="油膜实验小组"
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
        <h2>一滴溶液含多少纯油？</h2>
        <p>
          先根据滴数和体积分数算纯油量，再用自己标出的面积估算厚度。结果保留两位小数。
        </p>
        <label class="line"
          >纯油体积<input
            v-model.trim="volume"
            inputmode="decimal"
            aria-label="纯油体积"
            maxlength="18"
            placeholder="填写计算值"
          /><b>nL</b></label
        >
        <label class="line"
          >估算厚度<input
            v-model.trim="diameter"
            inputmode="decimal"
            aria-label="估算厚度"
            maxlength="18"
            placeholder="填写计算值"
          /><b>nm</b></label
        >
        <textarea
          v-model="reason"
          aria-label="油膜估算理由"
          rows="2"
          maxlength="300"
          placeholder="边缘格怎么取舍？能把这次的厚度当作分子直径吗？"
        ></textarea>
        <button class="focus" :disabled="!ready">{{ submitText }}</button>
      </form>
      <small v-if="temporary">无法暂存，请在离开前导出实验。</small>
      <div
        v-if="!masked && result"
        class="note"
        :class="{ retry: !result.correct }"
        role="status"
      >
        <b
          >{{ result.correct ? '核对通过' : '复测提示' }} · 纯油
          {{ result.volume.toFixed(2) }} nL</b
        >
        <p>
          按所标面积 {{ result.estimate?.toFixed(2) }} nm · 半格规则
          {{ result.reference.toFixed(2) }} nm
        </p>
        <p>{{ result.feedback }}</p>
        <small
          >模型面积 {{ result.modelArea.toFixed(2) }} cm² · 半格法
          {{ result.expected }} cm²。{{
            s.early
              ? '此时面积为充分铺展时的一半。'
              : '模型设定单层厚度为 1.00 nm。'
          }}</small
        >
        <button v-if="s.early" @click="spread">等铺开后重测</button>
        <button
          v-else-if="!result.gridOK && !checking"
          @click="checking = true"
        >
          查看边缘错格
        </button>
      </div>
      <div v-else class="note" role="status">
        <b>{{ submitted ? '原答已记录，换组后再揭晓' : '测量提示' }}</b>
        <p>
          试着先标出整格，再逐个判断轮廓经过的格子。边长减半，每格面积会怎样变？
        </p>
        <button @click="guide = !guide">
          {{ guide ? '收起换算提示' : '查看换算提示' }}
        </button>
        <small v-if="guide"
          >1 mL = 10⁶ nL。d（nm）= 10 × V（nL）÷ S（cm²）。</small
        >
      </div>
    </aside>
  </section>
</template>
<style scoped>
.oil-bench {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(356px, 30vw, 540px);
  gap: clamp(8px, 1.2vh, 16px) 12px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.oil-bench :deep(*) {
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
input,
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

aside select,
form input {
  flex: 1;
}

.scene {
  flex: 1 1 0;
  gap: 0.45em;
  min-height: 220px;
}

.scene :deep(.oil-tray) {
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

.tip {
  font-size: 0.96em;
  color: var(--accent);
  text-align: center;
}

form label {
  font-weight: 600;
}

form label b {
  min-width: 2em;
}

input {
  text-align: center;
}

.checks {
  font-size: 1.05em;
}

.miss {
  color: rgb(20 69 170);
}

.extra {
  color: rgb(175 45 34);
}

.footer {
  min-height: 2.2em;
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

.wide :deep(.oil-tray) {
  max-height: 40vh;
}

.wide.enlarged :deep(.oil-tray) {
  max-height: 52vh;
}

@media (max-height: 780px) {
  .wide {
    gap: 0.37em;
  }

  .wide :deep(.oil-tray) {
    max-height: 38vh;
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
  .oil-bench {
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

  header,
  .tools {
    font-size: 0.9em;
  }
}
</style>
