<script setup lang="ts">
import type { Answer, Corrosion } from './model';

import { computed, ref, watch } from 'vue';

import { analysis, judgments, pairs, tubes, verdict } from './model';

const props = defineProps<{
  playing: boolean;
  show: boolean;
  state: Corrosion;
}>();
const emit = defineEmits<{ check: [Answer]; editing: [] }>();
const pair = ref(0);
const value = ref<'' | number>('');
const percent = ref<'' | number>('');
const choice = ref<'' | number>('');
const pending = ref(false);
defineExpose({ pending });
const ready = computed(() => props.state.day > 0 && !props.playing);
watch(
  () => props.state,
  (s, prev) => {
    if (
      prev &&
      s.task === prev.task &&
      s.day === prev.day &&
      s.rack === prev.rack &&
      s.answer === prev.answer &&
      s.sample === prev.sample &&
      s.initial === prev.initial &&
      s.before === prev.before &&
      s.after === prev.after &&
      s.temp === prev.temp
    ) {
      return;
    }
    pair.value = s.answer?.pair ?? 0;
    value.value = s.answer?.value ?? '';
    percent.value = s.answer?.percent ?? '';
    choice.value = s.answer?.choice ?? '';
    pending.value = false;
  },
  { immediate: true },
);
function edit() {
  pending.value = true;
  emit('editing');
}
function fill() {
  value.value = props.state.cursor;
  edit();
}
function check() {
  if (
    !ready.value ||
    value.value === '' ||
    choice.value === '' ||
    (props.state.task === 1 && percent.value === '')
  ) {
    return;
  }
  emit('check', {
    value: value.value,
    choice: choice.value,
    pair: props.state.task === 0 ? pair.value : undefined,
    percent:
      props.state.task === 1 && percent.value !== ''
        ? percent.value
        : undefined,
  });
}
</script>
<template>
  <div
    class="result rust-result"
    :class="{ gas: state.task === 1 }"
    aria-live="polite"
  >
    <div class="headline">
      <b>{{ ['学生观察', '学生读数', '学生称量'][state.task] }}</b>
      <button
        v-if="state.task === 1"
        type="button"
        :disabled="!ready"
        @click="fill"
      >
        填入游标 {{ state.cursor }} mL
      </button>
      <span v-else>{{
        state.task ? '后减前，注意单位' : '比较两管的全程条件'
      }}</span>
    </div>
    <form @input="edit" @submit.prevent="check">
      <template v-if="state.task === 0">
        <label
          >有锈斑/管<input
            v-model.number="value"
            aria-label="有锈斑的管数"
            type="number"
            min="0"
            max="3"
            :disabled="!ready"
            required
        /></label>
        <label class="pair"
          >对照组<select
            v-model.number="pair"
            aria-label="对照组"
            :disabled="!ready"
          >
            <option v-for="(p, i) in pairs" :key="i" :value="i">
              {{ p.map((k) => tubes[k]).join('') }}
            </option>
          </select></label
        >
      </template>
      <template v-else-if="state.task === 1">
        <label
          >末体积/mL<input
            v-model.number="value"
            type="number"
            aria-label="末体积"
            min="55"
            max="130"
            step="any"
            :disabled="!ready"
            required
        /></label>
        <label
          >占比/%<input
            v-model.number="percent"
            type="number"
            aria-label="氧气占比"
            min="-100"
            max="100"
            step="any"
            :disabled="!ready"
            required
        /></label>
      </template>
      <label v-else
        >示数差/mg<input
          v-model.number="value"
          type="number"
          aria-label="示数差"
          min="-110000"
          max="110000"
          :disabled="!ready"
          required
      /></label>
      <label
        >{{ ['能否验证', '结果判断', '能否验证守恒'][state.task] }}
        <select
          v-model.number="choice"
          aria-label="实验判断"
          :disabled="!ready"
          required
        >
          <option disabled value="">请选择</option>
          <option v-for="(c, i) in judgments[state.task]" :key="i" :value="i">
            {{ c }}
          </option>
        </select>
      </label>
      <button type="submit" :disabled="!ready">核对</button>
    </form>
    <strong v-if="!ready">{{
      playing
        ? '暂停后按已完成的天数作答。'
        : '先设条件，点「下一天」观察变化。'
    }}</strong>
    <strong v-else-if="pending">先核对再记录，改变实验条件需重新作答。</strong>
    <strong v-else-if="state.answer">{{ verdict(state) }}</strong>
    <strong v-else>{{
      [
        '点试管换环境，点逐日表查过程。',
        '拖蓝线对准活塞左缘，读到 1 mL。',
        '示数差可为负，1 g 等于 1000 mg。',
      ][state.task]
    }}</strong>
    <div v-if="show && ready">{{ analysis(state) }}</div>
  </div>
</template>
<style scoped>
.result.rust-result {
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
  flex: 1.6;
}

.gas label:has(select) {
  flex: 1.16;
}

label.pair {
  flex: 0.8;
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

.headline button {
  padding: 3px 8px;
  color: var(--ivory);
  background: transparent;
  border: 1px solid currentcolor;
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
  .result.rust-result {
    padding-block: 6px;
  }

  input,
  select,
  button {
    padding-block: 5px;
  }
}
</style>
