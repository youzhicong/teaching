<script setup lang="ts">
import type { Report } from './reports';

import { computed, nextTick, ref, watch } from 'vue';

import { downloadLesson } from '../workshop/lesson-log';
import Receipt from './receipt.vue';
import { identifier, maxReports, organize } from './reports';
import { openArchive, saveArchive } from './review-archive';
import { readReportFile } from './rotation-report';
import { labels, taskAddress } from './task';
import { reviewSheet } from './worksheet';

const props = defineProps<{ title: (url: string) => string }>();
const base = location.href;
const reports = ref<Report[]>([]);
const groups = computed(() => organize(reports.value));
const selected = ref('');
const current = computed(
  () => groups.value.find((g) => g.key === selected.value) ?? groups.value[0],
);
const filter = ref('');
const failures = ref<string[]>([]);
const status = ref('');
const busy = ref(false);
const clearing = ref(false);
const removing = ref<number>();
const comparing = ref<number[]>([]);
const side = ref<HTMLElement>();
watch(
  () => comparing.value.length,
  (count) => {
    if (count === 2) {
      side.value?.focus({ preventScroll: true });
      side.value?.scrollIntoView?.({ block: 'start' });
    }
  },
  { flush: 'post' },
);
const selectedRows = computed(
  () => current.value?.rows.filter((r) => comparing.value.includes(r.id)) ?? [],
);
let serial = 0;
const rows = computed(
  () =>
    current.value?.rows.filter((row) => {
      if (filter.value === 'missing') {
        return !row.prediction || !row.explanation;
      }
      if (filter.value === 'waiting') {
        return !row.checked;
      }
      if (filter.value === 'duplicates') {
        return current.value?.duplicates.has(row.team);
      }
      return true;
    }) ?? [],
);

