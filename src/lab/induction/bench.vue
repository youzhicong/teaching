<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Entry, Setup, Swing } from './model';

import { computed, onBeforeUnmount, onDeactivated, ref, watch } from 'vue';

import { signed } from '../impact/model';
import { validNumber } from '../investigate/model';
import { downloadLesson } from '../workshop/lesson-log';
import Apparatus from './apparatus.vue';
import {
  compare,
  durations,
  evaluate,
  flux,
  fresh,
  paths,
  peak,
  reading,
  sample,
  scale,
  settings,
  swings,
} from './model';
import { apparatus, report, restore } from './record';
import Trace from './trace.vue';

const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  lesson: Lesson;
}>();
const emit = defineEmits<{ select: [number] }>();
const s = ref<Setup>(fresh());
const prediction = ref<'' | Swing>('');
const answer = ref('');
const reason = ref('');
const submitted = ref<Entry>();
const result = computed(() => submitted.value && evaluate(submitted.value));
const covered = ref(false);
const comparing = ref(false);
const entries = ref<Entry[]>([]);
const selected = ref<number[]>([]);
const confirm = ref(false);
const localOnly = ref(false);
const key = 'ganxue-induction-v1-' + props.lesson.scene;
const rows = computed(() =>
  selected.value.map((i) => entries.value[i]).filter((r): r is Entry => !!r),
);
const summary = computed(() => {
  const [a, b] = rows.value;
  if (covered.value) {
    return '先比较两组的预测，再点「揭晓结果」查看曲线和核对意见。';
  }
  return a && b ? compare(a, b) : '任选两条记录，按相同的时间和电压刻度比较。';
});
const limit = computed(() => Math.max(0, ...rows.value.map(peak)));
const period = computed(() =>
  comparing.value
    ? Math.max(1, ...rows.value.map((r) => r.duration))
    : s.value.duration,
);
const elapsed = ref(0);
const live = computed(() => sample(s.value, elapsed.value / s.value.duration));
const playing = ref(false);
let frame = 0;
function pause() {
  cancelAnimationFrame(frame);
  playing.value = false;
}
function seek(ms: number) {
  pause();
  elapsed.value = ms;
}
function play() {
  if (playing.value) {
    pause();
    return;
  }
  if (elapsed.value >= period.value) {
    elapsed.value = 0;
  }
  playing.value = true;
  const base = performance.now() - elapsed.value * 20;
  function animate(now: number) {
    elapsed.value = Math.max(0, Math.min(period.value, (now - base) / 20));
    if (elapsed.value >= period.value) {
      pause();
      return;
    }
    frame = requestAnimationFrame(animate);
  }
  frame = requestAnimationFrame(animate);
}
onBeforeUnmount(pause);
onDeactivated(pause);
const label = computed(() => {
  if (playing.value) {
    return '暂停演示';
  }
  if (elapsed.value === 0) {
    return '开始演示';
  }
  return elapsed.value >= period.value ? '重新演示' : '继续演示';
});
function resetInput() {
  prediction.value = '';
  answer.value = '';
  reason.value = '';
  submitted.value = undefined;
  seek(0);
}
watch([s, () => props.active], resetInput, { deep: true, flush: 'sync' });
watch(
  [prediction, answer, reason],
  () => {
    submitted.value = undefined;
  },
  { flush: 'sync' },
);
function move(start: number, end: number) {
  s.value = { ...s.value, start, end };
}
function recent() {
  const n = entries.value.length;
  selected.value = Array.from(
    { length: Math.min(2, n) },
    (_, i) => n - Math.min(2, n) + i,
  );
}
try {
  entries.value = restore(sessionStorage.getItem(key));
  recent();
} catch {
  localOnly.value = true;
}
function persist() {
  try {
    sessionStorage.setItem(key, JSON.stringify(entries.value));
    localOnly.value = false;
  } catch {
    localOnly.value = true;
  }
}
const valid = computed(
  () => !!prediction.value && validNumber(answer.value) && !submitted.value,
);
const submitLabel = computed(() => {
  if (submitted.value) {
    return '已记录 · 修改后可再试';
  }
  return covered.value ? '记录预测' : '核对并记录';
});
function submit() {
  if (!valid.value || !prediction.value) {
    return;
  }
  const row: Entry = {
    ...s.value,
    group: props.groups.find((g) => g.slot === props.active)?.group ?? '本组',
    answer: Number(answer.value),
    prediction: prediction.value,
    reason: reason.value.trim(),
  };
  entries.value.push(row);
  submitted.value = row;
  recent();
  persist();
}
function next() {
  const index = props.groups.findIndex((g) => g.slot === props.active);
  const group = props.groups[(index + 1) % props.groups.length];
  if (group) {
    emit('select', group.slot);
  }
}
function toggleComparison() {
  comparing.value = !comparing.value;
  confirm.value = false;
  seek(comparing.value ? period.value : 0);
}
function pick(i: number) {
  selected.value = selected.value.includes(i)
    ? selected.value.filter((n) => n !== i)
    : [...selected.value.slice(-1), i];
  seek(period.value);
}
function replay(r: Entry) {
  comparing.value = false;
  confirm.value = false;
  s.value = apparatus(r);
}
function clear() {
  entries.value = [];
  recent();
  persist();
  toggleComparison();
  resetInput();
}
function download() {
  downloadLesson(
    props.lesson.title + '-感应实验.html',
    report(props.lesson, entries.value),
    'text/html',
  );
}
</script>

