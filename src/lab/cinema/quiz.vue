<script setup lang="ts">
import type { Film } from './film';
import type { FilmProgress } from './progress';

import { computed, ref, watch } from 'vue';

import { checkpointFor } from './checkpoints';
import { practiceLink } from './progress';

const props = defineProps<{
  film: Film;
  index: number;
  progress: FilmProgress;
  temporary: boolean;
}>();
const emit = defineEmits<{
  answer: [choice: number];
  clear: [];
  jump: [index: number];
  replay: [];
}>();

const question = computed(() => checkpointFor(props.film.scene, props.index));
const chosen = ref<number>();
const confirming = ref(false);
const copied = ref(false);
const address = ref('');
const link = computed(() => practiceLink(props.film.scene, props.index));
const next = computed(() => {
  const { states } = props.progress;
  for (let offset = 1; offset < states.length; offset++) {
    const i = (props.index + offset) % states.length;
    if (states[i] !== '答对') {
      return i;
    }
  }
  return -1;
});

function answer(i: number) {
  if (chosen.value !== undefined) {
    return;
  }
  chosen.value = i;
  confirming.value = false;
  emit('answer', i);
}
async function share() {
  const url = new URL(location.href);
  url.hash = link.value;
  address.value = url.href;
  copied.value = false;
  try {
    await navigator.clipboard.writeText(url.href);
    copied.value = address.value === url.href;
  } catch {
    // 无剪贴板权限时保留可选中的链接。
  }
}
watch(link, () => {
  chosen.value = undefined;
  confirming.value = false;
  copied.value = false;
  address.value = '';
});
</script>

<template>
  <section v-if="question" class="quiz" aria-label="分镜练习">
    <div class="steps">
      <button
        v-for="(shot, i) in film.shots"
        :key="shot.name"
        :aria-current="i === index ? 'step' : undefined"
        :aria-label="`第${i + 1}段 ${shot.name} ${progress.states[i]}`"
        :class="{ missed: progress.states[i] === '待订正' }"
        @click="emit('jump', i)"
      >
        <b>{{ i + 1 }} · {{ shot.name }}</b>
        <small>{{ progress.states[i] }}</small>
      </button>
    </div>
    <p class="prompt">{{ question.prompt }}</p>
    <div class="choices">
      <button
        v-for="(choice, i) in question.choices"
        :key="choice"
        class="choice"
        :disabled="chosen !== undefined"
        :class="{
          correct: chosen !== undefined && i === question.correct,
          wrong: i === chosen && i !== question.correct,
        }"
        @click="answer(i)"
      >
        <b>{{ 'ABC'[i] }}</b>{{ choice }}
        <small v-if="chosen === i">已选</small>
      </button>
    </div>
    <div v-if="chosen !== undefined" role="status" class="feedback">
      <b v-if="chosen === question.correct">
        {{ progress.correct === film.shots.length ? '本篇全部答对' : '答对了' }}
      </b>
      <b v-else class="missed"
        >再读一遍，正确答案是 {{ 'ABC'[question.correct] }}</b
      >
      <p>{{ question.explanation }}</p>
    </div>
    <div class="actions">
      <button @click="emit('replay')">重看本段</button>
      <button
        v-if="chosen !== undefined && chosen !== question.correct"
        class="primary"
        @click="chosen = undefined"
      >
        再答一次
      </button>
      <button v-else-if="next >= 0" class="primary" @click="emit('jump', next)">
        {{ progress.states[next] === '待订正' ? '去订正' : '下一题' }} · 第{{
          next + 1
        }}段
      </button>
      <button v-else-if="chosen !== undefined" @click="chosen = undefined">
        重练本题
      </button>
    </div>
    <div class="tools">
      <span
        >{{ temporary ? '仅本页记录' : '本机记录' }} · 答对
        {{ progress.correct }}/{{ film.shots.length }}</span
      >
      <button @click="share">{{ copied ? '已复制' : '复制本题链接' }}</button>
      <button
        v-if="progress.attempted && !confirming"
        @click="confirming = true"
      >
        重置本篇
      </button>
    </div>
    <input
      v-if="address && !copied"
      :value="address"
      readonly
      aria-label="本题链接"
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="actions" v-if="confirming">
      清除本篇答题记录？
      <button @click="confirming = false">取消</button>
      <button
        class="missed"
        @click="
          confirming = false;
          chosen = undefined;
          emit('clear');
        "
      >
        确认清除
      </button>
    </div>
  </section>
</template>

<style scoped>
.quiz,
.choices {
  display: grid;
  gap: 10px;
  min-width: 0;
}

.steps {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 7px;
}

.quiz button,
.quiz input {
  min-width: 0;
  padding: 0;
  font: inherit;
  color: inherit;
  background: none;
  border: none;
}

.quiz button:enabled:hover {
  color: var(--seal);
}

.quiz .steps button {
  display: grid;
  gap: 2px;
  justify-items: center;
  padding: 7px 2px;
  font-size: 14px;
  background: var(--mist);
  border-radius: var(--small);
}

.quiz .missed {
  color: var(--seal);
}

.quiz button[aria-current] {
  color: var(--card);
  background: var(--jade);
}

.quiz button[aria-current]:hover {
  color: var(--gilt);
}

.prompt {
  margin: 4px 0 0;
  font: 700 19px/1.55 var(--title);
}

.quiz .choice {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: start;
  padding: 10px 12px;
  line-height: 1.5;
  text-align: left;
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.choice small {
  margin-left: auto;
  white-space: nowrap;
}

.choice:disabled {
  cursor: default;
}

.quiz .correct {
  color: var(--jade);
  background: color-mix(in srgb, var(--jade) 10%, var(--card));
  border-color: var(--jade);
}

.quiz .wrong {
  color: var(--seal);
  border-color: var(--seal);
}

.feedback {
  padding: 10px 12px;
  font-size: 15px;
  line-height: 1.7;
  background: var(--mist);
  border-left: 3px solid var(--gilt);
}

.feedback b {
  color: var(--jade);
}

.feedback p {
  margin: 4px 0 0;
}

.actions,
.tools {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  font-size: 14px;
}

.actions {
  justify-content: space-between;
  font-weight: 700;
  color: var(--jade);
}

.actions .primary {
  padding: 8px 12px;
  color: var(--charcoal);
  background: var(--gilt);
  border-radius: var(--small);
}

.tools {
  padding-top: 10px;
  color: var(--soft);
  border-top: 1px solid var(--line);
}

.tools span {
  margin-right: auto;
}

.quiz input {
  width: 100%;
  padding: 8px;
  background: var(--mist);
}
</style>
