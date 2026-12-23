<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Group } from './rounds';

import { computed, onActivated, ref, watch } from 'vue';

import { topics } from '../course/catalog';
import { letters } from './questions';
import { summary } from './rounds';
import { usePractice } from './use-practice';
import Verify from './verify.vue';

const props = defineProps<{ groups: Group[]; lesson: Lesson }>();
const {
  state,
  items,
  round,
  question,
  collecting,
  revealed,
  again,
  rows,
  seats,
  slot,
  submitted,
  active,
  draft,
  confirm,
  submit,
  reset,
  download,
  shortcut,
  volatile,
} = usePractice(props.lesson, () => props.groups);
const root = ref<HTMLElement>();
const topic = topics[props.lesson.scene];
const verifying = ref(false);
watch([round, () => round.value.phase], () => {
  verifying.value = false;
});
onActivated(() => root.value?.focus());
const stages = {
  first: '独立作答',
  discussion: '全班讨论',
  again: '讨论后再答',
  revealed: '核对与复盘',
};
const series = computed(() =>
  [round.value.first, round.value.again]
    .filter((s) => s.length)
    .map((votes, k) => ({
      label: k ? '复答' : '首答',
      total: votes.length,
      counts: letters.map((_, i) => votes.filter((v) => v.pick === i).length),
    })),
);
const reasons = computed(() =>
  round.value.first.map((first) => ({
    first,
    second: round.value.again.find((v) => v.slot === first.slot),
  })),
);
function send() {
  submit();
  root.value?.focus();
}
</script>

