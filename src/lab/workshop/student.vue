<script setup lang="ts">
import type { Experiment, Round } from './experiment';

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import ExperimentBoard from './experiment-board.vue';
import { describeModel } from './observation';

const room = location.hash.slice(1);
const studentKey = 'participant-' + room;
let student = Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
  v.toString(16).padStart(2, '0'),
).join('');
try {
  student = sessionStorage.getItem(studentKey) || student;
  sessionStorage.setItem(studentKey, student);
} catch {
  // 隐私窗口仍可在本次打开期间作答。
}
const key = studentKey + '-draft';
const title = ref('赣学实验室');
const rounds = ref<Round[]>([]);
const current = computed(() => rounds.value[0]);
const model = ref<Experiment>();
const name = ref('');
const text = ref('');
const includeModel = ref(true);
const pending = ref(false);
const ended = ref(false);
const notice = ref('正在连接课堂…');
const feedback = ref('');
const results = computed(() => rounds.value.filter((r) => r.entries.length));
const attached = computed(() => includeModel.value && model.value);
const comments = computed(() =>
  results.value.flatMap((r) => r.entries).filter((e) => e.reply),
);
let timer = 0;
let revision = 0;
let stopped = false;
function save() {
  try {
    if (ended.value) {
      sessionStorage.removeItem(key);
    } else if (current.value) {
      sessionStorage.setItem(
        key,
        JSON.stringify({
          round: current.value.id,
          name: name.value,
          text: text.value,
        }),
      );
    }
  } catch {
    // 存储不可用不阻止发言。
  }
}
watch([name, text], save);
function restore(id: number) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || '{}');
    name.value = saved.name || '';
    if (saved.round === id) {
      text.value = saved.text || '';
    }
  } catch {
    return;
  }
}
function observe(value: Experiment) {
  model.value = value;
  document.querySelector('.paper')?.scrollIntoView({ block: 'start' });
}
let filled = '';
function fill() {
  if (!model.value) {
    return;
  }
  const { label, setting, result } = describeModel(model.value);
  const line = [label, setting, result].join('，') + '。';
  const explanation = text.value.startsWith(filled)
    ? text.value.slice(filled.length)
    : text.value;
  if (line.length + explanation.length > 240) {
    feedback.value = '剩余字数不足，请精简一下再填入结果。';
    return;
  }
  filled = line;
  text.value = line + explanation;
  feedback.value = '';
}
function show(data: { revision: number; rounds: Round[]; title: string }) {
  const next = data.rounds?.[0];
  if (!next || data.revision <= revision || ended.value) {
    return;
  }
  const before = comments.value.map((e) => e.reply).join('\n');
  if (next.id !== current.value?.id) {
    if (current.value) {
      text.value = '';
      feedback.value = '老师发来了新问题。';
    } else {
      restore(next.id);
    }
    includeModel.value = true;
    model.value = next.model;
  }
  revision = data.revision;
  title.value = data.title;
  rounds.value = data.rounds;
  if (
    before !== comments.value.map((e) => e.reply).join('\n') &&
    comments.value.length
  ) {
    feedback.value = '收到老师的点评，请查看下方记录。';
  }
}
async function sync(answer = false) {
  const currentId = current.value?.id;
  try {
    const response = await fetch('/__classroom/lesson', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        room,
        student,
        revision,
        round: currentId,
        action: answer ? 'answer' : 'student',
        name: name.value.trim(),
        text: answer ? text.value.trim() : '',
        model: answer && includeModel.value ? model.value : undefined,
      }),
      signal: AbortSignal.timeout(7000),
    });
    if (stopped || ended.value) {
      return;
    }
    if (response.status === 410) {
      ended.value = true;
      rounds.value = [];
      model.value = undefined;
      save();
      notice.value = '课堂已结束或链接已失效。请向老师获取新的邀请。';
      return;
    }
    const result = await response.json();
    notice.value = '';
    if (!response.ok) {
      feedback.value = result.message;
      return;
    }
    show(result);
    if (answer && currentId === current.value?.id) {
      text.value = '';
      feedback.value = '老师已收到，可以继续补充或提问。';
    }
  } catch {
    notice.value = '暂时无法连接，正在重连…';
    if (answer) {
      feedback.value = '发送未确认，请先查看下方记录。';
    }
  }
}
async function submit() {
  if (pending.value || ended.value) {
    return;
  }
  if (!text.value.trim()) {
    feedback.value = '请填写回答，或点「填入实验结果」。';
    return;
  }
  pending.value = true;
  await sync(true);
  pending.value = false;
}
async function poll() {
  if (!pending.value) {
    await sync();
  }
  if (!stopped && !ended.value) {
    timer = window.setTimeout(poll, 1600);
  }
}
onMounted(poll);
onBeforeUnmount(() => {
  stopped = true;
  clearTimeout(timer);
});
</script>
<template>
  <main>
    <header>
      <span>学生实验台</span>
      <b>{{ title }}</b>
      <small v-if="current && !notice">课堂已连接</small>
    </header>
    <p v-if="notice" role="alert">{{ notice }}</p>
    <div class="layout" v-if="current && model">
      <div class="paper">
        <div class="question">
          <span>第 {{ current.id }} 题</span>
          <h1>{{ current.question }}</h1>
        </div>
        <ExperimentBoard
          :key="current.id"
          v-model="model"
          :initial="current.model"
          :task="current.task"
        />
      </div>
      <div class="notebook">
        <form @submit.prevent="submit">
          <h2>我的回答</h2>
          <label for="alias">组名或昵称（选填）</label>
          <input
            id="alias"
            v-model="name"
            maxlength="20"
            autocomplete="off"
            placeholder="例如：第三组"
          />
          <div class="row">
            <label for="content">答案与思路</label>
            <button
              type="button"
              class="fill"
              :disabled="pending"
              @click="fill"
            >
              填入实验结果
            </button>
          </div>
          <textarea
            id="content"
            v-model="text"
            :readonly="pending"
            maxlength="240"
            rows="3"
            placeholder="我观察到… 因为… 还想问…"
          ></textarea>
          <div class="row">
            <label class="attach"
              ><input
                v-model="includeModel"
                type="checkbox"
              />附上当前模型</label
            >
            <small>{{ text.length }} / 240</small>
          </div>
          <button type="submit" :disabled="pending">
            {{ pending ? '正在发送…' : '发送给老师' }}
          </button>
          <p role="status" v-if="feedback">{{ feedback }}</p>
          <small v-else
            >{{
              attached ? '老师可以打开你提交时的模型。' : '只发送文字。'
            }}投屏时可能展示，请用组名。</small
          >
        </form>
        <section class="history">
          <h2>我的发言与老师点评</h2>
          <p v-if="!results.length">提交后，在这里查看老师的回复。</p>
          <div v-for="r in results" :key="r.id">
            <article v-for="entry in r.entries" :key="entry.id">
              <div class="row">
                <b>第 {{ r.id }} 题 · {{ entry.name }}</b>
                <button
                  v-if="entry.model && r.id === current.id"
                  @click="observe(entry.model)"
                >
                  查看提交时的模型
                </button>
              </div>
              <p>{{ entry.text }}</p>
              <p v-if="entry.reply" class="teacher">
                老师 · {{ entry.reply }}
                <button
                  v-if="entry.hint && r.id === current.id"
                  @click="observe(entry.hint)"
                >
                  查看老师演示 ↗
                </button>
              </p>
              <small v-else>已送达，等待老师回复。</small>
            </article>
          </div>
        </section>
      </div>
    </div>
  </main>