function choose(key: string) {
  selected.value = key;
  comparing.value = [];
  filter.value = '';
  clearing.value = false;
  removing.value = undefined;
}
const board = ref<HTMLElement>();
async function locate(row: Report) {
  choose(row.key);
  await nextTick();
  const article = board.value?.querySelector<HTMLElement>(
    '[data-report="' + row.id + '"]',
  );
  article?.focus({ preventScroll: true });
  article?.scrollIntoView?.({ block: 'center' });
}
function titleFor(first?: string) {
  return (first && props.title(first)) || '对照探究';
}
function archive() {
  if (!current.value || busy.value) {
    return;
  }
  downloadLesson(
    '赣学实验室-批阅进度.json',
    saveArchive(reports.value, current.value.key),
    'application/json',
  );
  status.value =
    '已生成批阅存档，含全部报告、文件名、评语和已阅标记。请妥善保管，仅将单份反馈发给对应小组。';
}
async function resume(file: File) {
  if (reports.value.length) {
    status.value =
      '本页已有报告。请在新标签页打开课堂报告汇总，或先保存进度再清空本页。';
    return;
  }
  busy.value = true;
  failures.value = [];
  try {
    const restored = await openArchive(file);
    if (!restored) {
      status.value =
        '无法打开存档，请选择完整的批阅进度 JSON 文件，大小不超过 10 MB。';
      return;
    }
    reports.value = restored.reports;
    serial = Math.max(...restored.reports.map((row) => row.id));
    choose(restored.current);
    status.value =
      '已恢复 ' + reports.value.length + ' 份报告和评语，可以接着批阅。';
  } finally {
    busy.value = false;
  }
}
async function importFiles(files: File[]) {
  if (busy.value || !files.length) {
    return;
  }
  if (files.length === 1 && files[0]?.name.toLowerCase().endsWith('.json')) {
    await resume(files[0]);
    return;
  }
  busy.value = true;
  clearing.value = false;
  failures.value = [];
  const count = reports.value.length;
  const remaining = maxReports;
  let skipped = 0;
  let first = '';
  const batch = files.slice(0, remaining);
  if (files.length > remaining) {
    failures.value.push(
      '单次选择超出 ' +
        maxReports +
        ' 个文件上限，另有 ' +
        (files.length - remaining) +
        ' 个文件未读取。',
    );
  }
  try {
    for (const [index, file] of batch.entries()) {
      status.value = '正在读取 ' + (index + 1) + ' / ' + batch.length;
      const result = await readReportFile(file, reports.value, serial + 1);
      skipped += result.skipped;
      serial += result.rows.length;
      first ||= result.rows[0]?.key ?? '';
      reports.value.push(...result.rows);
      if (result.error) {
        failures.value.push(file.name + ' · ' + result.error);
      }
    }
    if (first) {
      choose(first);
    }
    status.value =
      '新增 ' +
      (reports.value.length - count) +
      ' 份，当前共 ' +
      reports.value.length +
      ' 份。' +
      (skipped ? '跳过 ' + skipped + ' 份内容相同的轮换记录。' : '');
  } finally {
    busy.value = false;
  }
}
function onPick(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = '';
  void importFiles(files);
}
function remove(id: number) {
  reports.value = reports.value.filter((r) => r.id !== id);
  removing.value = undefined;
  comparing.value = comparing.value.filter((n) => n !== id);
  if (!reports.value.some((r) => r.key === selected.value)) {
    choose('');
  }
  status.value = '已从本页移除，原文件保留。';
}
function clear() {
  reports.value = [];
  failures.value = [];
  status.value = '已清空本页报告和评语，原文件保留。';
  choose('');
}
function download(all: Report[]) {
  if (!all.length) {
    return;
  }
  const first = all[0];
  let file = '全班实验报告汇总';
  if (first && all.length === 1) {
    file = identifier(first) + '-实验反馈';
  }
  downloadLesson(file + '.html', reviewSheet(all, props.title), 'text/html');
}
</script>
<template>
  <main ref="board" class="review">
    <header>
      <div>
        <small>DIY 实验室 / 课后讲评</small>
        <h1>课堂报告汇总</h1>
      </div>
      <a href="#diy/design" target="_blank" rel="noopener">设计新任务 ↗</a>
    </header>
    <section
      class="importer"
      @dragover.prevent
      @drop.prevent="importFiles(Array.from($event.dataTransfer?.files ?? []))"
    >
      <div>
        <h2>批量导入学生报告</h2>
        <p>
          选择或拖入 TXT 文件。单站对照报告最大 64 KB，小组合并报告最大 384
          KB。按站拆分后，本页最多 {{ maxReports }} 份。
        </p>
        <p>
          文件只在本页读取。离开或刷新前请保存批阅进度，下次可用 JSON 存档继续。
        </p>
      </div>
      <label class="pick">
        <input
          type="file"
          multiple
          accept=".txt,text/plain"
          :disabled="busy"
          @change="onPick"
          aria-label="选择对照报告"
        />
        {{ busy ? '正在整理…' : '选择 TXT 报告' }}
      </label>
      <label v-if="!reports.length" class="pick restore">
        <input
          type="file"
          accept=".json,application/json"
          aria-label="打开批阅存档"
          :disabled="busy"
          @change="onPick"
        />
        打开批阅存档
      </label>
    </section>
    <p role="status" v-if="status">{{ status }}</p>
    <details class="errors" v-if="failures.length" open>
      <summary>有文件未导入，查看原因</summary>
      <p v-for="(message, i) in failures" :key="i">{{ message }}</p>
    </details>
    <template v-if="current">
      <header class="batch">
        <strong
          >{{ reports.length }} 份报告 · {{ groups.length }} 个任务</strong
        >
        <button class="archive" :disabled="busy" @click="archive">
          保存批阅进度
        </button>
        <button
          class="primary export"
          :disabled="busy"
          @click="download(reports)"
        >
          下载全部汇总
        </button>
        <button
          v-if="!clearing"
          class="clear"
          :disabled="busy"
          @click="clearing = true"
        >
          清空本页
        </button>
        <template v-else
          ><span>清空所有报告和评语？未保存的批阅进度会丢失。</span>
          <button class="confirm-clear" @click="clear">确认清空</button>
          <button @click="clearing = false">取消</button>
        </template>
      </header>
      <Receipt :reports="reports" @locate="locate" :title="title" />
      <section class="summary">
        <label
          >查看任务
          <select
            aria-label="查看任务"
            :value="current.key"
            @change="choose(($event.target as HTMLSelectElement).value)"
          >
            <option
              v-for="(group, i) in groups"
              :key="group.key"
              :value="group.key"
            >
              {{ i + 1 }} · {{ titleFor(group.task.urls[0]) }} ·
              {{ group.rows.length }} 份 ·
              {{ group.task.question || group.conditions[0] }}
            </option>
          </select>
        </label>
        <h2>{{ current.task.question || '比较各组条件和实验读数' }}</h2>
        <div class="stats">
          <span
            >报告 <b>{{ current.rows.length }}</b></span
          >
          <span
            >已写预测 <b>{{ current.predictions }}</b></span
          >
          <span
            >已写结论 <b>{{ current.explanations }}</b></span
          >
          <span
            >已阅 <b>{{ current.checked }}</b></span
          >
        </div>
        <div class="row">
          <a
            v-if="title(current.task.urls[0] ?? '')"
            :href="taskAddress(current.task, base)"
            target="_blank"
            rel="noopener"
            >打开原任务 ↗</a
          >
          <span v-else>本学段没有这节课，仍可查看报告。</span>
          <button @click="download(current.rows)">下载本任务汇总</button>
        </div>
        <p>
          按问题和实验条件分开汇总。统计按报告份数计算，读数和结论由老师核对。
        </p>
        <p class="duplicate" v-if="current.duplicates.size">
          同组多份 · 第
          {{ [...current.duplicates].join('、') }} 小组，请核对版本。
        </p>
      </section>
      <div class="filters">
        <label
          >筛选
          <select v-model="filter" aria-label="筛选报告">
            <option value="">全部报告</option>
            <option value="waiting">待阅</option>
            <option value="missing">缺预测或结论</option>
            <option value="duplicates">同组多份</option>
          </select>
        </label>
        <span>勾选两份并排讲评 · 已选 {{ comparing.length }} / 2</span>
        <button v-if="comparing.length" @click="comparing = []">
          取消对照
        </button>
      </div>
      <section
        ref="side"
        class="side"
        v-if="selectedRows.length === 2"
        tabindex="-1"
        aria-label="两份报告对照"
      >
        <h2>两份报告对照</h2>
        <div class="columns">
          <b v-for="row in selectedRows" :key="row.id">{{ identifier(row) }}</b>
        </div>
        <h3>预测</h3>
        <div class="columns">
          <p v-for="row in selectedRows" :key="row.id">
            {{ row.prediction || '未填写' }}
          </p>
        </div>
        <template v-for="(condition, index) in current.conditions" :key="index">
          <h3>{{ labels[index] }} 组 · {{ condition }}</h3>
          <div class="columns">
            <p v-for="row in selectedRows" :key="row.id">
              {{ row.results[index] }}
            </p>
          </div>
        </template>
        <h3>解释与结论</h3>
        <div class="columns">
          <p v-for="row in selectedRows" :key="row.id">
            {{ row.explanation || '未填写' }}
          </p>
        </div>
      </section>
      <p v-if="!rows.length">当前筛选下没有报告。</p>
      <article
        v-for="row in rows"
        :key="row.id"
        tabindex="-1"
        :data-report="row.id"
      >
        <header>
          <label
            ><input
              type="checkbox"
              v-model="comparing"
              :value="row.id"
              :disabled="comparing.length >= 2 && !comparing.includes(row.id)"
              :aria-label="`对照报告 ${row.id}`"
            />
            <strong>{{ identifier(row) }}</strong></label
          >
          <small>{{ row.file }}</small>
          <b>{{ row.checked ? '已阅' : '待阅' }}</b>
        </header>
        <div class="answer">
          <b>预测</b><span>{{ row.prediction || '未填写' }}</span>
        </div>
        <div class="answer">
          <b>结论</b><span>{{ row.explanation || '未填写' }}</span>
        </div>
        <details>
          <summary>查看 {{ row.results.length }} 组实验读数</summary>
          <div v-for="(v, i) in row.results" :key="i" class="result">
            <h3>{{ labels[i] }} 组 · {{ current.conditions[i] }}</h3>
            <p>{{ v }}</p>
          </div>
        </details>
        <textarea
          v-model="row.feedback"
          maxlength="500"
          :aria-label="`报告 ${row.id} 评语`"
          rows="2"
          placeholder="写下反馈，可下载这份反馈单单独发给学生"
        ></textarea>
        <div class="row">
          <button
            class="check"
            :aria-pressed="row.checked"
            @click="row.checked = !row.checked"
          >
            {{ row.checked ? '撤销已阅' : '标为已阅' }}
          </button>
          <button class="individual" @click="download([row])">
            下载单份反馈
          </button>
          <button
            v-if="removing !== row.id"
            @click="removing = row.id"
            :disabled="busy"
          >
            移除
          </button>
          <template v-else
            ><button @click="remove(row.id)" :disabled="busy">确认移除</button
            ><button @click="removing = undefined">取消</button></template
          >
        </div>
      </article>
    </template>
    <section v-else-if="!busy" class="intro">
      <h2>讲评时可以做什么？</h2>
      <ol>
        <li>按任务查看已写预测、已写结论和已阅份数。</li>
        <li>选择两份报告，逐组对照实验数据与解释。</li>
        <li>写下评语，再下载全班汇总或单份反馈。文件可在浏览器打开并打印。</li>
      </ol>
    </section>
  </main>
