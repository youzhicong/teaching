<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { RecordRow, Setup } from './model';

import { computed, ref, watch } from 'vue';

import { downloadLesson } from '../workshop/lesson-log';
import {
  blank,
  diagnose,
  fields,
  fresh,
  measure,
  restore,
  samples,
  valid,
} from './model';
import { compare, describe, report } from './record';
import Scale from './scale.vue';

const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  lesson: Lesson;
}>();
const emit = defineEmits<{ select: [number] }>();
const key = 'ganxue-ruler-v1';
const volatile = ref(false);
const rows = ref<RecordRow[]>([]);
try {
  rows.value = restore(sessionStorage.getItem(key));
} catch {
  volatile.value = true;
}
const setup = ref<Setup>(fresh());
const drafts = ref(blank());
const reason = ref('');
const marked = ref(false);
const opened = ref(false);
const purge = ref(false);
const labels = { begin: '起点读数', end: '终点读数', length: '算出的长度' };
const missing = computed(() => measure(setup.value).missing);
const current = computed(
  () => props.groups.find((v) => v.slot === props.active)?.group ?? '本组',
);
const ready = computed(
  () => missing.value || fields.every((k) => valid(drafts.value[k])),
);
const result = computed(() => diagnose(setup.value, drafts.value));
const checked = ref<number[]>(
  rows.value.slice(-2).map((_, i) => Math.max(0, rows.value.length - 2) + i),
);
const pair = computed(() =>
  checked.value.flatMap((i) => {
    const r = rows.value[i];
    return r ? [r] : [];
  }),
);
const comparison = computed(() => {
  const [a, b] = pair.value;
  return a && b ? compare(a, b) : '再选一次记录，比较同一样条的两次测量。';
});
const details = computed(() => rows.value.map((r) => describe(r)));
function clean() {
  marked.value = false;
  drafts.value = blank();
  reason.value = '';
}
watch([setup, () => props.active], clean, { deep: true, flush: 'sync' });
watch(
  [drafts, reason],
  () => {
    marked.value = false;
  },
  { deep: true, flush: 'sync' },
);
function save() {
  try {
    sessionStorage.setItem(key, JSON.stringify(rows.value));
  } catch {
    volatile.value = true;
  }
}
function submit() {
  if (marked.value || !ready.value) {
    return;
  }
  const record = {
    ...setup.value,
    ...drafts.value,
    group: current.value,
    reason: reason.value.trim(),
  };
  rows.value.push(record);
  marked.value = true;
  checked.value =
    rows.value.length === 1
      ? [0]
      : [rows.value.length - 2, rows.value.length - 1];
  save();
}
function choose(i: number) {
  if (checked.value.includes(i)) {
    checked.value = checked.value.filter((n) => n !== i);
  } else {
    checked.value = [...checked.value.slice(-1), i];
  }
}
function repeat(r: RecordRow) {
  setup.value = {
    sample: r.sample,
    start: r.start,
    worn: r.worn,
    left: r.left,
    right: r.right,
  };
  opened.value = false;
  purge.value = false;
}
function sight() {
  setup.value.left = 0;
  setup.value.right = 0;
}
function clear() {
  rows.value = [];
  checked.value = [];
  purge.value = false;
  marked.value = false;
  clean();
  save();
  opened.value = false;
}
function exportRows() {
  downloadLesson(
    props.lesson.title + '-读尺记录.html',
    report(props.lesson.title, props.lesson.book, rows.value),
    'text/html',
  );
}
</script>

