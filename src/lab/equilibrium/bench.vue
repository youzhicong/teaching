<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Direction, Setup } from './model';
import type { Attempt } from './record';

import { computed, onDeactivated, ref, watch } from 'vue';

import { useIntervalFn } from '@vueuse/core';

import { validNumber } from '../investigate/model';
import { useExperimentRecords } from '../workshop/experiment-records';
import { downloadLesson } from '../workshop/lesson-log';
import Curve from './curve.vue';
import { compare, constants, directions, evaluate, fresh } from './model';
import {
  apparatus,
  assumption,
  conclusion,
  momentName,
  report,
  restore,
  settings,
} from './record';
import Vessel from './vessel.vue';

const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  lesson: Lesson;
}>();
const emit = defineEmits<{ select: [number] }>();
const { entries, selected, temporary, append, choose, empty } =
  useExperimentRecords('ganxue-equilibrium-v1-' + props.lesson.scene, restore);
const setup = ref<Setup>(fresh(props.lesson.scene));
const moment = ref<null | number>(0);
const comparing = ref(false);
const clearing = ref(false);
const masked = ref(false);
const still = ref(false);
const prediction = ref<'' | Direction>('');
const answer = ref('');
const reason = ref('');
const submitted = ref<Attempt>();
const feedback = computed(() => submitted.value && evaluate(submitted.value));
const presets = [
  { label: '只加 A', addA: 0.6 },
  { label: '只加 B', addB: 0.6 },
  { label: '加水稀释', volume: 2 },
  { label: '只加催化剂', catalyst: true },
];
const presetBase = { addA: 0, addB: 0, catalyst: false, volume: 1 };
const timeline = [
  { t: -1, label: '原平衡' },
  { t: 0, label: '操作瞬间' },
  { t: 1, label: 't = 1' },
  { t: null, label: '新平衡' },
];
const { pause, resume, isActive } = useIntervalFn(
  () => {
    const t = moment.value;
    if (t === null || t >= 12) {
      moment.value = null;
      pause();
    } else {
      moment.value = t < 0 ? 0 : Math.round(t * 10 + 1) / 10;
    }
  },
  65,
  { immediate: false },
);
onDeactivated(pause);
function seek(t: null | number) {
  if (masked.value) {
    return;
  }
  pause();
  moment.value = t;
}
function run() {
  if (isActive.value) {
    pause();
    return;
  }
  if (masked.value) {
    return;
  }
  if (moment.value === null || moment.value === 12 || moment.value === -1) {
    moment.value = 0;
  }
  still.value = false;
  resume();
}
function freeze() {
  pause();
  still.value = !still.value;
}
function cover() {
  pause();
  masked.value = !masked.value;
  moment.value = 0;
}
function resetReply() {
  answer.value = '';
  reason.value = '';
  prediction.value = '';
  submitted.value = undefined;
}
watch(
  setup,
  () => {
    pause();
    moment.value = 0;
    resetReply();
  },
  { deep: true, flush: 'sync' },
);
watch(
  () => props.active,
  () => {
    pause();
    resetReply();
  },
);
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

