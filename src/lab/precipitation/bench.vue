<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Dose, Entry, Excess, Ion } from './model';

import { computed, onBeforeUnmount, onDeactivated, ref, watch } from 'vue';

import { validNumber } from '../investigate/model';
import { downloadLesson } from '../workshop/lesson-log';
import {
  canAdd,
  compare,
  correction,
  labels,
  options,
  presets,
  reading,
  state,
} from './model';
import Reaction from './reaction.vue';
import { report, restore, review } from './record';

const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  lesson: Lesson;
}>();
const emit = defineEmits<{ select: [number] }>();
const storageKey = 'ganxue-precipitation-v1-' + props.lesson.scene;
const stored = ref(true);
const entries = ref<Entry[]>([]);
try {
  entries.value = restore(sessionStorage.getItem(storageKey));
} catch {
  stored.value = false;
}
const selected = ref<number[]>([]);
const comparing = ref(false);
const clearing = ref(false);
const covered = ref(false);
const submitted = ref<Entry>();
const result = computed(() => submitted.value && review(submitted.value));
const answer = ref('');
const reason = ref('');
const excess = ref<'' | Excess>('');
const micro = ref(false);
const notice = ref('');
const amount = ref(2);
const start = ref<Dose[]>(presets[1]?.steps ?? []);
const steps = ref<Dose[]>([...start.value]);
const remedy = computed(() => correction(steps.value));
const time = ref(steps.value.length);
const running = ref(false);
const pouring = ref(false);
const rows = computed(() =>
  selected.value.map((i) => entries.value[i]).filter((r): r is Entry => !!r),
);
const total = computed(() =>
  comparing.value
    ? Math.max(0, ...rows.value.map((r) => r.steps.length))
    : steps.value.length,
);
const complete = computed(() => !running.value && time.value === total.value);
const pairNote = computed(() => {
  const [a, b] = rows.value;
  if (covered.value) {
    return '先比较两组的操作和回答，再点「揭晓结果」。';
  }
  return a && b
    ? compare(a.steps, b.steps)
    : '请选择两次记录，按相同加液次数对照。';
});
let animation = 0;
function stop() {
  cancelAnimationFrame(animation);
  running.value = false;
}
function seek(n: number) {
  stop();
  pouring.value = false;
  time.value = Math.max(0, Math.min(n, total.value));
}
function finish() {
  seek(total.value);
}
function animate(single = false) {
  if (running.value) {
    stop();
    return;
  }
  if (!total.value) {
    return;
  }
  if (time.value >= total.value) {
    time.value = 0;
  }
  running.value = true;
  pouring.value = single;
  const speed = single ? 1300 : 1750;
  const base = performance.now() - time.value * speed;
  function tick(now: number) {
    time.value = Math.max(0, (now - base) / speed);
    if (time.value >= total.value) {
      finish();
      return;
    }
    animation = requestAnimationFrame(tick);
  }
  animation = requestAnimationFrame(tick);
}
onBeforeUnmount(stop);
onDeactivated(finish);
function reset() {
  answer.value = '';
  reason.value = '';
  excess.value = '';
  micro.value = false;
  submitted.value = undefined;
  notice.value = '';
  finish();
}
function setRecipe(list: Dose[]) {
  start.value = [...list];
  steps.value = [...list];
  reset();
}
function restart() {
  steps.value = [...start.value];
  reset();
}
watch(() => props.active, restart);
watch(
  [answer, reason, excess],
  () => {
    submitted.value = undefined;
  },
  { flush: 'sync' },
);
watch(covered, () => {
  micro.value = !covered.value && !!submitted.value;
});
function next() {
  const i = props.groups.findIndex((g) => g.slot === props.active);
  const group = props.groups[(i + 1) % props.groups.length];
  if (group) {
    emit('select', group.slot);
  }
}
function add(ion: Ion, value = amount.value) {
  if (!complete.value) {
    return;
  }
  const dose = { ion, amount: value };
  if (!canAdd(steps.value, dose)) {
    const rest = 10 - state(steps.value)[ion];
    notice.value =
      labels[ion] + ' 累计上限 10 mmol，最多还能加 ' + rest + ' mmol。';
    return;
  }
  const showing = micro.value;
  reset();
  micro.value = showing;
  steps.value = [...steps.value, dose];
  animate(true);
}
function undo() {
  steps.value = steps.value.slice(0, -1);
  reset();
}
function recent() {
  const n = entries.value.length;
  selected.value = entries.value
    .slice(-2)
    .map((_, i) => Math.max(0, n - 2) + i);
}
recent();
function persist() {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(entries.value));
    stored.value = true;
  } catch {
    stored.value = false;
  }
}
function pick(i: number) {
  selected.value = selected.value.includes(i)
    ? selected.value.filter((n) => n !== i)
    : [...selected.value.slice(-1), i];
  finish();
}
function openHistory() {
  comparing.value = !comparing.value;
  clearing.value = false;
  finish();
}
function recover(r: Entry) {
  comparing.value = false;
  clearing.value = false;
  steps.value = [...r.steps];
  reset();
}
function clear() {
  entries.value = [];
  recent();
  persist();
  openHistory();
  reset();
}
const valid = computed(
  () =>
    complete.value &&
    steps.value.length > 0 &&
    !!excess.value &&
    validNumber(answer.value) &&
    Number(answer.value) >= 0 &&
    !submitted.value,
);
const submitLabel = computed(() => {
  if (submitted.value) {
    return '已记录 · 修改后可再试';
  }
  return covered.value ? '记录回答' : '核对并记录';
});
function submit() {
  if (!valid.value || !excess.value) {
    return;
  }
  const entry: Entry = {
    steps: [...steps.value],
    group: props.groups.find((g) => g.slot === props.active)?.group ?? '本组',
    reason: reason.value.trim(),
    answer: Number(answer.value),
    excess: excess.value,
  };
  entries.value.push(entry);
  submitted.value = entry;
  micro.value = !covered.value;
  recent();
  persist();
}
function save() {
  downloadLesson(
    props.lesson.title + '-沉淀实操.html',
    report(props.lesson, entries.value),
    'text/html',
  );
}
const playLabel = computed(() => {
  if (running.value) {
    return '暂停回放';
  }
  if (time.value === total.value || !time.value) {
    return '逐步回放';
  }
  return '继续回放';
});
</script>
<template>
  <div class="precipitation">
    <header>
      <b>沉淀实操</b>
      <template v-if="!comparing">
        <button
          v-for="preset in presets"
          :key="preset.name"
          @click="setRecipe(preset.steps)"
        >
          {{ preset.name }}
        </button>
        <span class="unit">mmol</span>
      </template>
      <button class="cover" :aria-pressed="covered" @click="covered = !covered">
        {{ covered ? '揭晓结果' : '暂不揭晓' }}
      </button>
      <button :disabled="!entries.length" class="compare" @click="openHistory">
        {{ comparing ? '回到烧杯' : `分组对照 · ${entries.length}` }}
      </button>
      <button :disabled="!entries.length" @click="save">导出实验</button>
    </header>
    <template v-if="!comparing">
      <section class="stage">
        <div class="heading">
          <h2>继续加液，白色沉淀一定会增多吗？</h2>
          <button
            :disabled="covered"
            :aria-pressed="micro && !covered"
            @click="micro = !micro"
          >
            {{ micro && !covered ? '加液记录' : '微观配对' }}
          </button>
        </div>
        <Reaction
          :steps="steps"
          :time="time"
          :visible="micro && !covered"
          :locked="!complete"
          @dose="add"
          @seek="seek"
        />
        <div class="doses">
          <label
            >每次加入
            <select
              v-model.number="amount"
              aria-label="每次加入量"
              @change="notice = ''"
            >
              <option v-for="i in 20" :key="i" :value="i / 2">
                {{ i / 2 }} mmol
              </option>
            </select>
          </label>
          <button class="silver" :disabled="!complete" @click="add('silver')">
            加 Ag⁺
          </button>
          <button
            class="chloride"
            :disabled="!complete"
            @click="add('chloride')"
          >
            加 Cl⁻
          </button>
          <button :disabled="!steps.length || !complete" @click="undo">
            撤销一步
          </button>
        </div>
        <p class="tip" role="status">
          <strong v-if="notice">{{ notice }}</strong>
          <span v-else-if="!complete && !pouring"
            >正在查看历史步骤，点「回到末步」后可继续加液。</span
          >
          <span v-else
            >点滴管或按钮加液。按 1∶1
            完全沉淀近似，只展示参与反应的离子。液面、浑浊和沉降时间为示意。</span
          >
        </p>
      </section>
      <aside>
        <div class="heading">
          <select
            aria-label="沉淀实验小组"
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
        <div class="recipe">
          <b
            >共同起点 · Ag⁺ {{ state(start).silver }} / Cl⁻
            {{ state(start).chloride }} mmol</b
          >
          <div class="line">
            <button @click="restart">从起点重做</button>
            <button :disabled="!complete" @click="setRecipe(steps)">
              设为共同起点
            </button>
          </div>
        </div>
        <form @submit.prevent="submit">
          <h3>写出这杯的最终结果</h3>
          <div class="fields">
            <label
              >沉淀总量 / mmol<input
                v-model.trim="answer"
                :disabled="!complete"
                aria-label="沉淀总量"
                inputmode="decimal"
                maxlength="18"
                placeholder="填写数值"
            /></label>
            <label
              >剩余反应离子
              <select
                v-model="excess"
                :disabled="!complete"
                aria-label="剩余反应离子"
              >
                <option disabled value="">请选择</option>
                <option v-for="option in options" :key="option" :value="option">
                  {{ option }}
                </option>
              </select>
            </label>
          </div>
          <textarea
            v-model="reason"
            aria-label="沉淀实验理由"
            placeholder="为什么这一次沉淀变多或不变？（选填）"
            rows="2"
            maxlength="300"
          ></textarea>
          <button class="primary" :disabled="!valid">{{ submitLabel }}</button>
        </form>
        <p v-if="!stored" role="status">此浏览器暂存失败，请在离开前导出。</p>
        <div aria-live="polite">
          <p v-if="covered">先收集两组回答，再进入分组对照揭晓。</p>
          <div
            v-else-if="result && complete"
            class="verdict"
            :class="{ retry: !result.pass }"
          >
            <strong
              >{{ result.amountOK ? '总量正确' : '再算总量' }} ·
              {{ result.excessOK ? '剩余判断正确' : '再看剩余离子' }}</strong
            >
            <p>{{ result.message }}</p>
            <button
              v-if="remedy"
              class="correct"
              @click="add(remedy.ion, remedy.amount)"
            >
              补加 {{ remedy.amount }} mmol {{ labels[remedy.ion] }} 验证
            </button>
          </div>
          <p v-else>
            Ag⁺ + Cl⁻ → AgCl↓<br />换组时回到共同起点。先比较加液前后的现象，再核对两种离子的去向。
          </p>
        </div>
      </aside>
    </template>
    <section v-else class="history">
      <div class="heading">
        <h2>逐步对照</h2>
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
        <button @click="clearing = !clearing">
          {{ clearing ? '取消' : '清空沉淀记录' }}
        </button>
        <button v-if="clearing" @click="clear">确认清空</button>
      </div>
      <p>{{ pairNote }}</p>
      <div class="pair">
        <article v-for="(row, i) in rows" :key="selected[i]">
          <div class="heading">
            <b
              >{{ (selected[i] ?? 0) + 1 }} · {{ row.group }} · 加液
              {{ row.steps.length }} 次</b
            ><button @click="recover(row)">恢复条件</button>
          </div>
          <Reaction
            :steps="row.steps"
            :span="total"
            :time="time"
            locked
            :visible="!covered"
            compact
            @seek="seek"
          />
          <p>
            填写 {{ row.answer }} mmol · {{ row.excess }}
            <span v-if="row.reason"> · {{ row.reason }}</span>
          </p>
          <div
            v-if="!covered && complete"
            class="verdict"
            :class="{ retry: !review(row).pass }"
          >
            <b>{{ reading(row.steps) }}</b>
            <p>{{ review(row).message }}</p>
          </div>
        </article>
      </div>
    </section>
    <div class="transport">
      <button class="primary" :disabled="!total" @click="animate()">
        {{ playLabel }}
      </button>
      <button :disabled="!time" @click="seek(Math.ceil(time) - 1)">
        上一步
      </button>
      <input
        aria-label="回看加液步骤"
        :disabled="!total"
        type="range"
        min="0"
        :max="total"
        step=".01"
        :value="time"
        @input="seek(($event.target as HTMLInputElement).valueAsNumber)"
      />
      <b>{{ Math.ceil(time) }} / {{ total }} 次</b>
      <button :disabled="complete" @click="seek(Math.floor(time) + 1)">
        下一步
      </button>
      <button :disabled="complete" @click="finish">回到末步</button>
    </div>
  </div>
