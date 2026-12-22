<script setup lang="ts">
import type { Answer, Tape } from './model';

import { computed, ref, watch } from 'vue';

import { analysis, readings, ready, verdict } from './model';
const props = defineProps<{ playing: boolean; show: boolean; state: Tape }>();
const emit = defineEmits<{ check: [Answer]; editing: [] }>();
const pending = ref(false);
const first = ref<'' | number>('');
const second = ref<'' | number>('');
const result = ref<'' | number>('');
const enabled = computed(() => !props.playing && ready(props.state));
const labels = computed(
  () =>
    [
      ['AB/cm', '表速/m·s⁻¹', '与真值比'],
      ['AB/拍', 'BC/拍', 'vB/m·s⁻¹'],
      ['AB/拍', 'BC/拍', 'a/m·s⁻²'],
      ['合外力/N', '总质量/kg', 'a/m·s⁻²'],
    ][props.state.task] ?? [],
);
const counting = computed(() => [1, 2].includes(props.state.task));
defineExpose({ pending });
watch(
  () => props.state,
  (s) => {
    first.value = s.answer?.first ?? '';
    second.value = s.answer?.second ?? '';
    result.value = s.answer?.result ?? '';
    pending.value = false;
  },
  { immediate: true },
);
function edit() {
  pending.value = true;
  emit('editing');
}
function check() {
  if (
    !enabled.value ||
    first.value === '' ||
    second.value === '' ||
    result.value === ''
  ) {
    return;
  }
  emit('check', {
    first: first.value,
    second: second.value,
    result: result.value,
  });
}
</script>
<template>
  <div class="result tape-result" aria-live="polite">
    <div class="headline">
      <b>{{
        ['学生计时', '估算 B 点速度', '计算加速度', '检验牛顿第二定律'][
          state.task
        ]
      }}</b>
      <span>1 拍 = 0.02 s</span>
    </div>
    <form @input="edit" @submit.prevent="check">
      <label
        >{{ labels[0]
        }}<input
          v-model.number="first"
          type="number"
          :aria-label="labels[0]"
          :disabled="!enabled"
          :step="counting ? 1 : 'any'"
          :min="counting ? 0 : -10000"
          :max="counting ? 31 : 10000"
          required
      /></label>
      <label
        >{{ labels[1]
        }}<input
          v-model.number="second"
          type="number"
          :aria-label="labels[1]"
          :disabled="!enabled"
          :step="counting ? 1 : 'any'"
          :min="counting ? 0 : -10000"
          :max="counting ? 31 : 10000"
          required
      /></label>
      <label
        >{{ labels[2] }}
        <select
          v-if="!state.task"
          v-model.number="result"
          aria-label="偏差判断"
          required
          :disabled="!enabled"
        >
          <option value="" disabled>请选择</option>
          <option v-for="(name, i) in readings" :key="i" :value="i">
            {{ name }}
          </option>
        </select>
        <input
          v-else
          v-model.number="result"
          type="number"
          :aria-label="labels[2]"
          step="any"
          min="-10000"
          max="10000"
          :disabled="!enabled"
          required
        />
      </label>
      <button type="submit" :disabled="!enabled">核对</button>
    </form>
    <strong v-if="state.manual && state.delay === null"
      >过 A 自动计时，车头过 B 时点击「停表」。</strong
    >
    <strong v-else-if="playing">慢放中，暂停后可读数和作答。</strong>
    <strong v-else-if="!enabled">{{
      state.task
        ? '发车至 C 点，或点「打完纸带」。'
        : '发车，等车头过 B 并停表后作答。'
    }}</strong>
    <strong v-else-if="pending">先核对再记录，改取点或回放前请保存。</strong>
    <strong v-else-if="state.answer">{{ verdict(state) }}</strong>
    <strong v-else>{{
      [
        '按表显时间计算，速度保留两位小数。',
        '分别数两段拍数，速度保留两位小数。',
        '向右为正，加速度保留两位小数。',
        '向右为正，注意随车运动的砝码。',
      ][state.task]
    }}</strong>
    <div v-if="show && enabled">{{ analysis(state) }}</div>
  </div>
</template>
<style scoped>
.result.tape-result {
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
  flex: 1.1;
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
  .result.tape-result {
    padding-block: 6px;
  }

  input,
  select,
  button {
    padding-block: 5px;
  }
}
</style>
