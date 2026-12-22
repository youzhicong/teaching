<script setup lang="ts">
import type { Entry, Experiment, Review, Round } from './experiment';

import {
  computed,
  defineAsyncComponent,
  onBeforeUnmount,
  onMounted,
  ref,
} from 'vue';

import { firstGuess } from './answer';
import { describeModel } from './observation';

interface State {
  room: string;
  teacher: string;
  rounds: Round[];
  revision: number;
  lan: string;
}
const props = defineProps<{
  active: boolean;
  canVerify: boolean;
  scene: string;
  snapshot: () => Experiment;
  suggestion?: string;
  task: number;
  title: string;
}>();
const emit = defineEmits<{
  received: [count: number];
  verify: [value: string];
}>();
const review = defineModel<Review>('review');
const localAnswer = ref<HTMLTextAreaElement>();
const sample = computed(() =>
  review.value &&
  !review.value.entry &&
  review.value.round.id === current.value?.id
    ? review.value.model
    : undefined,
);
const draft = defineModel<string>('draft', { required: true });
const live = import.meta.env.DEV && location.protocol !== 'file:';
const QRCode = import.meta.env.DEV
  ? defineAsyncComponent(() => import('antdv-next/dist/qrcode/index'))
  : undefined;
const storageKey = 'ganxue-room-' + props.scene;
const state = ref<State>();
const current = computed(() => state.value?.rounds[0]);
const responses = computed(
  () => state.value?.rounds.reduce((sum, r) => sum + r.entries.length, 0) ?? 0,
);
const counts = computed(() => {
  const groups = new Map<string, number>();
  for (const entry of current.value?.entries ?? []) {
    if (entry.model) {
      const { label } = describeModel(entry.model);
      groups.set(label, (groups.get(label) ?? 0) + 1);
    }
  }
  return [...groups].sort((a, b) => b[1] - a[1]);
});
function writeAnswer() {
  if (sample.value) {
    const { label, setting, result } = describeModel(sample.value);
    const line = [label, setting, result].join('，') + '。';
    if (!text.value.includes(line) && text.value.length + line.length <= 240) {
      text.value = line + text.value;
    }
    localAnswer.value?.scrollIntoView({ block: 'center' });
    localAnswer.value?.focus();
  }
}
const localLink = computed(() => '/__classroom/student#' + state.value?.room);
const name = ref('');
const text = ref('');
const comment = ref('');
const replying = ref(0);
const hint = ref<Experiment>();
const error = ref('');
const status = ref('');
const busy = ref(false);
const ending = ref(false);
const invite = ref(false);
const composing = ref(false);
let timer = 0;
let mounted = true;
function remember(value: string) {
  try {
    if (value) {
      sessionStorage.setItem(storageKey, value);
    } else {
      sessionStorage.removeItem(storageKey);
    }
  } catch {
    // 隐私模式不允许存储时，仍可在本页上课。
  }
}
function clear() {
  review.value = undefined;
  state.value = undefined;
  remember('');
  ending.value = false;
  invite.value = false;
  replying.value = 0;
  composing.value = false;
  text.value = '';
  name.value = '';
  comment.value = '';
  status.value = '';
  clearTimeout(timer);
}
// 离线文件和同屏作答都不需要学生账号。跨设备同步仅在本地演示服务上启用。
async function request(action: string, data: Record<string, unknown> = {}) {
  if (busy.value) {
    return false;
  }
  busy.value = true;
  error.value = '';
  status.value = '';
  try {
    const response = await fetch('/__classroom/lesson', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        teacher: state.value?.teacher,
        revision: state.value?.revision,
        ...data,
      }),
      signal: AbortSignal.timeout(6500),
    });
    if (response.status === 410) {
      clear();
      throw new Error('这次互动已结束，请重新提问。');
    }
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.message || '没有发送成功，请重试。');
    }
    if (action === 'end') {
      clear();
    } else if (result.rounds) {
      state.value = result;
      remember(result.teacher);
    }
    return true;
  } catch (e) {
    error.value = e instanceof Error ? e.message : '请检查课堂连接。';
    return false;
  } finally {
    busy.value = false;
  }
}
async function poll() {
  if (!mounted || !state.value?.teacher) {
    return;
  }
  if (!busy.value) {
    const old = state.value;
    try {
      const response = await fetch('/__classroom/lesson', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'state',
          teacher: old.teacher,
          revision: old.revision,
        }),
        signal: AbortSignal.timeout(6000),
      });
      if (!mounted || busy.value || state.value !== old) {
        return;
      }
      if (response.status === 410) {
        clear();
        error.value = '互动已结束，请重新提问。';
        return;
      }
      if (!response.ok) {
        throw new Error();
      }
      const updated = await response.json();
      if (updated.rounds && state.value === old && !busy.value) {
        const before = responses.value;
        state.value = updated;
        if (!props.active && responses.value > before) {
          emit('received', responses.value - before);
        }
      }
      status.value = '';
    } catch {
      status.value = '连接中断，正在重连…';
    }
  }
  if (mounted && state.value?.teacher) {
    timer = window.setTimeout(poll, 1600);
  }
}
async function publish(value: string) {
  const question = value.trim();
  if (!question || busy.value) {
    error.value = '请先输入想问学生的问题。';
    return;
  }
  draft.value = question;
  if (live) {
    const first = !state.value?.teacher;
    if (
      !(await request(first ? 'start' : 'ask', {
        question,
        title: props.title,
        task: props.task,
        model: props.snapshot(),
      }))
    ) {
      return;
    }
    if (first) {
      timer = window.setTimeout(poll, 1500);
    }
  } else {
    if (!state.value) {
      state.value = { room: '', teacher: '', rounds: [], revision: 0, lan: '' };
    }
    state.value.rounds.unshift({
      model: props.snapshot(),
      id: state.value.rounds.length + 1,
      task: props.task,
      question,
      entries: [],
    });
  }
  error.value = '';
  review.value = undefined;
  draft.value = '';
  composing.value = false;
  ending.value = false;
  replying.value = 0;
  name.value = '';
  text.value = '';
}
async function submit() {
  const round = current.value;
  if (!round || !text.value.trim()) {
    error.value = '请先写下回答或想问老师的问题。';
    return;
  }
  const alias = name.value.trim() || '同屏同学';
  if (live) {
    if (
      !(await request('answer', {
        round: round.id,
        model: sample.value,
        name: alias,
        text: text.value.trim(),
      }))
    ) {
      return;
    }
  } else {
    round.entries.unshift({
      id: ++state.value!.revision,
      model: sample.value,
      name: alias,
      text: text.value.trim(),
      reply: '',
    });
  }
  if (sample.value) {
    review.value = undefined;
  }
  name.value = '';
  text.value = '';
  error.value = '';
}
function respond(entry: Entry) {
  replying.value = entry.id;
  comment.value = entry.reply;
  hint.value = entry.hint;
}
async function reply(entry: Entry) {
  if (!comment.value.trim()) {
    error.value = '请输入点评或追问。';
    return;
  }
  if (live) {
    if (
      !(await request('reply', {
        entry: entry.id,
        text: comment.value.trim(),
        hint: hint.value,
      }))
    ) {
      return;
    }
  } else {
    entry.reply = comment.value.trim();
    entry.hint = hint.value;
  }
  error.value = '';
  replying.value = 0;
}
async function finish() {
  if (live) {
    await request('end');
  } else {
    clear();
  }
}
onMounted(async () => {
  if (!live) {
    return;
  }
  let teacher = '';
  try {
    teacher = sessionStorage.getItem(storageKey) ?? '';
  } catch {
    return;
  }
  if (teacher && (await request('state', { teacher }))) {
    timer = window.setTimeout(poll, 1500);
  }
});
onBeforeUnmount(() => {
  mounted = false;
  clearTimeout(timer);
});
defineExpose({ current, publish, writeAnswer });
</script>
<template>
  <div class="discussion">
    <div class="line">
      <h2>{{ current ? '课堂进行中' : '老师提问' }}</h2>
      <button v-if="current" @click="ending = !ending">结束互动</button>
      <small v-else>{{
        live ? '支持同屏和独立作答' : '离线 · 同屏作答'
      }}</small>
    </div>
    <div v-if="ending" class="prompt">
      结束后将清空本次问答并关闭学生入口。
      <div class="line">
        <button @click="ending = false">取消</button>
        <button :disabled="busy" @click="finish">确认结束</button>
      </div>
    </div>
    <p v-if="error || status" role="alert">{{ error || status }}</p>
    <form v-if="!current || composing" @submit.prevent="publish(draft)">
      <textarea
        v-model="draft"
        maxlength="160"
        rows="3"
        aria-label="老师的问题"
        placeholder="输入问题，例如：你是怎么判断的？"
      />
      <div class="line">
        <button v-if="suggestion" type="button" @click="draft = suggestion">
          填入当前问题
        </button>
        <small>{{ draft.length }} / 160</small>
      </div>
      <button type="submit" class="send" :disabled="busy">发起提问</button>
      <button type="button" v-if="current" @click="composing = false">
        返回本题
      </button>
      <p v-else>
        提问后，可以让学生在这台设备上轮流输入答案{{
          live
            ? '，也可以邀请学生通过独立页面作答。学生可以拖动模型并随答案一起提交。'
            : '，老师可逐条回复。'
        }}
      </p>
    </form>
    <template v-if="current">
      <div class="prompt">
        <div class="line">
          <b>第 {{ current.id }} 题</b>
          <button v-if="!composing" @click="composing = true">
            ＋ 再提一题
          </button>
        </div>
        <strong>{{ current.question }}</strong>
      </div>
      <div v-if="live" class="line">
        <a :href="localLink" target="_blank" rel="noopener noreferrer"
          >打开学生页 ↗</a
        >
        <button type="button" @click="invite = !invite">
          {{ invite ? '收起邀请' : '邀请学生扫码' }}
        </button>
      </div>
      <div v-if="live && invite" class="invite">
        <template v-if="state?.lan">
          <component
            :is="QRCode"
            v-if="QRCode"
            :value="state.lan"
            :size="174"
            type="svg"
          />
          <strong>同一局域网内扫码作答</strong>
          <input
            aria-label="学生加入网址"
            :value="state.lan"
            readonly
            @focus="($event.target as HTMLInputElement).select()"
          />
          <button :disabled="busy" @click="request('closeLan')">
            关闭局域网入口
          </button>
        </template>
        <template v-else>
          <p>
            仅在可信的教室网络开启。学生扫码后可看题、发言和查看自己的点评。请用组名，避免填写个人信息。
          </p>
          <button class="send" :disabled="busy" @click="request('lan')">
            开启局域网扫码
          </button>
        </template>
      </div>
      <form class="respond" @submit.prevent="submit">
        <div class="line">
          <b>同屏作答</b>
          <input
            v-model="name"
            maxlength="20"
            aria-label="小组名"
            placeholder="组名或昵称（选填）"
          />
        </div>
        <textarea
          ref="localAnswer"
          v-model="text"
          rows="2"
          maxlength="240"
          aria-label="同屏回答"
          placeholder="写下答案、思路或想问老师的问题…"
        />
        <div class="line action-row">
          <button
            v-if="!sample"
            type="button"
            @click="review = { round: current, model: current.model }"
          >
            动手实验
          </button>
          <button v-else type="button" @click="review = undefined">
            取消附带模型
          </button>
          <button type="submit" class="send" :disabled="busy">
            {{ sample ? '提交回答和模型' : '提交回答' }}
          </button>
        </div>
      </form>
      <div class="line">
        <h3>学生发言 · {{ responses }}</h3>
        <small aria-live="polite">本题 {{ current.entries.length }} 条</small>
      </div>
      <div v-if="counts.length" class="distribution">
        <small>本题模型</small>
        <b v-for="[label, count] in counts" :key="label"
          >{{ label }} × {{ count }}</b
        >
      </div>
      <div class="feed" aria-label="课堂记录">
        <div v-for="round in state?.rounds" :key="round.id">
          <p v-if="round.id !== current.id" class="older">
            第 {{ round.id }} 题 · {{ round.question }}
          </p>
          <div v-for="entry in round.entries" :key="entry.id" class="entry">
            <div class="line">
              <b>{{ entry.name }}</b>
              <button
                v-if="
                  round.id === current.id &&
                  round.task === task &&
                  canVerify &&
                  firstGuess(entry.text, scene === 'slice')
                "
                @click="emit('verify', entry.text)"
              >
                带入验证
              </button>
              <button @click="respond(entry)">
                {{ entry.reply ? '修改点评' : '老师回复' }}
              </button>
            </div>
            <p>{{ entry.text }}</p>
            <button
              v-if="entry.model"
              class="view-model"
              :aria-pressed="review?.entry?.id === entry.id"
              @click="review = { entry, round, model: entry.model }"
            >
              <span
                >{{ describeModel(entry.model).label }} ·
                {{
                  entry.model.geometry
                    ? `${entry.model.position}%`
                    : `右 ${entry.model.right.distance} 格`
                }}</span
              >
              <b>查看实验 ↗</b>
            </button>
            <form v-if="replying === entry.id" @submit.prevent="reply(entry)">
              <textarea
                v-model="comment"
                rows="2"
                maxlength="240"
                aria-label="老师点评"
                placeholder="输入点评或追问…"
              />
              <div v-if="hint" class="line">
                <small>已附演示 · {{ describeModel(hint).setting }}</small>
                <button type="button" @click="hint = undefined">移除</button>
              </div>
              <button
                v-else-if="review?.entry?.id === entry.id"
                type="button"
                class="attach"
                @click="hint = review.model"
              >
                附上当前演示
              </button>
              <button
                v-else-if="!entry.model"
                type="button"
                class="attach"
                @click="review = { round, entry, model: round.model }"
              >
                打开原题做演示
              </button>
              <small v-else>点「查看实验」调整模型后，可随点评发回。</small>
              <div class="line">
                <button type="button" @click="replying = 0">取消</button>
                <button type="submit" :disabled="busy">发送回复</button>
              </div>
            </form>
            <p v-else-if="entry.reply" class="comment">
              老师 · {{ entry.reply }}
              <button
                v-if="entry.hint"
                @click="review = { entry, round, model: entry.hint }"
              >
                查看老师演示 ↗
              </button>
            </p>
          </div>
        </div>
        <p v-if="!responses">等待学生作答，收到后可逐条回复。</p>
      </div>
    </template>
  </div>
