<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Entry, Outcome, Setup } from './model';

import { computed, nextTick, onDeactivated, ref, watch } from 'vue';

import { useIntervalFn } from '@vueuse/core';

import { validNumber } from '../investigate/model';
import { useExperimentRecords } from '../workshop/experiment-records';
import { downloadLesson } from '../workshop/lesson-log';
import {
  adjustment,
  compare,
  edge,
  evaluate,
  evidence,
  flight,
  outcomes,
  plate,
  polarity,
  prediction,
  presets,
  sample,
  settings,
  setup,
  signed,
  tolerance,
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
  useExperimentRecords('ganxue-electron-v1', restore);
const s = ref<Setup>(setup(presets.居中入射));
const outcome = ref<'' | Outcome>('');
const mark = ref('');
const reason = ref('');
const submitted = ref<Entry>();
const result = computed(() => submitted.value && evaluate(submitted.value));
const masked = ref(false);
const comparing = ref(false);
const enlarged = ref(false);
const clearing = ref(false);
const guide = ref(false);
const dots = ref(false);
const ghost = ref(false);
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
const summary = computed(() => {
  if (masked.value) {
    return '两组先解释预测依据，再揭晓轨迹。';
  }
  const [a, b] = pair.value;
  return a && b ? compare(a, b) : '选择两次预测，比较同一时刻的电子位置。';
});
const { pause, resume, isActive } = useIntervalFn(
  () => {
    const next = clock.value + 0.08;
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
  const phase = p.inside ? '板间' : '无场区';
  return phase + ' · x ' + p.x.toFixed(2) + ' mm · y ' + signed(p.y) + ' mm';
}
function reset() {
  seek(null);
  outcome.value = '';
  mark.value = '';
  reason.value = '';
  submitted.value = undefined;
  guide.value = false;
}
function change(patch: Partial<Setup>) {
  reset();
  s.value = setup({ ...s.value, ...patch });
}
function height(n: number) {
  if (n !== s.value.height) {
    change({ height: n });
  }
}
function target(n: number) {
  outcome.value = 'screen';
  mark.value = String(n);
}
const validMark = computed(
  () => validNumber(mark.value) && Math.abs(Number(mark.value)) <= edge,
);
const marker = computed(() => {
  if (outcome.value === 'screen' && validMark.value) {
    return Number(mark.value);
  }
  return ['', 'screen'].includes(outcome.value) ? 0 : null;
});
const ready = computed(
  () =>
    !submitted.value &&
    outcome.value !== '' &&
    (outcome.value !== 'screen' || validMark.value),
);
const label = computed(() => {
  if (submitted.value) {
    return '已记录 · 修改后可再答';
  }
  if (outcome.value === 'screen' && !validMark.value) {
    return '请标出 −20 到 +20 mm 内的落点';
  }
  return masked.value ? '记录预测' : '核对并记录';
});
function toggle() {
  seek(null);
  ghost.value = false;
  masked.value = !masked.value;
  guide.value = false;
}
function history() {
  seek(null);
  comparing.value = !comparing.value;
  enlarged.value = false;
  clearing.value = false;
}
function select(i: number) {
  choose(i);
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
  [outcome, mark, reason],
  () => {
    submitted.value = undefined;
  },
  { flush: 'sync' },
);
function submit() {
  if (!ready.value || outcome.value === '') {
    return;
  }
  const row: Entry = {
    ...setup(s.value),
    slot: props.active,
    group:
      props.groups.find((g) => g.slot === props.active)?.group.trim() || '本组',
    reason: reason.value.trim(),
    outcome: outcome.value,
    mark: outcome.value === 'screen' ? Number(mark.value) : null,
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
    props.lesson.title + '-电子束实操.html',
    report(props.lesson, entries.value, pair.value),
    'text/html',
  );
}
</script>
<template>
  <section class="beam-bench">
    <header class="line">
      <b>电子束实操</b>
      <template v-if="!comparing">
        <button v-for="(p, name) in presets" :key="name" @click="change(p)">
          {{ name }}
        </button>
        <button
          :aria-pressed="s.reversed"
          @click="change({ reversed: !s.reversed })"
        >
          对调极板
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
            >电压<input
              type="range"
              aria-label="板间电压"
              min="0"
              max="200"
              step="5"
              :value="s.volts"
              @input="
                change({
                  volts: Number(($event.target as HTMLInputElement).value),
                })
              "
            /><b>{{ s.volts }} V</b></label
          >
          <label class="line"
            >初速<input
              type="range"
              aria-label="入射速度"
              min="10"
              max="30"
              :value="s.speed"
              @input="
                change({
                  speed: Number(($event.target as HTMLInputElement).value),
                })
              "
            /><b>{{ s.speed }} × 10⁶ m/s</b></label
          >
        </div>
        <div class="scene" data-experiment-snapshot>
          <div class="line state">
            <b>{{ polarity(s) }} · {{ s.volts }} V · {{ s.speed }} × 10⁶ m/s</b>
            <strong v-if="!masked" class="push">{{ caption(s) }}</strong>
            <strong v-else class="push">先拖靶标预测落点</strong>
          </div>
          <Rig
            :s="s"
            :dots="dots"
            :ghost="ghost"
            :mark="marker"
            :time="cursor"
            @height="height"
            @mark="target"
            @reverse="change({ reversed: !s.reversed })"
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
            {{ enlarged ? '显示作答' : '放大轨迹' }}
          </button>
          <button @click="clearing = !clearing">
            {{ clearing ? '取消' : '清空电子束记录' }}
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
              :mark="row.mark"
              :time="cursor"
              :dots="dots"
              :ghost="ghost"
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
        <b>{{ clock.toFixed(2) }} ns</b>
        <button v-if="!comparing" @click="seek(plate / s.speed)">到板端</button>
        <button @click="seek(null)">看终点</button>
        <button :aria-pressed="dots" @click="dots = !dots">1 ns 打点</button>
        <button
          :aria-pressed="ghost"
          :disabled="!frames.some((f) => f.volts && flight(f).exit !== null)"
          @click="ghost = !ghost"
        >
          对照错线
        </button>
      </div>
      <p class="tip" v-if="!comparing">
        上下拖电子枪调高度，点极板换极性，拖动右侧橙色靶标预测落点。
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
              <p>{{ evaluate(row).feedback }}</p>
            </div>
          </section>
        </div>
      </template>
    </article>
    <aside v-if="!comparing">
      <div class="line">
        <select
          aria-label="电子束实验小组"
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
        <h2>电子最终会到哪里？</h2>
        <div class="choices">
          <button
            type="button"
            v-for="(text, key) in outcomes"
            :key="key"
            :aria-pressed="outcome === key"
            @click="outcome = key"
          >
            {{ text }}
          </button>
        </div>
        <label v-if="marker !== null" class="line aim">
          预测高度
          <input
            :value="mark"
            maxlength="16"
            inputmode="decimal"
            aria-label="预测落点高度"
            placeholder="拖动靶标或输入"
            @input="
              outcome = 'screen';
              mark = ($event.target as HTMLInputElement).value.trim();
            "
          />
          mm
        </label>
        <p>
          中线为 0，向上为正。屏高范围 ±20 mm，预测允许误差 ±{{ tolerance }}
          mm。
        </p>
        <textarea
          v-model="reason"
          aria-label="电子束预测理由"
          maxlength="300"
          rows="2"
          placeholder="离开电场后，竖直速度会变成零吗？写下预测理由。"
        ></textarea>
        <button :disabled="!ready" class="focus">{{ label }}</button>
      </form>
      <small v-if="temporary">无法暂存，请在离开前导出实验。</small>
      <div
        v-if="result && !masked"
        class="note"
        :class="{ retry: !result.correct }"
        role="status"
      >
        <b
          >{{ result.correct ? '预测相符' : '复测提示'
          }}<template v-if="result.error !== null">
            · 误差 {{ result.error.toFixed(2) }} mm</template
          ></b
        >
        <p>{{ result.feedback }}</p>
        <button
          v-if="result.result.exit === null"
          @click="change({ height: 0 })"
        >
          枪口回中线复测
        </button>
        <button
          v-else-if="result.result.outcome !== 'screen'"
          @click="change({ volts: adjustment(s) })"
        >
          降到 {{ adjustment(s) }} V 复测
        </button>
        <button v-else @click="seek(plate / s.speed)">停在出板位置</button>
      </div>
      <div v-else role="status" class="note">
        <b>{{ submitted ? '预测已保存，可换组后揭晓' : '观察提示' }}</b>
        <p>
          橙色是预测靶标，绿色是电子轨迹。试着把速度减半，只改变这一个条件。
        </p>
        <button @click="guide = !guide">
          {{ guide ? '收起公式' : '查看计算提示' }}
        </button>
        <small v-if="guide"
          >板间 t = L/v，偏移量大小为 eUt²/(2md)。忽略边缘效应与重力。</small
        >
      </div>
    </aside>
  </section>
</template>
<style scoped>
.beam-bench {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(356px, 30vw, 540px);
  gap: clamp(8px, 1.2vh, 16px) 12px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.beam-bench :deep(*) {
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

.scene :deep(.beam-rig) {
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
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.4em;
}

.choices button {
  padding-inline: 0.18em;
}

.choices button:first-child {
  grid-column: 1/-1;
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

.wide :deep(.beam-rig) {
  max-height: 37vh;
}

.wide.enlarged :deep(.beam-rig) {
  max-height: 52vh;
}

@media (max-height: 780px) {
  .wide {
    gap: 0.37em;
  }

  .wide :deep(.beam-rig) {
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
  .beam-bench {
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
