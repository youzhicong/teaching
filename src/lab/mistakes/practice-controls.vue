<script setup lang="ts">
import type { Attempt, Settings } from './case';
import type { Task } from './tasks';

import { computed } from 'vue';

import NumberControl from '../workshop/number-control.vue';
const props = defineProps<{
  attempt: Attempt;
  index: number;
  running: boolean;
  task: Task;
  tasks: Task[];
}>();
const emit = defineEmits<{
  edit: [v: Settings];
  reset: [];
  select: [index: number];
  verify: [];
}>();
const values = computed(() => props.attempt.values);
function set(i: number, v: number) {
  if (values.value[i] === v) {
    return;
  }
  const next: Settings = [...values.value];
  next[i] = v;
  if (props.task.kind === 'meter' && i !== 2) {
    next[2] = 0;
  }
  emit('edit', next);
}
function add(delta: number) {
  set(0, Number((values.value[0] + delta).toFixed(2)));
}
function restart(bubble: number) {
  emit('edit', [19.5, bubble, 0]);
}
</script>
<template>
  <div class="practice-controls">
    <div class="task-row">
      <label for="task-index">排错任务</label>
      <select
        id="task-index"
        :value="index"
        @change="
          emit('select', Number(($event.target as HTMLSelectElement).value))
        "
      >
        <option v-for="(item, i) in tasks" :key="i" :value="i">
          {{ i + 1 }} · {{ item.name }}
        </option>
      </select>
      <span aria-live="polite"
        >{{ attempt.checked ? '已核对' : '待核对' }} ·
        {{ attempt.checks }} 次</span
      >
      <button @click="emit('reset')">恢复初始</button>
      <button
        class="verify"
        :disabled="attempt.checked || running"
        @click="emit('verify')"
      >
        <template v-if="running">过滤中…</template>
        <template v-else-if="task.kind === 'filter'">换杯过滤</template>
        <template v-else>核对操作</template>
      </button>
    </div>
    <div v-if="task.kind === 'titration'" class="task-row dose-row">
      <b>读数差 {{ values[0].toFixed(2) }} mL</b>
      <button
        v-for="delta in [0.05, 0.25]"
        :key="delta"
        :disabled="values[0] + delta > 21.00001"
        @click="add(delta)"
      >
        ＋{{ delta }} mL
      </button>
      <button @click="restart(values[1])">新样复测</button>
      <button @click="restart(0)">排气后复测</button>
    </div>
    <div
      v-else
      class="task-row fields"
      :class="{ dense: task.fields.length > 2 }"
    >
      <div
        v-for="({ axis, choices }, i) in task.fields"
        :key="axis[0]"
        class="field"
        :class="{ expand: !choices }"
      >
        <b>{{ axis[0] }}</b>
        <template v-if="choices">
          <button
            v-for="(text, j) in choices"
            :key="text"
            :aria-label="`${axis[0]} · ${text}`"
            :aria-pressed="j === values[i]"
            @click="set(i, j)"
          >
            {{ text }}
          </button>
        </template>
        <template v-else>
          <input
            type="range"
            :aria-label="`${axis[0]}调节`"
            :min="axis[2]"
            :max="axis[3]"
            :step="axis[5] ?? 1"
            :value="values[i]"
            @input="set(i, ($event.target as HTMLInputElement).valueAsNumber)"
          />
          <NumberControl
            :label="axis[0]"
            :min="axis[2]"
            :max="axis[3]"
            :unit="axis[1]"
            :step="axis[5]"
            :value="values[i] ?? 0"
            @change="set(i, $event)"
          />
        </template>
      </div>
      <span v-if="task.kind === 'bench'" class="tip">切换条件，观察右图</span>
    </div>
  </div>
</template>
<style scoped>
.practice-controls {
  display: grid;
  gap: 8px;
  padding: clamp(8px, 1.35vh, 17px) 16px;
}

.task-row,
.field {
  display: flex;
  gap: 10px;
  align-items: center;
  white-space: nowrap;
}

label,
b {
  font-weight: 700;
}

select,
button {
  padding: 7px 12px;
  font: inherit;
  font-weight: 600;
  color: var(--ink);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

select,
.expand,
input {
  flex: 1;
  min-width: 0;
  accent-color: var(--accent);
}

span {
  font-size: 0.92em;
  color: var(--accent);
}

button:hover,
button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

button.verify {
  min-width: 7em;
  color: var(--ivory);
  background: var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.55;
}

.fields {
  gap: 22px;
  justify-content: space-between;
}

.dense .field {
  gap: 5px;
}

.dense button {
  padding-inline: 9px;
}

.dose-row b {
  margin-right: auto;
}

@media (max-height: 775px), (max-width: 1280px) {
  .practice-controls {
    gap: 5px;
    padding: 8px 12px;
  }

  button,
  select {
    padding: 5px 9px;
  }

  .fields {
    gap: 12px;
  }

  .dense button {
    padding-inline: 6px;
  }
}

@media (max-width: 1120px) {
  .task-row {
    gap: 5px;
    font-size: 14px;
  }

  .dense button {
    padding-inline: 4px;
  }

  .tip {
    display: none;
  }
}
</style>
