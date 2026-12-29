<script setup lang="ts">
import type { Entry, LabNote } from './notebook';

import { computed, onBeforeUnmount, ref, watch } from 'vue';

import { downloadLesson } from '../workshop/lesson-log';
import {
  journalKey,
  noteEntries,
  noteKey,
  noteLimit,
  noteReport,
  validNoteLink,
} from './notebook';
import { plotLines } from './plot';
import Plot from './plot.vue';
import { copyTask, labels, questionLimit, taskAddress, taskLink } from './task';

const props = defineProps<{ route: string; title: (url: string) => string }>();
const emit = defineEmits<{ open: [url: string] }>();
const entries = ref<Entry[]>([]);
const choosing = ref<string[]>([]);
const question = ref('');
const subject = ref('');
const plotting = ref(false);
const shareBox = ref('');
const copied = ref(false);
const temporary = ref(false);
const dialog = ref<HTMLDialogElement>();
const toast = ref('');
let clock = 0;
try {
  entries.value = noteEntries(sessionStorage.getItem(journalKey) ?? '[]');
} catch {
  temporary.value = true;
}
const visible = computed(() =>
  entries.value.filter((row) => props.title(row.url)),
);
const lines = computed(() => plotLines(visible.value.map((row) => row.url)));
const groups = computed(() => [
  ...new Set(visible.value.map((row) => noteKey(row.url))),
]);
const rows = computed(() =>
  visible.value.filter(
    (row) => !subject.value || subject.value === noteKey(row.url),
  ),
);
const selected = computed(() =>
  choosing.value.flatMap((url) =>
    visible.value.filter((row) => row.url === url),
  ),
);
const taskUrls = computed(() => selected.value.map((r) => r.url));
const match = computed(() => taskLink(taskUrls.value, question.value));
const compatibleLine = computed(() =>
  plotLines(taskUrls.value).find(
    (line) => line.points.length === taskUrls.value.length,
  ),
);
function move(index: number, delta: number) {
  const next = index + delta;
  const list = [...choosing.value];
  const current = list[index];
  if (!current || next < 0 || next >= list.length) {
    return;
  }
  list.splice(index, 1);
  list.splice(next, 0, current);
  choosing.value = list;
}
function persist() {
  try {
    sessionStorage.setItem(journalKey, JSON.stringify(entries.value));
    temporary.value = false;
  } catch {
    temporary.value = true;
  }
}
function record(row: LabNote) {
  if (!validNoteLink(row.url) || !props.title(row.url)) {
    return;
  }
  const previous = entries.value.find((item) => row.url === item.url);
  const next = { ...row, reflection: previous?.reflection ?? '' };
  const truncated = !previous && entries.value.length === noteLimit;
  entries.value = [
    next,
    ...entries.value.filter((item) => item.url !== row.url),
  ].slice(0, noteLimit);
  choosing.value = choosing.value.filter((url) =>
    entries.value.some((item) => item.url === url),
  );
  subject.value = '';
  persist();
  toast.value = previous ? '已更新同一条件的记录' : '已放入实验本';
  if (truncated) {
    toast.value += '，已移出最早一条';
  }
  window.clearTimeout(clock);
  clock = window.setTimeout(() => {
    toast.value = '';
  }, 3000);
}
defineExpose({ record });
function disabled(row: Entry) {
  const [first] = choosing.value;
  return (
    !!first &&
    !choosing.value.includes(row.url) &&
    (choosing.value.length >= labels.length ||
      noteKey(first) !== noteKey(row.url))
  );
}
function select(row: Entry) {
  if (disabled(row)) {
    return;
  }
  if (choosing.value.includes(row.url)) {
    choosing.value = choosing.value.filter((url) => url !== row.url);
  } else {
    choosing.value.push(row.url);
  }
}
function remove(row: Entry) {
  entries.value = entries.value.filter((item) => item.url !== row.url);
  choosing.value = choosing.value.filter((url) => url !== row.url);
  if (!rows.value.length) {
    subject.value = '';
  }
  persist();
}
function show() {
  toast.value = '';
  shareBox.value = '';
  plotting.value = false;
  dialog.value?.showModal();
}
function open(url: string) {
  dialog.value?.close();
  emit('open', url);
}
async function share() {
  const url = taskAddress(
    { urls: taskUrls.value, question: question.value },
    location.href,
  );
  shareBox.value = url;
  copied.value = false;
  copied.value = (await copyTask(url)) && shareBox.value === url;
}
function download() {
  const items = selected.value.length
    ? selected.value
    : rows.value.toReversed();
  const text = noteReport(items, props.title, location.href);
  downloadLesson('赣学实验室-实验本.txt', text, 'text/plain');
}
watch(match, () => {
  shareBox.value = '';
  copied.value = false;
});
watch(
  () => choosing.value.length,
  (n) => {
    if (!n) {
      question.value = '';
    }
  },
);
watch(subject, () => {
  choosing.value = [];
});
watch(
  () => props.route,
  () => {
    toast.value = '';
    dialog.value?.close();
  },
);
onBeforeUnmount(() => {
  window.clearTimeout(clock);
});
</script>
<template>
  <div class="notebook">
    <button class="book" @click="show">实验本 · {{ visible.length }}</button>
    <button v-if="toast" class="toast" role="status" @click="show">
      {{ toast }} · 查看
    </button>
    <dialog ref="dialog" aria-labelledby="notebook-heading">
      <div class="paper">
        <header>
          <h2 id="notebook-heading">我的实验本</h2>
          <button
            class="plot-toggle"
            :aria-pressed="plotting"
            @click="plotting = !plotting"
          >
            {{ plotting ? '返回记录' : '绘制关系图' }}
          </button>
          <button @click="dialog?.close()">返回实验</button>
        </header>
        <p v-if="temporary" role="alert">
          浏览器未能保存记录，离开前请先下载。
        </p>
        <p v-else>
          当前标签页保留最近
          {{ noteLimit }} 组条件。同一条件再次记录会更新读数，保留笔记。
        </p>
        <Plot
          v-if="plotting"
          :lines="lines"
          :last="visible[0]?.url"
          :title="title"
          @open="open"
        />
        <div v-else-if="!visible.length" class="empty">
          <h3>先做一次实验</h3>
          <p>
            在实验台或课例里点记录，然后换一个条件再记录。回来可以绘制关系图，或选
            2～6 组条件编排探究任务。
          </p>
        </div>
        <template v-else>
          <div class="actions">
            <select v-model="subject" aria-label="筛选实验本">
              <option value="">全部记录</option>
              <option v-for="key in groups" :key="key" :value="key">
                {{ title(`#diy/${key}`) }}
              </option>
            </select>
            <button @click="download">
              {{ selected.length ? '下载已选记录' : '下载当前列表' }}
            </button>
            <button v-if="choosing.length" @click="choosing = []">
              取消选择
            </button>
          </div>
          <section class="compare">
            <template v-if="match">
              <div class="editor">
                <label
                  >探究问题（选填）
                  <textarea
                    v-model="question"
                    aria-label="探究问题"
                    rows="2"
                    :maxlength="questionLimit"
                    placeholder="例如，挂重加倍，弹簧伸长量怎样变化？"
                  ></textarea>
                </label>
                <details>
                  <summary>
                    调整实验顺序 · 已选 {{ selected.length }} /
                    {{ labels.length }} 组
                  </summary>
                  <div class="ordering">
                    <div v-for="(row, i) in selected" :key="row.url">
                      <b>{{ labels[i] }}</b><span>{{ row.condition }}</span>
                      <button
                        :aria-label="`${labels[i]} 组前移`"
                        :disabled="i === 0"
                        @click="move(i, -1)"
                      >
                        ↑
                      </button>
                      <button
                        :aria-label="`${labels[i]} 组后移`"
                        :disabled="i === selected.length - 1"
                        @click="move(i, 1)"
                      >
                        ↓
                      </button>
                      <button @click="select(row)">取消</button>
                    </div>
                  </div>
                </details>
                <p v-if="compatibleLine">
                  可绘制 {{ compatibleLine.y }} 随
                  {{ compatibleLine.x }} 变化的关系图。
                </p>
                <p v-else>
                  可以逐组对照。若要绘图，请只改变一项数值，确保各组都有对应读数。
                </p>
              </div>
              <div class="actions">
                <button class="book" @click="open(match)">
                  开始 {{ selected.length }} 组探究
                </button>
                <button @click="share">
                  {{ copied ? '已复制任务链接' : '复制对照任务链接' }}
                </button>
              </div>
              <p>链接只分享实验条件、顺序和问题。读数、笔记和结论留在本机。</p>
              <input
                v-if="shareBox"
                aria-label="对照任务链接"
                readonly
                :value="shareBox"
                @focus="($event.target as HTMLInputElement).select()"
              />
            </template>
            <p v-else>
              {{
                choosing.length
                  ? '已选 A。请从同一实验台或同一课例再选一组作为 B。'
                  : '从同一实验选择 2～6 组记录，编排探究任务。建议只改变一个条件。'
              }}
            </p>
          </section>
          <div class="pages">
            <article
              v-for="row in rows"
              :key="row.url"
              :class="{ selected: choosing.includes(row.url) }"
            >
              <header>
                <h3>{{ title(row.url) }}</h3>
                <button
                  :disabled="disabled(row)"
                  :aria-pressed="choosing.includes(row.url)"
                  @click="select(row)"
                >
                  {{
                    choosing.includes(row.url)
                      ? `已选 ${labels[choosing.indexOf(row.url)]}`
                      : '选作对照'
                  }}
                </button>
                <button @click="open(row.url)">复现</button>
              </header>
              <p>{{ row.condition }}</p>
              <strong>{{ row.result }}</strong>
              <div class="memo">
                <textarea
                  v-model="row.reflection"
                  maxlength="500"
                  rows="2"
                  aria-label="观察与解释"
                  placeholder="写下观察到的现象和你的解释"
                  @input="persist"
                ></textarea>
                <button @click="remove(row)">移出</button>
              </div>
            </article>
          </div>
        </template>
      </div>
    </dialog>
  </div>