</template>
<style>
:root {
  --ink: rgb(25 53 49);
  --muted: rgb(93 110 102);
  --mint: rgb(221 244 234);
  --accent: rgb(5 106 98);
  --ivory: rgb(255 254 249);
  --line: rgb(37 74 66/16%);
  --amber: rgb(218 109 12);
  --small: 9px;
  --round: 17px;
}

* {
  box-sizing: border-box;
}

body,
h1,
h2,
p {
  margin: 0;
}

body {
  font:
    16px/1.55 'Microsoft YaHei',
    'PingFang SC',
    system-ui,
    sans-serif;
  color: var(--ink);
  overflow-wrap: anywhere;
  background: rgb(246 244 234);
}

main {
  width: min(94%, 1180px);
  padding-bottom: 24px;
  margin: auto;
}

header,
.row,
.attach,
.question {
  display: flex;
  gap: 10px;
  align-items: center;
}

header {
  min-height: 72px;
}

header span,
.question span {
  padding: 5px 9px;
  font-size: 13px;
  font-weight: 700;
  color: var(--accent);
  white-space: nowrap;
  background: var(--mint);
  border-radius: var(--small);
}

header small {
  margin-left: auto;
  color: var(--accent);
  white-space: nowrap;
}

header small::before {
  color: var(--accent);
  content: '● ';
}

