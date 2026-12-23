<script setup lang="ts">
import type { Answer, Kinetics } from './model';

import { computed, ref, watch } from 'vue';

import { actual, analysis, options, ready, stamp, verdict } from './model';
const props = defineProps<{
  playing: boolean;
  show: boolean;
  state: Kinetics;
}>();
const emit = defineEmits<{ check: [Answer]; editing: [] }>();
const pending = ref(false);
const values = ref<('' | number)[]>([]);
const enabled = computed(() => !props.playing && ready(props.state));
const fields = [
  ['甲 / mL', '乙 / mL', '对照判断'],
  ['乙初温 / ℃', '初速乙÷甲', '对照判断'],
  ['实取 mol/L', '平均速率', '记在 Q 时'],
  ['半衰期/min', 'Q 剩余/%', '两段减少量'],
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
  <div class="result kinetics-result" aria-live="polite">
    <div class="headline">
      <b>{{
        ['读数与判断', '比较初速', '乙瓶取样', '连续减半'][state.task]
      }}</b>
      <span>{{
        [
          '保留一位小数',
          '倍数保留两位小数',
          '速率单位 mol/(L·s)',
          '沿乙曲线拖 P、Q',
        ][state.task]
      }}</span>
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
    <strong v-if="playing">暂停后按已完成的观察段作答。</strong>
    <strong v-else-if="!enabled"
      >先观察到
      {{
        state.task < 2
          ? stamp(state, 1)
          : stamp(state, Math.max(actual(state), state.q))
      }}
      再作答。</strong
    >
    <strong v-else-if="pending">请核对本次输入后再记录。</strong>
    <strong v-else-if="state.answer">{{ verdict(state) }}</strong>
    <strong v-else>请读图，输入数据并选择判断。</strong>
    <div>
      {{
        [
          '两管近 10 s 各增不足 1 mL 视为进入平台。先排查漏气和用量。',
          '看起点的样品温度，甲恒为 20 ℃。用每升高 10 ℃ 的倍数推算。',
          '取实际浓度减少量除以实际用时，保留四位小数。若记在计划时刻 Q，会偏高还是偏低？',
          '让 P 和 Q 依次落在乙剩余 50% 与 25% 处，再比较两段减少量。',
        ][state.task]
      }}
    </div>
    <div v-if="show && enabled">{{ analysis(state) }}</div>
  </div>
</template>
<style scoped>
.result.kinetics-result {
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
  .result.kinetics-result {
    padding-block: 6px;
  }

  input,
  select,
  button {
    padding-block: 5px;
  }
}
</style>
