<script setup lang="ts">
import type { LabNote, Pair } from './notebook';

import { computed, nextTick, ref } from 'vue';

import { downloadLesson } from '../workshop/lesson-log';
import { noteCondition, noteReport } from './notebook';
import { plotLines } from './plot';
import Plot from './plot.vue';

const props = defineProps<{ active: 0 | 1; pair: Pair; title: string }>();
const emit = defineEmits<{ choose: [slot: 0 | 1] }>();
const notes = ref<Partial<Record<0 | 1, LabNote>>>({});
const labels = ['A', 'B'] as const;
const conditions = computed(() => props.pair.map(noteCondition));
const prediction = ref('');
const panel = ref<HTMLElement>();
const explanation = ref('');
const notice = ref('');
const complete = computed(() => !!notes.value[0] && !!notes.value[1]);
const plotting = ref(false);
const lines = computed(() => (complete.value ? plotLines(props.pair) : []));
function replay(url: string) {
  plotting.value = false;
  choose(url === props.pair[0] ? 0 : 1);
}
function record(row: LabNote) {
  void nextTick(() => panel.value?.scrollIntoView?.({ block: 'nearest' }));
  if (props.pair[props.active] !== row.url) {
    notice.value =
      '这次改变了指定条件，已单独记入实验本。点“还原本组”后再记录。';
    return;
  }
  notes.value[props.active] = row;
  notice.value = '';
}
defineExpose({ record });
function choose(i: 0 | 1) {
  notice.value = '';
  emit('choose', i);
}
function download() {
  const { 0: a, 1: b } = notes.value;
  if (!a || !b) {
    return;
  }
  const report = noteReport(
    [a, b].map((row) => ({ ...row, reflection: '' })),
    () => props.title,
    location.href,
  );
  downloadLesson(
    props.title + '-对照探究.txt',
    [
      report,
      '我的预测 ' + prediction.value,
      '解释与结论 ' + explanation.value,
      '重新做对照 ' + location.href,
    ].join('\n\n'),
    'text/plain',
  );
}
</script>
<template>
  <section ref="panel" class="comparison" aria-label="对照探究任务">
    <header>
      <h2>{{ title }} · 对照探究</h2>
      <button @click="choose(active)">还原本组</button>
      <button
        v-if="lines.length"
        :aria-expanded="plotting"
        class="plot-pair"
        @click="plotting = !plotting"
      >
        {{ plotting ? '收起关系图' : '绘制两组数据' }}
      </button>
      <button :disabled="!complete" @click="download">下载对照报告</button>
    </header>
    <p v-if="complete" role="status">
      两组均已记录。请写下结论，并在离开前下载报告。
    </p>
    <p v-else-if="notes[0] || notes[1]" role="status">
      已记录 {{ notes[0] ? 'A' : 'B' }} 组。请完成
      {{ notes[0] ? 'B' : 'A' }} 组并记录。
    </p>
    <p v-else>
      先预测，再分别进入 A、B
      两组操作并记录。切换组别会恢复指定条件，已经记录的结果会保留。
    </p>
    <label
      >我的预测<input
        v-model="prediction"
        maxlength="300"
        placeholder="只改变了什么？你认为会发生什么？"
    /></label>
    <div class="pair">
      <button
        v-for="i in [0, 1] as const"
        :key="i"
        :aria-pressed="i === active"
        @click="i !== active && choose(i)"
      >
        <b
          >{{ labels[i] }} 组 ·
          {{ i === active ? '当前实验' : '切换到这组' }}</b
        >
        <span>{{ conditions[i] }}</span>
        <strong>{{ notes[i]?.result || '等待在下方实验台记录' }}</strong>
      </button>
    </div>
    <p v-if="notice" role="alert">{{ notice }}</p>
    <Plot
      v-if="plotting && lines.length"
      :lines="lines"
      :title="() => title"
      @open="replay"
    />
    <label v-if="complete"
      >解释与结论<input
        v-model="explanation"
        maxlength="500"
        placeholder="用两组实验数据解释你的发现"
    /></label>
  </section>
</template>
<style scoped>
.comparison {
  display: grid;
  gap: 10px;
  padding: 16px;
  margin-top: 14px;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

header,
label {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

h2 {
  margin: 0 auto 0 0;
  font-size: 20px;
  font-weight: 700;
}

p {
  margin: 0;
  font-size: 15px;
  color: var(--muted);
}

.pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

button,
input {
  padding: 8px 12px;
  font: inherit;
  color: inherit;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button {
  cursor: pointer;
}

button:disabled {
  cursor: default;
  opacity: 0.55;
}

button:enabled:hover {
  border-color: var(--accent);
}

input {
  flex: 1;
  min-width: 0;
}

.pair button {
  display: grid;
  gap: 4px;
  align-content: start;
  font-size: 15px;
  text-align: left;
  overflow-wrap: anywhere;
}

.pair button[aria-pressed='true'] {
  background: var(--mint);
  border-color: var(--accent);
}

b {
  color: var(--accent);
}

span {
  color: var(--muted);
}

@media (max-width: 600px) {
  .comparison {
    padding: 10px;
  }

  .pair {
    grid-template-columns: minmax(0, 1fr);
  }

  label {
    display: grid;
  }
}
</style>
