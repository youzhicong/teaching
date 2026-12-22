<script setup lang="ts">
import type { Burette, Operation, Task } from './model';

import { computed } from 'vue';

import NumberControl from '../workshop/number-control.vue';
import { dropSize, limit, read, tasks } from './model';
const props = defineProps<{
  choices: Task[];
  hasStart: boolean;
  running: boolean;
  state: Burette;
}>();
const emit = defineEmits<{
  act: [Operation];
  open: [];
  pause: [];
  remember: [];
  reset: [];
  task: [number];
}>();
const t = computed(() => read(props.state));
const steps = [100, 25, dropSize, 1];
function toggle() {
  if (props.running) {
    emit('pause');
  } else {
    emit('open');
  }
}
</script>
<template>
  <div class="burette-controls">
    <div class="row">
      <select
        aria-label="滴定任务"
        :value="state.task"
        @change="
          emit('task', Number(($event.target as HTMLSelectElement).value))
        "
      >
        <option v-for="i in choices" :key="i" :value="i">
          {{ tasks[i][0] }}
        </option>
      </select>
      <div class="setting">
        酸样<NumberControl
          label="酸样体积"
          :value="state.acid / 100"
          :min="10"
          :max="30"
          :step="0.5"
          :disabled="!!state.passed"
          unit="mL"
          @change="emit('act', { kind: 'acid', ml: $event })"
        />
      </div>
      <div class="setting">
        初读<NumberControl
          label="滴定管初读"
          :value="state.initial / 100"
          :min="0"
          :max="5"
          :step="0.01"
          :disabled="!!state.passed"
          unit="mL"
          @change="emit('act', { kind: 'initial', ml: $event })"
        />
      </div>
      <button @click="emit('remember')">
        {{ hasStart ? '取消起点' : '设为全班起点' }}
      </button>
      <button @click="emit('reset')">复位</button>
    </div>
    <div class="row">
      <button class="flow" :disabled="t.end >= limit" @click="toggle">
        {{ running ? '关旋塞' : '连续滴加' }}
      </button>
      <button
        :disabled="state.passed >= state.acid - 50"
        title="快进至读数差比酸样体积少 0.50 mL"
        @click="emit('act', { kind: 'near' })"
      >
        近等量点
      </button>
      <div class="steps">
        <button
          v-for="n in steps"
          :key="n"
          :disabled="t.end + n > limit"
          :aria-label="`加 ${(n / 100).toFixed(2)} mL`"
          @click="emit('act', { kind: 'dose', amount: n })"
        >
          +{{ (n / 100).toFixed(2) }}
        </button>
        <span>mL</span>
      </div>
      <button :aria-pressed="state.auto" @click="emit('act', { kind: 'auto' })">
        边滴边摇
      </button>
      <button :disabled="!t.pending" @click="emit('act', { kind: 'shake' })">
        振荡混匀
      </button>
      <button @click="emit('act', { kind: 'retry' })">换新样</button>
    </div>
  </div>
</template>
<style scoped>
.burette-controls {
  display: grid;
  gap: 8px;
  padding: 12px 16px;
  font-size: 16px;
}

.row,
.setting,
.steps {
  display: flex;
  gap: 7px;
  align-items: center;
  white-space: nowrap;
}

.row {
  justify-content: space-between;
}

.steps {
  gap: 4px;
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

button:disabled {
  cursor: default;
  opacity: 0.48;
}

.flow,
button[aria-pressed='true'] {
  color: var(--ivory);
  background: var(--accent);
}

span {
  color: var(--muted);
}

@media (max-width: 1370px), (max-height: 790px) {
  .burette-controls {
    padding: 8px 10px;
    font-size: 15px;
  }

  button,
  select {
    padding: 6px 8px;
  }
}

@media (max-width: 1160px) {
  .row,
  .setting,
  .steps {
    gap: 3px;
  }

  .burette-controls {
    padding-inline: 7px;
    font-size: 13px;
  }

  button,
  select {
    padding: 6px 4px;
  }
}
</style>
