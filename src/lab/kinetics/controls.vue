<script setup lang="ts">
import type { Action, Kinetics } from './model';

import { computed } from 'vue';

import {
  coefficients,
  constants,
  doses,
  end,
  factors,
  leaking,
  limits,
  lives,
  shifts,
  stamp,
  tasks,
  temperatures,
} from './model';
const props = defineProps<{
  hasStart: boolean;
  playing: boolean;
  state: Kinetics;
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
const quick = computed(() => [5, 5, 10, 20][props.state.task] ?? 5);
const parameters = [
  [
    ['factor', '乙催化', '催化倍数', factors, '倍'],
    ['dose', '乙用量', '乙样品用量', doses, '倍'],
  ],
  [
    ['temperature', '乙水浴', '乙水浴温度', temperatures, '℃'],
    ['coefficient', '每升 10 ℃', '温度系数', coefficients, '倍'],
  ],
  [['constant', '乙 k', '乙速率常数', constants, ' s⁻¹']],
  [['life', '乙样品', '乙样品编号', lives, '']],
] as const;
const marks = ['p', 'q'] as const;
function times(m: 'p' | 'q') {
  const { min, max } = limits(props.state, m);
  return Array.from({ length: max - min + 1 }, (_, i) => min + i);
}
function value(e: Event) {
  return Number((e.target as HTMLInputElement).value);
}
function seek(n: number) {
  emit('act', { kind: 'tick', value: n });
}
</script>
<template>
  <div class="kinetics-controls">
    <div class="row">
      <select
        aria-label="速率任务"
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
          aria-label="观察时刻"
          type="range"
          min="0"
          :max="end"
          :value="state.tick"
          @input="seek(value($event))"
        /><output>{{ stamp(state) }}</output></label
      >
      <button @click="seek(quick)">{{ stamp(state, quick) }}</button>
      <button @click="seek(end)">至终点</button>
      <button :disabled="playing" @click="emit('remember')">
        {{ hasStart ? '取消起点' : '设为全班起点' }}
      </button>
      <button @click="emit('reset')">复位</button>
    </div>
    <div class="row">
      <label
        v-for="[key, name, title, choices, unit] in parameters[state.task]"
        :key="key"
        >{{ name
        }}<select
          :aria-label="title"
          :value="state[key]"
          @change="emit('act', { kind: key, value: value($event) })"
        >
          <option v-for="v in choices" :key="v" :value="v">
            {{ key === 'life' ? v / 5 : v }}{{ unit }}
          </option>
        </select></label
      >
      <button
        v-if="!state.task"
        :disabled="state.tick === end"
        :aria-pressed="leaking(state)"
        @click="emit('act', { kind: 'connection' })"
      >
        {{ leaking(state) ? '接好乙接头' : '松开乙接头' }}
      </button>
      <button
        v-if="state.task === 1"
        :aria-pressed="!state.steady"
        @click="emit('act', { kind: 'steady' })"
      >
        {{ state.steady ? '未等恒温' : '先恒温' }}
      </button>
      <select
        v-if="state.task === 2"
        aria-label="取样时机"
        :value="state.shift"
        @change="emit('act', { kind: 'shift', value: value($event) })"
      >
        <option v-for="(n, i) in shifts" :key="n" :value="n">
          {{ ['早取 1 s', '准时取样', '晚取 1 s'][i] }}
        </option>
      </select>
      <template v-if="state.task >= 2">
        <label v-for="m in marks" :key="m"
          >{{ m.toUpperCase() }}
          <select
            :aria-label="`${m.toUpperCase()} 点时刻`"
            :value="state[m]"
            @change="emit('act', { kind: m, value: value($event) })"
          >
            <option v-for="n in times(m)" :key="n" :value="n">
              {{ stamp(state, n) }}
            </option>
          </select></label
        >
      </template>
      <button @click="emit('act', { kind: 'repeat' })">换新样品</button>
      <button v-if="state.task < 3" @click="emit('act', { kind: 'repair' })">
        校正重做
      </button>
    </div>
  </div>
</template>
<style scoped>
.kinetics-controls {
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
  .kinetics-controls {
    padding: 8px 10px;
    font-size: 15px;
  }

  button,
  select {
    padding: 6px 4px;
  }
}

@media (max-width: 1180px) {
  .kinetics-controls {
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
