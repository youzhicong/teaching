<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { View } from './draw';
import type { Entry, Kind, Place, Work } from './model';

import { computed, nextTick, ref, watch } from 'vue';

import { validNumber } from '../investigate/model';
import { useExperimentRecords } from '../workshop/experiment-records';
import { downloadLesson } from '../workshop/lesson-log';
import Cell from './cell.vue';
import { home } from './draw';
import {
  choices,
  compare,
  count,
  evaluate,
  expression,
  formula,
  fresh,
  lattice,
  outcome,
  pick,
  places,
  prediction,
  structures,
  titles,
  work,
} from './model';
import { report, restore } from './record';

const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  lesson: Lesson;
}>();
const emit = defineEmits<{ select: [number] }>();
const { entries, selected, choose, append, temporary, empty } =
  useExperimentRecords('ganxue-crystal-v1', restore);
const s = ref<Work>(fresh('fcc'));
const grid = computed(() => lattice(s.value.kind));
const tally = computed(() => count(s.value));
const draft = ref(['']);
const reason = ref('');
const masked = ref(false);
const comparing = ref(false);
const enlarged = ref(false);
const clearing = ref(false);
const checking = ref(false);
const submitted = ref<Entry>();
const result = computed(() => submitted.value && evaluate(submitted.value));
const camera = ref({ ...home });
const opening = ref(0);
const clipped = ref(false);
const filter = ref<null | Place>(null);
const view = computed<View>(() => ({
  ...camera.value,
  filter: filter.value,
  clipped: !masked.value && clipped.value,
  opening: masked.value ? 0 : opening.value,
  checking: !masked.value && (checking.value || comparing.value),
}));
const pair = computed(() =>
  selected.value.flatMap((i) => (entries.value[i] ? [entries.value[i]] : [])),
);
const common = computed(() =>
  places.filter(
    (p) =>
      pair.value.length &&
      pair.value.every((r) => lattice(r.kind).bands.some((b) => b.place === p)),
  ),
);
const summary = computed(() => {
  const [a, b] = pair.value;
  if (!a || !b) {
    return '任选两条实验记录并排讲评。';
  }
  if (masked.value) {
    return '先看两组如何圈点和选取分母，再揭晓核对结果。';
  }
  return compare(a, b);
});
const frames = computed(() =>
  pair.value.map((row) => {
    const copy = work(row);
    const site = lattice(row.kind).sites.find((p) => p.place === filter.value);
    if (site) {
      copy.focus = site.id;
    }
    return { row, copy, result: evaluate(row) };
  }),
);
function rotate(yaw: number, tilt: number) {
  camera.value = { yaw: yaw % 360, tilt: Math.max(-85, Math.min(85, tilt)) };
}
function resetView() {
  camera.value = { ...home };
  filter.value = null;
  opening.value = 0;
  clipped.value = false;
}
function clearDraft() {
  draft.value = grid.value.species.map(() => '');
  reason.value = '';
  submitted.value = undefined;
}
function start(v: Work) {
  s.value = work(v);
  clearDraft();
  resetView();
  checking.value = false;
  comparing.value = false;
  clearing.value = false;
  enlarged.value = false;
}
function switchTo(kind: Kind) {
  if (kind !== s.value.kind) {
    start(fresh(kind));
  }
}
watch(
  () => props.active,
  () => start(fresh(s.value.kind)),
);
watch(
  [draft, reason, () => s.value.divisors, () => s.value.marked],
  () => {
    submitted.value = undefined;
  },
  { deep: true, flush: 'sync' },
);
function inspect(p: null | Place) {
  filter.value = p;
  if (!comparing.value && p) {
    const site = grid.value.sites.find((n) => n.place === p);
    if (site) {
      s.value.focus = site.id;
    }
  }
}
function touch(id: number) {
  s.value = pick(s.value, id);
}
function markAll() {
  s.value.marked = grid.value.sites.map((p) => p.id);
  filter.value = null;
}
function correct() {
  if (tally.value.missing.length) {
    markAll();
  } else {
    s.value.divisors = grid.value.bands.map((b) => b.share);
  }
  clearDraft();
}
function toggle() {
  masked.value = !masked.value;
  clipped.value = false;
  opening.value = 0;
}
function history() {
  comparing.value = !comparing.value;
  enlarged.value = false;
  clearing.value = false;
  resetView();
}
function select(i: number) {
  choose(i);
  filter.value = null;
  clearing.value = false;
}
async function replay(row: Entry) {
  if (
    row.slot !== props.active &&
    props.groups.some((g) => g.slot === row.slot)
  ) {
    emit('select', row.slot);
    await nextTick();
  }
  start(row);
}
function next() {
  const i = props.groups.findIndex((g) => g.slot === props.active);
  const group = props.groups[(i + 1) % props.groups.length];
  if (group) {
    emit('select', group.slot);
  }
}
const ready = computed(
  () =>
    !submitted.value &&
    s.value.marked.length > 0 &&
    draft.value.every((v) => validNumber(v) && Number(v) >= 0),
);
const label = computed(() => {
  if (submitted.value) {
    return '已记录 · 修改后可再答';
  }
  if (!s.value.marked.length) {
    return '请先圈选粒子';
  }
  return masked.value ? '记录计算' : '核对并记录';
});
function submit() {
  if (!ready.value) {
    return;
  }
  const row: Entry = {
    ...work(s.value),
    slot: props.active,
    group:
      props.groups.find((g) => g.slot === props.active)?.group.trim() || '本组',
    reason: reason.value.trim(),
    totals: draft.value.map(Number),
  };
  submitted.value = row;
  append(row);
  filter.value = null;
  checking.value = true;
  const check = evaluate(row);
  const first = check.missing[0] ?? check.wrong[0]?.members[0];
  if (first && !masked.value) {
    s.value.focus = first.id;
    opening.value = 100;
  }
}
function clear() {
  empty();
  start(fresh(s.value.kind));
}
function save() {
  downloadLesson(
    props.lesson.title + '-晶胞实操.html',
    report(props.lesson, entries.value, pair.value),
    'text/html',
  );
}
</script>
<template>
  <section class="lattice-bench">
    <header class="line">
      <b>晶胞实操</b>
      <template v-if="!comparing">
        <button
          v-for="kind in structures"
          :key="kind"
          :aria-pressed="s.kind === kind"
          @click="switchTo(kind)"
        >
          {{ titles[kind] }}
        </button>
      </template>
      <template v-else>
        <button :aria-pressed="!filter" @click="inspect(null)">全部位置</button>
        <button
          v-for="p in common"
          :key="p"
          :aria-pressed="filter === p"
          @click="inspect(p)"
        >
          {{ p }}
        </button>
      </template>
      <button class="push" :aria-pressed="masked" @click="toggle">
        {{ masked ? '揭晓均摊' : '暂不揭晓' }}
      </button>
      <button :disabled="!entries.length" @click="history">
        {{ comparing ? '返回实操' : `分组对照 · ${entries.length}` }}
      </button>
      <button :disabled="!entries.length" @click="save">导出实验</button>
    </header>
    <article :class="{ wide: comparing, enlarged }">
      <template v-if="!comparing">
        <div class="line tools">
          <button :aria-pressed="!filter" @click="inspect(null)">
            全部位置
          </button>
          <button
            v-for="b in grid.bands"
            :key="b.place"
            :aria-pressed="filter === b.place"
            @click="inspect(b.place)"
          >
            {{ b.place }}
          </button>
          <button class="push" @click="markAll">全圈</button>
          <button :disabled="!s.marked.length" @click="s.marked = []">
            清除圈点
          </button>
        </div>
        <div class="scene" data-experiment-snapshot>
          <div class="line state">
            <strong>{{ titles[s.kind] }}</strong>
            <span
              v-for="species in grid.species"
              :key="species"
              class="species"
              :class="{ cation: ['Na⁺', 'Cs⁺'].includes(species) }"
              >{{ species }}</span
            >
            <b class="push">金环标出当前粒子</b>
          </div>
          <Cell
            :s="s"
            :view="view"
            @rotate="rotate"
            @pick="touch"
            @focus="s.focus = $event"
          />
        </div>
      </template>
      <template v-else>
        <div class="line">
          <b>分组对照</b>
          <div class="line tabs">
            <button
              v-for="(row, i) in entries"
              :key="i"
              :aria-pressed="selected.includes(i)"
              @click="select(i)"
            >
              {{ i + 1 }} · {{ row.group }}
            </button>
          </div>
          <button v-if="pair.length" @click="enlarged = !enlarged">
            {{ enlarged ? '显示作答' : '放大晶胞' }}
          </button>
          <button @click="clearing = !clearing">
            {{ clearing ? '取消' : '清空晶胞记录' }}
          </button>
          <button v-if="clearing" @click="clear">确认清空</button>
        </div>
        <div v-if="frames.length" class="duo" data-experiment-snapshot>
          <section v-for="({ row, copy }, i) in frames" :key="i">
            <div class="line state">
              <b>{{ row.group }} · {{ titles[row.kind] }}</b
              ><strong class="push">{{ prediction(row) }}</strong>
            </div>
            <Cell :s="copy" :view="view" readonly @rotate="rotate" />
            <b class="equation">{{ expression(row) }}</b>
          </section>
        </div>
      </template>
      <div v-if="!comparing || frames.length" class="line controls">
        <button @click="camera = { ...home }">视角复位</button>
        <button @click="rotate(camera.yaw + 90, camera.tilt)">转 90°</button>
        <button
          class="push"
          :disabled="masked"
          @click="
            clipped = false;
            opening = opening ? 0 : 100;
          "
        >
          {{ opening ? '合拢' : '拆开共享' }}
        </button>
        <input
          type="range"
          aria-label="拆分间距"
          min="0"
          max="100"
          v-model.number="opening"
          :disabled="masked"
        />
        <button
          :disabled="masked"
          :aria-pressed="clipped"
          @click="clipped = !clipped"
        >
          {{ clipped ? '还原整球' : '只留本胞' }}
        </button>
      </div>
      <p v-if="comparing" class="tip">{{ summary }}</p>
      <p v-else-if="view.checking" class="tip">参考算式 · {{ formula(s) }}</p>
      <p v-else class="tip">
        球体切分表示计数份额。用方向键旋转，按 [ 或 ] 选粒子，按空格圈选。
      </p>
      <div v-if="comparing && !enlarged" class="duo replies">
        <section v-for="({ row, result: r }, i) in frames" :key="i">
          <div class="line">
            <b>已圈 {{ row.marked.length }} 颗</b
            ><button class="push" @click="replay(row)">恢复圈点</button>
          </div>
          <p v-if="row.reason">理由 · {{ row.reason }}</p>
          <div v-if="!masked" class="note" :class="{ retry: !r.correct }">
            <b>参考 · {{ outcome(row) }}</b>
            <p>{{ r.feedback }}</p>
          </div>
        </section>
      </div>
    </article>
    <aside v-if="!comparing">
      <div class="line">
        <select
          aria-label="晶胞实验小组"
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
        <h2>每个晶胞实际分得多少？</h2>
        <div class="counts">
          <span>位置</span><span>粒子</span><span>已圈</span
          ><span>几胞共享</span>
          <template v-for="(r, i) in tally.rows" :key="r.place">
            <b>{{ r.place }}</b><b>{{ r.species }}</b
            ><b>{{ r.n }}</b>
            <select
              v-model.number="s.divisors[i]"
              :aria-label="`${r.place}共享数`"
            >
              <option v-for="n in choices" :key="n" :value="n">
                {{ n }} 个
              </option>
            </select>
          </template>
        </div>
        <label
          v-for="(name, i) in grid.species"
          :key="name"
          class="line amount"
        >
          {{ name }} 合计
          <input
            v-model.trim="draft[i]"
            :aria-label="`${name}合计`"
            inputmode="decimal"
            maxlength="14"
            placeholder="填写均摊结果"
          />
          个
        </label>
        <textarea
          v-model="reason"
          aria-label="晶胞计算理由"
          rows="2"
          maxlength="300"
          placeholder="写下计算过程。背面的粒子也数过了吗？"
        ></textarea>
        <button :disabled="!ready" class="focus">{{ label }}</button>
      </form>
      <small v-if="temporary">无法暂存，请在离开前导出实验。</small>
      <div
        v-if="!masked && result"
        role="status"
        class="note"
        :class="{ retry: !result.correct }"
      >
        <b>{{ result.correct ? '核对通过' : '再算一次' }} · {{ outcome(s) }}</b>
        <p>{{ result.feedback }}</p>
        <button
          v-if="result.missing.length || result.wrong.length"
          @click="correct"
        >
          {{ result.missing.length ? '补齐漏圈' : '订正共享数' }}
        </button>
      </div>
      <div v-else class="note" role="status">
        <b>{{
          submitted ? '已记录原答，可换组后揭晓' : '同类粒子分开算，再相加'
        }}</b>
        <p>
          按位置圈点，选择每颗由几个晶胞共享。用圈点数除以共享数，分别计算各类粒子的总量。
        </p>
      </div>
    </aside>
  </section>
