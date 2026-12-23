<script setup lang="ts">
import type { Acoustics, Answer } from './model';

import { computed, ref } from 'vue';

import MeasurementAnswer from '../workshop/measurement-answer.vue';
import { analysis, directions, ready, verdict } from './model';
defineProps<{ playing: boolean; show: boolean; state: Acoustics }>();
const emit = defineEmits<{ check: [Answer]; editing: [] }>();
const form = ref<{ pending: boolean }>();
defineExpose({ pending: computed(() => !!form.value?.pending) });

const fields = [
  ['计时/s', '估距/m', '与实距比'],
  ['次数', '估频/Hz', '与实频比'],
  ['实收/Hz', '估频/Hz', '与实收比'],
];
const titles = ['回声测距', '计数测频', '比较音调'];
const prompts = [
  '点「捕获回声」，或等回声到达后手动取点。',
  '计时满 0.50 s 后暂停作答。',
  '1 s 后首个波面到达右侧听者。',
];
const hints = [
  '按记录方式计算。单程用 vt，往返用 vt/2，声速 340 m/s。',
  '按记录的时长计算 f = 次数 ÷ 秒数。比较现场和估算。',
  '向右为正。实收用现场速度，估频用记录速度，均按 340f ÷ (340 − v) 算。',
];
</script>
<template>
  <MeasurementAnswer
    ref="form"
    class="acoustics-result"
    :state="state"
    :playing="playing"
    :ready="ready(state)"
    :labels="fields[state.task]"
    :choices="state.task ? directions.slice(0, 3) : directions"
    :prompt="prompts[state.task] ?? ''"
    :title="titles[state.task]"
    precision="保留两位小数"
    :hint="hints[state.task]"
    :result="verdict(state)"
    :analysis="show && ready(state) ? analysis(state) : ''"
    @check="emit('check', $event)"
    @editing="emit('editing')"
  />
</template>
