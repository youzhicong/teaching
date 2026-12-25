<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Entry, Marks, Setup } from './model';

import { computed, nextTick, onDeactivated, ref, watch } from 'vue';

import { useIntervalFn } from '@vueuse/core';

import { validNumber } from '../investigate/model';
import { useExperimentRecords } from '../workshop/experiment-records';
import { downloadLesson } from '../workshop/lesson-log';
import {
  aligned,
  compare,
  evaluate,
  evidence,
  prediction,
  presets,
  range,
  rise,
  settings,
  setup,
  tick,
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
  useExperimentRecords('ganxue-capillary-v1', restore);
const s = ref<Setup>(setup(presets.细管));
const m = ref<Marks>({ outer: 40, inner: 80 });
const estimate = ref('');
const answer = ref('');
const reason = ref('');
const covered = ref(false);
const blind = ref(false);
const locked = ref(false);
const comparing = ref(false);
const enlarged = ref(false);
const clearing = ref(false);
const guide = ref(false);
const lens = ref(false);
const submitted = ref<Entry>();
const result = computed(() => submitted.value && evaluate(submitted.value));
const pair = computed(() =>
  selected.value.flatMap((i) => (entries.value[i] ? [entries.value[i]] : [])),
);
const summary = computed(() => {
  const [a, b] = pair.value;
  return a && b ? compare(a, b) : '选择两次记录，比较管内外的高度差。';
});
const fraction = ref(1);
const { pause, resume, isActive } = useIntervalFn(
  () => {
    fraction.value = Math.min(1, fraction.value + 0.015);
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
  if (fraction.value === 1) {
    fraction.value = 0;
  }
  resume();
}
function reset() {
  seek(1);
  locked.value = false;
  estimate.value = '';
  answer.value = '';
  reason.value = '';
  m.value = { outer: 40, inner: 80 };
  covered.value = blind.value;
  submitted.value = undefined;
  guide.value = false;
}
watch(() => props.active, reset);
function change(patch: Partial<Setup>) {
  reset();
  s.value = setup({ ...s.value, ...patch });
}
function invalid() {
  submitted.value = undefined;
}
watch([estimate, answer, reason, m], invalid, { flush: 'sync' });
function mark(k: keyof Marks, value: number) {
  if (m.value[k] !== value) {
    m.value = { ...m.value, [k]: tick(value) };
  }
}
function correction(offset: number) {
  seek(1);
  m.value = aligned(s.value, offset);
  answer.value = '';
}
function valid(v: string) {
  return validNumber(v) && Math.abs(Number(v)) <= range;
}
const ready = computed(
  () =>
    !submitted.value &&
    valid(estimate.value) &&
    valid(answer.value) &&
    !covered.value &&
    fraction.value === 1,
);
const label = computed(() => {
  if (submitted.value) {
    return '已记录 · 修改后可再测';
  }
  if (fraction.value < 1) {
    return '等液面稳定后再记录';
  }
  if (
    (estimate.value && !valid(estimate.value)) ||
    (answer.value && !valid(answer.value))
  ) {
    return '请填写 −150 到 150 之间的数值';
  }
  return '核对并记录';
});
function cover() {
  if (!covered.value) {
    blind.value = true;
    reset();
    return;
  }
  locked.value = valid(estimate.value);
  blind.value = locked.value;
  covered.value = false;
  seek(0);
  play();
}
function submit() {
  if (!ready.value) {
    return;
  }
  const row: Entry = {
    ...setup(s.value),
    ...m.value,
    slot: props.active,
    group:
      props.groups.find((g) => g.slot === props.active)?.group.trim() || '本组',
    reason: reason.value.trim(),
    answer: Number(answer.value),
    estimate: Number(estimate.value),
  };
  submitted.value = row;
  append(row);
}
function history() {
  seek(1);
  comparing.value = !comparing.value;
  enlarged.value = false;
  clearing.value = false;
}
function select(i: number) {
  choose(i);
  seek(1);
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
  covered.value = false;
  m.value = { outer: row.outer, inner: row.inner };
  estimate.value = String(row.estimate);
  answer.value = String(row.answer);
  reason.value = row.reason;
}
function next() {
  const i = props.groups.findIndex((g) => g.slot === props.active);
  const g = props.groups[(i + 1) % props.groups.length];
  if (g) {
    emit('select', g.slot);
  }
}
function clear() {
  empty();
  reset();
  history();
}
function save() {
  downloadLesson(
    props.lesson.title + '-毛细管实操.html',
    report(props.lesson, entries.value, pair.value),
    'text/html',
  );
}
</script>
<template>
  <section class="cap-bench">
    <header class="line">
      <b>毛细管实操</b>
      <template v-if="!comparing">
        <button v-for="(ex, n) in presets" :key="n" @click="change(ex)">
          {{ n }}
        </button>
        <button :disabled="covered" @click="correction(5)">双标同偏</button>
        <button :aria-pressed="covered" @click="cover">
          {{ covered ? '揭开 B 管' : '遮住 B 管' }}
        </button>
      </template>
      <button class="push" :disabled="!entries.length" @click="history">
        {{ comparing ? '返回实操' : `分组对照 · ${entries.length}` }}
      </button>
      <button :disabled="!entries.length" @click="save">导出实验</button>
    </header>
    <article :class="{ wide: comparing, enlarged }">
      <template v-if="!comparing">
        <div class="line controls">
          <label class="line"
            >内半径<input
              type="range"
              aria-label="B 管内半径"
              min="0.2"
              max="1.5"
              step="0.1"
              :value="s.radius"
              @input="
                change({
                  radius: Number(($event.target as HTMLInputElement).value),
                })
              "
            /><b>{{ s.radius.toFixed(1) }} mm</b></label
          >
          <label class="line"
            >接触角<input
              type="range"
              aria-label="B 管接触角"
              min="0"
              max="120"
              step="5"
              :value="s.angle"
              @input="
                change({
                  angle: Number(($event.target as HTMLInputElement).value),
                })
              "
            /><b>{{ s.angle }}°</b></label
          >
        </div>
        <div class="line controls">
          <label class="line"
            >张力 γ<input
              type="range"
              aria-label="表面张力"
              min="40"
              max="80"
              :value="s.tension"
              @input="
                change({
                  tension: Number(($event.target as HTMLInputElement).value),
                })
              "
            /><b>{{ s.tension }} mN/m</b></label
          >
          <label class="line"
            >槽液位<input
              type="range"
              aria-label="槽内液面"
              min="50"
              max="60"
              :value="s.level"
              @input="
                change({
                  level: Number(($event.target as HTMLInputElement).value),
                })
              "
            /><b>{{ s.level }} mm</b></label
          >
        </div>
        <div class="scene" data-experiment-snapshot>
          <div class="line state">
            <b>B 管内径 {{ (2 * s.radius).toFixed(1) }} mm</b>
            <strong v-if="submitted && fraction === 1" class="push">{{
              evidence(s)
            }}</strong>
            <span v-else-if="covered" class="push"
              >先预测 B 管比外液面高多少</span
            >
            <span v-else-if="fraction < 1" class="push"
              >变化过程示意，尚未平衡</span
            >
            <span v-else class="push">平衡 · 读弯月面中心</span>
          </div>
          <Rig
            :s="s"
            :m="m"
            :lens="lens"
            :covered="covered"
            :check="!!submitted"
            :fraction="fraction"
            @mark="mark"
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
            {{ enlarged ? '显示作答' : '放大对照' }}
          </button>
          <button @click="clearing = !clearing">
            {{ clearing ? '取消' : '清空毛细管记录' }}
          </button>
          <button v-if="clearing" @click="clear">确认清空</button>
        </div>
        <div v-if="pair.length" class="duo" data-experiment-snapshot>
          <section v-for="(row, i) in pair" :key="i">
            <div class="line state">
              <b>{{ row.group }}</b><span class="push"
                >{{ settings(row) }} · 槽 {{ row.level }} mm</span
              >
            </div>
            <Rig
              :s="row"
              :m="row"
              :lens="lens"
              :check="true"
              :fraction="fraction"
              :covered="false"
              readonly
            />
            <b class="frame" v-if="fraction === 1"
              >{{ evidence(row) }} · r × h =
              {{ (row.radius * rise(row)).toFixed(2) }} mm²</b
            >
            <b class="frame" v-else>变化过程示意</b>
          </section>
        </div>
      </template>
      <div v-if="comparing ? pair.length : !covered" class="line timeline">
        <button class="focus" @click="play">
          {{ isActive ? '暂停' : '慢放液面' }}
        </button>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          :value="fraction"
          aria-label="液面变化进度"
          @input="seek(Number(($event.target as HTMLInputElement).value))"
        />
        <button @click="seek(1)">回到平衡</button>
        <button :aria-pressed="lens" @click="lens = !lens">
          {{ lens ? '收起放大窗' : '看接触角' }}
        </button>
      </div>
      <p class="tip" v-if="!comparing">
        <template v-if="lens && !covered"
          >从浸湿的管壁量到液面切线，取液体一侧的夹角。拖动接触角滑杆观察。</template
        >
        <template v-else
          >拖动两侧标线，方向键微调 0.5 mm。外标对槽中液面，内标对 B
          管液面。</template
        >
      </p>
      <template v-else>
        <p class="tip">{{ summary }}</p>
        <div v-if="!enlarged" class="duo replies">
          <section v-for="(row, i) in pair" :key="i">
            <div class="line">
              <b>{{ prediction(row) }}</b><button
                class="push"
                @click="replay(row)"
              >
                恢复条件
              </button>
            </div>
            <p v-if="row.reason">理由 · {{ row.reason }}</p>
            <div class="note" :class="{ retry: !evaluate(row).correct }">
              <p>{{ verdict(row) }} · {{ evaluate(row).feedback }}</p>
            </div>
          </section>
        </div>
      </template>
    </article>
    <aside v-if="!comparing">
      <div class="line">
        <select
          aria-label="毛细管实验小组"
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
      <form @submit.prevent="covered ? cover() : submit()">
        <h2>B 管液面会升高还是降低？</h2>
        <label class="line aim"
          >预测 h<input
            v-model.trim="estimate"
            :readonly="locked"
            maxlength="12"
            inputmode="decimal"
            aria-label="预测高度差"
            placeholder="上升填正，下降填负"
          />mm</label
        >
        <label v-if="!covered" class="line aim"
          >实测 h<input
            v-model.trim="answer"
            maxlength="12"
            inputmode="decimal"
            aria-label="实测高度差"
            placeholder="内标读数 − 外标读数"
          />mm</label
        >
        <p v-if="!covered">
          内标 {{ m.inner.toFixed(1) }} mm · 外标 {{ m.outer.toFixed(1) }} mm
        </p>
        <p v-else>
          先写预测和依据，揭开后拖动内外标线。换组时会重新遮住 B 管。
        </p>
        <textarea
          v-model="reason"
          aria-label="毛细管预测理由"
          maxlength="300"
          rows="2"
          placeholder="写下依据。改变管径或润湿条件，液面怎样变化？"
        ></textarea>
        <button v-if="covered" class="focus" :disabled="!valid(estimate)">
          锁定预测并观察
        </button>
        <button v-else :disabled="!ready" class="focus">{{ label }}</button>
      </form>
      <small v-if="temporary">无法暂存，请在离开前导出实验。</small>
      <div
        v-if="submitted && result"
        class="note"
        :class="{ retry: !result.correct }"
        role="status"
      >
        <b>{{ verdict(submitted) }}</b>
        <p>
          游标差 {{ result.delta.toFixed(1) }} mm · 理论
          {{ result.h.toFixed(2) }} mm
        </p>
        <p>{{ result.feedback }}</p>
        <button v-if="!result.measureOK" @click="correction(0)">
          对齐两标再测
        </button>
        <button v-else-if="!result.estimateOK" @click="cover">
          遮住液面重新预测
        </button>
        <button v-else @click="change({ radius: s.radius === 1 ? 0.5 : 1 })">
          只换管径再测
        </button>
      </div>
      <div v-else role="status" class="note">
        <b>测量提示</b>
        <p>凹液面读最低点，凸液面读最高点。每条标线允许偏差 0.5 mm。</p>
        <button @click="guide = !guide">
          {{ guide ? '收起公式' : '查看计算提示' }}
        </button>
        <small v-if="guide"
          >h = 2γ cos θ/(ρgr)，ρ = 1000 kg/m³，g = 9.8 m/s²。θ 在液体一侧测量，r
          取内半径，代入时统一用国际单位。</small
        >
      </div>
    </aside>
  </section>
</template>
<style scoped>
.cap-bench {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(356px, 30vw, 540px);
  gap: clamp(8px, 1.2vh, 16px) 12px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.cap-bench :deep(*) {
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

.scene :deep(.cap-rig) {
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

.wide .duo :deep(.cap-rig) {
  max-height: 37vh;
}

.wide.enlarged .duo :deep(.cap-rig) {
  max-height: 52vh;
}

@media (max-height: 780px) {
  .wide {
    gap: 0.37em;
  }

  .wide .duo :deep(.cap-rig) {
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
  .cap-bench {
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

.aim input:read-only {
  background: var(--mint);
}

@media (max-height: 780px) {
  .wide .duo :deep(.cap-rig) {
    max-height: 31vh;
  }
}
</style>
