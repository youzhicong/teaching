<script setup lang="ts">
import type { Answer, Drop } from './model';

import { computed, ref, watch } from 'vue';

import { analysis, options, ready, verdict } from './model';
const props = defineProps<{
  playing: boolean;
  show: boolean;
  state: Drop;
}>();
const emit = defineEmits<{ check: [Answer]; editing: [] }>();
const pending = ref(false);
const values = ref<('' | number)[]>([]);
const enabled = computed(() => !props.playing && ready(props.state));
const energyFields = ['乙动能/J', '乙势能/J', '机械能'];
const fields = [
  ['甲下降/m', '乙下降/m', '空中加速度'],
  ['表显/s', 'g/(m/s²)', '测量偏差'],
  ['乙射程/m', '飞行/s', '先后顺序'],
  energyFields,
  energyFields,
].map((row, i) =>
  row.map((label, j) => ({ label, options: j === 2 ? options[i] : undefined })),
);
defineExpose({ pending });
watch(
  () => props.state,
  (s) => {
    values.value = [
      s.answer?.first ?? '',
      s.answer?.second ?? '',
      s.answer?.third ?? '',
    ];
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
  emit('check', { first, second, third });
}
</script>
<template>
  <div class="result drop-result" aria-live="polite">
    <div class="headline">
      <b>{{
        ['比较两球', '实测重力加速度', '验证预测', '能量去向', '乙球能量'][
          state.task
        ]
      }}</b><span>{{ state.task ? '保留两位小数' : '保留三位小数' }}</span>
    </div>
    <form @input="edit" @submit.prevent="check">
      <label v-for="(field, i) in fields[state.task]" :key="field.label"
        >{{ field.label }}
        <select
          v-if="field.options"
          v-model.number="values[i]"
          :aria-label="field.label"
          :disabled="!enabled"
          required
        >
          <option value="" disabled>请选择</option>
          <option
            v-for="(item, index) in field.options"
            :key="index"
            :value="index"
          >
            {{ item }}
          </option>
        </select>
        <input
          v-else
          v-model.number="values[i]"
          :aria-label="field.label"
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
    <strong v-if="playing">暂停后请学生作答。</strong>
    <strong v-else-if="!enabled">{{
      [
        '先释放，观察两球。',
        '小球到门且计时停止后作答。若提前停表，请继续到门。',
        '先预测落点，再观察到两球落地。',
        '先释放再观察能量变化。',
        '先释放再观察能量变化。',
      ][state.task]
    }}</strong>
    <strong v-else-if="pending">请核对本次输入后再记录。</strong>
    <strong v-else-if="state.answer">{{ verdict(state) }}</strong>
    <strong v-else>请读图，输入数据并选择判断。</strong>
    <div>
      {{
        [
          '比较同一时刻的下降距离。初速度不同，加速度也会不同吗？',
          '拖动光电门。用表显时间计算 2h/t²，与 9.80 m/s² 比较。',
          '释放前拖动落点环。乙球在空中飞了多久？重新释放可修改预测。',
          '地面为零势能面。用乙球速度和剩余高度计算，g 取 10 m/s²。',
          '地面为零势能面。用乙球速度和剩余高度计算，g 取 9.8 m/s²。',
        ][state.task]
      }}
    </div>
    <div v-if="show && enabled">{{ analysis(state) }}</div>
  </div>
</template>
<style scoped>
.result.drop-result {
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
  flex: 1.65;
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
  .result.drop-result {
    padding-block: 6px;
  }

  input,
  select,
  button {
    padding-block: 5px;
  }
}
</style>
