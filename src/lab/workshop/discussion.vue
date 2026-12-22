<script setup lang="ts">
import type { Entry, Experiment, Review, Round } from './experiment';

import { computed, ref } from 'vue';

import { firstGuess } from './answer';
import { describeModel } from './observation';

interface State {
  rounds: Round[];
  revision: number;
}
const props = defineProps<{
  canVerify: boolean;
  scene: string;
  snapshot: () => Experiment;
  suggestion?: string;
  task: number;
}>();
const emit = defineEmits<{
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
const name = ref('');
const text = ref('');
const comment = ref('');
const replying = ref(0);
const hint = ref<Experiment>();
const error = ref('');
const ending = ref(false);
const composing = ref(false);
function clear() {
  review.value = undefined;
  state.value = undefined;
  ending.value = false;
  replying.value = 0;
  composing.value = false;
  text.value = '';
  name.value = '';
  comment.value = '';
}
function publish(value: string) {
  const question = value.trim();
  if (!question) {
    error.value = '请先输入想问学生的问题。';
    return;
  }
  draft.value = question;

  if (!state.value) {
    state.value = { rounds: [], revision: 0 };
  }
  state.value.rounds.unshift({
    model: props.snapshot(),
    id: state.value.rounds.length + 1,
    task: props.task,
    question,
    entries: [],
  });
  error.value = '';
  review.value = undefined;
  draft.value = '';
  composing.value = false;
  ending.value = false;
  replying.value = 0;
  name.value = '';
  text.value = '';
}
function submit() {
  const round = current.value;
  if (!round || !text.value.trim()) {
    error.value = '请先写下回答或想问老师的问题。';
    return;
  }
  const alias = name.value.trim() || '同屏同学';

  round.entries.unshift({
    id: ++state.value!.revision,
    model: sample.value,
    name: alias,
    text: text.value.trim(),
    reply: '',
  });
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
function reply(entry: Entry) {
  if (!comment.value.trim()) {
    error.value = '请输入点评或追问。';
    return;
  }

  entry.reply = comment.value.trim();
  entry.hint = hint.value;
  error.value = '';
  replying.value = 0;
}
defineExpose({ current, publish, writeAnswer });
</script>
<template>
  <div class="discussion">
    <div class="line">
      <h2>{{ current ? '课堂进行中' : '老师提问' }}</h2>
      <button v-if="current" @click="ending = !ending">结束互动</button>
      <small v-else>同屏作答</small>
    </div>
    <div v-if="ending" class="prompt">
      结束后将清空本次问答。
      <div class="line">
        <button @click="ending = false">取消</button>
        <button @click="clear">确认结束</button>
      </div>
    </div>
    <p v-if="error" role="alert">{{ error }}</p>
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
      <button type="submit" class="send">发起提问</button>
      <button type="button" v-if="current" @click="composing = false">
        返回本题
      </button>
      <p v-else>请学生上台操作，或由老师记录学生的口头回答。</p>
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
          <button type="submit" class="send">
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
              <small v-else>点「查看实验」调整模型后，可附在点评中。</small>
              <div class="line">
                <button type="button" @click="replying = 0">取消</button>
                <button type="submit">发送回复</button>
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
form {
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

button {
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

.prompt {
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
