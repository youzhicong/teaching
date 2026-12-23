<script setup lang="ts">
import type { Answer, Calorimeter } from './model';

import { computed, ref } from 'vue';

import MeasurementAnswer from '../workshop/measurement-answer.vue';
import { analysis, options, ready, verdict } from './model';
defineProps<{ playing: boolean; show: boolean; state: Calorimeter }>();
const emit = defineEmits<{ check: [Answer]; editing: [] }>();
const form = ref<{ pending: boolean }>();
defineExpose({ pending: computed(() => !!form.value?.pending) });

const fields = [
  ['乙读数/℃', '温差/℃', '热效应'],
  ['温升/℃', '估热/kJ', '误差分析'],
  ['甲升温/℃', '乙升温/℃', '比较比热'],
];
const titles = ['判断溶解热', '估算放热量', '控制变量'];
const prompts = [
  '先观察，再点曲线标记乙杯读数。',
  '点曲线选择准备代入计算的时刻。',
  '点曲线标记同一时刻的温度。',
];
const hints = [
  '初温 20 ℃，降温填负数。温差不足 0.10 ℃ 视为变化不明显。',
  '用乙表显温升估算，Q = 4.2 × 质量 × 温升 ÷ 1000。放热持续 20 s。',
  '比较前请检查质量、散热和测温位置。甲为 100 g 水，两杯初温均为 20 ℃。',
];
function precision(s: Calorimeter) {
  return s.mark && s.tick >= s.mark
    ? '读 ' + s.mark * 2 + ' s · 两位小数'
    : '保留两位小数';
}
</script>
<template>
  <MeasurementAnswer
    ref="form"
    class="calorimeter-result"
    :state="state"
    :playing="playing"
    :ready="ready(state)"
    :labels="fields[state.task]"
    :choices="options[state.task]"
    :prompt="prompts[state.task] ?? ''"
    :title="titles[state.task]"
    :precision="precision(state)"
    :hint="hints[state.task]"
    :result="verdict(state)"
    :analysis="show && ready(state) ? analysis(state) : ''"
    @check="emit('check', $event)"
    @editing="emit('editing')"
  />
</template>
