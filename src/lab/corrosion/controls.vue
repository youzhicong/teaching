<script setup lang="ts">
import type { Action, Corrosion } from './model';

import { computed } from 'vue';

import { samples, scopes, tasks, tubes, volumes } from './model';
const props = defineProps<{
  hasStart: boolean;
  playing: boolean;
  state: Corrosion;
}>();
const emit = defineEmits<{
  act: [Action];
  play: [];
  remember: [];
  reset: [];
  task: [number];
}>();
const condition = computed(() => props.state.rack[props.state.selected] ?? 0);
function change(
  kind: 'after' | 'before' | 'initial' | 'sample' | 'selected' | 'temp',
  e: Event,
) {
  emit('act', { kind, value: Number((e.target as HTMLInputElement).value) });
}
</script>
<template>
  <div class="rust-controls">
    <div class="row">
      <select
        aria-label="锈蚀任务"
        :value="state.task"
        @change="
          emit('task', Number(($event.target as HTMLSelectElement).value))
        "
      >
        <option v-for="([name], i) in tasks" :key="name" :value="i">
          {{ name }}
        </option>
      </select>
      <button
        :disabled="!state.day || playing"
        @click="emit('act', { kind: 'back' })"
      >
        退回一天
      </button>
      <button
        :disabled="playing || state.day === 7"
        @click="emit('act', { kind: 'step' })"
      >
        下一天
      </button>
      <button
        class="play"
        :disabled="state.day === 7"
        :aria-pressed="playing"
        @click="emit('play')"
      >
        {{ playing ? '暂停观察' : '连续观察' }}
      </button>
      <button :disabled="playing" @click="emit('remember')">
        {{ hasStart ? '取消起点' : '设为全班起点' }}
      </button>
      <button @click="emit('reset')">复位</button>
    </div>
    <div class="row">
      <template v-if="state.task === 0">
        <select
          aria-label="选择试管"
          :value="state.selected"
          @change="change('selected', $event)"
        >
          <option v-for="(n, i) in tubes" :key="i" :value="i">{{ n }}管</option>
        </select>
        <button @click="emit('act', { kind: 'water' })">
          {{ condition & 2 ? '转入干燥' : '加入水' }}
        </button>
        <button @click="emit('act', { kind: 'oxygen' })">
          {{ condition & 1 ? '除氧并隔绝' : '恢复有氧' }}
        </button>
        <span>{{
          state.day === 7 ? '取新样后继续观察' : '换环境会保留旧锈'
        }}</span>
      </template>
      <template v-else-if="state.task === 1">
        <select
          aria-label="初体积"
          :value="state.initial"
          @change="change('initial', $event)"
        >
          <option v-for="v in volumes" :key="v" :value="v">{{ v }} mL</option>
        </select>
        <select
          aria-label="反应样品"
          :value="state.sample"
          @change="change('sample', $event)"
        >
          <option v-for="(n, i) in samples" :key="i" :value="i">{{ n }}</option>
        </select>
        <label class="slider"
          >读数温度<input
            aria-label="读数温度"
            type="range"
            min="10"
            max="40"
            :value="state.temp"
            @input="change('temp', $event)"
          /><output>{{ state.temp }} ℃</output></label
        >
        <button @click="emit('act', { kind: 'temp', value: 20 })">
          回到 20 ℃
        </button>
      </template>
      <template v-else>
        <label v-for="(kind, i) in ['before', 'after'] as const" :key="kind"
          >{{ i ? '反应后' : '反应前' }}
          <select
            :aria-label="i ? '反应后称量范围' : '反应前称量范围'"
            :value="state[kind]"
            @change="change(kind, $event)"
          >
            <option v-for="(n, k) in scopes" :key="k" :value="k">
              {{ n }}
            </option>
          </select>
        </label>
        <span>虚拟分项称量</span>
      </template>
      <button @click="emit('act', { kind: 'fresh' })">重新取样</button>
    </div>
  </div>
</template>
<style scoped>
.rust-controls {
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

span {
  color: var(--muted);
}

@media (max-height: 790px), (max-width: 1400px) {
  .rust-controls {
    padding: 8px 10px;
    font-size: 15px;
  }

  button,
  select {
    padding: 6px 8px;
  }
}

@media (max-width: 1180px) {
  .rust-controls {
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
