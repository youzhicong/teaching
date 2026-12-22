<script setup lang="ts">
import type { Mistake } from './case';
defineProps<{
  fixed: boolean;
  index: number;
  options: Mistake[];
  playing: boolean;
  progress: number;
}>();
defineEmits<{
  play: [];
  redo: [];
  reset: [];
  seek: [p: number];
  select: [i: number];
}>();
</script>
<template>
  <div class="mistake-controls">
    <div class="row">
      <label for="fault-select">错误情境</label>
      <select
        id="fault-select"
        :value="index"
        @change="
          $emit('select', Number(($event.target as HTMLSelectElement).value))
        "
      >
        <option v-for="(option, i) in options" :key="option.title" :value="i">
          {{ i + 1 }} · {{ option.title }}
        </option>
      </select>
      <button class="start" @click="$emit('play')">
        <template v-if="playing">暂停演示</template>
        <template v-else-if="progress === 100">重播错误</template>
        <template v-else-if="progress > 0">继续演示</template>
        <template v-else>演示错误</template>
      </button>
      <button :disabled="!progress" @click="$emit('redo')">改正重做</button>
    </div>
    <div class="row">
      <label for="fault-time">演示进度</label>
      <input
        type="range"
        id="fault-time"
        min="0"
        max="100"
        step="1"
        :value="progress"
        @input="
          $emit('seek', ($event.target as HTMLInputElement).valueAsNumber)
        "
      />
      <span>{{ fixed ? '已改正' : `${progress}%` }}</span>
      <button @click="$emit('reset')">回到预测</button>
    </div>
  </div>
</template>
<style scoped>
.mistake-controls {
  --danger: rgb(169 60 18);

  display: grid;
  gap: 8px;
  padding: clamp(8px, 1.35vh, 17px) 16px;
}

.row {
  display: flex;
  gap: 12px;
  align-items: center;
}

label {
  font-weight: 700;
}

select,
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

button {
  min-width: 7em;
}

button:disabled {
  cursor: default;
  opacity: 0.48;
}

button:not(:disabled):hover {
  border-color: var(--accent);
}

.start {
  color: var(--ivory);
  background: var(--danger);
}

select,
input {
  flex: 1;
  min-width: 0;
  accent-color: var(--danger);
}

span {
  min-width: 4em;
  font-weight: 700;
  color: var(--danger);
  text-align: center;
}

@media (max-height: 775px) {
  .mistake-controls {
    gap: 5px;
  }

  select,
  button {
    padding: 5px 10px;
  }
}
</style>
