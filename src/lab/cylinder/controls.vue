<script setup lang="ts">
import type { Eye } from '../flask/model';
import type { Cylinder, Operation } from './model';

import { computed } from 'vue';

import { sight } from '../flask/model';
import NumberControl from '../workshop/number-control.vue';
import { halfDepth, lifted, read } from './model';

const props = defineProps<{
  hasStart: boolean;
  moving: boolean;
  state: Cylinder;
}>();
const emit = defineEmits<{ act: [Operation]; remember: []; reset: [] }>();
const liquid = computed(() => props.state.mode === 'liquid');
const t = computed(() => read(props.state));
const angles: Eye[] = [1, 0, -1];
</script>
<template>
  <div class="cylinder-controls">
    <div class="row">
      <template v-if="liquid">
        <b>目标</b>
        <NumberControl
          label="目标体积"
          :min="20"
          :max="45"
          :value="state.target"
          unit="mL"
          @change="emit('act', { kind: 'target', value: $event })"
        />
      </template>
      <template v-else>
        <b>起始水量</b>
        <NumberControl
          label="起始水量"
          :min="15"
          :max="48"
          :value="state.water"
          :disabled="state.bottom !== lifted"
          unit="mL"
          @change="emit('act', { kind: 'water', value: $event })"
        />
      </template>
      <div class="angles" aria-label="观察视角" role="group">
        <button
          v-for="eye in angles"
          :key="eye"
          :aria-pressed="state.eye === eye"
          @click="emit('act', { kind: 'eye', eye })"
        >
          {{ sight(eye) }}
        </button>
      </div>
      <button
        v-if="liquid"
        class="measure"
        @click="emit('act', { kind: 'align' })"
      >
        按视线量取
      </button>
      <button
        v-else
        class="measure"
        :disabled="moving || t.fraction > 0 || !!state.lost"
        @click="emit('act', { kind: 'first' })"
      >
        {{ state.first ? '重记初读' : '记下初读' }}
      </button>
      <button @click="emit('remember')">
        {{ hasStart ? '取消起点' : '设为全班起点' }}
      </button>
      <button @click="emit('reset')">复位</button>
    </div>
    <div class="row" v-if="liquid">
      <button
        :disabled="state.water <= 15"
        @click="emit('act', { kind: 'water', value: state.water - 1 })"
      >
        减 1 mL
      </button>
      <button
        :disabled="state.water >= 48"
        @click="emit('act', { kind: 'water', value: state.water + 1 })"
      >
        加 1 mL
      </button>
      <span>先判断读数，再切换到平视，比较实际水量。</span>
    </div>
    <div class="row" v-else>
      <button @click="emit('act', { kind: 'lower', value: lifted })">
        提起
      </button>
      <input
        type="range"
        min="0"
        :max="lifted - 2"
        aria-label="下放矿石"
        :value="lifted - state.bottom"
        @input="
          emit('act', {
            kind: 'lower',
            value: lifted - ($event.target as HTMLInputElement).valueAsNumber,
          })
        "
      />
      <button @click="emit('act', { kind: 'lower', value: halfDepth(state) })">
        浸入一半
      </button>
      <button @click="emit('act', { kind: 'lower', value: 2 })">
        完全浸没
      </button>
      <button
        :aria-pressed="state.bubbles"
        @click="emit('act', { kind: 'bubbles' })"
      >
        {{ state.bubbles ? '排除气泡' : '附着气泡' }}
      </button>
      <button @click="emit('act', { kind: 'refill' })">重新装水</button>
    </div>
  </div>
</template>
<style scoped>
.cylinder-controls {
  display: grid;
  gap: 8px;
  padding: 12px 16px;
  font-size: 16px;
}

.row,
.angles {
  display: flex;
  gap: 7px;
  align-items: center;
  white-space: nowrap;
}

.row {
  justify-content: space-between;
}

button {
  padding: 7px 12px;
  font: inherit;
  font-weight: 600;
  color: var(--ink);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button:disabled {
  cursor: default;
  opacity: 0.46;
}

button:enabled:hover {
  border-color: var(--accent);
}

.measure,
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

span {
  color: var(--muted);
}

@media (max-width: 1370px), (max-height: 790px) {
  .cylinder-controls {
    padding: 8px 10px;
    font-size: 15px;
  }

  button {
    padding: 6px 9px;
  }
}

@media (max-width: 1160px) {
  .row,
  .angles {
    gap: 3px;
  }

  .cylinder-controls {
    padding-inline: 7px;
    font-size: 13px;
  }

  button {
    padding: 6px 5px;
  }
}
</style>
