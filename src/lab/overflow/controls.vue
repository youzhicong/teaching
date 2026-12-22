<script setup lang="ts">
import type { Overflow } from './model';

import NumberControl from '../workshop/number-control.vue';
import {
  canSetLevel,
  levels,
  liquids,
  moveBlock,
  prepare,
  setLevel,
  tankArea,
  tasks,
} from './model';
const props = defineProps<{ hasStart: boolean; tank: Overflow }>();
const emit = defineEmits<{
  edit: [Overflow];
  remember: [];
  reset: [];
  task: [number];
}>();
function changeFluid(e: Event) {
  const fluid = Number((e.target as HTMLSelectElement).value);
  emit('edit', prepare(props.tank.task, fluid));
}
function refill() {
  emit('edit', { ...prepare(0, props.tank.fluid), task: props.tank.task });
}
</script>
<template>
  <div class="tank-controls">
    <div class="tank-line">
      <select
        aria-label="溢水杯任务"
        :value="tank.task"
        @change="
          emit('task', Number(($event.target as HTMLSelectElement).value))
        "
      >
        <option v-for="([title], i) in tasks" :key="i" :value="i">
          {{ title }}
        </option>
      </select>
      <select
        aria-label="更换液体并复位"
        title="更换液体并复位"
        :value="tank.fluid"
        @change="changeFluid"
      >
        <option v-for="(liquid, i) in liquids" :key="i" :value="i">
          {{ liquid.name }}
        </option>
      </select>
      <select
        aria-label="初始液面距溢水口"
        title="方柱入液前可调初始液面。溢水杯横截面积 50 cm²"
        :disabled="!canSetLevel(tank)"
        :value="tank.shortfall / tankArea"
        @change="
          emit(
            'edit',
            setLevel(tank, Number(($event.target as HTMLSelectElement).value)),
          )
        "
      >
        <option v-for="level in levels" :key="level" :value="level">
          {{ level ? `低 ${level} cm` : '初始满杯' }}
        </option>
      </select>
      <button @click="emit('edit', { ...tank, cup: !tank.cup })">
        {{ tank.cup ? '取走小杯' : '放回小杯' }}
      </button>
      <button
        :disabled="!!tank.caught || !tank.cup"
        title="小杯为空时可以切换去皮状态"
        @click="emit('edit', { ...tank, tare: !tank.tare })"
      >
        {{ tank.tare ? '取消去皮' : '空杯去皮' }}
      </button>
      <button @click="emit('remember')">
        {{ hasStart ? '取消起点' : '设为全班起点' }}
      </button>
      <button @click="emit('reset')">复位</button>
    </div>
    <div class="tank-line">
      <label
        >柱底相对溢水口
        <NumberControl
          label="柱底相对溢水口"
          :value="tank.depth"
          unit="cm"
          :step="0.5"
          :min="-2"
          :max="19"
          @change="emit('edit', moveBlock(tank, $event))"
        />
      </label>
      <input
        type="range"
        aria-label="下放方柱"
        :value="tank.depth"
        min="-2"
        max="19"
        step="0.5"
        @input="
          emit(
            'edit',
            moveBlock(tank, Number(($event.target as HTMLInputElement).value)),
          )
        "
      />
      <button @click="emit('edit', moveBlock(tank, 10))">下放至 10 cm</button>
      <button
        class="refill"
        title="提起方柱，装满溢水杯，放回空杯并去皮"
        @click="refill"
      >
        补满重测
      </button>
    </div>
  </div>
</template>
<style scoped>
.tank-controls {
  display: grid;
  gap: 9px;
  padding: 12px 16px;
}

.tank-line,
label {
  display: flex;
  gap: 7px;
  align-items: center;
  justify-content: space-between;
  font-weight: 600;
  white-space: nowrap;
}

input {
  flex: 1;
  min-width: 60px;
  accent-color: var(--accent);
}

button,
select {
  padding: 7px 9px;
  font: inherit;
  color: var(--ink);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

select:first-child {
  color: var(--accent);
}

.refill {
  color: var(--ivory);
  background: var(--accent);
}

button:hover:enabled,
select:hover {
  box-shadow: 0 0 0 1px var(--accent);
}

button:disabled,
select:disabled {
  cursor: default;
  opacity: 0.7;
}

@media (max-width: 1300px), (max-height: 790px) {
  .tank-controls {
    gap: 6px;
    padding: 8px 10px;
  }

  button,
  select {
    padding: 5px 7px;
  }
}

@media (max-width: 1140px) {
  .tank-controls {
    font-size: 14px;
  }

  button,
  select {
    padding: 5px;
  }

  label,
  .tank-line {
    gap: 4px;
  }
}
</style>