</template>
<style scoped>
button,
input,
select,
textarea {
  padding: 8px 12px;
  font: inherit;
  color: inherit;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button,
select {
  cursor: pointer;
}

button:enabled:hover {
  border-color: var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.5;
}

.book,
button[aria-pressed='true'],
.toast {
  color: var(--ivory);
  background: var(--accent);
  border-color: var(--accent);
}

.toast {
  position: fixed;
  right: 4%;
  bottom: max(16px, env(safe-area-inset-bottom));
  z-index: 20;
  box-shadow: 0 6px 24px rgb(16 47 40 / 20%);
}

dialog {
  width: min(850px, 96vw);
  max-height: 94dvh;
  padding: 0;
  margin: auto;
  color: var(--ink);
  background: var(--wash);
  border: 0;
  border-radius: var(--corner);
}

dialog::backdrop {
  background: rgb(15 37 41 / 45%);
}

.paper {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-height: 92dvh;
  padding: clamp(12px, 2vw, 24px);
  overflow: auto;
}

.paper > header {
  position: sticky;
  top: 0;
  z-index: 1;
  padding-bottom: 6px;
  background: var(--wash);
}

header,
.actions,
.memo {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

h2,
h3,
p {
  margin: 0;
}

h2,
h3 {
  margin-right: auto;
  font-weight: 700;
}

h2 {
  font-size: 22px;
}

h3 {
  font-size: 17px;
}

p,
.actions,
.pages {
  font-size: 15px;
}

p {
  color: var(--muted);
}

.compare,
.empty {
  padding: 12px;
  background: var(--mint);
  border-radius: var(--small);
}

.editor {
  display: grid;
  gap: 6px;
  margin-bottom: 10px;
  font-size: 15px;
}

.editor label {
  display: grid;
  gap: 4px;
}

.editor textarea {
  box-sizing: border-box;
  width: 100%;
}

summary {
  color: var(--accent);
  cursor: pointer;
}

.ordering {
  max-height: 22dvh;
  overflow: auto;
}

.ordering div {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) repeat(3, auto);
  gap: 6px;
  align-items: center;
  padding: 6px 0;
  overflow-wrap: anywhere;
  border-bottom: 1px solid var(--line);
}

.ordering button {
  padding: 6px 10px;
}

.pages {
  display: grid;
  gap: 10px;
  min-height: 140px;
  overflow: auto;
  overscroll-behavior: contain;
}

article {
  display: grid;
  gap: 9px;
  padding: 14px;
  overflow-wrap: anywhere;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.selected {
  border-color: var(--accent);
}

textarea {
  flex: 1;
  min-width: 0;
  resize: vertical;
}

input {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
}

.compare p:not(:first-child),
input {
  margin-top: 8px;
}

select {
  max-width: 100%;
}
</style>
