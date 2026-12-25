<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Entry, Setup } from './model';

import { computed, onDeactivated, ref, watch } from 'vue';

import { useIntervalFn } from '@vueuse/core';

import { validNumber } from '../investigate/model';
import { useExperimentRecords } from '../workshop/experiment-records';
import { downloadLesson } from '../workshop/lesson-log';
import {
  compare,
  evaluate,
  evidence,
  presets,
  readings,
  settings,
  setup,
} from './model';
import { report, restore } from './record';
import Rig from './rig.vue';
import Scope from './scope.vue';

const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  lesson: Lesson;
}>();
const emit = defineEmits<{ select: [number] }>();
const { entries, selected, temporary, append, choose, empty } =
  useExperimentRecords('ganxue-transformer-v1', restore);
const s = ref<Setup>(setup(presets.降压));
const time = ref(5);
const replay = ref(5);
const amps = ref(false);
const masked = ref(false);
const comparing = ref(false);
const enlarged = ref(false);
const clearing = ref(false);
const voltage = ref('');
const current = ref('');
const reason = ref('');
const submitted = ref<Entry>();
const result = computed(() => submitted.value && evaluate(submitted.value));
const pair = computed(() =>
  selected.value.flatMap((i) => (entries.value[i] ? [entries.value[i]] : [])),
);
const frames = computed(() => (comparing.value ? pair.value : [s.value]));
const clock = computed(() => (comparing.value ? replay.value : time.value));
const summary = computed(() => {
  if (masked.value) {
    return '先看原答，再揭晓两组表读数与波形。';
  }
  const [a, b] = pair.value;
  return a && b ? compare(a, b) : '选择两次操作，比较同一时刻的波形。';
});
const teacher = computed(() => {
  if (!s.value.ac) {
    return '电表换了挡，副边真的没有电压了吗？';
  }
  if (!s.value.closed) {
    return '断开负载后，跨接副边的电压表会归零吗？';
  }
  if (s.value.reversed) {
    return '对调两根引线，改变的是有效值还是相位？';
  }
  return '改变副边匝数，电压和电流会怎样变化？';
});
const correction = computed(() => {
  if (!s.value.ac) {
    return { label: '换交流挡复测', patch: { ac: true } };
  }
  if (!s.value.closed) {
    return { label: '接通负载复测', patch: { closed: true } };
  }
  return {
    label: s.value.reversed ? '恢复正接复测' : '对调副边复测',
    patch: { reversed: !s.value.reversed },
  };
});
const { pause, resume, isActive } = useIntervalFn(
  () => {
    if (clock.value >= 40) {
      pause();
      return;
    }
    point(clock.value + 0.5);
  },
  80,
  { immediate: false },
);
onDeactivated(pause);
function point(t: number) {
  if (comparing.value) {
    replay.value = t;
  } else {
    time.value = t;
  }
}
function seek(t: number) {
  pause();
  point(t);
}
function play() {
  if (isActive.value) {
    pause();
    return;
  }
  if (clock.value >= 40) {
    point(0);
  }
  resume();
}
function reset() {
  pause();
  voltage.value = '';
  current.value = '';
  reason.value = '';
  submitted.value = undefined;
}
watch(() => props.active, reset);
watch(
  [voltage, current, reason],
  () => {
    submitted.value = undefined;
  },
  { flush: 'sync' },
);
function change(patch: Partial<Setup>) {
  reset();
  s.value = setup({ ...s.value, ...patch });
}
function start(state: Setup, t = 5) {
  change(state);
  comparing.value = false;
  enlarged.value = false;
  clearing.value = false;
  amps.value = false;
  time.value = t;
}
function history() {
  pause();
  comparing.value = !comparing.value;
  enlarged.value = false;
  clearing.value = false;
  replay.value = pair.value[0]?.time ?? 5;
}
function select(i: number) {
  pause();
  choose(i);
  if (!pair.value.length) {
    enlarged.value = false;
  }
}
function clear() {
  empty();
  reset();
  history();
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
    !isActive.value &&
    [voltage.value, current.value].every(validNumber),
);
const buttonText = computed(() => {
  if (isActive.value) {
    return '暂停后可记录';
  }
  if (submitted.value) {
    return '已记录 · 修改后可再答';
  }
  return masked.value ? '记录预测' : '核对并记录';
});
function submit() {
  if (!ready.value) {
    return;
  }
  const row: Entry = {
    ...setup(s.value),
    time: time.value,
    group:
      props.groups.find((g) => g.slot === props.active)?.group.trim() || '本组',
    voltage: Number(voltage.value),
    current: Number(current.value),
    reason: reason.value.trim(),
  };
  submitted.value = row;
  append(row);
}
function save() {
  downloadLesson(
    props.lesson.title + '-变压器实操.html',
    report(props.lesson, entries.value, pair.value),
    'text/html',
  );
}
</script>
<template>
  <section class="tx-bench">
    <header class="line">
      <b>变压器实操</b>
      <template v-if="!comparing">
        <button
          v-for="(state, name) in presets"
          :key="name"
          :aria-pressed="settings(s) === settings(state)"
          @click="start(state)"
        >
          {{ name }}
        </button>
      </template>
      <button
        class="push"
        :aria-pressed="masked"
        @click="
          pause();
          masked = !masked;
        "
      >
        {{ masked ? '揭晓结果' : '暂不揭晓' }}
      </button>
      <button :disabled="!entries.length" @click="history">
        {{ comparing ? '返回实操' : `分组对照 · ${entries.length}` }}
      </button>
      <button :disabled="!entries.length" @click="save">导出实验</button>
    </header>
    <article :class="{ history: comparing, enlarged }">
      <div v-if="comparing" class="line">
        <b>同步取样</b>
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
          {{ enlarged ? '显示作答' : '放大装置' }}
        </button>
        <button @click="clearing = !clearing">
          {{ clearing ? '取消' : '清空变压器记录' }}
        </button>
        <button v-if="clearing" @click="clear">确认清空</button>
      </div>
      <template v-if="frames.length">
        <div class="stage" data-experiment-snapshot>
          <div v-if="comparing" class="duo">
            <section v-for="(row, i) in pair" :key="i">
              <div class="line caption">
                <b>{{ i ? '②' : '①' }} {{ row.group }}</b
                ><span class="push">{{ settings(row) }}</span>
              </div>
              <Rig :s="row" :time="clock" :masked="masked" readonly />
            </section>
          </div>
          <template v-else>
            <div class="line caption">
              <b>原边输入 6 V · 50 Hz</b>
              <span v-if="!masked" class="tx-input"
                >· 原边电流 {{ readings(s).primaryCurrent.toFixed(2) }} mA</span
              >
              <span class="push">{{
                masked
                  ? '副边读数待揭晓'
                  : `副边有效值 ${readings(s).rms.toFixed(2)} V`
              }}</span>
            </div>
            <Rig :s="s" :time="clock" :masked="masked" @change="change" />
          </template>
          <Scope
            :rows="frames"
            :pair="comparing"
            :amps="amps"
            :time="clock"
            :masked="masked"
            @seek="seek"
          />
        </div>
        <div class="line player">
          <button class="primary" @click="play">
            {{ isActive ? '暂停' : '慢放' }}
          </button>
          <button
            v-for="t in [0, 5, 10, 15, 20]"
            :key="t"
            :aria-pressed="clock === t"
            @click="seek(t)"
          >
            {{ t }} ms
          </button>
          <button class="push" :aria-pressed="!amps" @click="amps = false">
            电压波形
          </button>
          <button :aria-pressed="amps" @click="amps = true">负载电流</button>
        </div>
      </template>
      <template v-if="!comparing">
        <div class="duo sliders">
          <label class="line"
            >原边<input
              aria-label="原边匝数"
              type="range"
              min="50"
              max="200"
              step="10"
              :value="s.primary"
              @input="
                change({
                  primary: ($event.target as HTMLInputElement).valueAsNumber,
                })
              "
            /><b>{{ s.primary }} 匝</b></label
          >
          <label class="line"
            >副边<input
              aria-label="副边匝数"
              type="range"
              min="10"
              max="200"
              step="10"
              :value="s.secondary"
              @input="
                change({
                  secondary: ($event.target as HTMLInputElement).valueAsNumber,
                })
              "
            /><b>{{ s.secondary }} 匝</b></label
          >
        </div>
        <div class="line controls">
          <button @click="change({ ac: !s.ac })">
            {{ s.ac ? '切到直流挡' : '切到交流挡' }}
          </button>
          <button @click="change({ closed: !s.closed })">
            {{ s.closed ? '断开负载' : '接通负载' }}
          </button>
          <button @click="change({ reversed: !s.reversed })">
            {{ s.reversed ? '恢复正接' : '对调引线' }}
          </button>
          <small class="push">上下拖动线圈 · 每圈示意 10 匝</small>
        </div>
      </template>
      <template v-else>
        <p class="summary">{{ summary }}</p>
        <div v-if="!enlarged" class="duo replies">
          <section v-for="(row, i) in pair" :key="i">
            <div class="line">
              <b
                >{{ row.group }} · {{ row.voltage }} V / {{ row.current }} mA</b
              >
              <button class="push" @click="seek(row.time)">
                {{ row.time }} ms 取样
              </button>
              <button @click="start(row, row.time)">恢复接线</button>
            </div>
            <p v-if="row.reason">理由 · {{ row.reason }}</p>
            <div
              v-if="!masked"
              class="feedback"
              :class="{ retry: !evaluate(row).correct }"
            >
              <b
                >{{ evaluate(row).correct ? '两项正确' : '建议复测' }} ·
                {{ evidence(row) }}</b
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
          aria-label="变压器实验小组"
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
        <h2>{{ teacher }}</h2>
        <p>电压表并联在副边，开关只控制 60 Ω 电阻。两项读数保留两位小数。</p>
        <label class="line"
          >电压表示数<input
            v-model.trim="voltage"
            aria-label="预测电压表示数"
            inputmode="decimal"
            maxlength="18"
            placeholder="填写预测"
          /><span>V</span></label
        >
        <label class="line"
          >负载电流有效值<input
            v-model.trim="current"
            aria-label="预测负载电流"
            inputmode="decimal"
            maxlength="18"
            placeholder="填写预测"
          /><span>mA</span></label
        >
        <textarea
          v-model="reason"
          aria-label="变压器预测理由"
          rows="2"
          maxlength="300"
          placeholder="写下理由。哪些读数会变？哪些保持不变？"
        ></textarea>
        <button class="primary" :disabled="!ready">{{ buttonText }}</button>
      </form>
      <small v-if="temporary">无法暂存，请在离开前导出实验。</small>
      <div
        v-if="!masked && submitted && result"
        class="feedback"
        role="status"
        :class="{ retry: !result.correct }"
      >
        <b
          >表显 {{ result.voltageOK ? '正确' : '需复核' }} · 电流
          {{ result.currentOK ? '正确' : '需复核' }}</b
        >
        <p>{{ evidence(submitted) }}</p>
        <p>{{ result.feedback }}</p>
        <button @click="change(correction.patch)">
          {{ correction.label }}
        </button>
      </div>
      <div v-else class="feedback" role="status">
        <b>{{ submitted ? '已记录预测，换组后再揭晓' : '动手试一试' }}</b>
        <p>
          点电表切换挡位，点开关改变负载。拖动波形，比较 5 ms 与 15 ms 的读数。
        </p>
        <small
          >理想变压器，忽略损耗、励磁电流和开关暂态。箭头表示瞬时电流方向。</small
        >
      </div>
    </aside>
  </section>
