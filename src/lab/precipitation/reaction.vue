<script setup lang="ts">
import type { Dose, Ion } from './model';

import { computed } from 'vue';

import Balance from './balance.vue';
import { frame, observation } from './model';
import { describeDose } from './record';
import Vessel from './vessel.vue';

const props = defineProps<{
  compact?: boolean;
  locked: boolean;
  span?: number;
  steps: Dose[];
  time: number;
  visible: boolean;
}>();
defineEmits<{ dose: [Ion]; seek: [number] }>();
const f = computed(() => frame(props.steps, props.time));
const message = computed(() => {
  if (f.value.drop && f.value.phase < 0.4) {
    return '液滴正在落下…';
  }
  if (f.value.suspended > 0) {
    return '白色沉淀正在形成并下沉…';
  }
  return observation(f.value.seen);
});
</script>
<template>
  <div class="reaction" :class="{ compact }">
    <div class="glass">
      <Vessel
        :silver="f.silver"
        :chloride="f.chloride"
        :solid="f.solid"
        :suspended="f.suspended"
        :phase="f.phase"
        :drop="f.drop"
        :locked="locked"
        @dose="$emit('dose', $event)"
      />
    </div>
    <Balance v-if="visible" :steps="f.seen" :span="span ?? steps.length" />
    <div v-else class="notes">
      <b>加液记录 · mmol</b>
      <p v-if="!steps.length">
        先选一种溶液加到杯中。试试只加同一种，观察会发生什么。
      </p>
      <button
        v-for="(step, i) in steps"
        :key="i"
        :aria-pressed="i + 1 === f.done"
        :class="step.ion"
        @click="$emit('seek', i + 1)"
      >
        <span>第 {{ i + 1 }} 次</span><strong>{{ describeDose(step) }}</strong>
      </button>
      <p v-if="steps.length && !compact">
        点击任一步回看，最后一步完成后可以继续加液。
      </p>
    </div>
    <p class="observation">{{ message }}</p>
  </div>
</template>
<style scoped>
.reaction {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
  gap: 0.8em;
  align-items: center;
  min-width: 0;
}

.glass {
  display: grid;
  align-items: center;
}

.glass :deep(svg.precipitation-vessel) {
  max-height: 41vh;
}

.notes {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 36vh;
  padding: 0.4em;
  overflow: auto;
}

.notes button {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.57em 0.8em;
  font: inherit;
  color: var(--ink);
  cursor: pointer;
  background: var(--wash);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.notes .silver strong {
  color: var(--silver);
}

.notes .chloride strong {
  color: var(--chloride);
}

.notes button:hover,
.notes button[aria-pressed='true'] {
  background: var(--mint);
  border-color: var(--accent);
}

.notes p {
  font-size: 0.9em;
  color: var(--muted);
}

p {
  margin: 0;
  line-height: 1.55;
}

.observation {
  grid-column: 1/-1;
  padding: 0.55em 0.85em;
  background: var(--wash);
  border-left: 4px solid var(--accent);
}

.compact .glass :deep(svg.precipitation-vessel) {
  max-height: 27vh;
}

.compact .notes {
  max-height: 23vh;
  font-size: 0.84em;
}

.compact :deep(.balance) {
  font-size: 0.82em;
}

.compact :deep(.balance p) {
  display: none;
}

.compact :deep(.balance svg) {
  max-height: 11vh;
}

.compact .observation {
  font-size: 0.92em;
}

@media (max-width: 1170px) {
  .reaction {
    gap: 0.5em;
  }

  .compact .notes button {
    flex-wrap: wrap;
  }

  .compact :deep(.balance .amounts) {
    flex-wrap: wrap;
    font-size: 1em;
  }
}
</style>
