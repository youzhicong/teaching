<script setup lang="ts">
const props = defineProps<{
  disabled?: boolean;
  label: string;
  max: number;
  min: number;
  step?: number;
  unit: string;
  value: number;
}>();
const emit = defineEmits<{ change: [value: number] }>();
function update(e: Event) {
  const field = e.target as HTMLInputElement;
  if (field.validity.valid && Number.isFinite(field.valueAsNumber)) {
    emit('change', field.valueAsNumber);
  }
}
function finish(e: Event) {
  const field = e.target as HTMLInputElement;
  if (!field.validity.valid || !field.value) {
    field.value = String(props.value);
  }
}
</script>
<template>
  <span class="numeric">
    <input
      type="number"
      :aria-label="label"
      :value="value"
      :disabled="disabled"
      :title="`${label}（${min} 至 ${max}，步长 ${step ?? 1}）`"
      :min="min"
      :max="max"
      :step="step ?? 1"
      @focus="($event.target as HTMLInputElement).select()"
      @input="update"
      @blur="finish"
      @keydown.enter.prevent="
        ($event.target as HTMLInputElement).reportValidity() &&
        ($event.target as HTMLInputElement).blur()
      "
    />{{ unit }}
  </span>
</template>
<style scoped>
.numeric {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  color: var(--accent);
}

.numeric input {
  width: 65px;
  padding: 5px 2px;
  font: inherit;
  font-size: 16px;
  color: inherit;
  text-align: center;
  background: white;
  border: 1px solid rgb(37 74 66/30%);
  border-radius: var(--small);
}

.numeric input:focus {
  outline: 3px solid var(--mint);
  border-color: var(--accent);
}

.numeric input:invalid {
  border-color: rgb(170 53 19);
}

.numeric input:disabled {
  opacity: 0.65;
}

@media (max-width: 550px) {
  .numeric input {
    width: 47px;
  }

  .numeric input::-webkit-inner-spin-button {
    appearance: none;
  }
}
</style>
