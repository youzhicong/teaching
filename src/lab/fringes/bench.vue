<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Entry, Setup } from './model';

import { computed, ref, watch } from 'vue';

import { downloadLesson } from '../workshop/lesson-log';
import {
  check,
  compare,
  extent,
  fresh,
  guide,
  lights,
  move,
  span,
  valid,
} from './model';
import { reading, report, restore, setting } from './record';
import Screen from './screen.vue';

const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  lesson: Lesson;
}>();
const emit = defineEmits<{ select: [number] }>();
const single = props.lesson.scene === 'slit';
const s = ref<Setup>(fresh(single));
const key = 'ganxue-optics-screen-v1-' + props.lesson.scene;
const volatile = ref(false);
const rows = ref<Entry[]>([]);
try {
  rows.value = restore(sessionStorage.getItem(key), single);
} catch {
  volatile.value = true;
}
const open = ref(false);
const confirm = ref(false);
const answer = ref('');
const count = ref('');
const reason = ref('');
const result = ref<ReturnType<typeof check>>();
const selected = ref<number[]>([]);
const validEntry = computed(() => valid(s.value, answer.value, count.value));
const pair = computed(() =>
  selected.value.map((i) => rows.value[i]).filter((r): r is Entry => !!r),
);
const summary = computed(() => {
  const [a, b] = pair.value;
  return a && b ? compare(a, b) : '选择两条记录对照，或恢复摆法让下一组复测。';
});
function resetEntry() {
  answer.value = '';
  count.value = '';
  reason.value = '';
  result.value = undefined;
}
watch(
  [
    () => props.active,
    () => s.value.light,
    () => s.value.slit,
    () => s.value.distance,
    () => s.value.covered,
  ],
  resetEntry,
  { flush: 'sync' },
);
watch(
  [() => s.value.left, () => s.value.right, count, answer, reason],
  () => {
    result.value = undefined;
  },
  { flush: 'sync' },
);
function save() {
  try {
    sessionStorage.setItem(key, JSON.stringify(rows.value));
  } catch {
    volatile.value = true;
  }
}
function pickRecent() {
  const n = rows.value.length;
  selected.value = Array.from(
    { length: Math.min(2, n) },
    (_, i) => Math.max(0, n - 2) + i,
  );
}
pickRecent();
function submit() {
  if (!validEntry.value || result.value) {
    return;
  }
  const record: Entry = {
    ...s.value,
    count: single ? 1 : Number(count.value),
    answer: Number(answer.value),
    group: props.groups.find((g) => g.slot === props.active)?.group ?? '本组',
    reason: reason.value.trim(),
  };
  result.value = check(record);
  rows.value.push(record);
  pickRecent();
  save();
}
function align() {
  const [left, right] = guide(s.value);
  s.value.left = Number(left.toFixed(2));
  s.value.right = Number(right.toFixed(2));
  resetEntry();
}
function retry({ light, slit, distance, covered, left, right }: Entry) {
  s.value = { light, slit, distance, covered, left, right, single };
  resetEntry();
  open.value = false;
  confirm.value = false;
}
function choose(i: number) {
  if (selected.value.includes(i)) {
    selected.value = selected.value.filter((k) => k !== i);
  } else {
    selected.value = [...selected.value.slice(-1), i];
  }
}
function purge() {
  rows.value = [];
  pickRecent();
  resetEntry();
  confirm.value = false;
  open.value = false;
  save();
}
function exportReport() {
  const l = props.lesson;
  downloadLesson(
    l.title + '-光屏测量.html',
    report(l.title, l.book, rows.value),
    'text/html',
  );
}
function changeCursor(e: Event, side: 'left' | 'right') {
  const el = e.target as HTMLInputElement;
  if (Number.isFinite(el.valueAsNumber)) {
    move(s.value, side, el.valueAsNumber);
  }
  el.value = s.value[side].toFixed(2);
}
</script>
<template>
  <div class="wave-lab">
    <div class="bar">
      <b>光屏测量</b>
      <template v-if="!open">
        <button
          v-for="(light, i) in lights"
          :key="light.nm"
          :aria-pressed="s.light === i"
          @click="s.light = i"
        >
          <i :style="{ backgroundColor: light.colour }"></i>{{ light.name }}
        </button>
        <button
          v-if="!single"
          :aria-pressed="s.covered"
          @click="s.covered = !s.covered"
        >
          {{ s.covered ? '打开双缝' : '遮住一缝' }}
        </button>
        <button
          @click="
            s = fresh(single);
            resetEntry();
          "
        >
          复位光具
        </button>
      </template>
      <button
        class="log"
        @click="
          open = !open;
          confirm = false;
        "
      >
        {{ open ? '回到光屏' : `分组对照 · ${rows.length}` }}
      </button>
      <button :disabled="!rows.length" @click="exportReport">导出测量</button>
    </div>
    <template v-if="!open">
      <section>
        <h2>
          {{
            single
              ? '缝越窄，中央亮纹也会越窄吗？'
              : '数到 5 条亮纹，应该除以几？'
          }}
        </h2>
        <Screen v-model="s" />
        <div class="marks">
          <label v-for="side in ['left', 'right'] as const" :key="side">
            {{ side === 'left' ? 'A' : 'B' }}
            <input
              :aria-label="side === 'left' ? '游标 A 位置' : '游标 B 位置'"
              type="number"
              :min="-extent"
              :max="extent"
              step=".01"
              :value="s[side].toFixed(2)"
              @change="changeCursor($event, side)"
              @keydown.enter.prevent="
                ($event.target as HTMLInputElement).blur()
              "
            />
            mm
          </label>
          <b>跨度 {{ span(s).toFixed(2) }} mm</b>
          <button :disabled="s.covered" @click="align">示范对线</button>
        </div>
        <div class="adjust">
          <label
            >{{ single ? '缝宽 a' : '缝距 d' }}
            <input
              v-model.number="s.slit"
              type="range"
              :min="single ? 0.1 : 0.25"
              :max="single ? 0.4 : 0.8"
              :step="single ? 0.01 : 0.05"
              :aria-label="single ? '单缝宽度' : '双缝间距'"
            /><b>{{ s.slit.toFixed(2) }} mm</b></label
          >
          <label
            >屏距 L
            <input
              v-model.number="s.distance"
              type="range"
              min=".8"
              max="1.5"
              step=".1"
              aria-label="缝到屏的距离"
            /><b>{{ s.distance.toFixed(1) }} m</b></label
          >
        </div>
        <p>
          拖动游标 A、B，方向键微调 0.01 mm。{{
            single
              ? '中央两侧最近的暗纹是测量边界。'
              : '双缝每缝宽 0.02 mm，选择中央范围的两条亮纹。'
          }}
        </p>
      </section>
      <aside>
        <div class="line">
          <b>反算光波长</b>
          <select
            aria-label="光屏小组"
            :value="active"
            @change="
              emit('select', Number(($event.target as HTMLSelectElement).value))
            "
          >
            <option v-for="g in groups" :key="g.slot" :value="g.slot">
              {{ g.group }}
            </option>
          </select>
        </div>
        <div class="rule">
          <b>{{ single ? 'λ ≈ aW / (2L)' : 'λ ≈ d (B − A) / (N L)' }}</b>
          <p>
            {{
              single
                ? 'W 为两条一级暗纹间的距离。'
                : 'N 是 A、B 间亮纹的间隔数。'
            }}缝和光屏读数用 mm，屏距用 m，计算后乘 1000 得 nm。
          </p>
        </div>
        <form @submit.prevent="submit">
          <template v-if="!s.covered">
            <label v-if="!single"
              >间隔数 N
              <input
                aria-label="间隔数"
                v-model.trim="count"
                maxlength="2"
                inputmode="numeric"
                autocomplete="off"
                placeholder="正整数"
            /></label>
            <label
              >波长 / nm
              <input
                aria-label="反算波长"
                v-model.trim="answer"
                maxlength="9"
                inputmode="decimal"
                autocomplete="off"
                placeholder="填写计算结果"
            /></label>
          </template>
          <p v-else>
            只剩一条缝，记录光屏发生的变化。现在还能量出相邻干涉亮纹的距离吗？
          </p>
          <input
            aria-label="光屏测量理由"
            v-model="reason"
            maxlength="120"
            placeholder="我观察到……（选填）"
          />
          <button class="primary" :disabled="!validEntry || !!result">
            {{ s.covered ? '记录遮挡现象' : '核对并记录' }}
          </button>
        </form>
        <div
          v-if="result"
          class="feedback"
          :class="{ pass: result.pass }"
          role="status"
        >
          <b>{{ result.title }}</b>
          <p>{{ result.note }}</p>
        </div>
        <p v-else>
          远场小角度模型，屏色和亮度仅作示意。按游标反算允许 ±1 nm
          舍入差，测量偏差要求在 3% 以内。
        </p>
        <div class="line bottom">
          <button @click="resetEntry">重新填写</button>
          <button @click="emit('select', (active + 1) % groups.length)">
            下一组复测
          </button>
        </div>
        <p v-if="volatile">当前浏览器无法暂存，离开前请导出。</p>
      </aside>
    </template>
    <section v-else class="history">
      <div class="line">
        <h2>两组光屏对照</h2>
        <button :disabled="!rows.length" @click="confirm = !confirm">
          {{ confirm ? '取消' : '清空测量' }}
        </button>
        <button v-if="confirm" @click="purge">确认清空测量</button>
      </div>
      <div class="compare">
        <article v-for="i in selected" :key="i">
          <template v-if="rows[i]">
            <b>第 {{ i + 1 }} 次 · {{ rows[i].group }}</b>
            <Screen :model-value="rows[i]" readonly />
            <p>{{ setting(rows[i]) }}</p>
            <p>{{ reading(rows[i]) }}</p>
            <strong>{{ check(rows[i]).title }}</strong>
            <p v-if="rows[i].reason">解释 · {{ rows[i].reason }}</p>
          </template>
        </article>
      </div>
      <div class="rule">
        {{ rows.length ? summary : '请先完成测量，再选择两组记录。' }}
      </div>
      <div v-for="(r, i) in rows" :key="i" class="line">
        <button :aria-pressed="selected.includes(i)" @click="choose(i)">
          第 {{ i + 1 }} 次 · {{ r.group }}
        </button>
        <span>{{ setting(r) }}</span>
        <span>{{ check(r).title }}</span>
        <button @click="retry(r)">恢复摆法</button>
      </div>
    </section>
  </div>
