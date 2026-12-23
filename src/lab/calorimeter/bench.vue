<script setup lang="ts">
import type { Action, Calorimeter } from './model';

import { computed, ref } from 'vue';

import TimedBench from '../workshop/timed-bench.vue';
import { draw, height, snap, target, width } from './draw';
import { pointColumns, pointRows } from './record';
const props = defineProps<{
  active: boolean;
  phase?: number;
  playing?: boolean;
  show: 'history' | 'question' | boolean;
  state: Calorimeter;
}>();
const emit = defineEmits<{ act: [Action] }>();
const bench = ref<{ dragging: boolean }>();
defineExpose({ dragging: computed(() => !!bench.value?.dragging) });
const config = {
  prefix: 'calorimeter',
  label: '点击杯盖、拖动探头和时间线，点曲线标记读数',
  toggle: ['只看乙线', '显示甲线'],
  sheet: '逐点表',
  caption: '每 2 s 一点 · 点击时刻回看 · 展开量热分析可查液温与热量',
  visible: 5,
  vertical: 'probe',
  tap: 'lid',
  draw,
  height,
  width,
  target,
  snap,
  rows: pointRows,
  columns: () => pointColumns,
} as const;
</script>
<template>
  <TimedBench
    ref="bench"
    v-bind="props"
    :config="config"
    @act="emit('act', $event)"
  />
</template>
