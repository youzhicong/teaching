<script setup lang="ts">
import type { Mission, Work } from './model';

import { computed } from 'vue';

import { shown } from '../course/topic';
import Geometry from './geometry.vue';
import Graph from './graph.vue';
import Humanities from './humanities.vue';
import Science from './science.vue';

const props = defineProps<{
  readonly?: boolean;
  reveal?: boolean;
  task: Mission;
}>();
const w = defineModel<Work>({ required: true });
const t = computed(() => props.task.topic);
</script>
<template>
  <div class="drawing" :inert="readonly" :class="{ still: readonly }">
    <Geometry
      v-if="task.kind === 'circle' || task.kind === 'vectors'"
      v-model="w"
      :task="task"
      :readonly="!!readonly"
    />
    <Graph
      v-else-if="task.kind === 'target'"
      v-model="w"
      :task="task"
      :readonly="!!readonly"
    />
    <Science
      v-else-if="task.kind === 'field' || task.kind === 'equilibrium'"
      v-model="w"
      :task="task"
      :readonly="!!readonly"
      :reveal="!!reveal"
    />
    <Humanities v-else v-model="w" :task="task" :readonly="!!readonly" />
    <div
      v-if="
        t &&
        !readonly &&
        ['circle', 'equilibrium', 'vectors'].includes(task.kind)
      "
      class="parameters"
    >
      <label
        >{{ t.x[0] }}
        <input
          v-model.number="w.a"
          :aria-label="t.x[0]"
          type="range"
          :min="t.x[2]"
          :max="t.x[3]"
          :step="t.x[5] ?? 1"
        /><b>{{ shown(w.a, t.x[1]) }}</b></label
      >
      <label
        >{{ t.y[0] }}
        <input
          v-model.number="w.b"
          :aria-label="t.y[0]"
          type="range"
          :min="t.y[2]"
          :max="t.y[3]"
          :step="t.y[5] ?? 1"
        /><b>{{ shown(w.b, t.y[1]) }}</b></label
      >
    </div>
  </div>
</template>
<style scoped>
.drawing {
  display: grid;
  gap: 18px;
  min-width: 0;
}

.drawing :deep(svg) {
  display: block;
  width: 100%;
  margin: auto;
  user-select: none;
}

.drawing :deep(label) {
  display: flex;
  gap: 10px;
  align-items: center;
  white-space: nowrap;
}

.drawing :deep(input[type='range']) {
  flex: 1;
  min-width: 0;
  accent-color: var(--accent);
}

.drawing :deep(button) {
  padding: 0.6em 0.7em;
  font: inherit;
  font-weight: 600;
  color: var(--ink);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.drawing :deep(button:hover),
.drawing :deep(button[aria-pressed='true']) {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

.drawing :deep(p) {
  margin: 0;
  font-size: 0.93em;
  line-height: 1.6;
  color: var(--muted);
}

.parameters {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18px;
}

.parameters label {
  min-width: 0;
}

.parameters b {
  color: var(--accent);
}

.still {
  font-size: 0.86em;
}

.still :deep(button) {
  cursor: default;
}

.still :deep(.legend button),
.still :deep(.matching > .choices),
.still :deep(.verse .choices),
.still :deep(.verse p),
.still :deep(.reaction .playback) {
  display: none;
}

.still :deep(.verse svg *) {
  animation: none;
}

@media (max-width: 1160px) {
  .parameters {
    grid-template-columns: 1fr;
    gap: 6px;
  }
}
</style>