function preset(values: Partial<Setup>) {
  setup.value = apparatus({ ...presetBase, k: setup.value.k, ...values });
}
const correction = computed(() => {
  const { addA, addB, catalyst, volume } = setup.value;
  if (catalyst) {
    return { label: '去掉催化剂复测', values: { catalyst: false } };
  }
  if (volume !== 1) {
    return { label: '不加水复测', values: { volume: 1 } };
  }
  if (addA !== addB) {
    return {
      label: '互换 A、B 加入量复测',
      values: { addA: addB, addB: addA },
    };
  }
  return { label: '加入催化剂复测', values: { catalyst: true } };
});
const ready = computed(
  () =>
    !isActive.value &&
    !submitted.value &&
    !!prediction.value &&
    validNumber(answer.value) &&
    Number(answer.value) >= 0,
);
const submitLabel = computed(() => {
  if (submitted.value) {
    return '已记录 · 修改后可再试';
  }
  return masked.value ? '记录预测' : '核对并记录';
});
function record() {
  if (!ready.value || !prediction.value) {
    return;
  }
  const row: Attempt = {
    ...apparatus(setup.value),
    moment: moment.value,
    group:
      props.groups.find((g) => g.slot === props.active)?.group.trim() || '本组',
    prediction: prediction.value,
    answer: Number(answer.value),
    reason: reason.value.trim(),
  };
  append(row);
  submitted.value = row;
}
const pair = computed(() =>
  selected.value.flatMap((index) => {
    const row = entries.value[index];
    return row ? [{ index, row, result: evaluate(row) }] : [];
  }),
);
const summary = computed(() => {
  if (masked.value) {
    return '先讨论操作瞬间的 Q 和 K，再揭晓曲线与平衡方向。';
  }
  const [a, b] = pair.value;
  return a && b
    ? compare(a.row, b.row)
    : '选择两次操作，观察同一时刻的两条 B 浓度曲线。';
});
const replayTime = ref<null | number>(0);
const enlarged = ref(false);
function selectRecord(index: number) {
  pause();
  choose(index);
  if (!selected.value.length) {
    enlarged.value = false;
  }
}
function history() {
  pause();
  enlarged.value = false;
  clearing.value = false;
  comparing.value = !comparing.value;
  if (comparing.value) {
    replayTime.value = moment.value;
    moment.value = 0;
  } else {
    moment.value = masked.value ? 0 : replayTime.value;
  }
}
function recover(row: Attempt) {
  history();
  setup.value = apparatus(row);
  moment.value = masked.value ? 0 : row.moment;
}
function clear() {
  empty();
  resetReply();
  history();
}
function save() {
  downloadLesson(
    props.lesson.title + '-平衡实操.html',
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
  <section class="eq-bench">
    <header class="line">
      <b>平衡实操</b>
      <template v-if="!comparing">
        <button v-for="p in presets" :key="p.label" @click="preset(p)">
          {{ p.label }}
        </button>
        <button @click="setup = fresh(lesson.scene)">复位</button>
      </template>
      <button class="cover" :aria-pressed="masked" @click="cover">
        {{ masked ? '揭晓结果' : '暂不揭晓' }}
      </button>
      <button :disabled="!entries.length" @click="history">
        {{ comparing ? '回到实验台' : `分组对照 · ${entries.length}` }}
      </button>
      <button
        :disabled="!entries.length"
        title="含所有小组的答案与揭晓后的读数"
        @click="save"
      >
        导出实验
      </button>
    </header>
    <article :class="[comparing ? 'history' : 'stage', { enlarged }]">
      <div v-if="comparing" class="line">
        <h2>同步回放</h2>
        <div class="choices">
          <button
            v-for="(entry, i) in entries"
            :key="i"
            :aria-pressed="selected.includes(i)"
            @click="selectRecord(i)"
          >
            {{ i + 1 }} · {{ entry.group }}
          </button>
        </div>
        <button
          v-if="pair.length"
          :aria-pressed="enlarged"
          @click="enlarged = !enlarged"
        >
          {{ enlarged ? '显示作答' : '放大装置' }}
        </button>
        <button @click="clearing = !clearing">
          {{ clearing ? '取消' : '清空平衡记录' }}
        </button>
        <button v-if="clearing" @click="clear">确认清空</button>
      </div>
      <div v-if="!comparing || pair.length" class="evidence">
        <template v-if="!comparing">
          <div class="line headline">
            <h2>A ⇌ B</h2>
            <b>{{ settings(setup) }}</b>
            <b class="badge">{{ momentName(moment) }}</b>
          </div>
          <Vessel
            :setup="setup"
            :time="moment"
            :masked="masked"
            :paused="still"
          />
          <Curve :setup="setup" :time="moment" :masked="masked" @seek="seek" />
        </template>
        <template v-else>
          <div class="pair">
            <section v-for="({ row, index }, i) in pair" :key="index">
              <div class="line headline">
                <b>{{ i ? '②' : '①' }} {{ row.group }}</b>
                <span>{{ settings(row) }}</span>
              </div>
              <Vessel
                :setup="row"
                :time="moment"
                :masked="masked"
                :paused="still"
              />
            </section>
          </div>
          <Curve
            v-if="pair[0]"
            :setup="pair[0].row"
            :compare="pair[1]?.row"
            :time="moment"
            :masked="masked"
            @seek="seek"
          />
        </template>
      </div>
      <div v-if="!comparing || pair.length" class="line playback">
        <template v-if="!masked">
          <button class="primary" @click="run">
            {{ isActive ? '暂停演示' : '开始演示' }}
          </button>
          <button
            v-for="p in timeline"
            :key="p.label"
            :aria-pressed="moment === p.t"
            @click="seek(p.t)"
          >
            {{ p.label }}
          </button>
          <b v-if="comparing">{{ momentName(moment) }}</b>
        </template>
        <small v-else>已停在操作瞬间，先比较 Q 和 K，预测变化方向。</small>
        <button class="cover" :aria-pressed="still" @click="freeze">
          {{ still ? '继续粒子运动' : '定格粒子' }}
        </button>
      </div>
      <template v-if="!comparing">
        <div class="controls">
          <label v-for="key in ['addA', 'addB'] as const" :key="key">
            {{ key === 'addA' ? '加 A' : '加 B' }}
            <input
              v-model.number="setup[key]"
              type="range"
              :aria-label="key === 'addA' ? '加入 A 的量' : '加入 B 的量'"
              min="0"
              max="1.5"
              step="0.05"
            />
            <b>{{ setup[key].toFixed(2) }} mol</b>
          </label>
          <label
            >总体积
            <input
              v-model.number="setup.volume"
              type="range"
              aria-label="加水后总体积"
              min="1"
              max="2"
              step="0.1"
            />
            <b>{{ setup.volume.toFixed(1) }} L</b>
          </label>
          <div class="line">
            <label class="line"
              >K
              <select v-model.number="setup.k" aria-label="平衡常数 K">
                <option v-for="k in constants" :key="k" :value="k">
                  {{ k }}
                </option>
              </select>
            </label>
            <button
              :aria-pressed="setup.catalyst"
              @click="setup.catalyst = !setup.catalyst"
            >
              {{ setup.catalyst ? '已加催化剂 · ×3' : '加入催化剂' }}
            </button>
          </div>
        </div>
      </template>
      <template v-else>
        <p class="summary">{{ summary }}</p>
        <div v-if="!enlarged" class="pair replies">
          <section v-for="{ row, result, index } in pair" :key="index">
            <div class="line">
              <b
                >{{ row.group }} · {{ directions[row.prediction] }} ·
                {{ row.answer }} mol/L</b
              >
              <button @click="recover(row)">恢复条件</button>
            </div>
            <p v-if="row.reason">{{ row.reason }}</p>
            <div
              v-if="!masked"
              class="feedback"
              :class="{ retry: !result.correct }"
            >
              <b
                >{{ result.correct ? '两项正确' : '建议复测' }} · 操作瞬间
                {{ conclusion(row) }}</b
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
          aria-label="平衡实验小组"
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
        <h2>操作后，平衡向哪边移动？</h2>
        <p>
          原平衡体积 1 L，A 和 B 共 1.50 mol。用操作瞬间的 Q = c(B) / c(A)
          判断。
        </p>
        <div class="options">
          <button
            v-for="(name, id) in directions"
            :key="id"
            type="button"
            :aria-pressed="prediction === id"
            @click="prediction = id"
          >
            {{ name }}
          </button>
        </div>
        <label class="line"
          >新平衡 c(B)
          <input
            v-model.trim="answer"
            aria-label="预测新平衡浓度"
            maxlength="20"
            inputmode="decimal"
            placeholder="保留两位小数"
          />
          mol/L
        </label>
        <textarea
          v-model="reason"
          aria-label="平衡实验理由"
          maxlength="300"
          rows="2"
          placeholder="操作前后，哪个浓度先变了？你用哪两个时刻来判断方向？"
        ></textarea>
        <button class="primary" :disabled="!ready">{{ submitLabel }}</button>
      </form>
      <small v-if="temporary">当前标签页无法暂存，请离开前导出。</small>
      <div v-if="masked" class="feedback" role="status">
        <b>{{ submitted ? '预测已记录' : '先独立预测，再揭晓曲线' }}</b>
        <p>可让下一组换一种加料方式，保持总加入量相同，再比较两组的终点。</p>
      </div>
      <div
        v-else-if="feedback"
        class="feedback"
        :class="{ retry: !feedback.correct }"
        role="status"
      >
        <b>{{ feedback.correct ? '两项正确' : '再试一次' }} · 操作瞬间</b>
        <p>{{ conclusion(setup) }}</p>
        <p>{{ feedback.feedback }}</p>
        <button @click="setup = { ...setup, ...correction.values }">
          {{ correction.label }}
        </button>
      </div>
      <div v-else class="feedback">
        <b>终点相同，方向也相同吗？</b>
        <p>
          分别只加 0.60 mol A 和 B。拖动曲线，把操作瞬间与新平衡放在一起看。
        </p>
        <small>{{ assumption }}</small>
      </div>
    </aside>
  </section>
</template>
<style scoped>
.eq-bench {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(335px, 29vw, 526px);
  gap: clamp(8px, 1.2vh, 16px) 14px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.eq-bench :deep(*) {
  box-sizing: border-box;
}

header,
.history {
  grid-column: 1/-1;
}

h2,
p {
  margin: 0;
}

h2,
header > b {
  font-size: 1.17em;
}

p,
small {
  line-height: 1.5;
  color: var(--muted);
  overflow-wrap: anywhere;
}

small {
  font-size: 0.91em;
}

.line,
.controls label,
.choices {
  display: flex;
  gap: 0.6em;
  align-items: center;
}

.line {
  justify-content: space-between;
}

.cover {
  margin-left: auto;
}

button,
select,
input,
textarea {
  min-width: 0;
  padding: 0.43em 0.66em;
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

button:disabled {
  cursor: default;
  opacity: 0.5;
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
form,
.evidence,
.feedback,
.replies section {
  display: flex;
  flex-direction: column;
  gap: 0.62em;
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

.stage {
  justify-content: safe center;
}

article > *,
aside > *,
.evidence > * {
  flex-shrink: 0;
}

.evidence {
  gap: 0.35em;
}

.headline {
  font-size: 0.98em;
  color: var(--accent);
}

.headline h2 {
  min-width: max-content;
  color: var(--ink);
}

.badge {
  padding: 0.15em 0.6em;
  white-space: nowrap;
  background: var(--mint);
  border-radius: var(--small);
}

.stage :deep(.eq-vessel) {
  max-height: 34vh;
}

.stage :deep(.eq-curve) {
  max-height: 19vh;
}

.controls,
.pair,
.options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.45em 1.4em;
}

.options {
  grid-template-columns: repeat(3, 1fr);
  gap: 0.4em;
}

.controls label,
.playback {
  font-weight: 600;
}

.controls b {
  min-width: 5.25em;
  color: var(--accent);
  text-align: right;
}

select,
input,
.choices {
  flex: 1;
}

input[type='range'] {
  padding: 0;
  margin: 0;
  accent-color: var(--accent);
  cursor: pointer;
}

.controls .line > * {
  flex: 1;
}

.playback {
  justify-content: flex-start;
}

form label {
  font-weight: 600;
  white-space: nowrap;
}

form input {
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
  color: rgb(152 62 12);
  background: rgb(255 239 218);
}

.choices {
  overflow: auto;
}

.history {
  gap: 0.38em;
  padding-block: 0.7em;
}

.history :deep(.eq-vessel) {
  max-height: 23vh;
}

.history :deep(.eq-curve) {
  max-height: 17vh;
}

.replies section {
  gap: 0.2em;
}

.replies .feedback,
.summary {
  padding: 0.35em 0.6em;
}

.history button {
  padding: 0.28em 0.56em;
}

@media (max-height: 780px) {
  article,
  aside {
    gap: 0.5em;
    padding: 12px;
  }

  .history {
    gap: 0.32em;
  }

  .history :deep(.eq-vessel) {
    max-height: 21vh;
  }

  .history :deep(.eq-curve) {
    max-height: 16vh;
  }

  .replies {
    font-size: 0.95em;
  }
}

.history.enlarged :deep(.eq-vessel) {
  max-height: 30vh;
}

.history.enlarged :deep(.eq-curve) {
  max-height: 27vh;
}

@media (max-width: 1180px) {
  .eq-bench {
    grid-template-columns: minmax(0, 1fr) 320px;
    column-gap: 9px;
  }

  button,
  select {
    padding: 0.38em 0.42em;
  }

  .line,
  .controls label,
  .choices {
    gap: 0.4em;
  }

  .controls,
  .pair {
    column-gap: 1em;
  }

  .headline {
    font-size: 0.9em;
  }
}
</style>