<template>
  <div ref="root" class="practice-board" tabindex="-1" @keydown="shortcut">
    <div class="bar">
      <button
        v-for="(item, i) in items"
        :key="i"
        :aria-pressed="state.index === i"
        @click="state.index = i"
      >
        {{ state.rounds[i]?.phase === 'revealed' ? '✓' : '' }} {{ i + 1 }} ·
        {{ item.kind }}
      </button>
      <label
        >教材
        <input
          v-model="state.book"
          maxlength="80"
          aria-label="学习单教材标注"
          :placeholder="lesson.book"
          title="只修改本次学习单和报告上的教材标注"
      /></label>
      <button @click="download(false)">下载学习单</button>
      <button @click="download(true)">教师报告</button>
    </div>
    <div :key="state.index" class="paper">
      <div class="meter">
        <b>第 {{ state.index + 1 }} / {{ items.length }} 题</b
        ><span>{{ stages[round.phase] }}</span>
        <button
          v-if="topic && !collecting"
          class="verify-toggle"
          :aria-pressed="verifying"
          @click="verifying = !verifying"
        >
          {{ verifying ? '回到题目' : '动手验证' }}
        </button>
      </div>
      <h2>{{ question.stem }}</h2>
      <p v-if="question.material" class="material">{{ question.material }}</p>
      <Verify v-if="verifying && topic" :topic="topic" :question="question" />
      <template v-else>
        <table v-if="question.rows">
          <thead>
            <tr>
              <th v-for="(h, i) in question.headers" :key="i">{{ h }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, i) in question.rows" :key="i">
              <td v-for="(cell, j) in row" :key="j">{{ cell }}</td>
            </tr>
          </tbody>
        </table>
        <div class="options" :class="{ compact: question.rows }">
          <button
            v-for="(option, i) in question.options"
            :key="i"
            class="option"
            :class="{ correct: revealed && i === question.correct }"
            :aria-pressed="collecting && draft.pick === i"
            :disabled="!collecting || !active"
            @click="draft.pick = i"
          >
            <b>{{ letters[i] }}</b><span>{{ option }}</span
            ><strong v-if="revealed && i === question.correct">✓</strong>
          </button>
        </div>
        <div v-if="revealed" class="explain">
          <b>参考选项 {{ letters[question.correct] }}</b>
          <p>{{ question.explain }}</p>
        </div>
        <p v-else-if="round.phase === 'discussion'" class="tip">
          比较各组的依据。可以返回实验验证，再回来进行第二轮作答。
        </p>
        <p v-else class="tip">
          先在纸上独立写下答案，再由老师或小组代表在讲台录入。可按 A、B、C
          选项，回车提交。
        </p>
      </template>
    </div>
    <div class="side">
      <div class="body">
        <template v-if="collecting">
          <div class="row">
            <h3>{{ again ? '复答' : '首答' }}进度</h3>
            <b role="status">{{ rows.length }} / {{ seats.length }} 组</b>
          </div>
          <div class="groups">
            <button
              v-for="seat in seats"
              :key="seat.slot"
              :aria-pressed="active?.slot === seat.slot"
              :title="seat.group"
              @click="slot = seat.slot"
            >
              <span
                >{{ submitted(seat.slot) ? '✓ ' : '' }}{{ seat.group }}</span
              >
            </button>
          </div>
          <template v-if="active">
            <h3>
              {{ active.group }} ·
              {{ submitted(active.slot) ? '重新提交' : '请选择一项' }}
            </h3>
            <input
              v-model="draft.reason"
              class="reason"
              maxlength="120"
              placeholder="说说你的依据（选填）"
              aria-label="一句话理由"
            />
            <button
              class="primary wide"
              :disabled="draft.pick < 0"
              @click="send"
            >
              {{ submitted(active.slot) ? '更新本组' : '提交本组' }}
              {{ letters[draft.pick] }}
            </button>
          </template>
          <h3 v-else role="status">本轮已收齐</h3>
          <p class="tip">
            {{
              again ? '仅首答小组参与本轮。' : '展示分布后锁定首答。'
            }}点击已提交的小组可以改答。
          </p>
          <div class="actions">
            <button
              v-if="!again"
              :disabled="!rows.length"
              @click="round.phase = 'discussion'"
            >
              展示分布
            </button>
            <button
              :disabled="again && !rows.length"
              @click="round.phase = 'revealed'"
            >
              揭晓答案
            </button>
          </div>
        </template>
        <template v-else>
          <div class="row">
            <h3>全班选择</h3>
            <span
              >首答 {{ round.first.length }} 组<span v-if="round.again.length">
                · 复答 {{ round.again.length }} 组</span
              ></span
            >
          </div>
          <div v-if="series.length" class="chart">
            <div v-for="(letter, i) in letters" :key="letter" class="bars">
              <b>{{ letter }}</b>
              <div>
                <div v-for="s in series" :key="s.label" class="stat">
                  {{ s.label }}
                  <div>
                    <i
                      :style="{
                        width: `${(100 * (s.counts[i] ?? 0)) / s.total}%`,
                      }"
                    ></i>
                  </div>
                  {{ s.counts[i] }} 组
                </div>
              </div>
            </div>
          </div>
          <b v-if="revealed" class="summary">{{
            summary(round, question.correct)
          }}</b>
          <div class="actions">
            <template v-if="!revealed">
              <button class="primary" @click="round.phase = 'again'">
                讨论后再答
              </button>
              <button @click="round.phase = 'revealed'">揭晓答案</button>
            </template>
            <button
              v-else-if="state.index + 1 < items.length"
              class="primary"
              @click="state.index++"
            >
              下一题 →
            </button>
            <button v-else class="primary" @click="download(true)">
              下载教师练习报告
            </button>
          </div>
          <div v-if="revealed" class="review">
            <div v-for="{ first, second } in reasons" :key="first.slot">
              <b
                >{{ first.group }} {{ letters[first.pick]
                }}<template v-if="second">
                  → {{ letters[second.pick] }}
                  <em v-if="first.pick !== second.pick">改选</em></template
                ></b
              >
              <p v-if="first.reason">首答 · {{ first.reason }}</p>
              <p v-if="second?.reason">复答 · {{ second.reason }}</p>
            </div>
          </div>
          <div v-else class="review">
            <h3>匿名理由</h3>
            <p v-if="!round.first.some((v) => v.reason)">
              请持不同观点的小组各说一条依据。
            </p>
            <template v-for="v in round.first" :key="v.slot"
              ><div v-if="v.reason">
                {{ letters[v.pick] }} · {{ v.reason }}
              </div></template
            >
          </div>
        </template>
      </div>
      <div class="footer">
        <p v-if="volatile" role="status">浏览器无法暂存，离开前请下载报告。</p>
        <template v-if="confirm">
          <p>
            确定清空{{
              confirm === 'all' ? '本课所有练习' : '本题'
            }}的作答和理由？
          </p>
          <div class="actions">
            <button @click="confirm = null">取消</button
            ><button @click="reset">确定清空</button>
          </div>
        </template>
        <div v-else class="row">
          <button @click="confirm = 'one'">本题重练</button
          ><button @click="confirm = 'all'">全课重练</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.practice-board {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(326px, 30vw, 490px);
  gap: clamp(10px, 1.2vw, 22px);
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
  outline: none;
}

.bar,
.row,
.actions,
.meter,
.bar label,
.option,
.bars,
.stat {
  display: flex;
  gap: 10px;
  align-items: center;
}

.bar {
  grid-column: 1/-1;
}

.bar label {
  flex: 1;
  justify-content: flex-end;
  min-width: 0;
  margin-left: auto;
  color: var(--muted);
  white-space: nowrap;
}

