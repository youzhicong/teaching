<script setup lang="ts">
import type { Answer, Probe } from './model';

import { ref, watch } from 'vue';

import { advice, analysis, duration, feedback, timeText } from './model';

const props = defineProps<{ probe: Probe; running: boolean; show: boolean }>();
const emit = defineEmits<{ check: [Answer]; editing: [] }>();
const division = ref<number>();
const reading = ref<number>();
const usable = ref('');
const pending = ref(false);
defineExpose({ pending });
watch(
  () => props.probe,
  (s, before) => {
    // 只切换遮挡时保留输入，换组或复位时使用新测温表并清空草稿。
    if (
      before?.points === s.points &&
      before.covered !== s.covered &&
      pending.value
    ) {
      return;
    }
    pending.value = false;
    division.value = s.answer?.division;
    reading.value = s.answer?.reading;
    usable.value = s.answer ? String(s.answer.usable) : '';
  },
  { immediate: true },
);
function edit() {
  pending.value = true;
  emit('editing');
}
function check() {
  if (
    !props.running &&
    division.value !== undefined &&
    reading.value !== undefined &&
    usable.value
  ) {
    emit('check', {
      division: division.value,
      reading: reading.value,
      usable: usable.value === 'true',
    });
  }
}
</script>
<template>
  <div class="result probe-result" aria-live="polite">
    <p>{{ timeText(probe.elapsed) }} · 示数估读到整数</p>
    <div v-if="running" class="running">观察液柱变化，暂停后请同学读数。</div>
    <template v-else>
      <form @submit.prevent="check" @input="edit">
        <label
          >每格 / ℃<input
            type="number"
            min="0.01"
            step="any"
            aria-label="每格温度"
            v-model.number="division"
            required
            placeholder="几度"
        /></label>
        <label
          >示数 / ℃<input
            type="number"
            step="1"
            aria-label="温度计示数"
            v-model.number="reading"
            required
            placeholder="含负号"
        /></label>
        <label class="choice"
          >能代表液温？<select
            aria-label="示数能否代表液温"
            v-model="usable"
            required
          >
            <option value="" disabled>请选择</option>
            <option value="true">可以</option>
            <option value="false">要复测</option>
          </select></label
        >
        <button type="submit">核对</button>
      </form>
      <strong v-if="pending">填写后先核对再记录。</strong>
      <strong v-else-if="probe.answer">{{ feedback(probe) }}</strong>
    </template>
    <strong v-if="show">{{ analysis(probe) }}</strong>
    <p v-if="probe.elapsed >= duration(probe)">
      本轮计时结束。复位后可重新测量。
    </p>
    <p v-else-if="show || (probe.answer && !pending)">{{ advice(probe) }}</p>
    <p v-else-if="!running">拖动温度计，再点「自动观察」或分步前进。</p>
  </div>
</template>
<style scoped>
form {
  display: flex;
  gap: 5px;
  align-items: flex-end;
  margin-top: 6px;
}

label {
  display: grid;
  flex: 1;
  gap: 4px;
  min-width: 0;
  font-size: 0.87em;
  white-space: nowrap;
}

.choice {
  flex: 1.35;
}

button,
select,
input {
  padding: 6px 3px;
  font: inherit;
  color: var(--ink);
  background: var(--ivory);
  border: 0;
  border-radius: var(--small);
}

select,
input {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
}

button {
  padding-inline: 6px;
  font-weight: bold;
  cursor: pointer;
  background: var(--gold);
}

p,
strong,
.running {
  display: block;
  margin: 5px 0 0;
  font-size: 0.91em;
}

strong,
.running {
  color: var(--gold);
}
</style>