</template>
<style scoped>
.discussion,
form,
.invite {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  min-width: 0;
  font-size: 14px;
}

.line {
  display: flex;
  gap: 7px;
  align-items: center;
  justify-content: space-between;
}

h2,
h3 {
  margin: 0;
  font-size: 18px;
}

h3 {
  font-size: 16px;
}

small,
p {
  line-height: 1.6;
  color: var(--muted);
}

small {
  font-size: 13px;
}

button,
a {
  font-weight: 600;
  color: var(--accent);
  white-space: nowrap;
}

input,
textarea {
  display: block;
  width: 100%;
  min-width: 0;
  padding: 10px;
  font: inherit;
  font-size: 16px;
  color: var(--ink);
  resize: vertical;
  background: white;
  border: 1px solid rgb(37 74 66/30%);
  border-radius: var(--small);
}

input:focus,
textarea:focus {
  outline: 3px solid var(--mint);
  border-color: var(--accent);
}

textarea {
  line-height: 1.5;
}

button.send {
  padding: 10px;
  color: white;
  background: var(--accent);
  border-radius: var(--small);
}

button.send:hover:enabled {
  box-shadow: inset 0 0 0 1px var(--accent);
}

button:disabled {
  opacity: 0.6;
}

.prompt,
.invite {
  padding: 14px;
  line-height: 1.65;
  overflow-wrap: anywhere;
  background: var(--mint);
  border-radius: var(--small);
}

