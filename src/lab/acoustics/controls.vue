<script setup lang="ts">
import type { Acoustics, Action } from './model';

import { computed, onDeactivated, watch } from 'vue';

import { canHearAnswer, useListening } from './audio';
import {
  amplitudes,
  end,
  frequencies,
  modes,
  ready,
  stamp,
  tasks,
} from './model';

const props = defineProps<{
  active: boolean;
  editing: boolean;
  hasStart: boolean;
  playing: boolean;
  state: Acoustics;
}>();
const emit = defineEmits<{
  act: [Action];
  play: [];
  remember: [];
  reset: [];
  task: [number];
}>();
const { channel, unavailable, listen, stop } = useListening();
onDeactivated(stop);
watch(
  [
    () => props.active,
    () => props.editing,
    () => props.state.answer,
    () => props.state.task,
    () => props.state.distance,
    () => props.state.velocity,
    () => props.state.frequency,
    () => props.state.amplitude,
    () => props.state.mode,
    () => props.state.mark,
    () => props.playing,
  ],
  stop,
);
watch(
  () => props.state.tick,
  () => {
    if (channel.value !== 'actual') {
      stop();
    }
  },
);
function value(e: Event) {
  return Number((e.target as HTMLInputElement).value);
}
const name = computed(() => {
  if (props.playing) {
    return '暂停';
  }
  if (props.state.tick === end) {
    return '重放';
  }
  return props.state.tick ? '继续' : '开始';
});
</script>
<template>
  <div class="acoustics-controls">
    <div>
      <select
        aria-label="声波任务"
        :value="state.task"
        @change="emit('task', value($event))"
      >
        <option v-for="([title], i) in tasks" :key="i" :value="i">
          {{ title }}
        </option>
      </select>
      <button class="play" :aria-pressed="playing" @click="emit('play')">
        {{ name }}
      </button>
      <button @click="emit('act', { kind: 'tick', value: 0 })">起点</button>
      <input
        type="range"
        aria-label="声波时刻"
        min="0"
        :max="end"
        :value="state.tick"
        @input="emit('act', { kind: 'tick', value: value($event) })"
      />
      <output>{{ stamp(state) }}</output>
      <button @click="emit('act', { kind: 'tick', value: end })">2 s</button>
      <button :disabled="playing" @click="emit('remember')">
        {{ hasStart ? '取消起点' : '设为全班起点' }}
      </button>
      <button @click="emit('reset')">复位</button>
    </div>
    <div>
      <template v-if="!state.task">
        <select
          aria-label="反射墙距离"
          :value="state.distance"
          @change="emit('act', { kind: 'distance', value: value($event) })"
        >
          <option v-for="i in 15" :key="i" :value="17 * (i + 1)">
            {{ 17 * (i + 1) }} m
          </option>
        </select>
        <button
          :disabled="!state.tick"
          @click="emit('act', { kind: 'mark', value: state.tick })"
        >
          停表取点
        </button>
        <button @click="emit('act', { kind: 'capture' })">捕获回声</button>
      </template>
      <template v-else>
        <select
          aria-label="声源频率"
          :value="state.frequency"
          @change="emit('act', { kind: 'frequency', value: value($event) })"
        >
          <option v-for="v in frequencies" :key="v" :value="v">
            {{ v }} Hz
          </option>
        </select>
        <select
          v-if="state.task === 1"
          aria-label="相对振幅"
          :value="state.amplitude"
          @change="emit('act', { kind: 'amplitude', value: value($event) })"
        >
          <option v-for="v in amplitudes" :key="v" :value="v">
            振幅 {{ v }}%
          </option>
        </select>
        <select
          v-else
          aria-label="声源速度"
          :value="state.velocity"
          @change="emit('act', { kind: 'velocity', value: value($event) })"
        >
          <option v-for="v in 49" :key="v" :value="5 * (v - 25)">
            {{ 5 * (v - 25) }} m/s
          </option>
        </select>
      </template>
      <select
        aria-label="记录方式"
        :value="state.mode"
        @change="emit('act', { kind: 'mode', value: value($event) })"
      >
        <option v-for="(v, i) in modes[state.task]" :key="i" :value="i">
          {{ v }}
        </option>
      </select>
      <button class="repair" @click="emit('act', { kind: 'repair' })">
        校正记录
      </button>
      <span role="status" v-if="unavailable">声音不可用，请看波形</span>
      <template v-else>
        <button
          class="listen"
          :aria-pressed="channel === 'actual'"
          @click="listen(state, 'actual', 'actual')"
        >
          {{ channel === 'actual' ? '停止播放' : '听现场' }}
        </button>
        <button
          class="listen"
          :disabled="!ready(state) || playing"
          :aria-pressed="channel === 'estimate'"
          @click="listen(state, 'estimate', 'estimate')"
        >
          {{ channel === 'estimate' ? '停止播放' : '听记录' }}
        </button>
        <button
          v-if="state.answer && !editing"
          class="listen"
          :disabled="!canHearAnswer(state) || playing"
          :aria-pressed="channel === 'student'"
          :title="
            state.task
              ? '按已核对的估频播放，范围 80 至 1800 Hz'
              : '按已核对的估距播放，范围 8.5 至 680 m'
          "
          @click="listen(state, 'student', 'student')"
        >
          {{ channel === 'student' ? '停止播放' : '听作答' }}
        </button>
      </template>
    </div>
  </div>
</template>
<style scoped>
.acoustics-controls {
  display: grid;
  gap: 8px;
  padding: 10px 14px;
  font-size: clamp(14px, 1.14vw, 17px);
}

.acoustics-controls > div {
  display: flex;
  gap: 6px;
  align-items: center;
  justify-content: space-between;
  white-space: nowrap;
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

input {
  flex: 1;
  width: 0;
  min-width: 40px;
  accent-color: var(--accent);
  cursor: pointer;
}

output {
  min-width: 3.7em;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
  color: var(--accent);
}

button:hover:enabled,
select:hover {
  border-color: var(--accent);
}

.play,
.listen {
  color: var(--ivory);
  background: var(--accent);
}

.repair,
button[aria-pressed='true'] {
  color: var(--ink);
  background: var(--gold);
}

button:disabled {
  cursor: default;
  opacity: 0.48;
}

@media (max-width: 1250px), (max-height: 790px) {
  .acoustics-controls {
    padding: 8px;
    font-size: 14px;
  }

  button,
  select {
    padding: 6px 3px;
  }

  .acoustics-controls > div {
    gap: 3px;
  }
}

@media (max-width: 1100px) {
  .acoustics-controls {
    padding-inline: 5px;
    font-size: 13px;
  }

  button,
  select {
    padding-inline: 2px;
  }
}
</style>
