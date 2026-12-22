<script setup lang="ts">
import type { Action, Cell } from './model';

import { amps, end, label, pairs, ready, tasks } from './model';
defineProps<{ hasStart: boolean; playing: boolean; state: Cell }>();
const emit = defineEmits<{
  act: [Action];
  play: [];
  remember: [];
  reset: [];
  task: [number];
}>();
function value(e: Event) {
  return Number((e.target as HTMLSelectElement).value);
}
</script>
<template>
  <div class="cell-controls">
    <div class="row">
      <select
        aria-label="金属任务"
        :value="state.task"
        @change="emit('task', value($event))"
      >
        <option v-for="([name], i) in tasks" :key="i" :value="i">
          {{ name }}
        </option>
      </select>
      <button
        class="play"
        :disabled="end(state)"
        :aria-pressed="playing"
        @click="emit('play')"
      >
        {{ playing ? '暂停' : '连续观察' }}
      </button>
      <button
        :disabled="playing || end(state)"
        @click="emit('act', { kind: 'step' })"
      >
        {{ state.task < 2 ? '下一轮' : '+30 s' }}
      </button>
      <button
        :disabled="playing || end(state)"
        @click="emit('act', { kind: 'five' })"
      >
        {{ state.task < 2 ? '+5 轮' : '+150 s' }}
      </button>
      <button
        :disabled="playing || !ready(state)"
        @click="emit('act', { kind: 'back' })"
      >
        退一步
      </button>
      <button :disabled="playing" @click="emit('remember')">
        {{ hasStart ? '取消起点' : '设为全班起点' }}
      </button>
      <button @click="emit('reset')">复位</button>
    </div>
    <div class="row">
      <template v-if="state.task < 2">
        <select
          aria-label="换样组合"
          :value="state.pair"
          @change="emit('act', { kind: 'pair', value: value($event) })"
        >
          <option v-for="(_, i) in pairs" :key="i" :value="i">
            {{ label(i) }}
          </option>
        </select>
        <button @click="emit('act', { kind: 'left' })">
          {{ state.now.left ? '取出金属片' : '浸入金属片' }}
        </button>
        <button @click="emit('act', { kind: 'mask' })">
          {{ state.now.mask ? '移除隔离膜' : '覆盖隔离膜' }}
        </button>
      </template>
      <template v-else>
        <button @click="emit('act', { kind: 'closed' })">
          {{ state.now.closed ? '断开开关' : '闭合开关' }}
        </button>
        <button
          v-if="state.task === 2"
          @click="emit('act', { kind: 'bridge' })"
        >
          {{ state.now.bridge ? '拔出盐桥' : '插入盐桥' }}
        </button>
        <select
          v-else
          aria-label="恒流设定"
          :value="state.now.amp"
          @change="emit('act', { kind: 'amp', value: value($event) })"
        >
          <option v-for="a in amps" :key="a" :value="a">{{ a }} A</option>
        </select>
        <button @click="emit('act', { kind: 'reverse' })">
          {{ state.task === 2 ? '调换表笔' : '调换电源' }}
        </button>
        <button @click="emit('act', { kind: 'left' })">
          {{ state.now.left ? '提起' : '浸入' }}左片
        </button>
        <button @click="emit('act', { kind: 'right' })">
          {{ state.now.right ? '提起' : '浸入' }}右片
        </button>
      </template>
      <button :disabled="!ready(state)" @click="emit('act', { kind: 'clear' })">
        换新样品
      </button>
    </div>
  </div>
</template>
<style scoped>
.cell-controls {
  display: grid;
  gap: 8px;
  padding: 12px 16px;
  font-size: 16px;
}

.row,
.slider {
  display: flex;
  gap: 6px;
  align-items: center;
  white-space: nowrap;
}

.row {
  justify-content: space-between;
}

.slider {
  flex: 1;
  min-width: 0;
  font-weight: bold;
}

input {
  flex: 1;
  width: 0;
  min-width: 38px;
  accent-color: var(--accent);
  cursor: pointer;
}

output {
  min-width: 2.8em;
  font-variant-numeric: tabular-nums;
  color: var(--accent);
}

button,
select {
  padding: 7px 10px;
  font: inherit;
  font-weight: bold;
  color: var(--ink);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button:hover:enabled,
select:hover {
  border-color: var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.42;
}

.play,
button[aria-pressed='true'] {
  color: var(--ivory);
  background: var(--accent);
}

.play[aria-pressed='true'] {
  color: var(--ink);
  background: var(--gold);
}

@media (max-height: 790px), (max-width: 1400px) {
  .cell-controls {
    padding: 8px 10px;
    font-size: 15px;
  }

  button,
  select {
    padding: 6px 8px;
  }
}

@media (max-width: 1180px) {
  .cell-controls {
    padding-inline: 6px;
    font-size: 13px;
  }

  .row,
  .slider {
    gap: 3px;
  }

  button,
  select {
    padding: 6px 4px;
  }
}
</style>
