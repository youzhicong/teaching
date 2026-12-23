<script setup lang="ts">
import type { Answer, Drop } from './model';

import { computed, ref } from 'vue';

import MeasurementAnswer from '../workshop/measurement-answer.vue';
import { analysis, options, ready, verdict } from './model';
defineProps<{ playing: boolean; show: boolean; state: Drop }>();
const emit = defineEmits<{ check: [Answer]; editing: [] }>();
const form = ref<{ pending: boolean }>();
defineExpose({ pending: computed(() => !!form.value?.pending) });
const energyFields = ['乙动能/J', '乙势能/J', '机械能'];
const fields = [
  ['甲下降/m', '乙下降/m', '空中加速度'],
  ['表显/s', 'g/(m/s²)', '测量偏差'],
  ['乙射程/m', '飞行/s', '先后顺序'],
  energyFields,
  energyFields,
];
const titles = [
  '比较两球',
  '实测重力加速度',
  '验证预测',
  '能量去向',
  '乙球能量',
];
const prompts = [
  '先释放，观察两球。',
  '小球到门且计时停止后作答。若提前停表，请继续到门。',
  '先预测落点，再观察到两球落地。',
  '先释放再观察能量变化。',
  '先释放再观察能量变化。',
];
const hints = [
  '比较同一时刻的下降距离。初速度不同，加速度也会不同吗？',
  '拖动光电门。用表显时间计算 2h/t²，与 9.80 m/s² 比较。',
  '释放前拖动落点环。乙球在空中飞了多久？重新释放可修改预测。',
  '地面为零势能面。用乙球速度和剩余高度计算，g 取 10 m/s²。',
  '地面为零势能面。用乙球速度和剩余高度计算，g 取 9.8 m/s²。',
];
function precision(s: Drop) {
  return s.task ? '保留两位小数' : '保留三位小数';
}
</script>
<template>
  <MeasurementAnswer
    ref="form"
    class="drop-result"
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
