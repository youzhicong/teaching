<script setup lang="ts">
import type { Desk, Index, Operation, Target } from './model';

import { computed } from 'vue';

import { cups, nextOrder, tasks } from './model';
const props = defineProps<{ busy: boolean; hasStart: boolean; state: Desk }>();
const emit = defineEmits<{
  act: [Operation];
  remember: [];
  reset: [];
  task: [number];
}>();
const current = computed(() => props.state.rows[props.state.selected]);
function test(target: Target) {
  emit('act', { kind: 'test', target, index: props.state.selected });
}
</script>
<template>
  <div class="color-controls">
    <div class="row">
      <select
        :value="state.task"
        aria-label="比色任务"
        @change="
          emit('task', Number(($event.target as HTMLSelectElement).value))
        "
      >
        <option v-for="([name], i) in tasks" :key="name" :value="i">
          {{ name }}
        </option>
      </select>
      <button
        v-if="state.task === 0"
        :disabled="busy"
        title="重新排列三杯样品并清空本轮观察"
        @click="emit('act', { kind: 'shuffle', order: nextOrder(state) })"
      >
        打乱样品
      </button>
      <select
        v-else-if="state.task === 1"
        aria-label="原液 pH"
        :value="state.initial"
        :disabled="busy"
        @change="
          emit('act', {
            kind: 'acid',
            initial: Number(($event.target as HTMLSelectElement).value),
          })
        "
      >
        <option v-for="n in 3" :key="n" :value="n">原液 pH {{ n }}</option>
      </select>
      <span v-else>预设盐溶液 · 分杯专用</span>
      <button
        v-if="state.task !== 2"
        :disabled="busy"
        :aria-pressed="state.shared"
        title="切换取样方式时自动换净滴管"
        @click="emit('act', { kind: 'share' })"
      >
        {{ state.shared ? '共用滴管' : '分杯专用' }}
      </button>
      <button
        :disabled="busy"
        title="换净滴管，重新取当前样品"
        @click="emit('act', { kind: 'clean' })"
      >
        洁净重取
      </button>
      <button :disabled="busy" @click="emit('remember')">
        {{ hasStart ? '取消起点' : '设为全班起点' }}
      </button>
      <button @click="emit('reset')">复位</button>
    </div>
    <div class="row">
      <div class="cluster">
        <button
          v-for="(name, i) in cups"
          :key="name"
          :disabled="busy"
          :aria-pressed="state.selected === i"
          @click="emit('act', { kind: 'take', index: i as Index })"
        >
          取{{ name }}
        </button>
      </div>
      <div class="cluster">
        <button class="test" :disabled="busy" @click="test('paper')">
          滴试纸
        </button>
        <button :disabled="busy || !!current.litmus" @click="test('litmus')">
          石蕊
        </button>
        <button :disabled="busy || !!current.phenol" @click="test('phenol')">
          酚酞
        </button>
      </div>
      <button
        v-if="state.task !== 2"
        :disabled="busy || !!current.paper || current.wet"
        @click="emit('act', { kind: 'wet' })"
      >
        润湿试纸
      </button>
      <button
        :disabled="busy || (!current.paper && !current.wet)"
        @click="emit('act', { kind: 'renew' })"
      >
        换新试纸
      </button>
      <button :disabled="busy" @click="emit('act', { kind: 'retry' })">
        重做本杯
      </button>
    </div>
  </div>
</template>
<style scoped>
.color-controls {
  display: grid;
  gap: 8px;
  padding: 12px 16px;
  font-size: 16px;
}

.row,
.cluster {
  display: flex;
  gap: 5px;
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
  opacity: 0.48;
}

.test,
button[aria-pressed='true'] {
  color: var(--ivory);
  background: var(--accent);
}

span {
  color: var(--muted);
}

@media (max-width: 1400px), (max-height: 790px) {
  .color-controls {
    padding: 8px 10px;
    font-size: 15px;
  }

  button,
  select {
    padding: 6px 8px;
  }
}

@media (max-width: 1160px) {
  .color-controls {
    padding-inline: 6px;
    font-size: 13px;
  }

  .row,
  .cluster {
    gap: 3px;
  }

  button,
  select {
    padding: 6px 4px;
  }
}
</style>
