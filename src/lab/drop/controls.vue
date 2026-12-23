<script setup lang="ts">
import type { Action, Drop } from './model';

import { computed } from 'vue';

import { fixed } from '../flask/model';
import {
  brakes,
  clock,
  end,
  fields,
  gateDistance,
  gates,
  lags,
  masses,
  modes,
  pushes,
  speeds,
  stamp,
  tasks,
} from './model';
const props = defineProps<{
  hasStart: boolean;
  playing: boolean;
  state: Drop;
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
  if (props.state.tick === end(props.state)) {
    return '重放';
  }
  return props.state.tick ? '继续' : '释放';
});
const parameters = [
  [
    ['g', '重力加速度', '重力加速度', fields, ' m/s²'],
    ['push', '乙向下初速', '乙向下初速', pushes, ' m/s'],
  ],
  [['gate', '光电门距起点', '光电门距离', gates, ' m']],
  [
    ['speed', '乙水平初速', '乙水平初速', speeds, ' m/s'],
    ['lag', '乙推迟', '乙发射延迟', lags, ' s'],
  ],
  [
    ['mass', '乙质量', '乙球质量', masses, ' kg'],
    ['brake', '制动力占重力', '制动力占比', brakes, '%'],
  ],
] as const;
function choice(key: string, n: number) {
  if (key === 'gate') {
    return fixed(gateDistance(n), 3);
  }
  if (key === 'lag') {
    return fixed(n / 20);
  }
  return n;
}
function value(e: Event) {
  return Number((e.target as HTMLInputElement).value);
}
function seek(n: number) {
  emit('act', { kind: 'tick', value: n });
}
</script>
<template>
  <div class="drop-controls">
    <div class="row">
      <select
        aria-label="落体任务"
        :value="state.task"
        @change="emit('task', value($event))"
      >
        <option v-for="([name], i) in tasks" :key="i" :value="i">
          {{ name }}
        </option>
      </select>
      <button class="play" :aria-pressed="playing" @click="emit('play')">
        {{ playName }}
      </button>
      <button @click="seek(0)">起点</button>
      <label class="slider"
        ><input
          aria-label="落体时刻"
          type="range"
          min="0"
          :max="end(state)"
          :value="state.tick"
          @input="seek(value($event))"
        /><output>{{ stamp(state) }}</output></label
      >
      <button
        @click="seek(state.tick + 1)"
        :disabled="state.tick >= end(state)"
      >
        下一帧
      </button>
      <button v-if="state.task === 1" @click="seek(state.gate)">到门</button>
      <button v-else @click="seek(10)">0.50 s</button>
      <button @click="seek(end(state))">至终点</button>
      <button :disabled="playing" @click="emit('remember')">
        {{ hasStart ? '取消起点' : '设为全班起点' }}
      </button>
      <button @click="emit('reset')">复位</button>
    </div>
    <div class="row">
      <label
        v-for="[key, name, title, choices, unit] in parameters[
          Math.min(3, state.task)
        ]"
        :key="key"
        >{{ name
        }}<select
          :aria-label="title"
          :value="state[key]"
          @change="emit('act', { kind: key, value: value($event) })"
        >
          <option v-for="v in choices" :key="v" :value="v">
            {{ choice(key, v) }}{{ unit }}
          </option>
        </select></label
      >
      <template v-if="state.task === 1">
        <select
          aria-label="计时方式"
          :value="state.mode"
          @change="emit('act', { kind: 'mode', value: value($event) })"
        >
          <option v-for="(name, i) in modes" :key="name" :value="i">
            {{ name }}
          </option>
        </select>
        <button
          v-if="state.mode === 3"
          class="stop"
          :disabled="!state.tick || clock(state).stopped"
          @click="emit('act', { kind: 'stop' })"
        >
          按下停表
        </button>
      </template>
      <label v-if="state.task === 2" class="slider"
        >预测<input
          aria-label="预测落点"
          type="range"
          min="0"
          max="80"
          :value="state.aim"
          :disabled="!!state.seen"
          @input="emit('act', { kind: 'aim', value: value($event) })"
        /><output>{{ fixed(state.aim / 10, 1) }} m</output></label
      >
      <button @click="emit('act', { kind: 'repeat' })">重新释放</button>
      <button @click="emit('act', { kind: 'repair' })">校正重做</button>
    </div>
  </div>
</template>
<style scoped>
.stop {
  background: var(--gold);
}

.drop-controls {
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
  min-width: 3.5em;
  font-variant-numeric: tabular-nums;
  color: var(--accent);
}

button,
select {
  padding: 7px 6px;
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
  .drop-controls {
    padding: 8px 10px;
    font-size: 15px;
  }

  button,
  select {
    padding: 6px 4px;
  }
}

@media (max-width: 1180px) {
  .drop-controls {
    padding-inline: 6px;
    font-size: 13px;
  }

  .row,
  .slider {
    gap: 3px;
  }

  button,
  select {
    padding: 6px 2px;
  }
}

.row label {
  font-weight: bold;
}

.slider output {
  margin-inline: 2px;
}

.row select {
  padding-inline: 3px;
}

@media (max-width: 1180px) {
  .row select {
    padding-inline: 0;
  }

  .row button {
    padding-inline: 2px;
  }
}
</style>
