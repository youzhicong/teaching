<script setup lang="ts">
import type { Action, Drop } from './model';

import { computed, ref } from 'vue';

import TimedBench from '../workshop/timed-bench.vue';
import { draw, height, snap, target, width } from './draw';
import { pointColumns, pointRows } from './record';
const props = defineProps<{
  active: boolean;
  phase?: number;
  playing?: boolean;
  show: 'history' | 'question' | boolean;
  state: Drop;
}>();
const emit = defineEmits<{ act: [Action] }>();
const bench = ref<{ dragging: boolean }>();
defineExpose({ dragging: computed(() => !!bench.value?.dragging) });
const config = {
  prefix: 'drop',
  label: '拖动光电门或落点环，沿底部刻度回放',
  toggle: ['隐藏轨迹', '显示轨迹'],
  sheet: '逐帧表',
  caption: '每 0.05 s 一点 · 点击时刻回看 · 展开落体分析可看计算值',
  visible: 5,
  vertical: 'gate',
  draw,
  height,
  width,
  target,
  snap,
  rows: pointRows,
  columns: pointColumns,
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
