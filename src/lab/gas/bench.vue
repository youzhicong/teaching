<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Change, Entry, Setup } from './model';

import { computed, onDeactivated, ref, watch } from 'vue';

import { useIntervalFn } from '@vueuse/core';

import { validNumber } from '../investigate/model';
import { useExperimentRecords } from '../workshop/experiment-records';
import { downloadLesson } from '../workshop/lesson-log';
import Chart from './chart.vue';
import { changes, compare, evaluate, fresh } from './model';
import {
  apparatus,
  evidence,
  instant,
  notes,
  report,
  restore,
  settings,
  unit,
} from './record';
import Scale from './scale.vue';
import Vessel from './vessel.vue';

const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  lesson: Lesson;
}>();
const emit = defineEmits<{ select: [number] }>();
const scene = props.lesson.scene;
const setup = ref<Setup>(fresh(scene));
const boyle = scene === 'boyle';
const chem = scene === 'idealvolume';
const title = chem ? '摩尔体积' : '压强';
const prompt = chem ? '与同一外压下 300 K 时相比' : '与初始压强相比';
const quantityLabels = {
  pressure: '压强',
  temperature: '气温',
  volume: '体积',
  molar: '摩尔体积',
};
type Quantity = keyof typeof quantityLabels;
const options: Quantity[] = chem
  ? ['molar', 'volume', 'temperature']
  : ['pressure', 'volume', 'temperature'];
const quantity = ref<Quantity>(chem ? 'molar' : 'pressure');
interface Preset {
  label: string;
  patch: Partial<Setup>;
  at: null | number;
}
const cases: Record<Setup['scene'], Preset[]> = {
  boyle: [
    { label: '快速压缩', patch: { volume: 25, fast: true }, at: 0 },
    { label: '缓慢压缩', patch: { volume: 25, fast: false }, at: 0 },
    { label: '快速膨胀', patch: { volume: 100, fast: true }, at: 0 },
  ],
  charles: [
    { label: '锁定升温', patch: { locked: true, target: 450 }, at: null },
    { label: '松开升温', patch: { locked: false, target: 450 }, at: null },
    { label: '锁定降温', patch: { locked: true, target: 200 }, at: null },
  ],
  idealvolume: [
    {
      label: '标准状况',
      patch: { target: 273.15, pressure: 101.325 },
      at: null,
    },
    { label: '室温 1 mol', patch: { amount: 1 }, at: null },
    { label: '室温 2 mol', patch: { amount: 2 }, at: null },
  ],
};
const themes = {
  boyle: '调到相同体积，快慢两种操作的读数会一样吗？',
  charles: '改变温度前，为什么要先检查活塞锁扣？',
  idealvolume: '气体的量加倍，摩尔体积也加倍吗？',
};
const tasks = {
  boyle: '拖动活塞改变体积，比较快速压缩后的瞬间和充分稳定后的压强。',
  charles: '点锁扣固定或松开活塞。升温到相同温度，观察哪一个量保持不变。',
  idealvolume:
    '比较同温同压下的 1 mol 与 2 mol。再试标准状况，区分总体积与摩尔体积。',
};
const { entries, selected, temporary, append, choose, empty } =
  useExperimentRecords('ganxue-gas-v1-' + scene, (text) =>
    restore(text, scene),
  );
