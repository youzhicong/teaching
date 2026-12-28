<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Action, View } from './draw';
import type { Entry, Kind, Order, Setup, Shape } from './model';

import { computed, nextTick, onDeactivated, ref, watch } from 'vue';

import { useIntervalFn } from '@vueuse/core';

import { validNumber } from '../investigate/model';
import { useExperimentRecords } from '../workshop/experiment-records';
import { downloadLesson } from '../workshop/lesson-log';
import { angleView, home } from './draw';
import {
  blank,
  compare,
  evaluate,
  evidence,
  explain,
  fill,
  fresh,
  inspect,
  molecules,
  orders,
  prediction,
  settings,
  setup,
  shapes,
  verdict,
} from './model';
import { report, restore } from './record';
import Rig from './rig.vue';
const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  lesson: Lesson;
}>();
const emit = defineEmits<{ select: [number] }>();
const { entries, selected, append, choose, empty, temporary } =
  useExperimentRecords('ganxue-carbon-v1', restore);
const s = ref<Setup>(fresh('ethene'));
const molecule = computed(() => molecules[s.value.kind]);
const view = ref<View>({ ...home });
const claim = ref<Shape>();
const reason = ref('');
const estimate = ref('');
const submitted = ref<Entry>();
const result = computed(() => submitted.value && evaluate(submitted.value));
const masked = ref(false);
const comparing = ref(false);
const checking = ref(false);
const reference = computed(() => fresh(s.value.kind));
const sample = computed(() => [s.value, reference.value]);

const info = computed(() => inspect(s.value));
const orderValues: Order[] = [1, 2, 3];
const sides = [
  { key: 'left', label: '左碳' },
  { key: 'right', label: '右碳' },
] as const;
const enlarged = ref(false);
const clearing = ref(false);
const pair = computed(() =>
  selected.value.flatMap((i) => (entries.value[i] ? [entries.value[i]] : [])),
);

