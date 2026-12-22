<script setup lang="ts">
import type { Operation, Spring } from './model';

import { computed } from 'vue';

import { canAdd, masses, names, read, springs, tasks } from './model';
const props = defineProps<{
  hasStart: boolean;
  moving: boolean;
  state: Spring;
}>();
const emit = defineEmits<{
  act: [Operation];
  hint: [string];
  remember: [];
  reset: [];
  settle: [];
  task: [number];
}>();
const t = computed(() => read(props.state));
function adjust(a: Operation) {
  if (props.state.weights.length) {
    emit('hint', '请先卸下钩码，在空载状态下调零。');
    return;
  }
  emit('act', a);
}
</script>
<template>
  <div class="spring-controls">
    <div class="row">
      <select
        aria-label="弹簧任务"
        :value="state.task"
        @change="
          emit('task', Number(($event.target as HTMLSelectElement).value))
        "
      >
        <option v-for="([name], i) in tasks" :key="name" :value="i">
          {{ name }}
        </option>
      </select>
      <select
        aria-label="选择弹簧或量程"
        :value="state.k"
        :disabled="!!state.weights.length"
        title="卸下全部钩码后可换用器材，换用将重新描点"
        @change="
          emit('act', {
            kind: 'change',
            k: Number(($event.target as HTMLSelectElement).value),
          })
        "
      >
        <template v-if="t.hooke">
          <option v-for="(k, i) in springs" :key="k" :value="k">
            {{ names[i] }}
          </option>
        </template>
        <template v-else>
          <option :value="50">0 ~ 5 N</option>
          <option :value="100">0 ~ 10 N</option>
        </template>
      </select>
      <div v-if="!t.hooke" class="cluster">
        <button
          aria-label="零点减一格"
          :disabled="state.bias <= -t.limit"
          @click="adjust({ kind: 'trim', step: -1 })"
        >
          −格
        </button>
        <button title="调零后重新描点" @click="adjust({ kind: 'zero' })">
          空载调零
        </button>
        <button
          aria-label="零点加一格"
          :disabled="state.bias >= t.limit"
          @click="adjust({ kind: 'trim', step: 1 })"
        >
          +格
        </button>
      </div>
      <span v-else>量总长，算伸长</span>
      <button @click="emit('remember')">
        {{ hasStart ? '取消起点' : '设为全班起点' }}
      </button>
      <button @click="emit('reset')">复位</button>
    </div>
    <div class="row">
      <div class="cluster">
        <button
          v-for="n in masses"
          :key="n"
          class="weight"
          :aria-label="`挂 ${n} g`"
          :disabled="!canAdd(state, n)"
          @click="emit('act', { kind: 'add', mass: n })"
        >
          +{{ n }} g
        </button>
      </div>
      <button
        :disabled="!state.weights.length"
        @click="emit('act', { kind: 'remove' })"
      >
        取下一个
      </button>
      <button
        :disabled="!state.weights.length"
        @click="emit('act', { kind: 'empty' })"
      >
        全部卸下
      </button>
      <button :disabled="!moving" @click="emit('settle')">跳至稳定</button>
    </div>
  </div>
</template>
<style scoped>
.spring-controls {
  display: grid;
  gap: 8px;
  padding: 12px 16px;
  font-size: 16px;
}

.row,
.cluster {
  display: flex;
  gap: 6px;
  align-items: center;
  white-space: nowrap;
}

.row {
  justify-content: space-between;
}

button,
select {
  padding: 7px 10px;
  font: inherit;
  font-weight: 600;
  color: var(--ink);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button:enabled:hover,
select:hover {
  border-color: var(--accent);
}

button:disabled,
select:disabled {
  cursor: default;
  opacity: 0.48;
}

.weight {
  color: var(--ivory);
  background: var(--accent);
}

span {
  color: var(--muted);
}

@media (max-width: 1400px), (max-height: 790px) {
  .spring-controls {
    padding: 8px 10px;
    font-size: 15px;
  }

  button,
  select {
    padding: 6px 7px;
  }
}

@media (max-width: 1130px) {
  .spring-controls {
    padding-inline: 6px;
    font-size: 13px;
  }

  .row,
  .cluster {
    gap: 3px;
  }

  button,
  select {
    padding: 6px 4px;
  }
}
</style>
