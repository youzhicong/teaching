<script setup lang="ts">
import type { Answer, Flask } from './model';

import { computed, ref, watch } from 'vue';

import { advice, fixed, positions, read, response } from './model';
const props = defineProps<{
  flask: Flask;
  observing: boolean;
  show: boolean;
}>();
const emit = defineEmits<{ check: [Answer]; editing: [] }>();
const t = computed(() => read(props.flask));
function fields(a?: Answer) {
  if (!a) {
    return { first: undefined, second: undefined };
  }
  return 'side' in a
    ? { first: a.side, second: a.drops }
    : { first: a.amount, second: a.concentration };
}
const draft = ref(fields(props.flask.answer));
function entered(x?: number) {
  return Number.isFinite(x) ? x : undefined;
}
const pending = computed(() => {
  const before = fields(props.flask.answer);
  return (
    entered(draft.value.first) !== before.first ||
    entered(draft.value.second) !== before.second
  );
});
defineExpose({ pending });
watch(
  () => props.flask,
  (f, before) => {
    if (f.volume !== before.volume || f.answer !== before.answer) {
      draft.value = fields(f.answer);
    }
  },
);
function check() {
  const { first, second } = draft.value;
  if (first !== undefined && second !== undefined) {
    emit(
      'check',
      props.flask.basic
        ? { side: first, drops: second }
        : { amount: first, concentration: second },
    );
  }
}
</script>
<template>
  <div class="result flask-result" aria-live="polite">
    <form
      v-if="flask.volume && !observing"
      @input="emit('editing')"
      @submit.prevent="check"
    >
      <template v-if="flask.basic">
        <label
          >平视液面<select
            v-model.number="draft.first"
            aria-label="平视液面位置"
            required
          >
            <option disabled :value="undefined">请选择</option>
            <option v-for="(text, i) in positions" :key="text" :value="i">
              {{ text }}
            </option>
          </select></label
        >
        <label
          >相差滴数<input
            type="number"
            aria-label="相差滴数"
            v-model.number="draft.second"
            required
            min="0"
            step="1"
            placeholder="滴"
        /></label>
      </template>
      <template v-else>
        <label
          >溶质 / mmol<input
            type="number"
            aria-label="瓶中溶质"
            v-model.number="draft.first"
            required
            min="0"
            step="any"
            placeholder="保留 3 位"
        /></label>
        <label
          >浓度 / mol·L⁻¹<input
            type="number"
            aria-label="实际浓度"
            v-model.number="draft.second"
            required
            min="0"
            step="any"
            placeholder="保留 5 位"
        /></label>
      </template>
      <button type="submit">核对</button>
    </form>
    <strong v-if="observing">请用「先猜一猜」记录判断，再展开剖面作答。</strong>
    <strong v-else-if="pending">填完两项后先核对，再记录。</strong>
    <strong v-else-if="flask.answer">{{ response(flask) }}</strong>
    <p v-if="show && flask.volume">
      平视{{ positions[t.side] }} · {{ fixed(flask.volume) }} mL
      <template v-if="flask.basic"> · 相差 {{ Math.abs(t.drops) }} 滴</template>
      <template v-else>
        · {{ fixed(t.amount, 4) }} mmol · 均值
        {{ fixed(t.concentration, 5) }} mol/L</template
      >
    </p>
    <p v-if="!observing && (!pending || show)">
      {{ advice(flask, show || !!flask.answer) }}
    </p>
  </div>
</template>
<style scoped>
form {
  display: flex;
  gap: 6px;
  align-items: flex-end;
}

label {
  display: grid;
  flex: 1;
  gap: 4px;
  min-width: 0;
  font-size: 0.88em;
}

button,
input,
select {
  padding: 6px 5px;
  font: inherit;
  color: var(--ink);
  background: var(--ivory);
  border: none;
  border-radius: 6px;
}

input,
select {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
}

button {
  font-weight: bold;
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
