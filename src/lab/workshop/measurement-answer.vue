<script setup lang="ts">
import { computed, ref, watch } from 'vue';
type Answer = { first: number; second: number; third: number };
const props = defineProps<{
  analysis?: string;
  choices?: string[];
  hint?: string;
  labels?: string[];
  playing: boolean;
  precision?: string;
  prompt: string;
  ready: boolean;
  result: string;
  state: { answer?: Answer; task: number };
  title?: string;
}>();
const emit = defineEmits<{ check: [Answer]; editing: [] }>();
const pending = ref(false);
const values = ref<('' | number)[]>([]);
const enabled = computed(() => !props.playing && props.ready);
const fields = computed(() =>
  props.labels?.map((label, i) => ({
    label,
    options: i === 2 ? props.choices : undefined,
  })),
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
  <div class="result measurement-result" aria-live="polite">
    <div class="headline">
      <b>{{ title }}</b><span>{{ precision }}</span>
    </div>
    <form @input="edit" @submit.prevent="check">
      <label v-for="(field, i) in fields" :key="field.label"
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
    <strong v-else-if="!enabled">{{ prompt }}</strong>
    <strong v-else-if="pending">请核对本次输入后再记录。</strong>
    <strong v-else-if="state.answer">{{ result }}</strong>
    <strong v-else>请读图，输入数据并选择判断。</strong>
    <div>{{ hint }}</div>
    <div v-if="analysis && enabled">{{ analysis }}</div>
  </div>
</template>
<style scoped>
.result.measurement-result {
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
  .result.measurement-result {
    padding-block: 6px;
  }

  input,
  select,
  button {
    padding-block: 5px;
  }
}
</style>
