<script setup lang="ts">
import type { Mask, Rail } from './model';

import NumberControl from '../workshop/number-control.vue';
import { exercises, limits, masks, mystery, place, stands } from './model';

defineProps<{ hasStart: boolean; rail: Rail }>();
const emit = defineEmits<{
  edit: [Rail];
  remember: [];
  replace: [];
  reset: [];
  task: [number];
}>();
</script>
<template>
  <div class="optics-controls">
    <div class="optics-line">
      <select
        aria-label="光具座任务"
        :value="rail.task"
        @change="
          emit('task', Number(($event.target as HTMLSelectElement).value))
        "
      >
        <option v-for="([name], i) in exercises" :key="i" :value="i">
          {{ name }}
        </option>
      </select>
      <label v-if="rail.task !== mystery"
        >焦距
        <select
          aria-label="透镜焦距"
          :value="rail.f"
          @change="
            emit('edit', {
              ...rail,
              f: Number(($event.target as HTMLSelectElement).value),
            })
          "
        >
          <option v-for="n in [5, 8, 10, 12, 15, 20]" :key="n" :value="n">
            {{ n }} cm
          </option>
        </select>
      </label>
      <button
        v-else
        :disabled="hasStart"
        title="换一片不同焦距的透镜并复位，已设全班起点时请先取消起点"
        @click="emit('replace')"
      >
        换未知镜片
      </button>
      <select
        aria-label="透镜遮挡"
        :value="rail.mask"
        @change="
          emit('edit', {
            ...rail,
            mask: ($event.target as HTMLSelectElement).value as Mask,
          })
        "
      >
        <option v-for="(name, key) in masks" :key="key" :value="key">
          {{ name }}
        </option>
      </select>
      <button
        :aria-pressed="rail.rays"
        @click="emit('edit', { ...rail, rays: !rail.rays })"
      >
        {{ rail.rays ? '隐藏光路' : '显示光路' }}
      </button>
      <button @click="emit('remember')">
        {{ hasStart ? '取消起点' : '设为全班起点' }}
      </button>
      <button @click="emit('reset')">复位</button>
    </div>
    <div class="optics-line">
      <label v-for="(label, key) in stands" :key="key"
        >{{ label }}
        <NumberControl
          :label="`${label}刻度`"
          :min="limits(rail, key)[0]"
          :max="limits(rail, key)[1]"
          :step="0.5"
          unit=""
          :value="rail[key]"
          @change="emit('edit', place(rail, key, $event))"
        />
      </label>
      <label
        >灯高差
        <NumberControl
          label="光源高差"
          :min="-4"
          :max="4"
          :step="0.5"
          unit=""
          :value="rail.rise"
          @change="emit('edit', place(rail, 'source', rail.source, $event))"
        />
      </label>
      <label
        >屏高差
        <NumberControl
          label="光屏高差"
          :min="-4"
          :max="4"
          :step="0.5"
          unit=""
          :value="rail.lift"
          @change="emit('edit', place(rail, 'screen', rail.screen, $event))"
        />
      </label>
      <b>cm</b>
    </div>
  </div>
</template>
<style scoped>
.optics-controls {
  display: grid;
  gap: 9px;
  padding: 12px 16px;
  font-weight: 600;
}

.optics-line,
label {
  display: flex;
  gap: 7px;
  align-items: center;
  white-space: nowrap;
}

.optics-line {
  justify-content: space-between;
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

button:hover,
select:hover,
button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.45;
}

select:first-child {
  font-weight: 700;
  color: var(--accent);
}

@media (max-width: 1280px), (max-height: 790px) {
  .optics-controls {
    gap: 6px;
    padding: 8px 11px;
  }

  button,
  select {
    padding: 5px 7px;
  }
}

@media (max-width: 1190px) {
  .optics-controls {
    padding-inline: 7px;
    font-size: 14px;
  }

  .optics-line,
  label {
    gap: 3px;
  }

  button,
  select {
    padding: 5px;
  }

  .optics-line :deep(.numeric input) {
    width: 55px;
    font-size: 14px;
  }
}
</style>