</template>
<style scoped>
.lattice-bench {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(356px, 30vw, 540px);
  gap: clamp(8px, 1.2vh, 16px) 12px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.lattice-bench :deep(*) {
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
.amount input,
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

.amount input,
select,
.controls input {
  flex: 1;
}

.scene {
  flex: 1 1 0;
  gap: 0.45em;
  min-height: 220px;
}

.scene :deep(.cell) {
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

.species {
  display: flex;
  gap: 0.32em;
  align-items: center;
}

.species::before {
  width: 0.8em;
  height: 0.8em;
  content: '';
  background: rgb(24 156 151);
  border-radius: 50%;
}

.cation::before {
  background: rgb(236 146 47);
}

.counts {
  display: grid;
  grid-template-columns: 1fr 0.95fr 0.8fr 1.22fr;
  gap: 0.29em 0.17em;
  align-items: center;
  text-align: center;
}

.counts span {
  font-size: 0.91em;
  color: var(--muted);
}

.counts select,
.amount input {
  padding: 0.3em;
  text-align: center;
}

.amount {
  font-weight: 600;
}

.amount input {
  min-width: 0;
}

.equation {
  font-size: 0.94em;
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

.wide :deep(.cell) {
  max-height: 37vh;
}

.wide.enlarged :deep(.cell) {
  max-height: 52vh;
}

@media (max-height: 780px) {
  .wide {
    gap: 0.37em;
  }

  .wide :deep(.cell) {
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
  .lattice-bench {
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
  .counts,
  .state,
  .controls {
    font-size: 0.91em;
  }

  header {
    font-size: 0.9em;
  }
}
</style>