</template>
<style scoped>
.precipitation {
  --wash: rgb(241 246 236);
  --warning: rgb(179 75 20);
  --peach: rgb(255 240 220);
  --silver: rgb(41 89 166);
  --chloride: rgb(11 115 95);

  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  grid-template-columns: minmax(0, 1fr) clamp(335px, 29vw, 540px);
  gap: 14px 16px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.precipitation :deep(*) {
  box-sizing: border-box;
}

header,
.line,
.heading,
.choices,
.transport,
.doses,
.doses label {
  display: flex;
  gap: 0.6em;
  align-items: center;
}

header,
.history,
.transport {
  grid-column: 1/-1;
}

header b {
  margin-right: 0.65em;
  font:
    700 1.3em STZhongsong,
    SimSun,
    serif;
}

.unit {
  color: var(--muted);
}

.cover {
  margin-left: auto;
}

button,
input,
textarea,
select {
  padding: 0.52em 0.75em;
  font: inherit;
  color: inherit;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

input,
select,
textarea {
  min-width: 0;
}

button,
select {
  font-weight: 600;
  white-space: nowrap;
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

button.primary,
.doses .silver,
.doses .chloride {
  color: var(--ivory);
  background: var(--accent);
}

.doses .silver {
  background: var(--silver);
}

.doses .chloride {
  background: var(--chloride);
}

button.primary:enabled:hover,
.doses button:enabled:hover {
  color: var(--ivory);
  background: var(--ink);
}

section,
aside,
.transport {
  padding: clamp(14px, 1.2vw, 28px);
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

section,
aside {
  display: flex;
  flex-direction: column;
  gap: 0.95em;
  min-width: 0;
  overflow: auto;
}

.stage {
  justify-content: safe center;
}

.stage > * {
  flex-shrink: 0;
}

.heading,
.line,
.doses {
  justify-content: space-between;
}

.heading select,
.line button,
.doses button,
.choices,
.transport input {
  flex: 1;
}

.line button {
  padding-inline: 0.42em;
}

h2,
h3,
p {
  margin: 0;
}

h2 {
  font-size: 1.27em;
}

h3 {
  font-size: 1.07em;
}

p {
  line-height: 1.6;
  color: var(--muted);
  overflow-wrap: anywhere;
}

.tip {
  font-size: 0.94em;
}

.tip strong {
  color: var(--warning);
}

.recipe,
.verdict {
  padding: 0.85em;
  background: var(--wash);
  border-radius: var(--small);
}

.recipe,
form,
.fields {
  display: grid;
  gap: 0.72em;
}

.fields {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.fields label {
  display: grid;
  gap: 0.3em;
  font-weight: 600;
}

.fields input,
.fields select,
textarea {
  background: var(--wash);
}

textarea {
  min-height: 3em;
  resize: vertical;
}

.verdict {
  color: var(--accent);
  background: var(--mint);
}

.verdict p {
  margin-top: 0.25em;
  line-height: 1.45;
  color: var(--ink);
}

.verdict.retry {
  color: var(--warning);
  background: var(--peach);
}

.correct {
  padding: 0.3em 0.7em;
  margin-top: 0.4em;
  color: var(--accent);
}

.transport {
  padding: 0.6em 1em;
}

.transport input {
  padding: 0;
  accent-color: var(--accent);
}

.transport b {
  min-width: 5em;
  text-align: center;
}

.history > .heading {
  flex-shrink: 0;
}

.choices {
  overflow: auto;
}

.pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.8em;
}

.pair article {
  display: flex;
  flex-direction: column;
  gap: 0.5em;
  min-width: 0;
  padding: 0.7em;
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.pair .verdict {
  padding: 0.5em 0.7em;
}

@media (max-height: 820px) {
  .precipitation {
    gap: 8px 12px;
  }

  section,
  aside {
    gap: 9px;
    padding: 11px 14px;
  }

  .doses button,
  .line button,
  .heading button,
  .transport button {
    padding: 0.36em 0.65em;
  }

  .recipe,
  .verdict {
    padding: 0.55em 0.65em;
  }

  .recipe,
  form,
  .fields {
    gap: 0.52em;
  }

  .transport {
    padding: 0.45em 0.9em;
  }

  .pair article {
    gap: 5px;
    padding: 0.5em;
  }
}

@media (max-width: 1150px) {
  header,
  .heading,
  .line,
  .doses {
    gap: 7px;
  }

  header button,
  .doses button,
  .line button,
  .heading button,
  .doses select {
    padding-inline: 0.52em;
  }

  header b {
    margin-right: 0;
  }

  .doses label {
    gap: 5px;
  }

  .pair .heading {
    font-size: 0.94em;
  }

  .unit {
    display: none;
  }
}
</style>
