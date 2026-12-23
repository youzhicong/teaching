<script setup lang="ts">
import type { Action, Calorimeter } from './model';

import { computed } from 'vue';

import {
  amounts,
  cups,
  end,
  engaged,
  finish,
  liquids,
  masses,
  samples,
  stamp,
  tasks,
} from './model';
const props = defineProps<{
  hasStart: boolean;
  playing: boolean;
  state: Calorimeter;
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
  return props.state.tick ? '继续' : '开始';
});
function toggle(kind: 'lid' | 'probe') {
  emit('act', { kind, value: Number(!engaged(props.state, kind)) });
}
function value(e: Event) {
  return Number((e.target as HTMLInputElement).value);
}
function seek(n: number) {
  emit('act', { kind: 'tick', value: n });
}
</script>
<template>
  <div class="calorimeter-controls">
    <div class="row">
      <select
        aria-label="量热任务"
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
          aria-label="量热时刻"
          type="range"
          min="0"
          :max="end"
          :value="state.tick"
          @input="seek(value($event))"
        /><output>{{ stamp(state) }}</output></label
      >
      <button @click="seek(finish)">20 s</button>
      <button @click="seek(end)">120 s</button>
      <button
        class="mark"
        :disabled="!state.tick"
        @click="emit('act', { kind: 'mark', value: state.tick })"
      >
        标记读数
      </button>
      <button :disabled="playing" @click="emit('remember')">
        {{ hasStart ? '取消起点' : '设为全班起点' }}
      </button>
      <button @click="emit('reset')">复位</button>
    </div>
    <div class="row">
      <select
        v-if="!state.task"
        aria-label="溶解样品"
        :value="state.sample"
        @change="emit('act', { kind: 'sample', value: value($event) })"
      >
        <option v-for="(name, i) in samples" :key="name" :value="i">
          {{ name }}
        </option>
      </select>
      <label v-if="state.task === 1"
        >杯热容<select
          aria-label="杯体热容"
          :value="state.capacity"
          @change="emit('act', { kind: 'capacity', value: value($event) })"
        >
          <option v-for="v in cups" :key="v" :value="v">{{ v }} J/℃</option>
        </select></label
      >
      <template v-if="state.task === 2">
        <select
          aria-label="乙液体"
          :value="state.liquid"
          @change="emit('act', { kind: 'liquid', value: value($event) })"
        >
          <option v-for="(name, i) in liquids" :key="i" :value="i">
            {{ name }}
          </option>
        </select>
        <select
          aria-label="供热量"
          :value="state.amount"
          @change="emit('act', { kind: 'amount', value: value($event) })"
        >
          <option v-for="v in amounts" :key="v" :value="v">{{ v }} J</option>
        </select>
      </template>
      <label
        >乙质量<select
          aria-label="乙质量"
          :value="state.mass"
          @change="emit('act', { kind: 'mass', value: value($event) })"
        >
          <option v-for="v in masses" :key="v" :value="v">{{ v }} g</option>
        </select></label
      >
      <button
        :aria-pressed="engaged(state, 'lid')"
        :disabled="state.tick >= end"
        @click="toggle('lid')"
      >
        {{ engaged(state, 'lid') ? '盖回杯盖' : '移开杯盖' }}
      </button>
      <button
        :aria-pressed="engaged(state, 'probe')"
        :disabled="state.tick >= end"
        @click="toggle('probe')"
      >
        {{ engaged(state, 'probe') ? '放回探头' : '取出探头' }}
      </button>
      <button @click="emit('act', { kind: 'repeat' })">换新样品</button>
      <button @click="emit('act', { kind: 'repair' })">校正重做</button>
    </div>
  </div>
</template>
<style scoped>
.mark {
  background: var(--gold);
}

.calorimeter-controls {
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
  .calorimeter-controls {
    padding: 8px 10px;
    font-size: 15px;
  }

  button,
  select {
    padding: 6px 4px;
  }
}

@media (max-width: 1180px) {
  .calorimeter-controls {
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
