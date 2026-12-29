<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import { computed, ref } from 'vue';

import { downloadLesson } from './lesson-log';

const props = defineProps<{ lessons: Lesson[]; recent: string }>();
const scene = ref(props.recent || props.lessons[0]?.scene || '');
const lesson = computed(() =>
  props.lessons.find((l) => l.scene === scene.value),
);
const minutes = ref('');
const total = ref('');
const corrected = ref('');
const reuse = ref('');
const note = ref('');
const fraction = computed(() => {
  const n = Number(total.value);
  const done = Number(corrected.value);
  if (
    !/^\d+$/.test(String(total.value)) ||
    !/^\d+$/.test(String(corrected.value)) ||
    n < 1 ||
    n > 13 ||
    done > n
  ) {
    return '';
  }
  return ((100 * done) / n).toFixed(1) + '%';
});
function save() {
  const l = lesson.value;
  if (!l || !fraction.value || !reuse.value || minutes.value === '') {
    return;
  }
  const text = [
    '赣学实验室 · 高中试课记录',
    new Date().toLocaleDateString('zh-CN') + '　' + l.subject + ' · ' + l.title,
    '教材标注 ' + l.book,
    '备课用时 ' + minutes.value + ' 分钟',
    '复测 ' +
      total.value +
      ' 组，能独立纠错 ' +
      corrected.value +
      ' 组，占 ' +
      fraction.value,
    '是否愿意再次使用　' + reuse.value,
    '课堂观察　' + (note.value.trim() || '未填写'),
  ].join('\r\n');
  downloadLesson(l.title + '-高中试课记录.txt', text, 'text/plain');
}
</script>
<template>
  <details class="notes">
    <summary>记录本节试课反馈</summary>
    <form @submit.prevent="save">
      <label
        >高中课题<select aria-label="试课课题" v-model="scene">
          <option v-for="l in lessons" :key="l.scene" :value="l.scene">
            {{ l.subject }} · {{ l.title }}
          </option>
        </select></label
      >
      <label
        >备课分钟数<input v-model="minutes" type="number" min="0" required
      /></label>
      <label
        >复测组数<input v-model="total" type="number" min="1" max="13" required
      /></label>
      <label
        >独立纠错组数<input
          v-model="corrected"
          type="number"
          min="0"
          :max="total || 13"
          required
      /></label>
      <label
        >愿意再用吗<select v-model="reuse" required>
          <option value="">请选择</option>
          <option>愿意</option>
          <option>改进后再用</option>
          <option>不愿意</option>
        </select></label
      >
      <label class="full"
        >课堂观察<input
          v-model="note"
          placeholder="不填学生姓名。可记录后排能否看清、哪一步需要老师协助等。"
          maxlength="500"
      /></label>
      <p>
        更换条件后，能自行指出并改正错误的小组占比
        <b>{{
          fraction || '待填写'
        }}</b>。本表只下载到本机，请在离开页面前保存。
      </p>
      <button :disabled="!fraction || !reuse || minutes === ''">
        下载试课记录
      </button>
    </form>
  </details>
</template>
<style scoped>
.notes {
  padding: 12px 18px;
  margin-top: 16px;
  background: var(--paper);
  border: 1px solid var(--edge);
  border-radius: var(--small);
}

summary {
  font-weight: bold;
  color: var(--green);
  cursor: pointer;
}

form {
  display: grid;
  grid-template-columns: minmax(0, 2fr) repeat(4, minmax(0, 1fr));
  gap: 15px;
  align-items: center;
  margin-top: 18px;
}

select,
input,
button {
  display: block;
  width: 100%;
  padding: 9px 12px;
  font: inherit;
  color: var(--ink);
  background: white;
  border: 1px solid var(--edge);
  border-radius: var(--small);
}

select,
input {
  margin-top: 7px;
}

button {
  color: white;
  background: var(--green);
}

button:disabled {
  opacity: 0.45;
}

.full {
  grid-column: 1/-1;
}

p {
  grid-column: 1/-2;
}

@media (max-width: 820px) {
  form {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  label:first-child,
  p,
  button {
    grid-column: 1/-1;
  }
}
</style>