</template>
<style scoped>
.tx-bench {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(350px, 29vw, 520px);
  gap: clamp(8px, 1.2vh, 16px) 12px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.tx-bench :deep(*) {
  box-sizing: border-box;
}

header,
.history {
  grid-column: 1/-1;
}

.line {
  display: flex;
  gap: 0.52em;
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
  font-size: 1.14em;
}

p,
small {
  line-height: 1.5;
  color: var(--muted);
}

small {
  font-size: 0.9em;
}

button,
select,
input,
textarea {
  min-width: 0;
  padding: 0.43em 0.64em;
  font: inherit;
  color: inherit;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button,
select,
label {
  font-weight: 600;
  white-space: nowrap;
}

button,
select {
  cursor: pointer;
}

button:disabled {
  cursor: default;
  opacity: 0.54;
}

button[aria-pressed='true'],
button:enabled:hover {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

button.primary {
  color: var(--ivory);
  background: var(--accent);
  border-color: var(--accent);
}

button.primary:enabled:hover {
  color: var(--ivory);
  background: var(--ink);
}

article,
aside,
.stage,
form,
.feedback,
.replies section {
  display: flex;
  flex-direction: column;
  gap: 0.63em;
  min-width: 0;
}

article,
aside {
  padding: clamp(12px, 1.1vw, 22px);
  overflow: auto;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

article:not(.history) {
  justify-content: safe center;
}

article > *,
aside > *,
.stage > * {
  flex-shrink: 0;
}

.stage {
  gap: 0.37em;
}

.caption {
  color: var(--accent);
}

.stage :deep(.tx-rig) {
  max-height: 35vh;
}

.stage :deep(.tx-scope) {
  max-height: 21vh;
}

.player {
  flex-wrap: wrap;
}

.duo {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1em;
}

.sliders b {
  min-width: 4em;
  color: var(--accent);
  text-align: right;
}

.sliders input {
  padding: 0;
  margin: 0;
  accent-color: var(--accent);
  cursor: pointer;
}

.controls button,
input,
select,
.tabs {
  flex: 1;
}

form label span {
  min-width: 2em;
}

form label input {
  text-align: center;
}

textarea {
  resize: vertical;
}

.feedback,
.summary {
  padding: 0.75em;
  color: var(--accent);
  background: var(--mint);
  border-radius: var(--small);
}

.feedback p {
  color: var(--ink);
}

.feedback.retry {
  color: rgb(150 61 16);
  background: rgb(255 239 217);
}

.tabs {
  min-width: 0;
  overflow: auto;
}

.tabs button {
  flex: none;
}

.history {
  gap: 0.36em;
  padding-block: 0.72em;
}

.history :deep(.tx-rig) {
  max-height: 23vh;
}

.history :deep(.tx-scope) {
  max-height: 18vh;
}

.history button {
  padding: 0.32em 0.56em;
}

.summary,
.replies .feedback {
  padding: 0.34em 0.58em;
}

.replies section,
.replies .feedback {
  gap: 0.23em;
}

@media (max-height: 780px) {
  article,
  aside {
    gap: 0.48em;
    padding: 12px;
  }

  .history {
    gap: 0.32em;
  }

  .history :deep(.tx-rig) {
    max-height: 21vh;
  }

  .history :deep(.tx-scope) {
    max-height: 16vh;
  }

  .replies,
  aside .feedback {
    font-size: 0.94em;
  }
}

@media (max-width: 1180px) {
  .tx-bench {
    grid-template-columns: minmax(0, 1fr) 320px;
    column-gap: 9px;
  }

  .line {
    gap: 0.36em;
  }

  .player,
  .controls,
  .history .caption,
  .replies {
    font-size: 0.9em;
  }

  button,
  select {
    padding-inline: 0.42em;
  }
}

.history.enlarged :deep(.tx-rig) {
  max-height: 32vh;
}

.history.enlarged :deep(.tx-scope) {
  max-height: 27vh;
}
</style>
