<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import { computed, ref } from 'vue';

import { Icon } from '@iconify/vue';

import { icons } from './icons';
import { activities } from './lessons';
import Viewer from './viewer.vue';

const props = defineProps<{ lesson: Lesson }>();
const activity = computed(() => {
  const config = activities[props.lesson.scene];
  if (!config) {
    throw new Error('课例尚未绑定模型');
  }
  return config;
});
const value = ref(activity.value.initial);
const answer = ref(-1);
const paused = ref(false);
const viewer = ref<InstanceType<typeof Viewer>>();
const stage = ref<HTMLElement>();
function reset() {
  value.value = activity.value.initial;
  answer.value = -1;
  paused.value = false;
  viewer.value?.reset();
}
function fullscreen() {
  if (document.fullscreenElement) {
    void document.exitFullscreen();
  } else {
    void stage.value?.requestFullscreen();
  }
}
</script>
<template>
  <div class="study">
    <section ref="stage" class="viewport">
      <Viewer
        ref="viewer"
        :scene="lesson.scene"
        :value="value"
        :paused="paused"
      />
      <span class="hint"><Icon :icon="icons.move" />拖动旋转 · 滚轮缩放</span>
      <div class="tools">
        <button
          v-if="lesson.scene === 'pendulum'"
          :title="paused ? '播放' : '暂停'"
          @click="paused = !paused"
        >
          <Icon :icon="paused ? icons.play : icons.pause" />
        </button>
        <button title="旋转模型" @click="viewer?.rotate()">
          <Icon :icon="icons.cube" />
        </button>
        <button title="放大" @click="viewer?.zoom(1.2)">
          <Icon :icon="icons.zoomIn" />
        </button>
        <button title="缩小" @click="viewer?.zoom(1 / 1.2)">
          <Icon :icon="icons.zoomOut" />
        </button>
        <button title="重置实验" @click="reset">
          <Icon :icon="icons.reset" />
        </button>
        <button title="全屏" @click="fullscreen">
          <Icon :icon="icons.fullscreen" />
        </button>
      </div>
    </section>
    <aside>
      <small
        >{{ lesson.stage }} · {{ lesson.subject }} · {{ lesson.book }}</small
      >
      <h1>{{ lesson.title }}</h1>
      <p>{{ lesson.summary }}</p>
      <label
        >{{ activity.control }}<b>{{ activity.value(value) }}</b></label
      >
      <input
        v-model.number="value"
        type="range"
        :aria-label="activity.control"
        :min="activity.min"
        :max="activity.max"
        :step="activity.step"
      />
      <div class="fact">
        <strong>{{ activity.result(value) }}</strong>
        <p>{{ activity.explain(value) }}</p>
      </div>
      <h3>课堂自测</h3>
      <p>{{ activity.question }}</p>
      <div class="answers">
        <button
          v-for="(choice, i) in activity.choices"
          :key="choice"
          :class="{ selected: answer === i }"
          @click="answer = i"
        >
          {{ choice }}
        </button>
      </div>
      <p v-if="answer >= 0" role="status">
        {{
          answer === activity.correct
            ? '回答正确！'
            : '再观察一下模型，试试其他选项。'
        }}
      </p>
    </aside>
  </div>
</template>
<style scoped>
.study {
  display: grid;
  grid-template-columns: 1fr minmax(350px, 32%);
  gap: 22px;
  margin-bottom: 36px;
}

.viewport,
aside {
  overflow: hidden;
  border: 1px solid var(--edge);
  border-radius: var(--wide);
}

.viewport {
  position: relative;
  min-height: 550px;
  background: radial-gradient(ellipse at 50% 48%, white, rgb(221 236 255));
}

.hint,
.tools {
  position: absolute;
  left: 50%;
  display: flex;
  gap: 8px;
  align-items: center;
  white-space: nowrap;
  transform: translateX(-50%);
}

.hint {
  top: 22px;
  font-size: 14px;
  color: var(--sub);
  pointer-events: none;
}

.tools {
  bottom: 25px;
  padding: 8px;
  background: white;
  border-radius: var(--corner);
  box-shadow: 0 6px 24px rgb(35 67 105 / 12%);
}

.tools button {
  display: flex;
  padding: 8px;
  font-size: 22px;
}

aside {
  padding: 25px;
  background: white;
}

small,
b,
strong {
  color: var(--blue);
}

p {
  margin: 8px 0;
  font-size: 15px;
  line-height: 1.75;
  color: var(--sub);
}

h1 {
  margin: 10px 0;
  font-size: 25px;
}

label {
  display: flex;
  justify-content: space-between;
  margin-top: 24px;
  font-weight: 600;
}

input {
  width: 100%;
  margin: 18px 0;
  accent-color: var(--blue);
  cursor: pointer;
}

.fact {
  padding: 16px 18px;
  background: var(--mist);
  border-radius: var(--corner);
}

.fact p {
  margin-bottom: 0;
}

h3 {
  margin: 22px 0 4px;
  font-size: 17px;
}

.answers {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.answers button {
  padding: 8px;
  font-size: 14px;
  border: 1px solid var(--edge);
  border-radius: var(--mini);
}

.answers .selected {
  color: var(--blue);
  border-color: var(--blue);
}

@media (max-width: 900px) {
  .study {
    grid-template-columns: 1fr;
  }

  .viewport {
    min-height: 400px;
  }
}
</style>