const time = ref<null | number>(boyle ? 0 : null);
const replay = ref<null | number>(0);
const masked = ref(false);
const comparing = ref(false);
const enlarged = ref(false);
const still = ref(false);
const clearing = ref(false);
const answer = ref('');
const prediction = ref<'' | Change>('');
const reason = ref('');
const submitted = ref<Entry>();
const feedback = computed(() => submitted.value && evaluate(submitted.value));
const cursor = computed(() => (comparing.value ? replay.value : time.value));
const pair = computed(() =>
  selected.value.flatMap((i) => {
    const row = entries.value[i];
    return row ? [{ row, i, result: evaluate(row) }] : [];
  }),
);
const instruction = computed(() => {
  if (masked.value) {
    return '先看条件与预测，再揭晓两组曲线。';
  }
  const [a, b] = pair.value;
  if (a && b) {
    return compare(a.row, b.row);
  }
  return '选两次操作，在相同的时刻比较读数。';
});
const { pause, resume, isActive } = useIntervalFn(
  () => {
    const t = cursor.value;
    if (t === null || t >= 10) {
      pause();
      point(null);
    } else {
      point(Math.round(t * 10 + 1) / 10);
    }
  },
  80,
  { immediate: false },
);
onDeactivated(pause);
function point(t: null | number) {
  if (comparing.value) {
    replay.value = t;
  } else {
    time.value = t;
  }
}
function seek(t: null | number) {
  pause();
  point(t);
}
function play() {
  if (isActive.value) {
    pause();
    return;
  }
  if (cursor.value === null || cursor.value === 10) {
    point(0);
  }
  still.value = false;
  resume();
}
function reset() {
  prediction.value = '';
  answer.value = '';
  reason.value = '';
  submitted.value = undefined;
}
watch(
  setup,
  () => {
    pause();
    reset();
  },
  { deep: true, flush: 'sync' },
);
watch(
  time,
  () => {
    if (submitted.value) {
      reset();
    }
  },
  { flush: 'sync' },
);
watch(
  () => props.active,
  () => {
    pause();
    reset();
  },
);
watch(
  [prediction, answer, reason],
  () => {
    submitted.value = undefined;
  },
  { flush: 'sync' },
);

