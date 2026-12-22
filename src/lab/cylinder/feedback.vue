<script setup lang="ts">
import type { Cylinder, Input } from './model';

import { computed, ref, watch } from 'vue';

import { advice, analysis, canCheck, feedback, ml, read } from './model';
const props = defineProps<{
  moving: boolean;
  show: boolean;
  state: Cylinder;
}>();
const emit = defineEmits<{ check: [Input]; editing: [] }>();
const solid = computed(() => props.state.mode === 'density');
const t = computed(() => read(props.state));
const reading = ref(props.state.answer?.reading);
const volume = ref(props.state.answer?.volume);
const density = ref(props.state.answer?.density);
const pending = ref(false);
defineExpose({ pending });
watch(
  () => props.state,
  (s) => {
    reading.value = s.answer?.reading;
    volume.value = s.answer?.volume;
    density.value = s.answer?.density;
    pending.value = false;
  },
);
function edit() {
  pending.value = true;
  emit('editing');
}
function check() {
  if (
    reading.value !== undefined &&
    volume.value !== undefined &&
    !props.moving
  ) {
    emit('check', {
      reading: reading.value,
      volume: volume.value,
      density: density.value,
    });
  }
}
</script>
<template>
  <div class="result cylinder-result" aria-live="polite">
    <strong v-if="moving">观察矿石位置和水面变化…</strong>
    <template v-else>
      <p v-if="solid">
        {{ state.proof ? '天平称得' : '已知质量' }} {{ t.mass }} g ·
        {{ state.first ? `初读 ${ml(state.first.value)}` : '初读未记录' }}
      </p>
      <p v-else>目标 {{ ml(state.target) }} · 请按当前视角读数</p>
      <form v-if="canCheck(state)" @submit.prevent="check" @input="edit">
        <label
          >{{ solid ? '终读' : '视读' }} / mL
          <input
            v-model.number="reading"
            type="number"
            aria-label="量筒读数"
            placeholder="读数"
            min="0"
            step="any"
            required
          />
        </label>
        <label
          >{{ solid ? '排水' : '实际' }} / mL
          <input
            v-model.number="volume"
            type="number"
            :aria-label="solid ? '排水体积' : '实际水量'"
            placeholder="体积"
            min="0"
            step="any"
            required
          />
        </label>
        <label v-if="solid"
          >密度
          <input
            v-model.number="density"
            type="number"
            aria-label="测得密度"
            placeholder="g/cm³"
            min="0"
            step="any"
            required
          />
        </label>
        <button type="submit">核对</button>
      </form>
      <strong v-if="pending">填写后先核对再记录。</strong>
      <strong v-else-if="state.answer">{{ feedback(state) }}</strong>
      <strong v-if="show">{{ analysis(state) }}</strong>
      <p v-if="!show || (!t.complete && canCheck(state))">
        {{ advice(state) }}
      </p>
    </template>
  </div>
</template>
<style scoped>
label {
  display: grid;
  flex: 1;
  gap: 4px;
  min-width: 0;
  font-size: 0.87em;
  white-space: nowrap;
}

form {
  display: flex;
  gap: 5px;
  align-items: flex-end;
  margin-top: 7px;
}

button,
input {
  padding: 6px 4px;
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
  padding-inline: 7px;
  font-weight: bold;
  cursor: pointer;
  background: var(--gold);
}

p,
strong {
  display: block;
  margin: 5px 0 0;
  font-size: 0.91em;
}

strong {
  color: var(--gold);
}
</style>
