<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  extra?: number;
  label: string;
  max: number;
  min: number;
  step: number;
  unit: string;
}>();
const value = defineModel<number>({ required: true });
// 将标准状况的温度、压强作为独立刻度，避免浏览器把 273.15 K 自动吸到 275 K。
const marks = computed(() => {
  const list = Array.from(
    { length: 1 + (props.max - props.min) / props.step },
    (_, i) => props.min + i * props.step,
  );
  if (props.extra !== undefined) {
    list.push(props.extra);
    list.sort((a, b) => a - b);
  }
  return list;
});
function pick(e: Event) {
  const n = marks.value[(e.target as HTMLInputElement).valueAsNumber];
  if (n !== undefined) {
    value.value = n;
  }
}
</script>
<template>
  <label>
    {{ label }}
    <input
      type="range"
      :aria-label="label"
      :aria-valuetext="`${value} ${unit}`"
      :value="marks.indexOf(value)"
      min="0"
      :max="marks.length - 1"
      @input="pick"
    />
    <b>{{ value }} {{ unit }}</b>
  </label>
</template>
<style scoped>
label {
  display: flex;
  gap: 0.5em;
  align-items: center;
  font-weight: 600;
  white-space: nowrap;
}

input {
  flex: 1;
  min-width: 0;
  margin: 0;
  accent-color: var(--accent);
  cursor: pointer;
}

b {
  min-width: 5.6em;
  color: var(--accent);
  text-align: right;
}
</style>
