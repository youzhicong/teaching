<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Aim, Edge, Entry, Setup } from './model';

import { computed, nextTick, onDeactivated, ref, watch } from 'vue';

import { useIntervalFn } from '@vueuse/core';

import { validNumber } from '../investigate/model';
import { useExperimentRecords } from '../workshop/experiment-records';
import { downloadLesson } from '../workshop/lesson-log';
import {
  compare,
  correction,
  detectors,
  evaluate,
  evidence,
  flight,
  halfWidth,
  horizontal,
  inRange,
  prediction,
  presets,
  sample,
  settings,
  setup,
  tolerance,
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
  useExperimentRecords('ganxue-orbit-v1', restore);
const s = ref<Setup>(setup(presets.标准));

const edge = ref<Edge>('base');
const coordinate = ref('');
const radius = ref('');
const straight = ref(false);
const measure = ref(false);
const arrows = ref(false);
const stacked = ref(false);
const reason = ref('');
const submitted = ref<Entry>();
const result = computed(() => submitted.value && evaluate(submitted.value));
const masked = ref(false);
const comparing = ref(false);
const enlarged = ref(false);
const clearing = ref(false);
const guide = ref(false);
const pair = computed(() =>
  selected.value.flatMap((i) => (entries.value[i] ? [entries.value[i]] : [])),
);
const frames = computed(() => (comparing.value ? pair.value : [s.value]));
const horizon = computed(() =>
  Math.max(0, ...frames.value.map((a) => flight(a).duration)),
);
const elapsed = ref<null | number>(null);
const clock = computed(() =>
  Math.min(horizon.value, elapsed.value ?? horizon.value),
);
const cursor = computed(() => (masked.value ? null : clock.value));
const ruler = computed(() => {
  const f = flight(s.value);
  if (f.radius === null) {
    return '';
  }
  const { chord } = sample(s.value, clock.value);
  const label = f.radius > halfWidth ? '圆心在探测区外' : '黄虚线为半径';
  return (
    label +
    ' · 蓝色弦长 ' +
    chord.toFixed(2) +
    ' cm · 弦长的一半 ' +
    (chord / 2).toFixed(2) +
    ' cm · 半径 ' +
    f.radius.toFixed(2) +
    ' cm'
  );
});
const summary = computed(() => {
  if (masked.value) {
    return '两组先解释预测依据，再揭晓轨迹。';
  }
  const [a, b] = pair.value;
  return a && b ? compare(a, b) : '选择两次预测，比较同一时刻的质子位置。';
});
const { pause, resume, isActive } = useIntervalFn(
  () => {
    const next = clock.value + 0.06;
    if (next >= horizon.value) {
      seek(null);
    } else {
      elapsed.value = next;
    }
  },
  32,
  { immediate: false },
);
onDeactivated(pause);
function seek(n: null | number) {
  pause();
  elapsed.value = n;
}
function play() {
  if (isActive.value) {
    pause();
    return;
  }
  if (masked.value || !horizon.value) {
    return;
  }
  if (clock.value >= horizon.value) {
    elapsed.value = 0;
  }
  resume();
}
function caption(a: Setup) {
  if (masked.value) {
    return '等待揭晓';
  }
  const p = sample(a, clock.value);
  if (p.done) {
    return evidence(a);
  }

  return 'x = ' + p.x.toFixed(2) + ' cm · y = ' + p.y.toFixed(2) + ' cm';
}
const canStack = computed(
  () =>
    !masked.value &&
    pair.value.length === 2 &&
    pair.value[0]?.height === pair.value[1]?.height,
);
const stack = computed(() => stacked.value && canStack.value);
const marked = computed<Aim | null>(() => {
  const m = { edge: edge.value, at: Number(coordinate.value) };
  return validNumber(coordinate.value) && inRange(s.value, m) ? m : null;
});
function target(m: Aim) {
  edge.value = m.edge;
  coordinate.value = String(m.at);
}
function reset() {
  seek(null);
  edge.value = 'base';
  coordinate.value = '';
  radius.value = '';
  straight.value = false;
  reason.value = '';
  submitted.value = undefined;
  guide.value = false;
  measure.value = false;
  arrows.value = false;
}
function change(patch: Partial<Setup>) {
  reset();
  s.value = setup({ ...s.value, ...patch });
}
function vectors() {
  arrows.value = !arrows.value;
  if (arrows.value && clock.value >= horizon.value) {
    seek(horizon.value * 0.4);
  }
}
const range = computed(() =>
  horizontal(edge.value) ? '−24 到 +24' : '0 到 ' + s.value.height,
);
const validRadius = computed(
  () =>
    straight.value || (validNumber(radius.value) && Number(radius.value) > 0),
);
const ready = computed(
  () => !submitted.value && !!marked.value && validRadius.value,
);
const label = computed(() => {
  if (submitted.value) {
    return '已记录 · 修改后可再答';
  }
  if (coordinate.value && !marked.value) {
    return '坐标应在 ' + range.value + ' cm 内';
  }
  if (radius.value && !validRadius.value) {
    return '半径应为正数';
  }
  return masked.value ? '记录预测' : '核对并记录';
});
function toggle() {
  stacked.value = false;
  seek(null);
  masked.value = !masked.value;
  guide.value = false;
}
function history() {
  stacked.value = false;
  seek(null);
  comparing.value = !comparing.value;
  enlarged.value = false;
  clearing.value = false;
}
function select(i: number) {
  choose(i);
  stacked.value = false;
  seek(null);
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
  history();
  change(row);
  target(row);
  straight.value = row.radius === null;
  radius.value = String(row.radius ?? '');
  reason.value = row.reason;
}
function next() {
  const i = props.groups.findIndex((g) => g.slot === props.active);
  const g = props.groups[(i + 1) % props.groups.length];
  if (g) {
    emit('select', g.slot);
  }
}
watch(() => props.active, reset);

watch(
  [coordinate, edge, radius, straight, reason],
  () => {
    submitted.value = undefined;
  },
  { flush: 'sync' },
);
function submit() {
  if (!ready.value || !marked.value) {
    return;
  }
  const row: Entry = {
    ...setup(s.value),
    slot: props.active,
    group:
      props.groups.find((g) => g.slot === props.active)?.group.trim() || '本组',
    reason: reason.value.trim(),
    ...marked.value,
    radius: straight.value ? null : Number(radius.value),
  };
  submitted.value = row;
  seek(null);
  append(row);
}
function clear() {
  empty();
  reset();
  history();
}
function save() {
  downloadLesson(
    props.lesson.title + '-磁轨实操.html',
    report(props.lesson, entries.value, pair.value),
    'text/html',
  );
}
</script>
<template>
  <section class="orbit-bench">
    <header class="line">
      <b>磁轨实操</b>
      <template v-if="!comparing">
        <button v-for="(p, name) in presets" :key="name" @click="change(p)">
          {{ name }}
        </button>

        <button
          :disabled="!s.powered"
          :aria-pressed="s.outward"
          @click="change({ outward: !s.outward })"
        >
          磁场反向
        </button>
        <button
          :aria-pressed="!s.powered"
          @click="change({ powered: !s.powered })"
        >
          {{ s.powered ? '关闭磁场' : '开启磁场' }}
        </button>
      </template>
      <button class="push" :aria-pressed="masked" @click="toggle">
        {{ masked ? '揭晓轨迹' : '暂不揭晓' }}
      </button>
      <button :disabled="!entries.length" @click="history">
        {{ comparing ? '返回实操' : `分组对照 · ${entries.length}` }}
      </button>
      <button :disabled="!entries.length" @click="save">导出实验</button>
    </header>
    <article :class="{ wide: comparing, enlarged }">
      <template v-if="!comparing">
        <div class="line controls">
          <label class="line"
            >初速<input
              type="range"
              aria-label="入射速率"
              min="1"
              max="8"
              step="0.5"
              :value="s.speed"
              @input="
                change({
                  speed: Number(($event.target as HTMLInputElement).value),
                })
              "
            /><b>{{ s.speed }} 万 m/s</b></label
          >
          <label class="line"
            >磁场<input
              type="range"
              aria-label="磁感应强度"
              min="2"
              max="10"
              step="0.5"
              :disabled="!s.powered"
              :value="s.field"
              @input="
                change({
                  field: Number(($event.target as HTMLInputElement).value),
                })
              "
            /><b>{{ s.powered ? s.field : 0 }} mT</b></label
          >
        </div>
        <div class="scene" data-experiment-snapshot>
          <div class="line state">
            <b>{{ settings(s) }}</b>
            <strong v-if="!masked" class="push">{{ caption(s) }}</strong>
            <strong v-else class="push">先标出第一次撞击的位置</strong>
          </div>
          <Rig
            :s="s"
            :aim="marked"
            :time="cursor"
            :measure="measure && !masked"
            :arrows="arrows && !masked"
            @height="change({ height: $event })"
            @aim="target"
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
          <button v-if="pair.length && !stack" @click="enlarged = !enlarged">
            {{ enlarged ? '显示作答' : '放大轨迹' }}
          </button>
          <button
            v-if="canStack"
            :aria-pressed="stack"
            @click="stacked = !stacked"
          >
            {{ stack ? '并排查看' : '叠加轨迹' }}
          </button>
          <button @click="clearing = !clearing">
            {{ clearing ? '取消' : '清空磁轨记录' }}
          </button>
          <button v-if="clearing" @click="clear">确认清空</button>
        </div>

        <div
          v-if="stack && pair[0] && pair[1]"
          class="scene overlay"
          data-experiment-snapshot
        >
          <div class="line state">
            <b>绿线 · {{ pair[0].group }} · {{ settings(pair[0]) }}</b
            ><b class="push"
              >紫线 · {{ pair[1].group }} · {{ settings(pair[1]) }}</b
            >
          </div>
          <Rig
            :s="pair[0]"
            :overlay="pair[1]"
            :time="cursor"
            :aim="null"
            :measure="false"
            :arrows="false"
            readonly
          />
        </div>
        <div v-else-if="pair.length" class="duo" data-experiment-snapshot>
          <section v-for="(row, i) in pair" :key="i">
            <div class="line state">
              <b>{{ row.group }}</b><span class="push">{{
                settings(row)
              }}</span>
            </div>
            <Rig
              :s="row"
              :aim="row"
              :measure="false"
              :arrows="false"
              :time="cursor"
              readonly
            />
            <b class="frame">{{ masked ? prediction(row) : caption(row) }}</b>
          </section>
        </div>
      </template>
      <div v-if="!masked && frames.length" class="line timeline">
        <button class="focus" @click="play">
          {{ isActive ? '暂停' : '慢放发射' }}
        </button>
        <button @click="seek(0)">入口</button>
        <input
          type="range"
          min="0"
          :max="horizon"
          step="any"
          :value="clock"
          aria-label="飞行时间"
          @input="seek(Number(($event.target as HTMLInputElement).value))"
        />
        <b>{{ clock.toFixed(2) }} μs</b>

        <button v-if="!comparing" :aria-pressed="arrows" @click="vectors">
          速度与力
        </button>
        <button
          v-if="!comparing"
          :disabled="!s.powered"
          :aria-pressed="measure"
          @click="measure = !measure"
        >
          画半径
        </button>
        <button @click="seek(null)">看终点</button>
      </div>
      <p class="tip" v-if="!comparing">
        <template v-if="measure && !masked">{{ ruler }}</template>
        <template v-else
          >上下拖动上沿改变板高，点按或拖动四边标出撞点。质子碰到探测板即停止。</template
        >
      </p>
      <template v-else>
        <p class="tip">{{ summary }}</p>
        <div v-if="!enlarged && !stack" class="duo replies">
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
              <p>
                {{ verdict(row) }} · 用时
                {{ flight(row).duration.toFixed(2) }} μs。{{
                  evaluate(row).feedback
                }}
              </p>
            </div>
          </section>
        </div>
      </template>
    </article>
    <aside v-if="!comparing">
      <div class="line">
        <select
          aria-label="磁轨实验小组"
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
        <h2>质子最先碰到哪块探测板？</h2>
        <div class="choices">
          <button
            type="button"
            v-for="(text, key) in detectors"
            :key="key"
            :aria-pressed="edge === key"
            @click="edge = key"
          >
            {{ text }}
          </button>
        </div>
        <label class="line aim">
          撞点 {{ horizontal(edge) ? 'x' : 'y' }}
          <input
            v-model.trim="coordinate"
            maxlength="16"
            inputmode="decimal"
            aria-label="预测撞点坐标"
            :placeholder="range"
          />
          cm
        </label>
        <div class="line aim">
          半径 r
          <input
            v-model.trim="radius"
            :disabled="straight"
            maxlength="16"
            inputmode="decimal"
            aria-label="预测半径"
            placeholder="填数值"
          />
          cm
          <button
            type="button"
            :aria-pressed="straight"
            @click="straight = !straight"
          >
            直线运动
          </button>
        </div>
        <p>
          入口为原点，向右、向上为正。撞点允许偏差
          {{ tolerance }} cm，半径允许偏差 0.05 cm。
        </p>
        <textarea
          v-model="reason"
          aria-label="质子预测理由"
          maxlength="300"
          rows="2"
          placeholder="入口到撞点的距离一定等于直径吗？写下理由。"
        ></textarea>
        <button :disabled="!ready" class="focus">{{ label }}</button>
      </form>
      <small v-if="temporary">无法暂存，请在离开前导出实验。</small>
      <div
        v-if="result && submitted && !masked"
        class="note"
        :class="{ retry: !result.correct }"
        role="status"
      >
        <b
          >{{ verdict(submitted) }} · 撞点偏差
          {{ result.error.toFixed(2) }} cm</b
        >
        <p>{{ result.feedback }}</p>
        <button
          v-if="result.result.hit.edge !== 'base'"
          @click="change(correction(s))"
        >
          调到 {{ correction(s).field }} mT 复测半圆
        </button>
        <button
          v-else
          @click="
            seek(horizon / 2);
            measure = true;
          "
        >
          停在半圆最高点
        </button>
      </div>
      <div v-else role="status" class="note">
        <b>{{ submitted ? '预测已保存，可换组后揭晓' : '观察提示' }}</b>
        <p>橙环是预测，绿线是轨迹。只改变初速，比较两组走完半圆的用时。</p>
        <button @click="guide = !guide">
          {{ guide ? '收起公式' : '查看计算提示' }}
        </button>
        <small v-if="guide"
          >垂直入射时 r = mv/(qB)，质子 m/q ≈ 1.044 × 10⁻⁸
          kg/C。忽略重力和边缘场。</small
        >
      </div>
    </aside>
  </section>
</template>
<style scoped>
.orbit-bench {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(356px, 30vw, 540px);
  gap: clamp(8px, 1.2vh, 16px) 12px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.orbit-bench :deep(*) {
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

.scene :deep(.orbit-rig) {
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

.choices {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.4em;
}

.choices button {
  padding-inline: 0.18em;
}

.controls label {
  min-width: 0;
  margin-right: 1em;
}

.timeline b {
  min-width: 4.5em;
  font-variant-numeric: tabular-nums;
  text-align: center;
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

.wide .duo :deep(.orbit-rig) {
  max-height: 37vh;
}

.wide.enlarged .duo :deep(.orbit-rig) {
  max-height: 52vh;
}

@media (max-height: 780px) {
  .wide {
    gap: 0.37em;
  }

  .wide .duo :deep(.orbit-rig) {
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
  .orbit-bench {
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
</style>