.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(330px, 34%);
  gap: 16px;
  align-items: start;
}

.paper {
  position: sticky;
  top: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: clamp(580px, calc(100dvh - 102px), 800px);
}

.question {
  padding: 18px;
  color: var(--ivory);
  background: rgb(24 63 57);
  border-radius: var(--round);
}

.question span {
  color: var(--ink);
  background: rgb(255 202 92);
}

h1 {
  font-size: 20px;
}

h2 {
  font-size: 18px;
}

form,
.history {
  display: grid;
  gap: 12px;
  padding: 20px;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

.history {
  margin-top: 12px;
}

.row {
  justify-content: space-between;
}

button,
input,
textarea {
  padding: 0;
  font: inherit;
  color: inherit;
  background: none;
  border: none;
}

button {
  font-size: 14px;
  font-weight: 600;
  color: var(--accent);
  cursor: pointer;
}

button:disabled {
  opacity: 0.55;
}

button:hover {
  color: rgb(2 67 56);
}

label,
.row b {
  font-size: 14px;
  font-weight: 600;
}

#alias,
textarea {
  display: block;
  width: 100%;
  min-width: 0;
  padding: 10px 12px;
  resize: vertical;
  background: white;
  border: 1px solid rgb(30 73 58/28%);
  border-radius: var(--small);
}

#alias:focus,
textarea:focus {
  outline: 3px solid var(--mint);
  border-color: var(--accent);
}

.attach input {
  width: 16px;
  height: 16px;
  accent-color: var(--accent);
}

button[type='submit'] {
  min-height: 44px;
  font-size: 16px;
  color: white;
  background: var(--accent);
  border-radius: var(--small);
}

small,
.history > p {
  font-size: 13px;
  color: var(--muted);
}

article {
  padding: 12px 0;
  border-top: 1px solid var(--line);
}

article p {
  margin: 8px 0;
  white-space: pre-wrap;
}

.teacher,
p[role='status'] {
  padding: 9px;
  font-size: 14px;
  color: var(--accent);
  background: var(--mint);
  border-radius: var(--small);
}

.teacher button {
  display: block;
  margin-top: 6px;
  font-weight: 700;
}

p[role='alert'] {
  color: rgb(163 66 12);
}

@media (max-width: 800px) {
  main {
    width: min(96%, 620px);
  }

  header {
    min-height: 54px;
    font-size: 14px;
  }

  header span,
  header small {
    font-size: 11px;
  }

  .layout {
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }

  .paper {
    position: static;
    gap: 8px;
    min-height: 0;
  }

  .question {
    padding: 12px;
  }

  h1 {
    font-size: 16px;
  }

  form,
  .history {
    gap: 8px;
    padding: 13px;
  }

  h2 {
    font-size: 16px;
  }

  #alias {
    padding: 6px 10px;
  }

  textarea {
    height: 78px;
  }
}

@media (max-width: 365px) {
  header small {
    display: none;
  }
}
</style>