<template>
  <div class="ruler-bench">
    <div class="head">
      <b>双窗读尺</b>
      <template v-if="!opened">
        <label
          >样条
          <select
            aria-label="选择样条"
            v-model.number="setup.sample"
            @change="setup.start = 100"
          >
            <option v-for="(name, i) in samples" :key="i" :value="i">
              {{ name }}
            </option>
          </select>
        </label>
        <button :aria-pressed="!setup.worn" @click="setup.worn = false">
          完整尺
        </button>
        <button :aria-pressed="setup.worn" @click="setup.worn = true">
          零刻线磨损
        </button>
        <button @click="sight">两端正视</button>
      </template>
      <button
        class="history"
        @click="
          opened = !opened;
          purge = false;
        "
      >
        {{ opened ? '回到读尺' : `全班记录 · ${rows.length}` }}
      </button>
      <button :disabled="!rows.length" @click="exportRows">导出记录</button>
    </div>
    <template v-if="!opened">
      <main>
        <h2>零刻线磨损了，还能测出同样的长度吗？</h2>
        <p>拖动样条，或用 ← → 微调。放大窗中红线标出视线在刻度上的投影。</p>
        <Scale v-model="setup" />
        <p>分度值 1 mm，按厘米估读到小数点后两位。长刻线之间有 10 个小格。</p>
      </main>
      <aside>
        <div class="row">
          <b>上台小组</b>
          <select
            aria-label="读尺小组"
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
        <p>
          先看两端，再把量得的长度写下来。移动样条或切换视角会清空未提交的读数。
        </p>
        <form @submit.prevent="submit">
          <label v-for="k in fields" :key="k"
            >{{ labels[k] }}
            <input
              type="text"
              inputmode="decimal"
              maxlength="6"
              autocomplete="off"
              :aria-label="labels[k]"
              v-model.trim="drafts[k]"
              placeholder="0.00"
              :disabled="missing"
              :aria-invalid="!!drafts[k] && !valid(drafts[k])"
            />
            cm
          </label>
          <input
            v-model="reason"
            type="text"
            aria-label="读尺理由"
            placeholder="为什么这样读？（选填）"
            maxlength="120"
          />
          <button type="submit" class="main" :disabled="!ready || marked">
            {{ missing ? '记录刻线不可读' : '核对并记录' }}
          </button>
        </form>
        <div
          v-if="marked"
          class="diagnosis"
          role="status"
          :class="{ pass: result.pass }"
        >
          <b>{{ result.title }}</b>
          <p>{{ result.hint }}</p>
        </div>
        <p v-else-if="missing" class="diagnosis">
          投影落在磨损处或尺外，请观察两端刻线。可以先记录现象，再调整位置。
        </p>
        <p v-else-if="fields.some((k) => drafts[k] && !valid(drafts[k]))">
          请填入有效的非负数字。
        </p>
        <div class="row">
          <button @click="clean">重新读数</button>
          <button @click="emit('select', (active + 1) % groups.length)">
            下一组接手
          </button>
        </div>
        <p v-if="volatile">暂存不可用，离开前请导出。</p>
      </aside>
    </template>
    <div v-else class="records">
      <div class="row">
        <h2>两次读尺对照</h2>
        <button :disabled="!rows.length" @click="purge = !purge">
          {{ purge ? '取消' : '清空读尺记录' }}
        </button>
        <button v-if="purge" @click="clear">确认清空读尺记录</button>
      </div>
      <div v-if="rows.length" class="pair">
        <article v-for="i in checked" :key="i">
          <b
            >第 {{ i + 1 }} 次 · {{ rows[i]?.group }} · 样条{{
              details[i]?.sample
            }}</b
          >
          <p>{{ details[i]?.placement }} · {{ details[i]?.eyes }}</p>
          <p>
            投影 {{ details[i]?.projection }} 模型长度
            {{ details[i]?.actual }} cm
          </p>
          <p>填写 {{ details[i]?.answer }}</p>
          <p v-if="rows[i]?.reason">解释 · {{ rows[i]?.reason }}</p>
          <strong>{{ details[i]?.status }}</strong>
        </article>
      </div>
      <p class="summary">
        {{ rows.length ? comparison : '还没有记录。请先让一组同学完成测量。' }}
      </p>
      <table v-if="rows.length">
        <thead>
          <tr>
            <th>对照</th>
            <th>小组</th>
            <th>样条</th>
            <th>起点 / cm</th>
            <th>终点 / cm</th>
            <th>长度 / cm</th>
            <th>核对</th>
            <th>再试一次</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(r, i) in rows" :key="i">
            <td>
              <button :aria-pressed="checked.includes(i)" @click="choose(i)">
                第 {{ i + 1 }} 次
              </button>
            </td>
            <td>{{ r.group }}</td>
            <td>{{ details[i]?.sample }}</td>
            <td>{{ r.begin || '—' }}</td>
            <td>{{ r.end || '—' }}</td>
            <td>{{ r.length || '—' }}</td>
            <td>{{ details[i]?.status }}</td>
            <td><button @click="repeat(r)">恢复摆法</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.ruler-bench {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(315px, 27vw, 476px);
  gap: 14px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.head,
.row,
label {
  display: flex;
  gap: 10px;
  align-items: center;
}

.head,
.records {
  grid-column: 1/-1;
}

.head > b {
  padding-right: 0.7em;
  font-size: 1.17em;
}

.head .history,
.row > :nth-child(2) {
  margin-left: auto;
}

.ruler-bench :deep(button),
select,
input {
  box-sizing: border-box;
  padding: 0.5em 0.78em;
  font: inherit;
  color: var(--ink);
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.ruler-bench :deep(button),
select {
  font-weight: bold;
  white-space: nowrap;
  cursor: pointer;
}

.ruler-bench :deep(button:disabled) {
  cursor: default;
  opacity: 0.5;
}

.ruler-bench :deep(button:hover:enabled),
.ruler-bench :deep(button[aria-pressed='true']) {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

.ruler-bench button.main {
  width: 100%;
  color: var(--ivory);
  background: var(--accent);
}

select {
  max-width: 12em;
  text-overflow: ellipsis;
}

main,
aside,
.records {
  padding: clamp(14px, 1.5vw, 30px);
  overflow: auto;
  overflow-wrap: anywhere;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

main,
aside,
form {
  display: flex;
  flex-direction: column;
  gap: clamp(10px, 1.65vh, 22px);
}

main {
  justify-content: safe center;
}

main :deep(.physical-scale) {
  width: 100%;
  max-width: 109vh;
  margin-inline: auto;
}

aside .row:last-of-type {
  margin-top: auto;
}

h2,
p {
  margin: 0;
  line-height: 1.5;
}

h2 {
  font-size: 1.28em;
}

p {
  color: var(--muted);
}

form input {
  width: 100%;
  min-width: 0;
}

form label input {
  flex: 1;
  font-size: 1.13em;
  text-align: right;
}

input[aria-invalid='true'] {
  border-color: rgb(167 67 22);
}

.diagnosis,
.summary,
article {
  padding: 12px 15px;
  color: var(--ink);
  background: var(--mint);
  border-radius: var(--small);
}

.diagnosis:not(.pass) {
  background: color-mix(in srgb, var(--gold) 38%, var(--ivory));
}

.diagnosis p {
  margin-top: 0.3em;
  color: inherit;
}

.summary {
  margin: 1em auto;
}

.pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1em;
  margin-top: 1em;
}

article {
  line-height: 1.7;
  background: color-mix(in srgb, var(--mint) 40%, var(--ivory));
}

article strong {
  color: var(--accent);
}

table {
  width: 100%;
  text-align: center;
  border-collapse: collapse;
}

th,
td {
  padding: 0.45em;
  border-bottom: 1px solid var(--line);
}

@media (max-height: 820px) {
  .ruler-bench {
    gap: 9px;
  }

  main,
  aside,
  .records {
    padding: 12px;
  }

  main,
  aside,
  form {
    gap: 8px;
  }

  p {
    font-size: 0.94em;
  }

  main :deep(.physical-scale) {
    gap: 8px;
    max-width: 111vh;
  }
}

@media (max-height: 690px) {
  .ruler-bench {
    height: calc(100% - 54px);
  }

  main :deep(.physical-scale) {
    max-width: 110vh;
  }
}
</style>
