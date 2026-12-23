<script setup lang="ts">
import type { Action, Impact } from './model';

import { computed } from 'vue';

import {
  end,
  launches,
  masses,
  pads,
  peak,
  release,
  returns,
  seconds,
  tasks,
  touch,
} from './model';
const props = defineProps<{
  hasStart: boolean;
  playing: boolean;
  state: Impact;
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
const parameters = [
  ['a', '甲', '甲车质量', masses, 'kg'],
  ['b', '乙', '乙车质量', masses, 'kg'],
  ['u', '甲速', '甲车初速度', launches, ''],
  ['v', '乙速', '乙车初速度', returns, ''],
] as const;
function value(e: Event) {
  return Number((e.target as HTMLInputElement).value);
}
function seek(n: number) {
  emit('act', { kind: 'tick', value: n });
}
</script>
<template>
  <div class="impact-controls">
    <div class="row">
      <select
        aria-label="碰撞任务"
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
          aria-label="碰撞时刻"
          type="range"
          min="0"
          :max="end"
          :value="state.tick"
          @input="seek(value($event))"
        /><output>{{ seconds(state.tick).toFixed(2) }} s</output></label
      >
      <button @click="seek(touch)">碰前</button>
      <button @click="seek(peak)">力峰</button>
      <button @click="seek(release)">碰后</button>
      <button @click="seek(end)">末帧</button>
      <button :disabled="playing" @click="emit('remember')">
        {{ hasStart ? '取消起点' : '设为全班起点' }}
      </button>
      <button @click="emit('reset')">复位</button>
    </div>
    <div class="row">
      <label v-for="[key, name, title, choices, unit] in parameters" :key="key"
        >{{ name
        }}<select
          :aria-label="title"
          :value="state[key]"
          @change="emit('act', { kind: key, value: value($event) })"
        >
          <option v-for="v in choices" :key="v" :value="v">
            {{ v }}{{ unit }}
          </option>
        </select></label
      >
      <select
        aria-label="缓冲装置"
        :value="state.pad"
        @change="emit('act', { kind: 'pad', value: value($event) })"
      >
        <option v-for="(name, i) in pads" :key="i" :value="i">
          {{ name }}
        </option>
      </select>
      <template v-if="state.task < 2">
        <button @click="emit('act', { kind: 'drift' })">模拟零漂</button>
        <button
          :aria-pressed="state.flip"
          @click="emit('act', { kind: 'flip' })"
        >
          翻转乙表
        </button>
        <button :disabled="playing" @click="emit('act', { kind: 'tare' })">
          乙表调零
        </button>
      </template>
      <select
        v-else
        aria-label="轨道水平"
        :value="state.tilt"
        @change="emit('act', { kind: 'tilt', value: value($event) })"
      >
        <option value="0">轨道水平</option>
        <option value="0.5">右端低</option>
        <option value="-0.5">左端低</option>
      </select>
      <button @click="emit('act', { kind: 'fix' })">校正装置</button>
    </div>
  </div>
</template>
<style scoped>
.impact-controls {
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
  .impact-controls {
    padding: 8px 10px;
    font-size: 15px;
  }

  button,
  select {
    padding: 6px 4px;
  }
}

@media (max-width: 1180px) {
  .impact-controls {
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