const summary = computed(() => {
  if (masked.value) {
    return '先对照两组的结构草图、构型和键角判断，再一起揭晓。';
  }
  const [a, b] = pair.value;
  return a && b ? compare(a, b) : '选择两次搭建记录，比较成键数和空间结构。';
});
const { pause, resume, isActive } = useIntervalFn(
  () => {
    view.value = { tilt: view.value.tilt, yaw: view.value.yaw + 0.019 };
  },
  32,
  { immediate: false },
);
onDeactivated(pause);
function move(camera: View) {
  pause();
  view.value = camera;
}
function clearAnswer() {
  claim.value = undefined;
  estimate.value = '';
  reason.value = '';
  submitted.value = undefined;
}
function reset(kind: Kind) {
  checking.value = false;
  s.value = masked.value ? blank(kind) : fresh(kind);
  move(home);
  clearAnswer();
}
function change(patch: Partial<Setup>) {
  const updated = setup({ ...s.value, ...patch });
  if (
    Object.keys(updated).every(
      (k) => updated[k as keyof Setup] === s.value[k as keyof Setup],
    )
  ) {
    return;
  }
  if (
    view.value.measure &&
    (!inspect(updated).balanced || updated.order !== s.value.order)
  ) {
    move(home);
  }
  if (submitted.value) {
    clearAnswer();
  }
  s.value = updated;
}
function bond(order: Order) {
  if (order !== s.value.order) {
    change({ order, twist: order === 1 ? 60 : 0 });
  }
}
function edit(action: Action) {
  if (action === 'bond') {
    bond(orderValues[s.value.order] ?? 1);
    return;
  }
  const k = action.endsWith('Left') ? 'left' : 'right';
  const delta = action.startsWith('add') ? 1 : -1;
  change({ [k]: s.value[k] + delta });
}
function mistake(uneven: boolean) {
  reset('ethene');
  if (uneven) {
    change({ left: 3, right: 1 });
  } else {
    bond(1);
  }
}
function repair() {
  if (checking.value) {
    review();
  }
  change(reference.value);
  move(home);
}
const validEstimate = computed(
  () =>
    validNumber(estimate.value) &&
    Number(estimate.value) >= 0 &&
    Number(estimate.value) <= 180,
);
const ready = computed(
  () => !submitted.value && claim.value !== undefined && validEstimate.value,
);
const buttonText = computed(() => {
  if (submitted.value) {
    return '已记录 · 修改后可再答';
  }
  if (estimate.value && !validEstimate.value) {
    return '请填写 0 到 180 之间的键角';
  }
  return masked.value ? '记录搭建' : '核对并记录';
});
function toggle() {
  masked.value = !masked.value;
  if (masked.value && !comparing.value) {
    reset(s.value.kind);
  }
}
function history() {
  checking.value = false;
  comparing.value = !comparing.value;
  enlarged.value = false;
  clearing.value = false;
  move(home);
}
function review() {
  checking.value = !checking.value;
  move(home);
}
function select(i: number) {
  choose(i);
  clearing.value = false;
}
function next() {
  const i = props.groups.findIndex((g) => g.slot === props.active);
  const g = props.groups[(i + 1) % props.groups.length];
  if (g) {
    emit('select', g.slot);
  }
}
watch(
  () => props.active,
  () => reset(s.value.kind),
);
watch(
  [claim, estimate, reason],
  () => {
    submitted.value = undefined;
  },
  { flush: 'sync' },
);
function submit() {
  if (!ready.value || claim.value === undefined) {
    return;
  }
  const row: Entry = {
    ...setup(s.value),
    slot: props.active,
    group:
      props.groups.find((g) => g.slot === props.active)?.group.trim() || '本组',
    reason: reason.value.trim(),
    shape: claim.value,
    angle: Number(estimate.value),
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
  reset(row.kind);
  s.value = setup(row);
  claim.value = row.shape;
  estimate.value = String(row.angle);
  reason.value = row.reason;
}
function clear() {
  empty();
  reset(s.value.kind);
  history();
}
function save() {
  downloadLesson(
    props.lesson.title + '-碳键实操.html',
    report(props.lesson, entries.value, pair.value),
    'text/html',
  );
}

const tip = computed(() => {
  if (view.value.measure) {
    if (s.value.order === 3) {
      return '以左碳为顶点，H、C、C 三点共线，黄色半圆对应 180°。';
    }
    return '正对 H–C–C 所在的平面，以左碳为顶点。黄弧标出模型键角，部分氢可能重叠。';
  }
  if (view.value.tilt === Math.PI / 2) {
    return '侧面投影可能遮住原子。点「正视」或拖动球棍，检查它们在空间中是否真的共线。';
  }
  if (view.value.yaw === Math.PI / 2 && view.value.tilt === 0) {
    return '沿碳轴看，青色与橙色轮廓区分两端。选单键，拖动扭转角看氢的投影重合或分开。';
  }
  return '拖动球棍旋转视角。点右图碳碳键换键，点 H 或 ＋ 调整接氢数。';
});
</script>
<template>
  <section class="cb-bench">
    <header class="line">
      <b>碳键实操</b>
      <template v-if="!comparing && !checking">
        <button
          v-for="(m, k) in molecules"
          :key="k"
          :aria-pressed="s.kind === k"
          @click="reset(k)"
        >
          {{ m.name }}
        </button>

        <template v-if="!masked">
          <button @click="mistake(false)">乙烯少一键</button>
          <button @click="mistake(true)">氢数放偏</button>
        </template>
      </template>
      <button
        v-if="!masked && !comparing"
        :class="{ push: checking }"
        :aria-pressed="checking"
        @click="review"
      >
        {{ checking ? '返回搭建' : '对照参考' }}
      </button>
      <button
        v-if="!checking"
        class="push"
        :aria-pressed="masked"
        @click="toggle"
      >
        {{ masked ? '揭晓结果' : '暂不揭晓' }}
      </button>
      <button :disabled="!entries.length" @click="history">
        {{ comparing ? '返回实操' : `分组对照 · ${entries.length}` }}
      </button>
      <button :disabled="!entries.length || masked" @click="save">
        导出实验
      </button>
    </header>
    <article
      :class="{ wide: comparing || checking, enlarged: enlarged || checking }"
    >
      <template v-if="checking">
        <div class="duo" data-experiment-snapshot>
          <section v-for="(row, i) in sample" :key="i">
            <div class="line state">
              <strong>{{ i ? '参考结构' : '当前搭建' }}</strong>
              <b class="push">{{ settings(row) }}</b>
            </div>
            <Rig
              :s="row"
              :view="view"
              :masked="masked"
              readonly
              @rotate="move"
            />
            <b class="frame">{{ evidence(row) }}</b>
          </section>
        </div>
      </template>
      <template v-else-if="!comparing">
        <div class="line controls">
          <button
            v-for="n in orderValues"
            :key="n"
            :aria-pressed="s.order === n"
            @click="bond(n)"
          >
            {{ orders[n] }}
          </button>
          <label v-if="s.order === 1" class="line">
            扭转<input
              aria-label="右端扭转角"
              type="range"
              min="0"
              max="180"
              step="5"
              :value="s.twist"
              @input="
                change({
                  twist: Number(($event.target as HTMLInputElement).value),
                })
              "
            /><b>{{ s.twist }}°</b>
          </label>
          <span v-else class="lock">{{
            s.order === 2 ? '双键限制相对转动' : '氢位于键轴上'
          }}</span>
          <button @click="change({ left: 0, right: 0 })">清空氢</button>
          <button v-if="!masked" @click="change(fill(s))">按键配氢</button>
        </div>
        <div class="scene" data-experiment-snapshot>
          <div class="line state">
            <b>目标 {{ molecule.name }} {{ molecule.formula }}</b>
            <span v-if="masked" class="push">先搭建，再判断空间构型</span>
            <strong v-else class="push" :class="{ fault: !info.matches }">{{
              evidence(s)
            }}</strong>
          </div>
          <Rig
            :s="s"
            :view="view"
            :masked="masked"
            @rotate="move"
            @edit="edit"
          />
        </div>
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
          <button v-if="pair.length" @click="enlarged = !enlarged">
            {{ enlarged ? '显示作答' : '放大模型' }}
          </button>
          <button @click="clearing = !clearing">
            {{ clearing ? '取消' : '清空碳键记录' }}
          </button>
          <button v-if="clearing" @click="clear">确认清空</button>
        </div>
        <div v-if="pair.length" class="duo" data-experiment-snapshot>
          <section v-for="(row, i) in pair" :key="i">
            <div class="line state">
              <b>{{ row.group }}</b><span class="push">{{
                settings(row)
              }}</span>
            </div>
            <Rig
              :s="row"
              :view="view"
              :masked="masked"
              readonly
              @rotate="move"
            />
            <b class="frame" v-if="masked">{{ prediction(row) }}</b>

            <b class="frame" v-else :class="{ fault: !inspect(row).matches }">{{
              evidence(row)
            }}</b>
          </section>
        </div>
      </template>
      <div v-if="!comparing || pair.length" class="line timeline">
        <button @click="move(home)">斜视</button>
        <button @click="move({ yaw: 0, tilt: 0 })">正视</button>
        <button @click="move({ yaw: 0, tilt: Math.PI / 2 })">侧看</button>
        <button @click="move({ yaw: Math.PI / 2, tilt: 0 })">沿碳轴看</button>
        <button
          v-if="!checking && !comparing && !masked"
          :disabled="!info.balanced"
          :aria-pressed="!!view.measure"
          @click="move(angleView(s))"
        >
          量键角
        </button>
        <button class="focus" @click="isActive ? pause() : resume()">
          {{ isActive ? '暂停' : '慢转模型' }}
        </button>
        <span v-if="checking || comparing" class="push">两图同步旋转</span>
        <span v-else class="push">球棍大小为示意</span>
      </div>
      <div v-if="checking" class="note">
        <b>{{ explain(s) }}</b>
        <div class="line">
          <span>按目标分子的常见构型核对。只改变观察方向，键角不变。</span>
          <button v-if="!info.matches" class="push" @click="repair">
            按目标纠正
          </button>
        </div>
      </div>
      <p v-else-if="!comparing" class="tip">{{ tip }}</p>
      <template v-else>
        <p class="tip">{{ summary }}</p>
        <div v-if="!enlarged" class="duo replies">
          <section v-for="(row, i) in pair" :key="i">
            <div class="line">
              <b>原答 · {{ prediction(row) }}</b
              ><button class="push" @click="replay(row)">恢复条件</button>
            </div>
            <p v-if="row.reason">理由 · {{ row.reason }}</p>
            <div
              v-if="!masked"
              class="note"
              :class="{ retry: !evaluate(row).correct }"
            >
              <p>{{ verdict(row) }} · {{ evaluate(row).feedback }}</p>
            </div>
          </section>
        </div>
      </template>
    </article>
    <aside v-if="!comparing && !checking">
      <div class="line">
        <select
          aria-label="碳键实验小组"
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

      <div class="bonds">
        <div v-for="side in sides" :key="side.key" class="line choices">
          <b>{{ side.label }}</b>
          <button
            v-for="n in [0, 1, 2, 3]"
            :key="n"
            :aria-label="`${side.label}接 ${n} 个氢`"
            :aria-pressed="s[side.key] === n"
            @click="change({ [side.key]: n })"
          >
            {{ n }} H
          </button>
        </div>
      </div>
      <form @submit.prevent="submit">
        <h2>{{ molecule.name }}的全部原子怎样排列？</h2>
        <div class="line choices">
          <button
            v-for="(label, k) in shapes"
            type="button"
            :key="k"
            :aria-pressed="claim === k"
            @click="claim = k"
          >
            {{ label }}
          </button>
        </div>
        <label class="line aim"
          >H–C–C 键角
          <input
            v-model.trim="estimate"
            maxlength="12"
            inputmode="decimal"
            aria-label="预测 H–C–C 键角"
            placeholder="允许误差 ±1°"
          />°
        </label>
        <textarea
          v-model="reason"
          aria-label="碳键判断理由"
          maxlength="300"
          rows="2"
          placeholder="写下判断依据。换个方向看，哪些原子会重叠？"
        ></textarea>
        <button :disabled="!ready" class="focus">{{ buttonText }}</button>
      </form>
      <small v-if="temporary">无法暂存，请在离开前导出实验。</small>
      <div v-if="masked" class="note" role="status">
        <b>{{ submitted ? '搭建已保存，可交给下一组' : '先搭出目标分子' }}</b>
        <p>逐个检查碳的成键数。两组都记录后，打开分组对照一起揭晓。</p>
      </div>
      <div
        v-else-if="submitted && result"
        class="note"
        :class="{ retry: !result.correct }"
        role="status"
      >
        <b>{{ verdict(submitted) }}</b>
        <p>{{ result.feedback }}</p>
        <button v-if="!result.matches" @click="review">对照后纠正</button>
        <button v-else-if="!result.correct" @click="move({ yaw: 0, tilt: 0 })">
          转回正视再判断
        </button>
      </div>
      <div v-else class="note" :class="{ retry: !info.matches }" role="status">
        <b>{{ info.matches ? '观察构型' : '检查结构草图' }}</b>
        <p>{{ explain(s) }}</p>
        <button v-if="!info.matches" @click="repair">按目标纠正</button>
      </div>
    </aside>
  </section>
</template>
<style scoped>
.cb-bench {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(356px, 30vw, 540px);
  gap: clamp(8px, 1.2vh, 16px) 12px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.cb-bench :deep(*) {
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
.aim input,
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
.aim input,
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

.scene :deep(.cb-rig) {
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

.timeline input,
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

.controls label {
  min-width: 0;
  margin-right: 1em;
}

.aim input {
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

.wide .duo :deep(.cb-rig) {
  max-height: 37vh;
}

.wide.enlarged .duo :deep(.cb-rig) {
  max-height: 52vh;
}

@media (max-height: 780px) {
  .wide {
    gap: 0.37em;
  }

  .wide .duo :deep(.cb-rig) {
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
  .cb-bench {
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
  .state,
  .controls {
    font-size: 0.91em;
  }

  header {
    font-size: 0.9em;
  }
}

.controls .lock {
  flex: 1;
  color: var(--muted);
  text-align: center;
}

.controls b {
  min-width: 3em;
  font-variant-numeric: tabular-nums;
  text-align: end;
}

.choices button {
  flex: 1;
  padding-inline: 0.15em;
}

.bonds {
  display: grid;
  gap: 0.34em;
}

.bonds b {
  width: 2.65em;
}

@media (max-height: 780px) {
  .bonds button {
    padding-block: 0.22em;
  }

  aside,
  form {
    gap: 0.36em;
  }

  aside h2 {
    font-size: 1.02em;
  }
}

@media (min-height: 781px) {
  .bonds button {
    padding-block: 0.31em;
  }

  aside,
  form {
    gap: 0.46em;
  }

  .note {
    padding: 0.55em 0.72em;
    font-size: 0.95em;
  }
}

@media (max-height: 780px) {
  .wide .duo :deep(.cb-rig) {
    max-height: 31vh;
  }
}

.fault,
.state strong.fault {
  color: rgb(161 71 26);
}

.timeline span {
  font-size: 0.92em;
  color: var(--muted);
}

@media (max-width: 1180px) {
  .timeline span {
    display: none;
  }

  .state strong,
  .controls .lock {
    font-size: 1em;
  }
}
</style>