<template>
  <div class="induction">
    <div class="tools">
      <b>感应实操</b>
      <template v-if="!comparing">
        <button
          v-for="path in paths"
          :key="path.name"
          :aria-pressed="s.start === path.start && s.end === path.end"
          @click="move(path.start, path.end)"
        >
          {{ path.name }}
        </button>
        <button @click="s = fresh()">复位装置</button>
      </template>
      <button class="cover" :aria-pressed="covered" @click="covered = !covered">
        {{ covered ? '揭晓结果' : '暂不揭晓' }}
      </button>
      <button
        class="compare"
        :disabled="!entries.length"
        @click="toggleComparison"
      >
        {{ comparing ? '回到装置' : `分组对照 · ${entries.length}` }}
      </button>
      <button :disabled="!entries.length" @click="download">导出实验</button>
    </div>
    <template v-if="!comparing">
      <section class="experiment">
        <div class="headline">
          <h2>表针不偏转，线圈中就没有电动势吗？</h2>
          <button :aria-pressed="!s.closed" @click="s.closed = !s.closed">
            {{ s.closed ? '断开开关' : '闭合开关' }}
          </button>
        </div>
        <Apparatus
          :start="s.start"
          :end="s.end"
          :position="live.position"
          :turns="s.turns"
          :polarity="s.polarity"
          :closed="s.closed"
          :current="live.current"
          :full-scale="scale(s)"
          :locked="playing"
          @start="s.start = $event"
          @end="s.end = $event"
          @toggle="s.closed = !s.closed"
        />
        <div class="positions">
          <label
            >起点<input
              v-model.number="s.start"
              aria-label="磁铁起点"
              type="range"
              min="-100"
              max="100"
              step="5"
            /><b>{{ s.start }}</b></label
          >
          <button title="交换起点与终点" @click="move(s.end, s.start)">
            交换起终点
          </button>
          <label
            >终点<input
              v-model.number="s.end"
              aria-label="磁铁终点"
              type="range"
              min="-100"
              max="100"
              step="5"
            /><b>{{ s.end }}</b></label
          >
        </div>
        <div class="meters" aria-label="即时模拟读数">
          <b>Φ {{ signed(live.flux) }} mWb</b>
          <b>瞬时 E {{ signed(live.emf) }} V</b>
          <b>电流 {{ signed(live.current, 1) }} mA</b>
        </div>
        <Trace :setup="s" :elapsed="elapsed" />
        <p class="steps">
          拖磁铁设终点，拖标记设起点。点「开始演示」观察。中心为
          0，向右为磁通正方向，右偏为正。
        </p>
      </section>
      <aside>
        <div class="line">
          <select
            aria-label="感应实验小组"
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
        <div class="conditions">
          <label
            >匝数<input
              v-model.number="s.turns"
              aria-label="线圈匝数"
              type="range"
              min="10"
              max="200"
              step="10"
            /><b>{{ s.turns }} 匝</b></label
          >
          <div class="line">
            <label
              >用时<select v-model.number="s.duration" aria-label="运动用时">
                <option v-for="d in durations" :key="d" :value="d">
                  {{ d }} ms
                </option>
              </select></label
            >
            <button
              aria-label="翻转磁极"
              @click="s.polarity = s.polarity === 1 ? -1 : 1"
            >
              翻转磁极 · {{ s.polarity === 1 ? 'N' : 'S' }} 朝右
            </button>
          </div>
          <p>
            每匝 Φ {{ signed(flux(s.start, s.polarity), 4) }} →
            {{ signed(flux(s.end, s.polarity), 4) }} mWb
          </p>
        </div>
        <form @submit.prevent="submit">
          <h3>先猜表针走向，再算全程平均值</h3>
          <div class="fields">
            <label
              >电流表
              <select v-model="prediction" aria-label="预测表针走向">
                <option value="" disabled>请选择</option>
                <option v-for="swing in swings" :key="swing" :value="swing">
                  {{ swing }}
                </option>
              </select>
            </label>
            <label
              >平均电动势 / V
              <input
                v-model.trim="answer"
                aria-label="预测平均电动势"
                maxlength="20"
                inputmode="decimal"
                placeholder="带符号，保留两位"
              />
            </label>
          </div>
          <textarea
            v-model="reason"
            aria-label="感应实验理由"
            placeholder="说说判断依据（选填，可由教师代录）"
            rows="2"
            maxlength="300"
          ></textarea>
          <button class="primary" :disabled="!valid">{{ submitLabel }}</button>
        </form>
        <p v-if="localOnly" role="status">暂存失败，请在离开本课前导出记录。</p>
        <div aria-live="polite">
          <p v-if="covered">暂不公布核对结果。可换组记录后再揭晓。</p>
          <div
            v-else-if="result"
            class="verdict"
            :class="{ retry: !result.pass }"
          >
            <strong
              >{{ result.actual }} ·
              {{ result.matched ? '走向正确' : '再看走向' }} ·
              {{ result.numeric ? '均值正确' : '重算均值' }}</strong
            >
            <p>{{ reading(s) }}</p>
            <p>{{ result.message }}</p>
          </div>
          <p v-else>
            平均 E = −NΔΦ / Δt。总电阻固定为 100
            Ω，采用对称磁通模型，忽略自感与指针惯性。
          </p>
        </div>
      </aside>
    </template>
    <template v-else>
      <section class="history">
        <div class="headline">
          <h2>同一时间轴对照</h2>
          <div class="choices">
            <button
              v-for="(r, i) in entries"
              :key="i"
              :aria-pressed="selected.includes(i)"
              @click="pick(i)"
            >
              {{ i + 1 }} · {{ r.group }}
            </button>
          </div>
          <button @click="confirm = !confirm">
            {{ confirm ? '取消' : '清空感应记录' }}
          </button>
          <button v-if="confirm" @click="clear">确认清空</button>
        </div>
        <p>{{ summary }}</p>
        <div class="pair">
          <article v-for="(row, i) in rows" :key="selected[i]">
            <div class="headline">
              <h3>{{ (selected[i] ?? 0) + 1 }} · {{ row.group }}</h3>
              <button @click="replay(row)">恢复条件</button>
            </div>
            <p>{{ settings(row) }}</p>
            <template v-if="!covered">
              <Apparatus
                v-bind="apparatus(row)"
                :position="sample(row, elapsed / row.duration).position"
                :current="sample(row, elapsed / row.duration).current"
                :full-scale="Math.max(...rows.map(scale))"
                locked
              />
              <Trace
                :setup="row"
                :elapsed="elapsed"
                :span="period"
                :limit="limit"
              />
            </template>
            <b>预测 · {{ row.prediction }}，{{ signed(row.answer) }} V</b>
            <p v-if="row.reason" class="reason">{{ row.reason }}</p>
            <div
              v-if="!covered"
              class="verdict"
              :class="{ retry: !evaluate(row).pass }"
            >
              <strong>{{ evaluate(row).actual }} · {{ reading(row) }}</strong>
              <p>{{ evaluate(row).message }}</p>
            </div>
          </article>
        </div>
      </section>
    </template>
    <div class="transport">
      <button
        class="primary"
        :disabled="comparing && (covered || !rows.length)"
        @click="play"
      >
        {{ label }}
      </button>
      <button @click="seek(0)">回起点</button>
      <input
        aria-label="感应实验时间"
        type="range"
        min="0"
        :max="period"
        step=".5"
        :value="elapsed"
        @input="seek(($event.target as HTMLInputElement).valueAsNumber)"
      />
      <b>{{ elapsed.toFixed(1) }} / {{ period }} ms</b>
      <span>{{ playing ? '慢放 1/20 倍' : '拖动逐帧观察' }}</span>
    </div>
  </div>
