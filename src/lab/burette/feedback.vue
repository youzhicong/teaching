<script setup lang="ts">
import type { Answer, Burette } from './model';

import { ref, watch } from 'vue';

import { advice, analysis, canCheck, feedback, ml, properties } from './model';
import { estimate } from './record';

const props = defineProps<{ busy: boolean; show: boolean; state: Burette }>();
const emit = defineEmits<{ check: [Answer]; editing: []; purge: [] }>();
const reading = ref<number>();
const volume = ref<number>();
const concentration = ref<number>();
const property = ref<number | undefined>();
const pending = ref(false);
defineExpose({ pending });
watch(
  () => props.state,
  (s) => {
    pending.value = false;
    reading.value = s.answer?.reading;
    volume.value = s.answer?.volume;
    concentration.value = s.answer?.concentration;
    property.value = s.answer?.property;
  },
  { immediate: true },
);
function edit() {
  pending.value = true;
  emit('editing');
}
function check() {
  if (
    !props.busy &&
    reading.value !== undefined &&
    volume.value !== undefined
  ) {
    emit('check', {
      reading: reading.value,
      volume: volume.value,
      property: property.value,
      concentration: concentration.value,
    });
  }
}
</script>
<template>
  <div class="result burette-result" aria-live="polite">
    <div class="sample">
      <span>初读 {{ ml(state.initial) }} · 酸样 {{ ml(state.acid) }}</span>
      <button v-if="state.air && !busy" @click="emit('purge')">排气复测</button>
    </div>
    <strong v-if="busy">观察液滴与瓶内颜色，停稳后读数。</strong>
    <template v-else>
      <template v-if="canCheck(state)">
        <p v-if="!state.basic">假设此刻等量，碱浓度为 0.1000 mol/L。</p>
        <form @submit.prevent="check" @input="edit">
          <label
            >终读 / mL<input
              v-model.number="reading"
              aria-label="滴定管终读"
              type="number"
              min="0"
              step="0.01"
              required
              placeholder="终读"
          /></label>
          <label
            >差 / mL<input
              v-model.number="volume"
              aria-label="滴定读数差"
              type="number"
              min="0"
              step="0.01"
              required
              placeholder="读数差"
          /></label>
          <label v-if="state.basic" class="wide"
            >溶液性质<select
              v-model.number="property"
              aria-label="溶液性质"
              required
            >
              <option :value="undefined" disabled>请选择</option>
              <option v-for="(name, i) in properties" :key="name" :value="i">
                {{ name }}
              </option>
            </select></label
          >
          <label v-else class="wide"
            >酸 / mol/L<input
              v-model.number="concentration"
              aria-label="反算酸浓度"
              type="number"
              min="0"
              step="any"
              required
              placeholder="四位小数"
          /></label>
          <button type="submit">核对</button>
        </form>
      </template>
      <strong v-if="pending">请核对后再记录。</strong>
      <strong v-else-if="state.answer">{{ feedback(state) }}</strong>
      <template v-if="show">
        <strong>{{ analysis(state) }}</strong>
        <p v-if="!state.basic && canCheck(state)">{{ estimate(state) }}</p>
      </template>
      <p v-if="show || state.answer || !canCheck(state) || state.air">
        {{ advice(state) }}
      </p>
      <p v-else>读凹液面最低点，刻度从上向下增大。</p>
    </template>
  </div>
</template>
<style scoped>
form {
  display: flex;
  gap: 5px;
  align-items: flex-end;
  margin-top: 7px;
}

label {
  display: grid;
  flex: 1;
  gap: 4px;
  min-width: 0;
  font-size: 0.85em;
  white-space: nowrap;
}

.wide {
  flex: 1.25;
}

input,
button,
select {
  padding: 6px 3px;
  font: inherit;
  color: var(--ink);
  background: var(--ivory);
  border: 0;
  border-radius: var(--small);
}

input,
select {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
}

button {
  padding-inline: 6px;
  font-weight: bold;
  cursor: pointer;
  background: var(--gold);
}

.sample {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
  justify-content: space-between;
  font-size: 0.91em;
}

.result.burette-result {
  padding: 8px 11px;
  font-size: clamp(14px, 1.68vh, 1em);
  line-height: 1.3;
}

p,
strong {
  display: block;
  margin: 3px 0 0;
  font-size: 0.91em;
}

strong {
  color: var(--gold);
}
</style>