input,
button {
  padding: 0.55em 0.8em;
  font: inherit;
  color: inherit;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

input {
  box-sizing: border-box;
  min-width: 0;
}

input::placeholder {
  color: var(--muted);
}

.bar input {
  width: min(84%, 24em);
}

button {
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

button:disabled {
  cursor: default;
  opacity: 0.5;
}

button:enabled:hover,
button[aria-pressed='true'],
.option.correct {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

button.primary,
.bar button[aria-pressed='true'],
.groups button[aria-pressed='true'],
button.primary:enabled:hover {
  color: var(--ivory);
  background: var(--accent);
  border-color: var(--accent);
}

.paper,
.side {
  overflow: auto;
  overflow-wrap: anywhere;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

.paper {
  padding: clamp(20px, 2.45vw, 52px);
  font-size: clamp(19px, 1.5vw, 31px);
  background: linear-gradient(
    150deg,
    var(--ivory) 74%,
    color-mix(in srgb, var(--mint), var(--ivory) 64%)
  );
}

.meter {
  font-size: 0.85em;
  font-weight: bold;
  color: var(--accent);
}

.meter b {
  padding: 0.32em 0.9em;
  color: var(--ivory);
  background: var(--ink);
  border-radius: var(--small);
}

.verify-toggle {
  padding-block: 0.3em;
  margin-left: auto;
  color: var(--accent);
  border-color: var(--accent);
}

.material + .verify {
  margin-top: 0.8em;
}

h2,
h3,
p {
  margin: 0;
  line-height: 1.48;
  color: inherit;
}

h2 {
  margin: 0.72em 0;
  font-size: 1.38em;
}

.material,
.explain {
  padding: 0.8em 1em;
  background: var(--mint);
  border-left: 5px solid var(--accent);
  border-radius: var(--small);
}

table {
  width: 100%;
  text-align: center;
  border-collapse: collapse;
}

th,
td {
  padding: 0.4em;
  border-bottom: 1px solid var(--line);
}

th {
  color: var(--accent);
  background: var(--mint);
}

.options {
  display: grid;
  gap: 0.55em;
  margin: 1em 0;
}

.option {
  gap: 0.8em;
  justify-content: flex-start;
  line-height: 1.35;
  text-align: left;
  white-space: normal;
}

.compact {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.compact .option {
  gap: 0.5em;
  min-width: 0;
  padding-inline: 0.55em;
  overflow-wrap: anywhere;
}

.option:disabled {
  opacity: 1;
}

.option b {
  flex-shrink: 0;
  width: 1.85em;
  line-height: 1.85;
  color: var(--accent);
  text-align: center;
  background: var(--mint);
  border-radius: 50%;
}

.option.correct b,
.option[aria-pressed='true'] b {
  color: var(--ivory);
  background: var(--accent);
}

.option strong {
  margin-left: auto;
}

.tip {
  font-size: 0.86em;
  line-height: 1.65;
  color: var(--muted);
}

.explain {
  font-size: 0.95em;
}

.explain b,
.summary,
.row b {
  color: var(--accent);
}

.side {
  display: flex;
  flex-direction: column;
  gap: 1em;
  padding: clamp(14px, 1.4vw, 28px);
}

.body {
  display: flex;
  flex-direction: column;
  gap: 1em;
}

.row {
  justify-content: space-between;
}

.groups {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 7px;
}

.groups button {
  padding: 0.6em 0.2em;
  overflow: hidden;
  text-overflow: ellipsis;
}

.wide {
  padding: 0.75em;
}

.actions button {
  flex: 1;
}

.footer {
  padding-top: 10px;
  margin-top: auto;
  border-top: 1px solid var(--line);
}

.footer p {
  margin-bottom: 8px;
}

.footer .row button {
  font-size: 0.9em;
  color: var(--muted);
  background: none;
  border: none;
}

.bars > div,
.stat > div {
  flex: 1;
}

.bars {
  margin-bottom: 0.45em;
}

.stat {
  font-size: 0.95em;
}

.stat > div {
  height: 0.65em;
  overflow: hidden;
  background: var(--line);
  border-radius: var(--small);
}

.stat i {
  display: block;
  height: 100%;
  background: var(--accent);
}

.stat + .stat i {
  background: var(--gold);
}

.review > div {
  padding: 0.6em 0;
  border-top: 1px dashed var(--line);
}

.review p {
  color: var(--muted);
}

.review em {
  padding: 0.15em 0.55em;
  font-size: 0.82em;
  font-style: normal;
  background: var(--gold);
  border-radius: var(--small);
}

@media (max-height: 810px) {
  .paper {
    padding: 18px 24px;
    font-size: clamp(18px, 1.4vw, 21px);
  }

  h2 {
    margin: 0.5em 0;
    font-size: 1.25em;
  }

  .options {
    gap: 0.45em;
    margin: 0.75em 0;
  }

  .option {
    padding: 0.36em 0.75em;
  }

  .body {
    gap: 0.72em;
  }

  th,
  td {
    padding: 0.25em;
  }
}

@media (max-height: 690px) {
  .practice-board {
    gap: 8px;
    height: calc(100% - 54px);
  }

  .paper {
    padding: 12px 16px;
    font-size: 17px;
  }

  .body {
    gap: 0.55em;
  }

  .option {
    padding: 0.22em 0.7em;
  }
}

@media (max-width: 1100px) {
  .bar {
    gap: 6px;
  }

  .bar button {
    padding: 0.5em;
  }
}
</style>
