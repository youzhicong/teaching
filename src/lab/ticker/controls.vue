<script setup lang="ts">
import type { Action, Tape } from './model';

import { computed } from 'vue';

import { end, offsets, tasks, valid } from './model';
const props = defineProps<{
  hasStart: boolean;
  playing: boolean;
  state: Tape;
}>();
const emit = defineEmits<{
  act: [Action];
  play: [];
  remember: [];
  reset: [];
  task: [number];
}>();
const playName = computed(() => {
  if (props.playing) {
    return '暂停';
  }
  if (props.state.tick === end) {
    return '重放';
  }
  return props.state.tick ? '继续' : '发车';
});
function change(kind: 'delay' | 'drag' | 'load' | 'pull' | 'seek', e: Event) {
  const v = (e.target as HTMLInputElement).value;
  if (v === 'manual') {
    emit('act', { kind: 'manual' });
    return;
  }
  emit('act', { kind, value: Number(v) });
}
</script>
<template>
  <div class="tape-controls">
    <div class="row">
      <select
        aria-label="纸带任务"
        :value="state.task"
        @change="
          emit('task', Number(($event.target as HTMLSelectElement).value))
        "
      >
        <option v-for="([name], i) in tasks" :key="name" :value="i">
          {{ name }}
        </option>
      </select>
      <button class="play" :aria-pressed="playing" @click="emit('play')">
        {{ playName }}
      </button>
      <button
        :disabled="playing || state.tick === end"
        @click="emit('act', { kind: 'step' })"
      >
        下一拍
      </button>
      <label class="slider"
        >回放<input
          aria-label="回放时刻"
          type="range"
          min="0"
          :max="end"
          :value="state.tick"
          @input="change('seek', $event)"
      /></label>
      <button
        :disabled="state.tick === end"
        @click="emit('act', { kind: 'seek', value: end })"
      >
        打完纸带
      </button>
      <button :disabled="playing" @click="emit('remember')">
        {{ hasStart ? '取消起点' : '设为全班起点' }}
      </button>
      <button @click="emit('reset')">复位</button>
    </div>
    <div class="row">
      <label class="slider"
        >拉力<input
          aria-label="小车拉力"
          type="range"
          min="0"
          max="4"
          :value="state.pull"
          @input="change('pull', $event)"
        /><output>{{ state.pull }} N</output></label
      >
      <select
        aria-label="附加质量"
        :value="state.load"
        @change="change('load', $event)"
      >
        <option v-for="n in [0, 1, 2, 3]" :key="n" :value="n">
          {{ n ? `加 ${n} kg` : '空车' }}
        </option>
      </select>
      <select
        aria-label="轨道阻力"
        :value="state.drag"
        @change="change('drag', $event)"
      >
        <option :value="0">无阻力</option>
        <option :value="1">阻力 1 N</option>
      </select>
      <button :aria-pressed="state.gap" @click="emit('act', { kind: 'gap' })">
        {{ state.gap ? '取消漏印' : '模拟漏印' }}
      </button>
      <button v-if="state.task" @click="emit('act', { kind: 'standard' })">
        等时取点
      </button>
      <template v-else>
        <select
          aria-label="停表时机"
          :value="state.manual ? 'manual' : state.delay"
          @change="change('delay', $event)"
        >
          <option value="manual">手动停表</option>
          <option
            v-for="(n, i) in offsets"
            :key="n"
            :value="n"
            :disabled="
              !valid({ ...state, manual: false, delay: n, answer: undefined })
            "
          >
            {{ ['提前 2 拍', '准时停表', '晚 2 拍', '晚 5 拍'][i] }}
          </option>
        </select>
        <button
          v-if="state.manual && state.delay === null"
          class="play"
          :disabled="state.tick <= state.A"
          @click="emit('act', { kind: 'stopwatch' })"
        >
          停表
        </button>
        <button
          v-else-if="state.manual"
          @click="emit('act', { kind: 'manual' })"
        >
          重新计时
        </button>
        <button v-else @click="emit('act', { kind: 'standard' })">
          还原取点
        </button>
      </template>
    </div>
  </div>
</template>
<style scoped>
.tape-controls {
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
  .tape-controls {
    padding: 8px 10px;
    font-size: 15px;
  }

  button,
  select {
    padding: 6px 8px;
  }
}

@media (max-width: 1180px) {
  .tape-controls {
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
