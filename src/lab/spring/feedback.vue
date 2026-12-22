<script setup lang="ts">
import type { Answer, Spring } from './model';

import { computed, ref, watch } from 'vue';

import { advice, analysis, feedback, point, read } from './model';
import { slope } from './record';
const props = defineProps<{ busy: boolean; show: boolean; state: Spring }>();
const emit = defineEmits<{ check: [Answer]; editing: [] }>();
const one = ref<number>();
const two = ref<number>();
const k = ref<number>();
const usable = ref<'' | boolean>('');
const pending = ref(false);
const t = computed(() => read(props.state));
defineExpose({ pending });
watch(
  () => props.state,
  (s) => {
    pending.value = false;
    const a = point(s)?.input;
    if (a && 'length' in a) {
      one.value = a.length;
      two.value = a.extension;
      k.value = a.k;
      usable.value = '';
    } else {
      one.value = a?.division;
      two.value = a?.reading;
      usable.value = a?.usable ?? '';
      k.value = undefined;
    }
  },
  { immediate: true },
);
function edit() {
  pending.value = true;
  emit('editing');
}
function check() {
  if (props.busy || one.value === undefined || two.value === undefined) {
    return;
  }
  if (t.value.hooke) {
    emit('check', { length: one.value, extension: two.value, k: k.value });
  } else if (typeof usable.value === 'boolean') {
    emit('check', {
      division: one.value,
      reading: two.value,
      usable: usable.value,
    });
  }
}
</script>
<template>
  <div class="result spring-result" aria-live="polite">
    <div>已挂 {{ t.grams }} g · g 取 10 N/kg</div>
    <strong v-if="busy">指针在振动，稳定后再读数。</strong>
    <template v-else>
      <form v-if="!t.blocked" @input="edit" @submit.prevent="check">
        <label
          >{{ t.hooke ? '总长/cm' : '每格/N' }}
          <input
            v-model.number="one"
            :aria-label="t.hooke ? '弹簧总长' : '测力计分度值'"
            required
            step="any"
            type="number"
            min="0"
            :max="t.hooke ? 30 : 10"
          />
        </label>
        <label
          >{{ t.hooke ? '伸长/cm' : '示数/N' }}
          <input
            v-model.number="two"
            :aria-label="t.hooke ? '弹簧伸长量' : '测力计示数'"
            required
            step="any"
            type="number"
            min="0"
            :max="t.hooke ? 30 : 20"
          />
        </label>
        <label v-if="!t.hooke" class="wide"
          >直接用？
          <select v-model="usable" required aria-label="示数能直接代表重力吗">
            <option value="" disabled>请选择</option>
            <option :value="true">能</option>
            <option :value="false">不能</option>
          </select>
        </label>
        <label v-else-if="t.grams" class="wide"
          >k / (N/m)
          <input
            v-model.number="k"
            aria-label="弹簧劲度系数"
            required
            step="any"
            type="number"
            min="0"
            max="10000"
          />
        </label>
        <button type="submit">核对描点</button>
      </form>
      <strong v-if="pending">请先核对本次填写，再记录。</strong>
      <strong v-else-if="point(state)">{{ feedback(state) }}</strong>
      <strong v-if="show">{{ analysis(state) }}</strong>
      <p v-if="t.blocked || show || point(state) || !t.grams">
        {{ advice(state) }}
      </p>
      <p v-else-if="t.hooke">用米代入 F = kx，按实际测得的伸长描点。</p>
      <p v-else>读指针处的刻度，判断能否直接表示重力。</p>
      <p v-if="slope(state)">{{ slope(state) }}</p>
    </template>
  </div>
</template>
<style scoped>
.spring-result.result {
  padding: 9px 11px;
  font-size: clamp(14px, 1.68vh, 1em);
  line-height: 1.36;
}

form {
  display: flex;
  gap: 5px;
  align-items: flex-end;
  margin-top: 6px;
}

label {
  display: grid;
  flex: 1;
  gap: 4px;
  min-width: 0;
  font-size: 0.88em;
  white-space: nowrap;
}

.wide {
  flex: 1.22;
}

input,
select,
button {
  padding: 6px 3px;
  font: inherit;
  color: var(--ink);
  background: var(--ivory);
  border: none;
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

p,
strong {
  display: block;
  margin: 5px 0 0;
  font-size: 0.96em;
}

strong {
  color: var(--gold);
}

@media (max-height: 690px) {
  .spring-result.result {
    padding-block: 6px;
  }
}
</style>
