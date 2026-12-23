<script setup lang="ts">
import type { Answer, Impact } from './model';

import { computed, ref, watch } from 'vue';

import { analysis, comparisons, ready, verdict } from './model';
const props = defineProps<{ playing: boolean; show: boolean; state: Impact }>();
const emit = defineEmits<{ check: [Answer]; editing: [] }>();
const pending = ref(false);
const values = ref<('' | number)[]>([]);
const enabled = computed(() => !props.playing && ready(props.state));
const labels = [
  ['甲力/N', '乙力/N', '力的关系'],
  ['甲大小', '乙大小', '甲÷乙'],
  ['初动量', '末动量', 'Δp'],
  ['甲速', '乙速', '系数 e'],
];
defineExpose({ pending });
watch(
  () => props.state,
  (s, old) => {
    // 只回放时不丢掉学生正在填写的数字。换样或重新标定后清空。
    if (
      old &&
      old.tick !== s.tick &&
      ready(s) &&
      ready(old) &&
      old.answer === s.answer &&
      (
        ['a', 'b', 'u', 'v', 'pad', 'tilt', 'flip', 'zero', 'task'] as const
      ).every((k) => s[k] === old[k])
    ) {
      return;
    }
    const a = s.answer;
    values.value = a && !a.miss ? [a.first, a.second, a.third] : ['', '', ''];
    pending.value = false;
  },
  { immediate: true },
);
function edit() {
  pending.value = true;
  emit('editing');
}
function check() {
  const [first, second, third] = values.value;
  if (
    !enabled.value ||
    typeof first !== 'number' ||
    typeof second !== 'number' ||
    typeof third !== 'number'
  ) {
    return;
  }
  emit('check', { miss: false, first, second, third });
}
</script>
<template>
  <div class="result impact-result" aria-live="polite">
    <div class="headline">
      <b>{{
        [
          '峰值接触力',
          '峰值加速度 · m/s²',
          '总动量 · kg·m/s',
          '碰后速度 · m/s',
        ][state.task]
      }}</b>
      <button
        type="button"
        :disabled="!enabled"
        @click="emit('check', { miss: true })"
      >
        没有相撞
      </button>
    </div>
    <form @input="edit" @submit.prevent="check">
      <label v-for="(label, i) in labels[state.task]" :key="label"
        >{{ label }}
        <select
          v-if="!state.task && i === 2"
          v-model.number="values[i]"
          :aria-label="label"
          :disabled="!enabled"
          required
        >
          <option value="" disabled>请选择</option>
          <option v-for="(item, j) in comparisons" :key="item" :value="j">
            {{ item }}
          </option>
        </select>
        <input
          v-else
          v-model.number="values[i]"
          :aria-label="label"
          type="number"
          min="-10000"
          max="10000"
          step="any"
          required
          :disabled="!enabled"
        />
      </label>
      <button :disabled="!enabled">核对</button>
    </form>
    <strong v-if="playing">暂停后可拖动图线上的时间标记。</strong>
    <strong v-else-if="!enabled">{{
      [
        '先发车至力峰，向右为正。',
        '先看力峰，求加速度大小。',
        '先发车至末帧，比较首尾。',
        '先发车至碰后，向右为正。',
      ][state.task]
    }}</strong>
    <strong v-else-if="pending">请核对本次作答后再记录。</strong>
    <strong v-else-if="state.answer">{{ verdict(state) }}</strong>
    <strong v-else>{{
      [
        '填真实接触力，沿轨向右为正。',
        '用力峰时刻的数据，保留两位小数。',
        '比较 0 s 与 0.60 s，向右为正。',
        '读 0.32 s 的速度，注意方向。',
      ][state.task]
    }}</strong>
    <div v-if="show && enabled">{{ analysis(state) }}</div>
  </div>
</template>
<style scoped>
.result.impact-result {
  padding: 9px 11px;
  font-size: clamp(14px, 1.68vh, 1em);
  line-height: 1.36;
}

.headline,
form {
  display: flex;
  gap: 5px;
  align-items: center;
  justify-content: space-between;
}

.headline {
  min-height: 28px;
}

form {
  align-items: end;
  margin-block: 5px;
}

label {
  display: grid;
  flex: 1;
  gap: 3px;
  min-width: 0;
  font-size: 0.9em;
  white-space: nowrap;
}

label:has(select) {
  flex: 1.5;
}

button:disabled {
  opacity: 0.5;
}

input,
select,
button {
  padding: 6px 3px;
  font: inherit;
  color: var(--ink);
  background: var(--ivory);
  border: 0;
  border-radius: var(--small);
}

button {
  padding-inline: 6px;
  font-size: 0.9em;
  font-weight: bold;
  cursor: pointer;
  background: var(--gold);
}

input,
select {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
}

strong {
  display: block;
  font-size: 0.95em;
  color: var(--gold);
}

@media (max-height: 775px) {
  .result.impact-result {
    padding-block: 6px;
  }

  input,
  select,
  button {
    padding-block: 5px;
  }
}

.headline button {
  padding-block: 3px;
  background: var(--ivory);
}
</style>
