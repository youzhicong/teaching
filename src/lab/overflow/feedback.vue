<script setup lang="ts">
import type { Overflow, Values } from './model';

import { computed, ref, watch } from 'vue';

import {
  byPressure,
  cupMass,
  grade,
  newtons,
  notes,
  number,
  read,
  weight,
} from './model';
const props = defineProps<{
  closeup: boolean;
  show: boolean;
  tank: Overflow;
}>();
const emit = defineEmits<{ check: [Values]; editing: [] }>();
const t = computed(() => read(props.tank));
const force = ref<number | undefined>(props.tank.answer?.force);
const comparison = ref<number | undefined>(props.tank.answer?.comparison);
const pressure = computed(() => byPressure(props.tank));
function entered(n?: number) {
  return Number.isFinite(n) ? n : undefined;
}
const pending = computed(
  () =>
    entered(force.value) !== props.tank.answer?.force ||
    entered(comparison.value) !== props.tank.answer?.comparison,
);
defineExpose({ pending });
watch(
  () => props.tank,
  (o) => {
    force.value = o.answer?.force;
    comparison.value = o.answer?.comparison;
  },
);
function submit() {
  if (force.value !== undefined && comparison.value !== undefined) {
    emit('check', { force: force.value, comparison: comparison.value });
  }
}
</script>
<template>
  <div class="result tank-result" aria-live="polite">
    <p v-if="closeup && pressure">
      上表面 {{ number(t.upper) }} Pa · 下表面 {{ number(t.lower) }} Pa
    </p>
    <p v-else-if="closeup">
      空气中 {{ newtons(weight) }} · 空杯 {{ cupMass }} g ·
      {{ tank.tare ? '已去皮' : '未去皮' }}
    </p>
    <form
      v-if="tank.cup || pressure"
      @submit.prevent="submit"
      @input="emit('editing')"
    >
      <label
        >浮力 / N<input
          aria-label="实测浮力"
          type="number"
          v-model.number="force"
          min="0"
          step="any"
          required
          placeholder="输入数值"
      /></label>
      <label
        >{{ pressure ? '压强差 / Pa' : '杯中液重 / N'
        }}<input
          :aria-label="pressure ? '上下面压强差' : '杯中液重'"
          type="number"
          v-model.number="comparison"
          min="0"
          step="any"
          required
          placeholder="输入数值"
      /></label>
      <button type="submit">核对</button>
    </form>
    <strong v-if="pending">两项填完后先核对，再记录。</strong>
    <strong v-else-if="tank.answer">{{ grade(tank) }}</strong>
    <template v-if="show">
      <p>
        压强差 {{ number(t.lower - t.upper) }} Pa · 浮力
        {{ newtons(t.force) }} · 液重 {{ newtons(t.liquid) }}
      </p>
    </template>
    <p v-if="show || !tank.cup || tank.answer">{{ notes(tank) }}</p>
    <p v-else-if="!pending && pressure">
      读出两面的压强，求压强差和浮力。记得将底面积换成平方米。
    </p>
    <p v-else-if="!pending">
      用示数差求浮力，用杯内液体质量求液重，比较两者。可保留两位小数。
    </p>
  </div>
</template>
<style scoped>
form {
  display: flex;
  gap: 8px;
  align-items: flex-end;
}

label {
  display: grid;
  flex: 1;
  gap: 4px;
  min-width: 0;
  font-size: 0.9em;
}

input,
button {
  padding: 5px 7px;
  font: inherit;
  color: var(--ink);
  background: var(--ivory);
  border: none;
  border-radius: 6px;
}

input {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
}

button {
  font-weight: 700;
  cursor: pointer;
  background: var(--gold);
}

p,
strong {
  display: block;
  margin: 5px 0 0;
  font-size: 0.94em;
}

strong {
  color: var(--gold);
}
</style>
