<script setup lang="ts">
import type { Action, Place, Weighing } from './model';

import { ref } from 'vue';

import NumberControl from '../workshop/number-control.vue';
import {
  operate,
  positions,
  specimen,
  tasks,
  weightName,
  weights,
} from './model';
const props = defineProps<{
  choices: number[];
  hasStart: boolean;
  state: Weighing;
}>();
const emit = defineEmits<{
  act: [Action];
  remember: [];
  reset: [];
  task: [number];
}>();
const destination = ref<Place>(props.state.sample === 2 ? 1 : 2);
function blocked(action: Action) {
  return operate(props.state, action) === props.state;
}
function place(e: Event) {
  const to = Number((e.target as HTMLSelectElement).value) as Place;
  if (to) {
    destination.value = to === 1 ? 2 : 1;
  }
  emit('act', { kind: 'move', index: -1, to });
}
</script>
<template>
  <div v-if="state.blind" class="balance-controls">
    <div class="row">
      <b>放大读数 · {{ tasks[state.task]?.[0] }}</b>
      <button @click="emit('remember')">
        {{ hasStart ? '取消起点' : '设为全班起点' }}
      </button>
      <button @click="emit('reset')">复位</button>
    </div>
    <div class="row">
      称量状态已固定。在右侧输入游码示数和质量，点「核对」。
    </div>
  </div>
  <div v-else class="balance-controls">
    <div class="row">
      <select
        aria-label="天平任务"
        :value="state.task"
        @change="
          emit('task', Number(($event.target as HTMLSelectElement).value))
        "
      >
        <option v-for="i in choices" :value="i" :key="i">
          {{ tasks[i]?.[0] }}
        </option>
      </select>
      <select aria-label="样品位置" :value="state.sample" @change="place">
        <option value="0">样品在架上</option>
        <option value="1">样品放左盘</option>
        <option value="2">样品放右盘</option>
      </select>
      <div class="nut">
        <button
          aria-label="螺母左调"
          :disabled="state.trim <= -10"
          @click="emit('act', { kind: 'nut', direction: -1 })"
        >
          ←
        </button>
        <b>螺母</b>
        <button
          aria-label="螺母右调"
          :disabled="state.trim >= 10"
          @click="emit('act', { kind: 'nut', direction: 1 })"
        >
          →
        </button>
      </div>
      <button
        :disabled="blocked({ kind: 'zero' })"
        @click="emit('act', { kind: 'zero' })"
      >
        空盘调平
      </button>
      <button @click="emit('remember')">
        {{ hasStart ? '取消起点' : '设为全班起点' }}
      </button>
      <button @click="emit('reset')">复位</button>
    </div>
    <div class="row">
      <select aria-label="砝码放入" v-model.number="destination">
        <option :value="1">砝码放左盘</option>
        <option :value="2">砝码放右盘</option>
      </select>
      <button
        v-for="(_, i) in weights"
        :key="i"
        :aria-label="`${weightName(i)} 砝码`"
        :aria-pressed="!!state.pans[i]"
        :title="state.pans[i] ? '点击收回' : `放入${positions[destination]}`"
        @click="
          emit('act', {
            kind: 'move',
            index: i,
            to: state.pans[i] ? 0 : destination,
          })
        "
      >
        {{ state.pans[i] === 1 ? '左' : '' }}{{ state.pans[i] === 2 ? '右' : ''
        }}{{ weightName(i).replace(' g', '') }}
      </button>
      <button
        :disabled="blocked({ kind: 'empty' })"
        @click="emit('act', { kind: 'empty' })"
      >
        清空两盘
      </button>
      <button
        v-if="state.task === 0"
        title="清空两盘后切换未知样品"
        :disabled="blocked({ kind: 'swap' })"
        aria-label="更换样品"
        @click="emit('act', { kind: 'swap' })"
      >
        换{{ specimen(state) }}
      </button>
      <b>游码</b>
      <NumberControl
        label="游码位置"
        :min="0"
        :max="5"
        :step="0.2"
        :value="state.rider / 5"
        unit="g"
        @change="emit('act', { kind: 'rider', ticks: Math.round($event * 5) })"
      />
    </div>
  </div>
</template>
<style scoped>
.balance-controls {
  display: grid;
  gap: 8px;
  padding: 12px 16px;
  font-size: 16px;
}

.row,
.nut {
  display: flex;
  gap: 6px;
  align-items: center;
  justify-content: space-between;
  white-space: nowrap;
}

button,
select {
  padding: 7px 11px;
  font: inherit;
  font-weight: 600;
  color: var(--ink);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button[aria-pressed='true'] {
  color: var(--ivory);
  background: var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.5;
}

button:enabled:hover,
select:hover {
  border-color: var(--accent);
}

@media (max-width: 1380px), (max-height: 790px) {
  .balance-controls {
    padding: 8px 10px;
    font-size: 15px;
  }

  button,
  select {
    padding: 6px;
  }
}

@media (max-width: 1160px) {
  .balance-controls {
    padding-inline: 7px;
    font-size: 13px;
  }

  .row,
  .nut {
    gap: 3px;
  }

  button,
  select {
    padding: 5px 4px;
  }
}
</style>
