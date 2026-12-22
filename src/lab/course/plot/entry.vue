<script setup lang="ts">
import type { Inquiry } from '../../workshop/inquiry';
import type { Topic } from '../topic';
import type { FixedAxis, Source, Submission } from './data';

import { ref } from 'vue';

import { difference, reading, submit } from './data';

const props = defineProps<{ lock: FixedAxis; state: Inquiry; topic: Topic }>();
const emit = defineEmits<{ leave: [] }>();
const entry = defineModel<Submission>();
const source = defineModel<Source>('source', { required: true });
const raw = ref(entry.value?.input);
const warning = ref('');
function invalidate() {
  entry.value = undefined;
  warning.value = '';
}
function check() {
  if (!Number.isFinite(raw.value) || raw.value === undefined) {
    return;
  }
  entry.value = submit(
    props.topic,
    props.state,
    props.lock,
    source.value,
    raw.value,
  );
  if (!entry.value) {
    warning.value = '请检查小数点、单位和输入范围。';
  }
}
</script>
<template>
  <div class="result plot-entry" aria-live="polite">
    <div class="quantity">
      <label for="pc-quantity"
        >{{ topic.output }}{{ topic.unit ? ` / ${topic.unit}` : '' }}</label
      >
      <button @click="emit('leave')">退出作图</button>
    </div>
    <form @submit.prevent="check">
      <select
        v-if="['物理', '化学'].includes(topic.subject)"
        aria-label="数值来源"
        v-model="source"
      >
        <option value="forecast">预测值</option>
        <option value="measurement">实测值</option>
      </select>
      <input
        type="number"
        aria-label="小组数值"
        id="pc-quantity"
        v-model.number="raw"
        placeholder="输入数值"
        required
        step="any"
        @input="invalidate"
      />
      <button type="submit">核对</button>
    </form>
    <strong v-if="entry"
      >模型 {{ reading(entry.model, topic.unit) }} · 差值
      {{ difference(entry.input, entry.model, topic.unit) }}</strong
    >
    <p v-else-if="warning">{{ warning }}</p>
    <p v-else-if="source === 'measurement'">
      填写从实物仪器读到的数值，再与课堂模型比较。
    </p>
    <p v-else>先填预测，再核对。记录后可看分组数据图。</p>
  </div>
</template>
<style scoped>
.plot-entry {
  padding: 11px 13px;
}

.quantity,
form {
  display: flex;
  gap: 7px;
  align-items: center;
}

.quantity {
  justify-content: space-between;
  font-weight: 600;
}

form {
  margin-top: 6px;
}

button,
select,
input {
  padding: 6px;
  font: inherit;
  color: var(--ink);
  background: var(--ivory);
  border: none;
  border-radius: var(--small);
}

input {
  flex: 1;
  min-width: 0;
}

select,
button {
  font-size: 0.91em;
  white-space: nowrap;
  cursor: pointer;
}

.quantity button {
  padding: 3px 0;
  color: var(--mint);
  background: transparent;
}

form button {
  padding-inline: 9px;
  font-weight: 600;
  background: var(--gold);
}

p,
strong {
  display: block;
  margin: 6px 0 0;
  font-size: 0.92em;
  overflow-wrap: anywhere;
}

strong {
  color: var(--gold);
}
</style>