</template>
<style scoped>
article:focus {
  outline: 3px solid var(--accent);
  outline-offset: 3px;
}

.review {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
  width: min(100%, 1050px);
  padding: 22px 0;
  margin: auto;
  overflow-wrap: anywhere;
}

header,
.filters,
.row,
.importer,
label {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

header,
.importer {
  justify-content: space-between;
}

small,
b,
summary,
a {
  font-weight: 700;
  color: var(--accent);
}

h1 {
  margin: 3px 0;
  font-family: STZhongsong, serif;
  font-size: clamp(24px, 3vw, 34px);
}

h2 {
  margin: 4px 0 10px;
  font-size: 19px;
  font-weight: 700;
  color: var(--ink);
}

h3 {
  margin: 8px 0 4px;
  font-size: 15px;
}

p,
li {
  margin: 4px 0;
  color: var(--muted);
}

ol {
  padding-left: 20px;
  list-style: decimal;
}

section,
article,
.errors {
  padding: clamp(12px, 2vw, 22px);
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

.importer {
  border: 1px dashed var(--accent);
}

.importer div {
  flex: 1 1 410px;
}

.pick,
button,
a,
select,
textarea {
  box-sizing: border-box;
  min-width: 0;
  max-width: 100%;
  padding: 8px 12px;
  font: inherit;
  color: inherit;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button,
summary,
a,
.pick,
select,
input {
  cursor: pointer;
}

a {
  text-decoration: none;
}

button:enabled:hover,
a:hover,
.pick:hover {
  border-color: var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.55;
}

.primary,
.pick,
button[aria-pressed='true'] {
  color: var(--ivory);
  background: var(--accent);
  border-color: var(--accent);
}

.pick {
  position: relative;
  display: inline-flex;
}

.pick.restore {
  color: var(--accent);
  background: var(--ivory);
}

.pick:focus-within {
  outline: 3px solid var(--gold);
}

.pick input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
}

.batch strong,
article strong {
  margin-right: auto;
}

.summary select {
  flex: 1;
}

.summary label,
.stats {
  margin-bottom: 16px;
}

.stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.stats span {
  display: grid;
  padding: 12px;
  font-size: 14px;
  background: var(--wash);
  border-radius: var(--small);
}

.stats b {
  font-size: 24px;
}

.filters,
.row {
  margin: 10px 0;
}

.columns,
.answer {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  align-items: start;
}

.columns > * {
  padding: 10px;
  background: var(--wash);
  border-radius: var(--small);
}

.answer {
  grid-template-columns: 42px minmax(0, 1fr);
  margin: 10px 0;
}

textarea {
  display: block;
  width: 100%;
  margin-top: 12px;
  resize: vertical;
}

.result {
  padding: 6px 0;
  border-bottom: 1px solid var(--line);
}

.duplicate,
.errors {
  padding-left: 10px;
  border-left: 4px solid var(--gold);
}

input {
  accent-color: var(--accent);
}

@media (max-width: 580px) {
  .stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .columns {
    gap: 6px;
  }

  .columns > * {
    padding: 6px;
    font-size: 14px;
  }

  .filters {
    font-size: 14px;
  }
}
</style>
