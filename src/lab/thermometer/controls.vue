<script setup lang="ts">
import type { Operation, Probe } from './model';

import { computed } from 'vue';

import NumberControl from '../workshop/number-control.vue';
import { boilingAt, duration, middle, range, tasks } from './model';

const props = defineProps<{
  hasStart: boolean;
  probe: Probe;
  running: boolean;
}>();
const emit = defineEmits<{
  act: [Operation];
  remember: [];
  reset: [];
  task: [number];
  toggle: [];
}>();
const heating = computed(() => props.probe.task === 2);
const limit = computed(() => range(props.probe.task));
const end = computed(() => props.probe.elapsed >= duration(props.probe));
function forward(seconds: number) {
  emit('act', { kind: 'time', seconds });
}
function move(x: number, depth: number) {
  emit('act', { kind: 'move', x, depth });
}
</script>
<template>
  <div class="probe-controls">
    <div class="row">
      <select
        aria-label="测温任务"
        :value="probe.task"
        @change="
          emit('task', Number(($event.target as HTMLSelectElement).value))
        "
      >
        <option v-for="(t, i) in tasks" :key="t[0]" :value="i">
          {{ t[0] }}
        </option>
      </select>
      <div class="setting">
        <template v-if="!probe.covered">
          <b>{{ heating ? '初温' : '液温' }}</b>
          <NumberControl
            label="样品温度"
            :min="limit[0]"
            :max="limit[1]"
            :value="probe.initial"
            unit="℃"
            @change="emit('act', { kind: 'initial', value: $event })"
          />
          <select
            aria-label="温度计分度值"
            :value="probe.division"
            @change="
              emit('act', {
                kind: 'division',
                value: Number(($event.target as HTMLSelectElement).value),
              })
            "
          >
            <option :value="1">1 ℃/格</option>
            <option :value="2">2 ℃/格</option>
          </select>
        </template>
        <button
          :aria-pressed="probe.covered"
          @click="emit('act', { kind: 'cover' })"
        >
          {{ probe.covered ? '显示设置' : '遮住设置' }}
        </button>
      </div>
      <button @click="emit('remember')">
        {{ hasStart ? '取消起点' : '设为全班起点' }}
      </button>
      <button @click="emit('reset')">复位</button>
    </div>
    <div class="row">
      <button @click="move(0, 0)">提起</button>
      <button @click="move(0, middle)">浸入液体</button>
      <button @click="move(100, middle)">贴壁</button>
      <button @click="move(0, 100)">碰底</button>
      <input
        type="range"
        min="0"
        max="100"
        aria-label="玻璃泡深度"
        :value="probe.depth"
        @input="
          move(probe.x, ($event.target as HTMLInputElement).valueAsNumber)
        "
      />
      <button :disabled="end" @click="forward(heating ? 60 : 5)">
        {{ heating ? '+1 分钟' : '+5 秒' }}
      </button>
      <button
        v-if="heating && probe.elapsed < boilingAt(probe)"
        @click="forward(boilingAt(probe) - probe.elapsed)"
      >
        至沸点
      </button>
      <button v-else :disabled="end" @click="forward(30)">+30 秒</button>
      <button class="run" :disabled="end" @click="emit('toggle')">
        {{ running ? '暂停观察' : '自动观察' }}
      </button>
    </div>
  </div>
</template>
<style scoped>
.probe-controls {
  display: grid;
  gap: 8px;
  padding: 12px 16px;
  font-size: 16px;
}

.row,
.setting {
  display: flex;
  gap: 7px;
  align-items: center;
  white-space: nowrap;
}

.row {
  justify-content: space-between;
}

button,
select {
  padding: 7px 10px;
  font: inherit;
  font-weight: 600;
  color: var(--ink);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button:enabled:hover,
select:hover {
  border-color: var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.5;
}

.run,
button[aria-pressed='true'] {
  color: var(--ivory);
  background: var(--accent);
}

input {
  flex: 1;
  min-width: 40px;
  accent-color: var(--accent);
  cursor: ew-resize;
}

@media (max-width: 1370px), (max-height: 790px) {
  .probe-controls {
    padding: 8px 10px;
    font-size: 15px;
  }

  button,
  select {
    padding: 6px 8px;
  }
}

@media (max-width: 1160px) {
  .row,
  .setting {
    gap: 3px;
  }

  .probe-controls {
    padding-inline: 7px;
    font-size: 13px;
  }

  button,
  select {
    padding: 6px 4px;
  }
}
</style>
