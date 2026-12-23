<script setup lang="ts">
import type { Acoustics, Action } from './model';

import { computed, ref } from 'vue';

import TimedBench from '../workshop/timed-bench.vue';
import { draw, height, snap, target, width } from './draw';
import { pointColumns, pointRows } from './record';
const props = defineProps<{
  active: boolean;
  phase?: number;
  playing?: boolean;
  show: 'history' | 'question' | boolean;
  state: Acoustics;
}>();
const emit = defineEmits<{ act: [Action] }>();
const bench = ref<{ dragging: boolean }>();
defineExpose({ dragging: computed(() => !!bench.value?.dragging) });
const config = {
  prefix: 'acoustics',
  label: '拖动墙面、振幅或速度，点回声波形标记计时，拖动下方时间线',
  toggle: ['只看现场', '对比波形'],
  sheet: '逐点表',
  caption: '每 0.05 s 一点 · 点击时刻回看 · 声波分析可查推算值',
  visible: 3,
  vertical: 'amplitude',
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