</template>
<style scoped>
.wave-lab {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(326px, 28vw, 485px);
  gap: 14px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.bar,
.line,
.marks,
label,
.adjust {
  display: flex;
  gap: 0.6em;
  align-items: center;
}

.bar,
.history {
  grid-column: 1/-1;
}

.bar > b {
  margin-right: 0.6em;
  font-size: 1.13em;
}

.log,
.line > :last-child {
  margin-left: auto;
}

button,
input,
select {
  box-sizing: border-box;
  padding: 0.55em 0.8em;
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

button:enabled:hover,
button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

button.primary {
  color: var(--ivory);
  background: var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.5;
}

i {
  display: inline-block;
  width: 0.77em;
  height: 0.77em;
  margin-right: 4px;
  border-radius: 50%;
}

select {
  max-width: 10em;
}

section,
aside {
  display: flex;
  flex-direction: column;
  gap: clamp(12px, 1.65vh, 22px);
  padding: clamp(14px, 1.45vw, 28px);
  overflow: auto;
  overflow-wrap: anywhere;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

section:not(.history) {
  justify-content: safe center;
}

section > :deep(.fringe-screen) {
  flex-shrink: 0;
  max-width: 114vh;
}

h2,
p {
  margin: 0;
  line-height: 1.5;
}

h2 {
  font-size: 1.3em;
}

p {
  font-size: 0.93em;
  color: var(--muted);
}

input {
  min-width: 0;
  accent-color: var(--accent);
}

.marks {
  justify-content: space-between;
}

.marks input {
  width: 6.5em;
}

.adjust {
  gap: 2em;
  padding-block: 8px;
}

.adjust label,
.adjust input,
form label input {
  flex: 1;
}

form {
  display: grid;
  gap: 0.8em;
}

form input {
  width: 100%;
}

.rule,
.feedback,
article {
  padding: 0.8em;
  background: var(--mint);
  border-radius: var(--small);
}

.rule b {
  font-size: 1.2em;
  color: var(--accent);
}

.feedback:not(.pass) {
  background: color-mix(in srgb, var(--gold) 36%, var(--ivory));
}

.feedback p {
  color: inherit;
}

.bottom {
  margin-top: auto;
}

.compare {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1em;
}

article > svg {
  margin: 0.5em 0;
}

@media (max-height: 800px), (max-width: 1120px) {
  .wave-lab,
  aside,
  section,
  form {
    gap: 9px;
  }

  button,
  input,
  select {
    padding: 0.44em 0.57em;
  }

  section,
  aside {
    padding: 12px;
  }

  section > :deep(.fringe-screen) {
    max-width: 105vh;
  }

  .adjust {
    gap: 1em;
    padding: 0;
  }
}

@media (max-height: 690px) {
  .wave-lab {
    height: calc(100% - 54px);
  }

  section > :deep(.fringe-screen) {
    max-width: 93vh;
  }
}
</style>
