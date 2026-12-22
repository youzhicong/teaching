<script setup lang="ts">
import type { Action, Eye, Flask } from './model';

import { computed, ref } from 'vue';

import { limit, operate, sight, tasks } from './model';
const props = defineProps<{ flask: Flask; hasStart: boolean }>();
const emit = defineEmits<{
  act: [Action];
  remember: [];
  reset: [];
  task: [number];
}>();
const eyes: Eye[] = [1, 0, -1];
const dose = ref(2);
const doseAction = computed<Action>(() => ({ kind: 'add', ml: dose.value }));
function blocked(action: Action) {
  return props.flask === operate(props.flask, action);
}
</script>
<template>
  <div class="flask-controls">
    <div class="controls-row">
      <select
        aria-label="容量瓶任务"
        :value="flask.task"
        @change="
          emit('task', Number(($event.target as HTMLSelectElement).value))
        "
      >
        <template v-for="([label], i) in tasks" :key="i">
          <option v-if="!flask.basic || i >= 2" :value="i">{{ label }}</option>
        </template>
      </select>
      <div class="angles" role="group" aria-label="调节视线">
        <button
          v-for="eye in eyes"
          :key="eye"
          :aria-pressed="flask.eye === eye"
          @click="emit('act', { kind: 'eye', eye })"
        >
          {{ sight(eye) }}
        </button>
      </div>
      <template v-if="!flask.basic">
        <button
          :disabled="blocked({ kind: 'transfer' })"
          @click="emit('act', { kind: 'transfer' })"
        >
          转入样液
        </button>
        <button
          title="用共 15 mL 水洗涤，合并洗液"
          :disabled="blocked({ kind: 'wash' })"
          @click="emit('act', { kind: 'wash' })"
        >
          洗涤转入
        </button>
      </template>
      <button @click="emit('remember')">
        {{ hasStart ? '取消起点' : '设为全班起点' }}
      </button>
      <button @click="emit('reset')">复位</button>
    </div>
    <div class="controls-row">
      <button
        v-if="!flask.basic"
        title="粗加水至 249 mL"
        :disabled="blocked({ kind: 'fill' })"
        @click="emit('act', { kind: 'fill' })"
      >
        加至 249 mL
      </button>
      <form @submit.prevent="emit('act', doseAction)">
        <input
          aria-label="加水体积"
          type="number"
          v-model.number="dose"
          min="0.05"
          step="0.05"
          required
          :max="Number((limit - flask.volume).toFixed(2))"
          title="每次按 0.05 mL 的整数倍加水，模拟上限 253 mL"
        />
        mL
        <button type="submit" :disabled="blocked(doseAction)">加水</button>
      </form>
      <button
        :disabled="blocked({ kind: 'drop' })"
        @click="emit('act', { kind: 'drop' })"
      >
        滴一滴
      </button>
      <button
        class="fill"
        title="接近刻线后，按当前视线加水至凹液面看似与刻线相切"
        :disabled="blocked({ kind: 'align' })"
        @click="emit('act', { kind: 'align' })"
      >
        按视线定容
      </button>
      <button
        :disabled="blocked({ kind: 'mix' })"
        @click="emit('act', { kind: 'mix' })"
      >
        摇匀
      </button>
      <button
        title="超过刻线且已摇匀后，可模拟从瓶内取走均匀溶液"
        :disabled="blocked({ kind: 'remove' })"
        @click="emit('act', { kind: 'remove' })"
      >
        吸回刻线
      </button>
    </div>
  </div>
</template>
<style scoped>
.flask-controls {
  display: grid;
  gap: 8px;
  padding: 11px 14px;
  font-size: 16px;
}

.controls-row,
.angles,
form {
  display: flex;
  gap: 6px;
  align-items: center;
  font-weight: 600;
  white-space: nowrap;
}

.controls-row {
  justify-content: space-between;
}

.angles {
  gap: 0;
}

button,
select,
input {
  padding: 7px 9px;
  font: inherit;
  color: var(--ink);
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button,
select {
  cursor: pointer;
}

select {
  color: var(--accent);
}

input {
  box-sizing: border-box;
  width: 76px;
  background: var(--paper);
}

input:invalid {
  border-color: rgb(180 66 33);
}

.angles button {
  border-radius: 0;
}

.angles button:first-child {
  border-radius: var(--small) 0 0 var(--small);
}

.angles button:last-child {
  border-radius: 0 var(--small) var(--small) 0;
}

button:enabled:hover,
select:hover {
  box-shadow: 0 0 0 1px var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.46;
}

button[aria-pressed='true'],
.fill {
  color: var(--ivory);
  background: var(--accent);
}

@media (max-width: 1360px), (max-height: 790px) {
  .flask-controls {
    gap: 6px;
    padding: 8px 10px;
    font-size: 15px;
  }

  button,
  select,
  input {
    padding: 5px 7px;
  }

  .controls-row,
  form {
    gap: 4px;
  }
}

@media (max-width: 1160px) {
  .flask-controls {
    padding-inline: 8px;
    font-size: 14px;
  }

  button,
  select,
  input {
    padding: 5px 4px;
  }

  input {
    width: 62px;
  }
}
</style>
