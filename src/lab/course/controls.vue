<script setup lang="ts">
import type { Inquiry } from '../workshop/inquiry';
import type { FixedAxis } from './plot/data';
import type { Topic } from './topic';

import { onBeforeUnmount, watch } from 'vue';

import { initialInquiry, setValue } from '../workshop/inquiry';
import NumberControl from '../workshop/number-control.vue';
import { choices } from './topic';

const props = defineProps<{ lock?: FixedAxis; topic: Topic }>();
const emit = defineEmits<{ lock: [FixedAxis]; reset: [] }>();
const s = defineModel<Inquiry>({ required: true });
const running = defineModel<boolean>('running', { required: true });
const t = props.topic;
const options = choices(t);
let timer = 0;
function stop() {
  window.clearInterval(timer);
}
function change(key: 'second' | 'value', value: number) {
  if (props.lock === key) {
    return;
  }
  running.value = false;
  if (key === 'value') {
    setValue(s.value, value);
  } else {
    s.value.second = value;
  }
}
watch(running, (on) => {
  stop();
  if (!on) {
    return;
  }
  const [, , min, max, , step = 1] = t.x;
  const n = Math.round((max - min) / step);
  if (s.value.value >= max) {
    setValue(s.value, min);
  }
  timer = window.setInterval(
    () => {
      const next = s.value.value + step * Math.max(1, Math.ceil(n / 84));
      setValue(s.value, Math.min(max, Number(next.toFixed(6))));
      if (s.value.value >= max) {
        running.value = false;
      }
    },
    Math.max(76, Math.round(5700 / n)),
  );
});
onBeforeUnmount(stop);
function reset() {
  running.value = false;
  s.value = initialInquiry(t.scene);
  emit('reset');
}
</script>
<template>
  <div class="topic-controls">
    <template v-if="t.evidence">
      <div class="adjust">
        <b>观察点</b>
        <button
          v-for="(text, i) in t.evidence.names"
          :key="text"
          :aria-pressed="s.value === i"
          @click="change('value', i)"
        >
          {{ text }}
        </button>
        <button @click="reset">重置</button>
      </div>
      <div class="adjust contrast">
        <b>我的判断</b>
        <button
          v-for="(option, i) in options"
          :key="option"
          :aria-pressed="s.answer === i"
          @click="s.answer = i"
        >
          {{ option }}
        </button>
      </div>
    </template>
    <template v-else>
      <div
        class="adjust"
        v-for="({ axis, key }, i) in [
          { axis: t.x, key: 'value' as const },
          { axis: t.y, key: 'second' as const },
        ]"
        :key="key"
      >
        <b>{{ axis[0] }}</b>
        <input
          :aria-label="axis[0]"
          :disabled="lock === key"
          type="range"
          :min="axis[2]"
          :max="axis[3]"
          :step="axis[5] ?? 1"
          :value="s[key]"
          @input="
            change(key, ($event.target as HTMLInputElement).valueAsNumber)
          "
        />
        <NumberControl
          :disabled="lock === key"
          :label="`输入${axis[0]}`"
          :min="axis[2]"
          :max="axis[3]"
          :step="axis[5] ?? 1"
          :value="s[key]"
          :unit="axis[1]"
          @change="change(key, $event)"
        />
        <button
          v-if="lock"
          :aria-label="`固定${axis[0]}`"
          :aria-pressed="lock === key"
          :disabled="lock === key"
          @click="emit('lock', key)"
        >
          {{ lock === key ? '已固定' : '固定此项' }}
        </button>
        <button v-else-if="i === 0" class="play" @click="running = !running">
          {{ running ? '暂停变化' : '播放变化' }}
        </button>
        <button v-else @click="reset">重置</button>
      </div>
    </template>
  </div>
</template>
<style scoped>
.topic-controls {
  display: grid;
  gap: 8px;
  padding: clamp(8px, 1.4vh, 16px) 16px;
}

.adjust {
  display: flex;
  gap: 12px;
  align-items: center;
}

.adjust b {
  min-width: 6.5em;
}

.adjust input {
  flex: 1;
  min-width: 0;
  accent-color: var(--accent);
}

.adjust :deep(.numeric) {
  min-width: 8.5em;
}

.adjust :deep(.numeric input) {
  width: 5.1em;
}

.adjust button {
  flex: 1;
  padding: 7px;
  font: inherit;
  font-weight: 600;
  color: var(--ink);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.adjust input ~ button {
  flex: 0 0 7em;
}

.adjust button[aria-pressed='true'],
.adjust button.play {
  color: white;
  background: var(--accent);
}

.adjust button:hover {
  border-color: var(--accent);
}

.contrast {
  padding: 5px 9px;
  background: var(--mint);
  border-radius: var(--small);
}

@media (max-height: 775px) {
  .adjust button {
    padding: 5px;
  }

  .topic-controls {
    gap: 5px;
  }
}
</style>
