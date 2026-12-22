<script setup lang="ts">
import type { Answer, Cell } from './model';

import { computed, ref, watch } from 'vue';

import {
  analysis,
  anions,
  deposits,
  donors,
  electrons,
  evidence,
  ready,
  verdict,
} from './model';
const props = defineProps<{ playing: boolean; show: boolean; state: Cell }>();
const emit = defineEmits<{ check: [Answer]; editing: [] }>();
const pending = ref(false);
const values = ref<('' | number)[]>([]);
const enabled = computed(() => !props.playing && ready(props.state));
const fields: { label: string; options?: string[] }[][] = [
  [
    { label: '片上析出', options: deposits },
    { label: '依据本次证据', options: evidence },
  ],
  [
    { label: '电子/mmol' },
    { label: '净变/mg' },
    { label: '失电子者', options: donors },
  ],
  [
    { label: '当前电子流向', options: electrons },
    { label: 'NO₃⁻ 迁移', options: anions },
    { label: '表显/A' },
  ],
  [{ label: '通电/s' }, { label: 'B 净变/mg' }, { label: '净电量/C' }],
];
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
    (props.state.task && typeof third !== 'number')
  ) {
    return;
  }
  emit('check', { first, second, third: Number(third) });
}
</script>
<template>
  <div class="result cell-result" aria-live="polite">
    <div class="headline">
      <b>{{
        ['判断活动性', '电子守恒', '追踪电荷', '分段计算'][state.task]
      }}</b>
      <span>{{ state.task < 2 ? '累计观察' : '每段 30 s' }}</span>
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
          min="-1000000"
          max="1000000"
          step="any"
          required
          :disabled="!enabled"
        />
      </label>
      <button :disabled="!enabled">核对</button>
    </form>
    <strong v-if="playing">暂停后按已完成的观察段作答。</strong>
    <strong v-else-if="!enabled">先推进一段，再请学生输入。</strong>
    <strong v-else-if="pending">请核对本次输入后再记录。</strong>
    <strong v-else-if="state.answer">{{ verdict(state) }}</strong>
    <strong v-else>{{
      [
        '依据接触情况与片上变化判断。',
        '减轻记负，质量保留两位小数。',
        '按当前接法判断，表头可反偏。',
        'B 得电子为正，质量保留两位小数。',
      ][state.task]
    }}</strong>
    <div v-if="show && enabled">{{ analysis(state) }}</div>
  </div>
</template>
<style scoped>
.result.cell-result {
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
  .result.cell-result {
    padding-block: 6px;
  }

  input,
  select,
  button {
    padding-block: 5px;
  }
}
</style>
