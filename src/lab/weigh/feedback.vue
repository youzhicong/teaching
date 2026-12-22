<script setup lang="ts">
import type { Answer, Weighing } from './model';

import { computed, ref, watch } from 'vue';

import { advice, analysis, grams, read, response } from './model';
const props = defineProps<{
  moving: boolean;
  show: boolean;
  state: Weighing;
}>();
const emit = defineEmits<{ check: [Answer]; editing: []; pour: [number] }>();
const amount = ref(50);
const t = computed(() => read(props.state));
const first = computed(
  () => props.state.task === 4 && props.state.before === undefined,
);
const mass = ref(props.state.answer?.mass);
const density = ref(props.state.answer?.density);
const rider = ref(props.state.answer?.rider);
const pending = ref(false);
defineExpose({ pending });
function edit() {
  pending.value = true;
  emit('editing');
}
watch(
  () => props.state,
  (s) => {
    pending.value = false;
    mass.value = s.answer?.mass;
    density.value = s.answer?.density;
    rider.value = s.answer?.rider;
  },
);
function check() {
  if (mass.value !== undefined && !props.moving) {
    emit('check', {
      mass: mass.value,
      density: density.value,
      rider: props.state.blind ? rider.value : undefined,
    });
  }
}
</script>
<template>
  <div class="result balance-result" aria-live="polite">
    <strong v-if="moving">指针摆动中，等它停稳再读数。</strong>
    <template v-else>
      <p v-if="state.before !== undefined">
        倒出前 {{ grams(state.before) }} · 量筒中 {{ t.volume }} mL
      </p>
      <form v-if="first && t.standard" @submit.prevent="emit('pour', amount)">
        <label
          >倒出量 / mL
          <input
            aria-label="倒出体积"
            type="number"
            v-model.number="amount"
            required
            min="10"
            max="50"
            step="1"
          />
        </label>
        <button
          type="submit"
          :disabled="!Number.isInteger(amount) || amount < 10 || amount > 50"
        >
          记数并倒出 {{ amount }} mL
        </button>
      </form>
      <form
        v-else-if="!first && t.reading !== undefined"
        @submit.prevent="check"
        @input="edit"
      >
        <label v-if="state.blind"
          >游码 / g
          <input
            v-model.number="rider"
            aria-label="游码读数"
            type="number"
            required
            min="0"
            step="any"
            placeholder="读数"
          />
        </label>
        <label
          >{{ state.task === 4 ? '净质量' : '质量' }} / g
          <input
            v-model.number="mass"
            aria-label="称得质量"
            type="number"
            required
            min="0"
            step="any"
            placeholder="填质量"
          />
        </label>
        <label v-if="t.volume"
          >密度 / {{ state.task === 3 ? 'g/cm³' : 'g/mL' }}
          <input
            v-model.number="density"
            aria-label="计算密度"
            type="number"
            required
            min="0"
            step="any"
            placeholder="填密度"
          />
        </label>
        <button type="submit">核对</button>
      </form>
      <strong v-if="pending">输入完成后请先核对。</strong>
      <strong v-else-if="state.answer">{{ response(state) }}</strong>
      <strong v-if="show && !state.blind && (!state.answer || !state.trim)">{{
        analysis(state)
      }}</strong>
      <p v-if="!show && (!state.answer || pending)">{{ advice(state) }}</p>
    </template>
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
input {
  padding: 7px;
  font: inherit;
  color: var(--ink);
  background: var(--ivory);
  border: 0;
  border-radius: var(--small);
}

input {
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