</template>
<style scoped>
.induction {
  --wash: rgb(243 246 236);
  --copper: rgb(176 71 15);
  --warning: rgb(255 240 220);

  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  grid-template-columns: minmax(0, 1fr) clamp(340px, 29vw, 555px);
  gap: 12px 16px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.induction :deep(*) {
  box-sizing: border-box;
}

.tools,
.transport,
.line,
.headline,
.positions,
.meters,
label,
.choices {
  display: flex;
  gap: 0.65em;
  align-items: center;
}

.tools,
.transport,
.history {
  grid-column: 1/-1;
}

.tools > b {
  margin-right: 1em;
  font:
    700 1.3em STZhongsong,
    SimSun,
    serif;
}

.cover {
  margin-left: auto;
}

button,
select,
input,
textarea {
  padding: 0.48em 0.72em;
  font: inherit;
  color: inherit;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

input,
textarea,
select {
  min-width: 0;
}

input,
textarea {
  width: 100%;
}

textarea {
  min-height: 3em;
  resize: vertical;
}

button,
select {
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

button:enabled:hover,
button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

button.primary {
  color: var(--ivory);
  background: var(--accent);
  border-color: var(--accent);
}

button.primary:hover:enabled {
  color: var(--ivory);
  background: var(--ink);
}

button:disabled {
  cursor: default;
  opacity: 0.55;
}

section,
aside,
.transport {
  padding: clamp(14px, 1.3vw, 30px);
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

section,
aside {
  display: flex;
  flex-direction: column;
  gap: 0.75em;
  min-width: 0;
  overflow: auto;
}

.experiment {
  justify-content: safe center;
}

.experiment > * {
  flex-shrink: 0;
}

.experiment :deep(.induction-apparatus) {
  max-height: 30vh;
}

.experiment :deep(.induction-trace) {
  max-height: 16vh;
}

.transport {
  padding: 0.6em 1.1em;
}

.transport b {
  min-width: 8em;
  text-align: right;
}

.transport span {
  min-width: 7.5em;
  font-size: 0.9em;
  color: var(--muted);
  text-align: center;
}

.headline,
.line,
.meters {
  justify-content: space-between;
}

.line > select {
  flex: 1;
}

.headline h2 {
  margin-right: auto;
}

h2,
h3,
p {
  margin: 0;
}

h2 {
  font-size: 1.22em;
}

h3 {
  font-size: 1.06em;
}

p {
  line-height: 1.55;
  color: var(--muted);
  overflow-wrap: anywhere;
}

.steps,
.conditions p {
  font-size: 0.92em;
}

label {
  white-space: nowrap;
}

input[type='range'] {
  flex: 1;
  min-width: 0;
  padding: 0;
  accent-color: var(--accent);
}

.positions label {
  flex: 1;
  min-width: 0;
}

.positions b {
  min-width: 2.6em;
  text-align: right;
}

.meters {
  font-size: 1.03em;
  color: var(--accent);
}

.meters b:nth-child(2) {
  color: var(--copper);
}

.conditions,
.verdict {
  padding: 0.8em;
  background: var(--wash);
  border-radius: var(--small);
}

.conditions,
form,
.fields {
  display: grid;
  gap: 0.68em;
}

.conditions label b {
  min-width: 3.5em;
  text-align: right;
}

.fields {
  grid-template-columns: minmax(0, 0.86fr) minmax(0, 1.14fr);
}

.fields label {
  display: grid;
  gap: 0.25em;
  min-width: 0;
  font-weight: 600;
}

.fields input,
.fields select,
textarea {
  background: var(--wash);
}

.verdict {
  color: var(--accent);
  background: var(--mint);
}

.verdict p {
  margin-top: 0.28em;
  color: var(--ink);
}

.verdict.retry {
  color: var(--copper);
  background: var(--warning);
}

.pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.pair article {
  display: flex;
  flex-direction: column;
  gap: 0.5em;
  min-width: 0;
  padding: 0.8em;
  overflow-wrap: anywhere;
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.pair :deep(.induction-apparatus) {
  max-height: 22vh;
}

.pair :deep(.induction-trace) {
  max-height: 14vh;
}

.choices {
  flex: 1;
  min-width: 0;
  overflow-x: auto;
}

.history > .headline {
  flex-shrink: 0;
}

.pair .verdict {
  padding: 0.45em 0.65em;
}

.reason {
  padding-left: 0.75em;
  white-space: pre-wrap;
  border-left: 3px solid var(--accent);
}

@media (max-height: 820px) {
  .induction {
    gap: 8px 12px;
  }

  .experiment,
  aside,
  .history {
    gap: 8px;
    padding: 10px 14px;
  }

  .positions button,
  .headline button,
  .transport button {
    padding: 0.33em 0.7em;
  }

  .transport {
    padding: 0.4em 0.9em;
  }

  .conditions,
  form {
    gap: 8px;
  }

  .conditions,
  .verdict {
    padding: 0.58em 0.75em;
  }

  .pair article {
    gap: 0.32em;
    padding: 0.45em 0.6em;
  }

  .verdict p {
    margin-top: 0.14em;
    line-height: 1.45;
  }

  .pair :deep(.induction-apparatus) {
    max-height: 19vh;
  }

  .pair :deep(.induction-trace) {
    max-height: 11vh;
  }
}

@media (max-width: 1150px) {
  .tools,
  .positions,
  .line {
    gap: 7px;
  }

  .tools > b {
    margin-right: 0;
  }

  .tools button,
  .line button,
  .positions button {
    padding-inline: 0.55em;
  }

  .steps {
    font-size: 0.87em;
  }
}
</style>