function start(s: Setup, t: null | number) {
  comparing.value = false;
  clearing.value = false;
  enlarged.value = false;
  still.value = false;
  setup.value = apparatus(s);
  time.value = t;
}
function move(value: number) {
  setup.value.volume = value;
  time.value = 0;
}
function history() {
  pause();
  comparing.value = !comparing.value;
  enlarged.value = false;
  clearing.value = false;
  if (comparing.value) {
    const first = pair.value[0]?.row;
    replay.value = first ? first.time : time.value;
  }
}
function select(i: number) {
  pause();
  choose(i);
  if (!selected.value.length) {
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
    !!prediction.value &&
    !isActive.value &&
    !submitted.value &&
    validNumber(answer.value) &&
    Number(answer.value) >= 0,
);
const label = computed(() => {
  if (isActive.value) {
    return '暂停后可记录';
  }
  if (submitted.value) {
    return '已记录 · 修改后可再试';
  }
  return masked.value ? '记录预测' : '核对并记录';
});
function record() {
  if (!ready.value || !prediction.value) {
    return;
  }
  const row: Entry = {
    ...apparatus(setup.value),
    time: time.value,
    group:
      props.groups.find((g) => g.slot === props.active)?.group.trim() || '本组',
    prediction: prediction.value,
    answer: Number(answer.value),
    reason: reason.value.trim(),
  };
  submitted.value = row;
  append(row);
}
const correction = computed(() => {
  const s = setup.value;
  if (
    time.value !== null &&
    (boyle ? s.fast && s.volume !== 50 : s.target !== 300)
  ) {
    return { label: '等到稳定再测', patch: {}, at: null };
  }
  if (boyle) {
    return {
      label: s.fast ? '改用缓慢调节' : '改用快速调节',
      patch: { fast: !s.fast },
      at: 0,
    };
  }
  if (chem) {
    const amount = s.amount === 1 ? 2 : 1;
    return {
      label: '同温同压改为 ' + amount + ' mol',
      patch: { amount },
      at: time.value,
    };
  }
  return {
    label: s.locked ? '松开活塞复测' : '锁定活塞复测',
    patch: { locked: !s.locked },
    at: time.value,
  };
});
function save() {
  downloadLesson(
    props.lesson.title + '-气体实操.html',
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
  <section class="gas">
    <header class="line">
      <b>气体实操</b>
      <template v-if="!comparing">
        <button
          v-for="p in cases[setup.scene]"
          :key="p.label"
          @click="start({ ...fresh(scene), ...p.patch }, p.at)"
        >
          {{ p.label }}
        </button>
        <button @click="start(fresh(scene), boyle ? 0 : null)">复位</button>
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
        {{ comparing ? '回到气缸' : `分组对照 · ${entries.length}` }}
      </button>
      <button
        :disabled="!entries.length"
        title="导出所有作答及核对结果"
        @click="save"
      >
        导出实验
      </button>
    </header>
    <article :class="{ history: comparing, enlarged }">
      <div v-if="comparing" class="line">
        <h2>同步回放</h2>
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
        <button
          v-if="pair.length"
          :aria-pressed="enlarged"
          @click="enlarged = !enlarged"
        >
          {{ enlarged ? '显示作答' : '放大气缸' }}
        </button>
        <button @click="clearing = !clearing">
          {{ clearing ? '取消' : '清空气体记录' }}
        </button>
        <button v-if="clearing" @click="clear">确认清空</button>
      </div>
      <div
        v-if="!comparing || pair.length"
        class="display-area"
        data-experiment-snapshot
      >
        <template v-if="!comparing">
          <div class="line head">
            <b>{{ settings(setup) }}</b>
            <strong class="push">{{ instant(time) }}</strong>
          </div>
          <Vessel
            :setup="setup"
            :time="time"
            :masked="masked"
            :paused="still"
            @volume="move"
            @lock="setup.locked = !setup.locked"
          />
          <Chart
            :setup="setup"
            :time="time"
            :masked="masked"
            :quantity="quantity"
            @seek="seek"
          />
        </template>
        <template v-else>
          <div class="pair">
            <section v-for="({ row, i }, index) in pair" :key="i">
              <div class="line head">
                <b>{{ index ? '②' : '①' }} {{ row.group }}</b
                ><span class="push">{{ settings(row) }}</span>
              </div>
              <Vessel
                :setup="row"
                :time="replay"
                :masked="masked"
                :paused="still"
                readonly
              />
            </section>
          </div>
          <Chart
            v-if="pair[0]"
            :setup="pair[0].row"
            :compare="pair[1]?.row"
            :time="replay"
            :masked="masked"
            :quantity="quantity"
            @seek="seek"
          />
        </template>
      </div>
      <div v-if="!comparing || pair.length" class="line player">
        <button class="primary" @click="play">
          {{ isActive ? '暂停' : '播放' }}
        </button>
        <button :aria-pressed="cursor === 0" @click="seek(0)">
          {{ boyle ? '调节刚结束' : '初始瞬间' }}
        </button>
        <button :aria-pressed="cursor === 2" @click="seek(2)">2 s</button>
        <button :aria-pressed="cursor === null" @click="seek(null)">
          充分稳定
        </button>
        <div class="line push">
          <button
            v-for="q in options"
            :key="q"
            :aria-pressed="quantity === q"
            @click="quantity = q"
          >
            {{ quantityLabels[q] }}曲线
          </button>
        </div>
        <button
          :aria-pressed="still"
          @click="
            pause();
            still = !still;
          "
        >
          {{ still ? '继续微观运动' : '定格粒子' }}
        </button>
      </div>
      <div v-if="!comparing" class="controls">
        <label v-if="boyle"
          >活塞体积
          <input
            type="range"
            aria-label="活塞体积"
            min="20"
            max="100"
            :value="setup.volume"
            @input="move(($event.target as HTMLInputElement).valueAsNumber)"
          />
          <b>{{ setup.volume }} mL</b>
        </label>
        <Scale
          v-else
          v-model="setup.target"
          label="目标温度"
          unit="K"
          :min="chem ? 250 : 200"
          :max="chem ? 400 : 500"
          :step="5"
          :extra="chem ? 273.15 : undefined"
        />
        <Scale
          v-model="setup.pressure"
          :label="chem ? '外界压强' : '初始压强'"
          unit="kPa"
          :min="80"
          :max="chem ? 200 : 120"
          :step="chem ? 5 : 1"
          :extra="chem ? 101.325 : undefined"
        />
        <div v-if="boyle" class="line">
          <button
            :aria-pressed="setup.fast"
            @click="
              setup.fast = true;
              seek(0);
            "
          >
            快速调节
          </button>
          <button
            :aria-pressed="!setup.fast"
            @click="
              setup.fast = false;
              seek(0);
            "
          >
            缓慢调节
          </button>
        </div>
        <label v-else-if="chem"
          >气体用量
          <input
            v-model.number="setup.amount"
            type="range"
            aria-label="气体用量"
            min="0.5"
            max="2"
            step="0.25"
          />
          <b>{{ setup.amount }} mol</b>
        </label>
        <div v-else class="line">
          <button :aria-pressed="setup.locked" @click="setup.locked = true">
            定容
          </button>
          <button :aria-pressed="!setup.locked" @click="setup.locked = false">
            自由移动
          </button>
        </div>
        <small>{{
          boyle
            ? '拖动活塞后，观察瞬间和稳定时的读数。'
            : '目标温度是环境温度，读数以气体实际温度为准。'
        }}</small>
      </div>
      <template v-else>
        <p class="summary">{{ instruction }}</p>
        <div v-if="!enlarged" class="pair replies">
          <section v-for="{ row, i, result } in pair" :key="i">
            <div class="line">
              <b
                >{{ row.group }} · {{ changes[row.prediction] }} ·
                {{ row.answer }} {{ unit(row) }}</b
              >
              <button class="push" @click="seek(row.time)">
                {{ instant(row.time) }}取样
              </button>
              <button @click="start(row, row.time)">恢复条件</button>
            </div>
            <p v-if="row.reason">理由 · {{ row.reason }}</p>
            <div
              v-if="!masked"
              class="feedback"
              :class="{ retry: !result.correct }"
            >
              <b
                >{{ result.correct ? '两项正确' : '建议复测' }} ·
                {{ evidence(row, row.time) }}</b
              >
              <p>{{ result.feedback }}</p>
            </div>
          </section>
        </div>
      </template>
    </article>
    <aside v-if="!comparing">
      <div class="line">
        <select
          aria-label="气体实验小组"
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
      <form @submit.prevent="record">
        <h2>{{ instant(time) }} · {{ title }}怎样变化？</h2>
        <p>
          {{ prompt }}。{{
            chem ? '用总体积除以物质的量。' : '初温为 300 K，初始体积 50 mL。'
          }}
        </p>
        <div class="line options">
          <button
            v-for="(name, id) in changes"
            :key="id"
            type="button"
            :aria-pressed="prediction === id"
            @click="prediction = id"
          >
            {{ name }}
          </button>
        </div>
        <label class="line"
          >预测{{ title }}
          <input
            v-model.trim="answer"
            :aria-label="`预测${title}`"
            maxlength="20"
            inputmode="decimal"
            placeholder="保留两位小数"
          />
          {{ unit(setup) }}
        </label>
        <textarea
          v-model="reason"
          aria-label="气体实验理由"
          rows="2"
          maxlength="300"
          placeholder="哪些量保持不变？哪一个读数能验证你的判断？"
        ></textarea>
        <button class="primary" :disabled="!ready">{{ label }}</button>
      </form>
      <small v-if="temporary">无法暂存，请在离开前导出实验。</small>
      <div v-if="masked" role="status" class="feedback">
        <b>{{ submitted ? '已记录预测' : '先独立预测，再揭晓读数' }}</b>
        <p>{{ themes[setup.scene] }}</p>
        <small>{{ tasks[setup.scene] }}</small>
      </div>
      <div
        v-else-if="submitted && feedback"
        role="status"
        class="feedback"
        :class="{ retry: !feedback.correct }"
      >
        <b
          >{{ feedback.correct ? '两项正确' : '再试一次' }} ·
          {{ instant(submitted.time) }}</b
        >
        <p>{{ evidence(submitted, submitted.time) }}</p>
        <p>{{ feedback.feedback }}</p>
        <button
          @click="start({ ...setup, ...correction.patch }, correction.at)"
        >
          {{ correction.label }}
        </button>
      </div>
      <div v-else class="feedback">
        <b>{{ themes[setup.scene] }}</b>
        <p>{{ tasks[setup.scene] }}</p>
        <small>{{ notes[setup.scene] }}</small>
      </div>
    </aside>
  </section>
</template>
<style scoped>
.gas {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(344px, 29vw, 520px);
  gap: clamp(8px, 1.2vh, 16px) 14px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.gas :deep(*) {
  box-sizing: border-box;
}

header,
.history {
  grid-column: 1/-1;
}

.line,
.controls label {
  display: flex;
  gap: 0.55em;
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
  font-size: 1.15em;
}

p,
small {
  line-height: 1.52;
  color: var(--muted);
  overflow-wrap: anywhere;
}

small {
  font-size: 0.92em;
}

button,
select,
input,
textarea {
  min-width: 0;
  padding: 0.44em 0.64em;
  font: inherit;
  color: inherit;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

select,
button {
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

button:disabled {
  cursor: default;
  opacity: 0.52;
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
.display-area,
form,
.feedback,
.replies section {
  display: flex;
  flex-direction: column;
  gap: 0.7em;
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
.display-area > * {
  flex-shrink: 0;
}

.display-area {
  gap: 0.4em;
}

.head {
  color: var(--accent);
}

.head strong {
  padding: 0.17em 0.6em;
  background: var(--mint);
  border-radius: var(--small);
}

.display-area :deep(.gas-vessel) {
  max-height: 34vh;
}

.display-area :deep(.gas-chart) {
  max-height: 19vh;
}

.player {
  flex-wrap: wrap;
}

.controls,
.pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.55em 1.25em;
  align-items: center;
}

label {
  font-weight: 600;
  white-space: nowrap;
}

.controls b {
  min-width: 5.6em;
  color: var(--accent);
  text-align: right;
}

.controls input {
  min-width: 0;
  padding: 0;
  margin: 0;
  accent-color: var(--accent);
  cursor: pointer;
}

.controls small {
  font-size: 0.88em;
}

.controls button,
.options button,
select,
input,
.tabs {
  flex: 1;
}

input {
  text-align: center;
}

textarea {
  resize: vertical;
}

.feedback,
.summary {
  padding: 0.8em;
  color: var(--accent);
  background: var(--mint);
  border-radius: var(--small);
}

.feedback p {
  color: var(--ink);
}

.feedback.retry {
  color: rgb(151 62 13);
  background: rgb(255 239 218);
}

.tabs {
  min-width: 0;
  overflow: auto;
}

.tabs button {
  flex: none;
}

.pair section {
  min-width: 0;
}

.history {
  gap: 0.36em;
  padding-block: 0.75em;
}

.history :deep(.gas-vessel) {
  max-height: 22vh;
}

.history :deep(.gas-chart) {
  max-height: 17vh;
}

.history button {
  padding: 0.3em 0.57em;
}

.summary,
.replies .feedback {
  padding: 0.35em 0.6em;
}

.replies {
  align-items: start;
}

.replies section,
.replies .feedback {
  gap: 0.2em;
}

@media (max-height: 780px) {
  article,
  aside {
    gap: 0.52em;
    padding: 12px;
  }

  .history {
    gap: 0.32em;
  }

  .history :deep(.gas-vessel) {
    max-height: 20vh;
  }

  .history :deep(.gas-chart) {
    max-height: 16vh;
  }

  .replies {
    font-size: 0.95em;
  }
}

@media (max-width: 1180px) {
  .gas {
    grid-template-columns: minmax(0, 1fr) 320px;
    column-gap: 9px;
  }

  button,
  select {
    padding: 0.4em 0.45em;
  }

  .line,
  .controls label {
    gap: 0.36em;
  }

  .player {
    font-size: 0.95em;
  }

  .controls,
  .pair {
    column-gap: 0.9em;
  }

  .history .head {
    font-size: 0.89em;
  }
}

.history.enlarged :deep(.gas-vessel) {
  max-height: 30vh;
}

.history.enlarged :deep(.gas-chart) {
  max-height: 27vh;
}
</style>
