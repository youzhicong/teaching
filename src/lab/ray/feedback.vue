<script setup lang="ts">
import type { Answer, Kind, Ray } from './model';

import { computed, ref, watch } from 'vue';

import { fixed } from '../flask/model';
import { degree, feedback, indicated, point, ratio, same } from './model';
import { analysis, extra } from './record';

const props = defineProps<{ show: boolean; state: Ray }>();
const emit = defineEmits<{ check: [Answer]; editing: [] }>();
const incident = ref<'' | number>('');
const output = ref<'' | number>('');
const rotation = ref<'' | number>('');
const index = ref<'' | number>('');
const kind = ref<'' | Kind>('');
const pending = ref(false);
const current = computed(() => point(props.state));
const select = computed(() => [1, 2].includes(props.state.task));
const hasOutput = computed(() => !select.value || kind.value === 'pass');
const needIndex = computed(
  () => props.state.task === 3 && props.state.source > 0,
);
const measured = computed(() => {
  const p = current.value;
  if (p?.task === 3) {
    const value = ratio(p.answer);
    if (value !== undefined) {
      return fixed(value, 3);
    }
  }
  return '';
});
defineExpose({ pending });
watch(
  () => props.state,
  (s, prev) => {
    if (
      prev &&
      same(prev, s) &&
      prev.points === s.points &&
      !(s.covered && !prev.covered)
    ) {
      return;
    }
    const a = s.covered ? undefined : point(s)?.answer;
    incident.value = a?.incident ?? '';
    output.value = a?.output ?? '';
    rotation.value = a?.rotation ?? '';
    kind.value = a?.kind ?? '';
    index.value = a?.index ?? '';
    pending.value = false;
  },
  { immediate: true },
);
function edit() {
  pending.value = true;
  emit('editing');
}
function fill() {
  output.value = indicated(props.state, props.state.cursor);
  edit();
}
function check() {
  if (
    incident.value === '' ||
    (hasOutput.value && output.value === '') ||
    (props.state.turn > 0 && rotation.value === '') ||
    (needIndex.value && index.value === '')
  ) {
    return;
  }
  let k = kind.value;
  if (!select.value) {
    k = props.state.task === 0 ? 'mirror' : 'pass';
  }
  if (!k) {
    return;
  }
  emit('check', {
    incident: incident.value,
    kind: k,
    output: hasOutput.value && output.value !== '' ? output.value : undefined,
    rotation:
      props.state.turn > 0 && rotation.value !== ''
        ? rotation.value
        : undefined,
    index: needIndex.value && index.value !== '' ? index.value : undefined,
  });
}
</script>
<template>
  <div class="result ray-result" aria-live="polite">
    <div class="headline">
      <b>{{ state.covered ? '预测光路' : '学生测角' }}</b>
      <button v-if="hasOutput" type="button" @click="fill">
        填入游标 {{ degree(indicated(state, state.cursor)) }}
      </button>
      <span v-else>先判断折射光去向</span>
    </div>
    <form @input="edit" @submit.prevent="check">
      <label
        >入射角/°<input
          v-model.number="incident"
          type="number"
          aria-label="学生入射角"
          min="0"
          max="90"
          step="any"
          required
      /></label>
      <label v-if="select"
        >折射光
        <select v-model="kind" aria-label="折射光去向" required>
          <option disabled value="">请选择</option>
          <option value="pass">进入下方</option>
          <option value="edge">沿界面</option>
          <option value="total">全反射</option>
        </select>
      </label>
      <label v-if="hasOutput"
        >{{ state.task === 0 ? '反射角' : '折射角' }}/°
        <input
          v-model.number="output"
          type="number"
          aria-label="学生出射角"
          min="0"
          max="90"
          step="any"
          required
        />
      </label>
      <label
        v-if="state.turn"
        title="相对镜面未转动时，反射光方向改变了多少度？"
      >
        光束转角/°
        <input
          v-model.number="rotation"
          type="number"
          aria-label="反射光转过的角度"
          min="0"
          max="180"
          step="any"
          required
        />
      </label>
      <label v-if="needIndex"
        >折射率 n<input
          v-model.number="index"
          type="number"
          aria-label="学生折射率"
          min="0"
          max="100"
          step="any"
          required
      /></label>
      <button type="submit">核对</button>
    </form>
    <strong v-if="pending">核对后将保存这个测点。</strong>
    <strong v-else-if="current && !state.covered"
      >{{ feedback(current)
      }}<template v-if="measured"> 实测 n ≈ {{ measured }}</template></strong
    >
    <strong v-else-if="state.covered"
      >移动黄环预测，核对后显示实际光路。</strong
    >
    <strong v-else-if="state.task === 3 && !state.source"
      >正入射时能用正弦比测折射率吗？</strong
    >
    <strong v-else-if="state.turn && !show"
      >光束转角以镜面未转时的反射方向为准。</strong
    >
    <strong v-else-if="!show">角度允许相差 1°。可输入小数。</strong>
    <template v-if="show && !state.covered">
      <div>{{ analysis(state) }}</div>
      <div>{{ extra(state) }}</div>
    </template>
  </div>
</template>
<style scoped>
.result.ray-result {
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
  flex: 1.25;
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

.headline button {
  padding: 3px 8px;
  color: var(--ivory);
  background: transparent;
  border: 1px solid currentcolor;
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
  .result.ray-result {
    padding-block: 6px;
  }

  input,
  select,
  button {
    padding-block: 5px;
  }
}
</style>
