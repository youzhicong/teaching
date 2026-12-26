<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { View } from './draw';
import type { Direction, Entry, Kind, Setup } from './model';

import { computed, nextTick, onDeactivated, ref, watch } from 'vue';

import { useIntervalFn } from '@vueuse/core';

import { validNumber } from '../investigate/model';
import { useExperimentRecords } from '../workshop/experiment-records';
import { downloadLesson } from '../workshop/lesson-log';
import { home } from './draw';
import {
  chain,
  compare,
  cycle,
  distorted,
  evaluate,
  evidence,
  explanation,
  fresh,
  label,
  maximum,
  molecules,
  prediction,
  settings,
  setup,
  verdict,
  word,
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
  useExperimentRecords('ganxue-dipole-v1', restore);
const s = ref<Setup>(fresh('water'));
const molecule = computed(() => molecules[s.value.kind]);
const view = ref<View>({ ...home });
const claim = ref<boolean>();
const reason = ref('');
const estimate = ref('');
const submitted = ref<Entry>();
const result = computed(() => submitted.value && evaluate(submitted.value));
const masked = ref(false);
const comparing = ref(false);
const checking = ref(false);
const reference = computed(() => fresh(s.value.kind));
const sample = computed(() => [s.value, reference.value]);
const tilted = { yaw: 0.21, tilt: 1.03 };
const enlarged = ref(false);
const clearing = ref(false);
const pair = computed(() =>
  selected.value.flatMap((i) => (entries.value[i] ? [entries.value[i]] : [])),
);
const slant = computed(() => {
  const rows = comparing.value ? pair.value : [s.value];
  return rows.some((r) => r.kind === 'ammonia') ? tilted : home;
});
const summary = computed(() => {
  if (masked.value) {
    return '先比较两组画法和判断，再揭晓合成结果。';
  }
  const [a, b] = pair.value;
  return a && b ? compare(a, b) : '选择两次记录进行对照。';
});
const fraction = ref(1);
const progress = computed(() => (masked.value ? null : fraction.value));
const { pause, resume, isActive } = useIntervalFn(
  () => {
    fraction.value = Math.min(1, fraction.value + 0.0125);
    if (fraction.value >= 1) {
      pause();
    }
  },
  30,
  { immediate: false },
);
onDeactivated(pause);
function seek(n: number) {
  pause();
  fraction.value = n;
}
function play() {
  if (isActive.value) {
    pause();
    return;
  }
  if (fraction.value >= 1) {
    fraction.value = 0;
  }
  resume();
}
function move(camera: View) {
  view.value = camera;
}
function reset(kind: Kind) {
  seek(1);
  checking.value = false;
  s.value = fresh(kind, masked.value);
  move(slant.value);
  claim.value = undefined;
  reason.value = '';
  estimate.value = '';
  submitted.value = undefined;
}
function change(patch: Partial<Setup>) {
  seek(1);
  if (submitted.value) {
    estimate.value = '';
    reason.value = '';
    claim.value = undefined;
  }
  submitted.value = undefined;
  s.value = setup({ ...s.value, ...patch });
}
function flip(i: number) {
  change(cycle(s.value, i));
}
function reverse() {
  const directions = s.value.directions.map((v): Direction => {
    if (!v) {
      return 0;
    }
    return v === 1 ? -1 : 1;
  });
  change({ directions });
}
function direction(i: number, d: Direction) {
  if (s.value.directions[i] === d) {
    return;
  }
  const next = setup(s.value);
  next.directions[i] = d;
  change(next);
}
const angleCaption = computed(() => {
  if (s.value.kind === 'water') {
    return '拉成直线';
  }
  return s.value.kind === 'co2' ? '折至 120°' : '压成平面';
});
const ideal = computed(() => s.value.angle === molecule.value.angle);
const validEstimate = computed(
  () =>
    !estimate.value ||
    (validNumber(estimate.value) &&
      Number(estimate.value) >= 0 &&
      Number(estimate.value) <= molecule.value.count),
);
const ready = computed(
  () => !submitted.value && claim.value !== undefined && validEstimate.value,
);
const buttonText = computed(() => {
  if (submitted.value) {
    return '已记录 · 修改后可再答';
  }
  if (!validEstimate.value) {
    return '合量应在 0 至 ' + molecule.value.count + ' 之间';
  }
  return masked.value ? '记录判断' : '核对并记录';
});
function toggle() {
  seek(1);
  masked.value = !masked.value;
  if (masked.value && !comparing.value) {
    const angle = s.value.angle;
    reset(s.value.kind);
    s.value.angle = angle;
  }
}
function history() {
  seek(1);
  checking.value = false;
  comparing.value = !comparing.value;
  enlarged.value = false;
  clearing.value = false;
  move(slant.value);
}
function review() {
  seek(1);
  checking.value = !checking.value;
  move(slant.value);
}
function select(i: number) {
  choose(i);
  seek(1);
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
    polar: claim.value,
    estimate: estimate.value ? Number(estimate.value) : null,
  };
  submitted.value = row;
  seek(1);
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
  claim.value = row.polar;
  estimate.value = String(row.estimate ?? '');
  reason.value = row.reason;
}
function clear() {
  empty();
  reset(s.value.kind);
  history();
}
function save() {
  downloadLesson(
    props.lesson.title + '-极性实操.html',
    report(props.lesson, entries.value, pair.value),
    'text/html',
  );
}
</script>
<template>
  <section class="dp-bench">
    <header class="line">
      <b>极性实操</b>
      <template v-if="!comparing && !checking">
        <button
          v-for="(m, k) in molecules"
          :key="k"
          :aria-pressed="s.kind === k"
          @click="reset(k)"
        >
          {{ m.name }}
        </button>
        <button @click="change({ directions: fresh(s.kind, true).directions })">
          清空箭头
        </button>
        <button :disabled="!s.directions.some(Boolean)" @click="reverse">
          全部反向
        </button>
      </template>
      <button
        v-if="!masked && !comparing"
        :class="{ push: checking }"
        :aria-pressed="checking"
        @click="review"
      >
        {{ checking ? '返回调节' : '对照常见模型' }}
      </button>
      <button
        v-if="!checking"
        class="push"
        :aria-pressed="masked"
        @click="toggle"
      >
        {{ masked ? '揭晓合量' : '暂不揭晓' }}
      </button>
      <button :disabled="!entries.length" @click="history">
        {{ comparing ? '返回实操' : `分组对照 · ${entries.length}` }}
      </button>
      <button :disabled="!entries.length" @click="save">导出实验</button>
    </header>
    <article
      :class="{ wide: comparing || checking, enlarged: enlarged || checking }"
    >
      <template v-if="checking">
        <div class="duo" data-experiment-snapshot>
          <section v-for="(row, i) in sample" :key="i">
            <div class="line state">
              <strong>{{ i ? '常见模型' : '当前模型' }}</strong>
              <b class="push">{{ settings(row) }}</b>
            </div>
            <Rig
              :s="row"
              :view="view"
              :progress="progress"
              readonly
              @rotate="move"
            />
            <b class="frame">{{ evidence(row) }}</b>
          </section>
        </div>
      </template>
      <template v-else-if="!comparing">
        <div class="line controls">
          <label class="line"
            >键角<input
              type="range"
              aria-label="分子键角"
              min="90"
              :max="maximum(s.kind)"
              step="0.5"
              :value="s.angle"
              @input="
                change({
                  angle: Number(($event.target as HTMLInputElement).value),
                })
              "
            /><b>{{ s.angle }}°</b></label
          >
          <button @click="change({ angle: distorted(s.kind) })">
            {{ angleCaption }}
          </button>
          <button v-if="!masked" @click="change({ angle: molecule.angle })">
            恢复键角
          </button>
        </div>
        <div class="scene" data-experiment-snapshot>
          <div class="line state">
            <b>{{ settings(s) }}</b>
            <span v-if="!masked && fraction < 1" class="push"
              >观察最后一根箭头落在哪里</span
            >
            <strong v-else-if="!masked" class="push"
              >{{ ideal ? '常见构型' : '假设构型' }} · {{ evidence(s) }}</strong
            >
            <span v-else class="push">请逐根标出电子云偏向</span>
          </div>
          <Rig
            :s="s"
            :view="view"
            :progress="progress"
            @rotate="move"
            @flip="flip"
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
            {{ clearing ? '取消' : '清空极性记录' }}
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
              :progress="progress"
              readonly
              @rotate="move"
            />
            <b class="frame" v-if="masked">{{ prediction(row) }}</b>
            <b class="frame" v-else
              >{{ evaluate(row).angleOK ? '常见构型' : '假设构型' }} ·
              {{ evidence(row) }}</b
            >
          </section>
        </div>
      </template>
      <div v-if="!comparing || pair.length" class="line timeline">
        <button @click="move(slant)">斜视</button>
        <button @click="move({ yaw: 0, tilt: 0 })">正视</button>
        <button @click="move({ yaw: 0, tilt: Math.PI / 2 })">俯视</button>
        <template v-if="!masked">
          <button class="focus" @click="play">
            {{ isActive ? '暂停' : '逐根合成' }}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            :value="fraction"
            aria-label="箭头合成进度"
            @input="seek(Number(($event.target as HTMLInputElement).value))"
          />
          <button @click="seek(1)">看合量</button>
        </template>
      </div>
      <div class="note" v-if="checking">
        <b>常见构型 · {{ word(chain(reference).polar) }}分子</b>
        <p>{{ explanation[s.kind] }} 拖动任一模型，两图同步旋转。</p>
      </div>
      <p class="tip" v-else-if="!comparing">
        <template v-if="!masked && view.tilt === Math.PI / 2"
          >从上方看，竖直分量会被投影隐藏。再点「斜视」，对照空间合量。</template
        >
        <template v-else
          >拖动模型旋转，点编号切换箭头。每根箭头长度取
          1，投影会随视角改变。</template
        >
      </p>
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
          aria-label="极性实验小组"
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
        <h2>共用电子对偏向哪一端？</h2>
        <div class="bonds">
          <div class="line choices" v-for="(dir, i) in s.directions" :key="i">
            <b>键 {{ i + 1 }}</b>
            <button
              type="button"
              v-for="value in [-1, 1, 0] as const"
              :key="value"
              :aria-pressed="dir === value"
              :aria-label="`键 ${i + 1} ${label(s.kind, value)}`"
              @click="direction(i, value)"
            >
              {{ label(s.kind, value) }}
            </button>
          </div>
        </div>
        <h2>常见构型下，{{ molecule.formula }} 有极性吗？</h2>
        <div class="line choices">
          <button
            type="button"
            v-for="v in [true, false]"
            :key="String(v)"
            :aria-pressed="claim === v"
            @click="claim = v"
          >
            {{ word(v) }}
          </button>
        </div>
        <label class="line aim"
          >合量估计<input
            v-model.trim="estimate"
            maxlength="12"
            inputmode="decimal"
            aria-label="合量估计"
            placeholder="选填，允许偏差 0.05"
        /></label>
        <textarea
          v-model="reason"
          aria-label="分子极性判断理由"
          maxlength="300"
          rows="2"
          placeholder="写下判断依据。图上的箭头闭合，空间里也会抵消吗？"
        ></textarea>
        <button :disabled="!ready" class="focus">{{ buttonText }}</button>
      </form>
      <small v-if="temporary">无法暂存，请在离开前导出实验。</small>
      <div
        v-if="submitted && result && !masked"
        class="note"
        :class="{ retry: !result.correct }"
        role="status"
      >
        <b
          >{{ verdict(submitted) }} · {{ word(result.target.polar) }} ·
          {{ result.target.magnitude.toFixed(2) }}</b
        >
        <p>{{ result.feedback }}</p>
        <button
          v-if="!result.angleOK"
          @click="change({ angle: molecule.angle })"
        >
          只修正键角再试
        </button>
        <button
          v-else-if="!result.arrowsOK"
          @click="change({ directions: fresh(s.kind).directions })"
        >
          只修正偏向再试
        </button>
      </div>
      <div v-else role="status" class="note">
        <b>{{ submitted ? '已记录，可换组后揭晓' : '模型说明' }}</b>
        <p>
          箭头指向电子云偏向的一端。单位长度用于判断抵消，不能比较不同分子的实际偶极矩。
        </p>
      </div>
    </aside>
  </section>
</template>
<style scoped>
.dp-bench {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(356px, 30vw, 540px);
  gap: clamp(8px, 1.2vh, 16px) 12px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.dp-bench :deep(*) {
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

.scene :deep(.dp-rig) {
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

.wide .duo :deep(.dp-rig) {
  max-height: 37vh;
}

.wide.enlarged .duo :deep(.dp-rig) {
  max-height: 52vh;
}

@media (max-height: 780px) {
  .wide {
    gap: 0.37em;
  }

  .wide .duo :deep(.dp-rig) {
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
  .dp-bench {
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

.controls b {
  min-width: 5em;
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
  .wide .duo :deep(.dp-rig) {
    max-height: 31vh;
  }
}
</style>
