<script setup lang="ts">
import type { Action, Ray } from './model';

import { computed } from 'vue';

import {
  allowedPair,
  critical,
  degree,
  indicated,
  media,
  tasks,
} from './model';
const props = defineProps<{ hasStart: boolean; state: Ray }>();
const emit = defineEmits<{
  act: [Action];
  remember: [];
  reset: [];
  task: [number];
}>();
const stops = computed(() => critical(props.state));
const options = computed(() =>
  media
    .map(([from, to], i) => ({ i, label: from + ' → ' + to }))
    .filter((p) => allowedPair(props.state.task, p.i)),
);
function change(kind: 'cursor' | 'pair' | 'source' | 'turn', event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  emit('act', { kind, value });
}
</script>
<template>
  <div class="ray-controls">
    <div class="row">
      <select
        aria-label="光路任务"
        :value="state.task"
        @change="
          emit('task', Number(($event.target as HTMLSelectElement).value))
        "
      >
        <option v-for="([name], i) in tasks" :key="name" :value="i">
          {{ name }}
        </option>
      </select>
      <label v-if="state.task === 0" class="slider"
        >镜面向光源转
        <input
          type="range"
          aria-label="镜面转角"
          min="0"
          max="15"
          :value="state.turn"
          @input="change('turn', $event)"
        />
        <output>{{ degree(state.turn) }}</output>
      </label>
      <template v-else>
        <select
          :value="state.pair"
          aria-label="传播方向与介质"
          @change="change('pair', $event)"
        >
          <option v-for="p in options" :key="p.i" :value="p.i">
            {{ p.label }}
          </option>
        </select>
        <div v-if="state.task !== 3" class="stops">
          <button
            v-for="n of [-1, 0, 1] as const"
            :key="n"
            :disabled="stops === undefined"
            :title="
              stops === undefined
                ? '换成从高折射率射向低折射率'
                : `光源移至 ${degree(stops + n)}`
            "
            @click="emit('act', { kind: 'stop', value: n })"
          >
            {{ ['临界前 1°', '到临界', '临界后 1°'][n + 1] }}
          </button>
        </div>
        <span v-else>用不同角度复测同一块玻璃</span>
      </template>
      <button @click="emit('remember')">
        {{ hasStart ? '取消起点' : '设为全班起点' }}
      </button>
      <button @click="emit('reset')">复位</button>
    </div>
    <div class="row">
      <label class="slider"
        >光源
        <input
          aria-label="光源方位"
          type="range"
          min="0"
          max="85"
          :value="state.source"
          @input="change('source', $event)"
        />
        <output>{{ degree(state.source) }}</output>
      </label>
      <label class="slider"
        >黄环
        <input
          aria-label="黄环与法线的夹角"
          type="range"
          min="0"
          max="90"
          :value="state.cursor"
          @input="change('cursor', $event)"
        />
        <output>{{ degree(indicated(state, state.cursor)) }}</output>
      </label>
      <button
        :aria-pressed="state.surface"
        @click="emit('act', { kind: 'base' })"
      >
        {{ state.surface ? '改从法线量' : '从界面量' }}
      </button>
      <button
        class="cover"
        :aria-pressed="state.covered"
        @click="emit('act', { kind: 'cover' })"
      >
        {{ state.covered ? '显示光路' : '遮住出射光' }}
      </button>
    </div>
  </div>
</template>
<style scoped>
.ray-controls {
  display: grid;
  gap: 8px;
  padding: 12px 16px;
  font-size: 16px;
}

.row,
.stops,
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
  min-width: 4.2em;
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

.cover,
button[aria-pressed='true'] {
  color: var(--ivory);
  background: var(--accent);
}

.cover[aria-pressed='true'] {
  color: var(--ink);
  background: var(--gold);
}

span {
  color: var(--muted);
}

@media (max-height: 790px), (max-width: 1400px) {
  .ray-controls {
    padding: 8px 10px;
    font-size: 15px;
  }

  button,
  select {
    padding: 6px 8px;
  }
}

@media (max-width: 1180px) {
  .ray-controls {
    padding-inline: 6px;
    font-size: 13px;
  }

  .row,
  .stops,
  .slider {
    gap: 3px;
  }

  button,
  select {
    padding: 6px 4px;
  }
}
</style>