.prompt b {
  font-size: 13px;
  color: var(--accent);
}

.prompt strong {
  display: block;
  margin-top: 6px;
  font-size: 16px;
}

.invite {
  justify-items: center;
  text-align: center;
}

.respond {
  gap: 8px;
  padding: 12px;
  background: rgb(246 245 237);
  border-radius: var(--small);
}

.respond input {
  width: 66%;
  padding: 6px 8px;
  font-size: 14px;
}

.action-row button {
  flex: 1;
}

.view-model,
.distribution {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 13px;
}

.view-model {
  justify-content: space-between;
  width: 100%;
  padding: 9px 12px;
  margin-top: 8px;
  background: var(--mint);
  border: 1px solid transparent;
  border-radius: var(--small);
}

.view-model[aria-pressed='true'] {
  border-color: var(--accent);
}

.distribution {
  flex-wrap: wrap;
}

.distribution b {
  padding: 4px 8px;
  color: var(--accent);
  background: var(--mint);
  border-radius: var(--small);
}

.feed {
  max-height: clamp(245px, 32vh, 470px);
  overflow: auto;
  overflow-wrap: anywhere;
}

.entry {
  padding: 12px 3px;
  border-top: 1px solid var(--line);
}

.entry p {
  margin-top: 5px;
  color: var(--ink);
  white-space: pre-wrap;
}

.entry form {
  margin-top: 8px;
}

.entry .comment {
  padding: 8px;
  color: var(--accent);
  background: var(--mint);
  border-radius: var(--small);
}

.attach {
  padding: 8px;
  background: var(--mint);
  border-radius: var(--small);
}

.comment button {
  margin-top: 6px;
}

.older {
  padding: 9px;
  background: rgb(246 245 237);
}

p[role='alert'] {
  color: rgb(170 53 19);
}
</style>
