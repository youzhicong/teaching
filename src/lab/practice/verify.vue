<script setup lang="ts">
import type { Topic } from '../course/topic';
import type { Question } from './questions';

import { computed, onDeactivated, ref } from 'vue';

import CourseControls from '../course/controls.vue';
import { numberText, shown } from '../course/topic';
import { initialInquiry } from '../workshop/inquiry';

const props = defineProps<{ question: Question; topic: Topic }>();
const t = props.topic;
const seen = ref(-1);
const model = ref(initialInquiry(t.scene));
const running = ref(false);
onDeactivated(() => {
  running.value = false;
});
const points = props.question.samples ?? [];
const labels = points.length === 2 ? ['改前', '改后'] : ['甲', '乙', '丙'];
const anchor = ref<[number, number]>(points[0] ?? [t.x[4], t.y[4]]);
const current = computed<[number, number]>(() => [
  model.value.value,
  model.value.second,
]);
function loadPoint([x, y]: [number, number]) {
  running.value = false;
  model.value.value = x;
  model.value.second = y;
}
if (points.length) {
  loadPoint(anchor.value);
}
function pin() {
  running.value = false;
  anchor.value = [...current.value];
}
function cells([x, y]: [number, number]) {
  return [shown(x, t.x[1]), shown(y, t.y[1]), shown(t.read(x, y), t.unit)];
}
const base = computed(() => cells(anchor.value));
const reading = computed(() => cells(current.value));
const cue = computed(() => {
  const x = base.value[0] !== reading.value[0];
  const y = base.value[1] !== reading.value[1];
  if (x && y) {
    return '两个条件同时改变，无法单独判断其中一项的影响。';
  }
  if (!x && !y) {
    return '选择另一组或拖动滑块，观察哪些量发生了变化。';
  }
  const before = Number(numberText(t.read(...anchor.value)));
  const after = Number(numberText(t.read(...current.value)));
  const diff = shown(
    Math.abs(after - before),
    t.unit === '%' ? '个百分点' : t.unit,
  );
  return (
    '仅改变了' +
    (x ? t.x[0] : t.y[0]) +
    '，' +
    t.output +
    '的两次读数相差 ' +
    diff +
    '。'
  );
});
</script>
<template>
  <div class="verify">
    <template v-if="t.evidence">
      <p>先说出判断，再点开材料核对依据。</p>
      <button
        v-for="(clue, i) in t.evidence.clues"
        :key="clue"
        class="clue"
        :aria-expanded="seen === i"
        @click="seen = seen === i ? -1 : i"
      >
        <b>{{ t.evidence.names[i] }}</b>
        <span>{{ clue }}</span>
        <strong v-if="seen === i">→ {{ t.evidence.results[i] }}</strong>
        <span v-else>核对</span>
      </button>
      <p v-if="seen >= 0">{{ t.principle }}</p>
    </template>
    <template v-else>
      <div class="presets">
        <button
          v-for="(point, i) in points"
          :key="i"
          :aria-pressed="point[0] === current[0] && point[1] === current[1]"
          @click="loadPoint(point)"
        >
          代入{{ labels[i] }}
        </button>
        <button @click="pin">将当前值设为参照</button>
      </div>
      <table>
        <thead>
          <tr>
            <th>比较</th>
            <th>{{ t.x[0] }}</th>
            <th>{{ t.y[0] }}</th>
            <th>{{ t.output }}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>参照</th>
            <td v-for="(v, i) in base" :key="i">{{ v }}</td>
          </tr>
          <tr>
            <th>当前</th>
            <td
              v-for="(v, i) in reading"
              :key="i"
              :class="{ changed: v !== base[i] }"
            >
              {{ v }}
            </td>
          </tr>
        </tbody>
      </table>
      <CourseControls v-model="model" v-model:running="running" :topic="t" />
      <p role="status">{{ cue }}</p>
    </template>
  </div>
</template>
<style scoped>
.verify {
  display: grid;
  gap: 0.8em;
  font-size: 0.93em;
}

p {
  padding: 0.7em 1em;
  margin: 0;
  background: var(--mint);
  border-radius: var(--small);
}

.presets {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6em;
}

button {
  padding: 0.5em 0.8em;
  font: inherit;
  color: var(--ink);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.presets button:last-child {
  margin-left: auto;
}

button:hover,
button[aria-pressed='true'],
button[aria-expanded='true'] {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

.clue {
  display: flex;
  gap: 1em;
  align-items: center;
  text-align: left;
}

.clue > :last-child {
  margin-left: auto;
  font-weight: bold;
  color: var(--accent);
}

table {
  width: 100%;
  text-align: center;
  border-collapse: collapse;
}

td,
th {
  padding: 0.4em;
  border-bottom: 1px solid var(--line);
}

.changed {
  font-weight: bold;
  background: color-mix(in srgb, var(--gold) 48%, var(--ivory));
}

.verify :deep(.topic-controls) {
  padding: 0;
  font-size: clamp(15px, 1.15vw, 21px);
}

@media (max-width: 1100px) {
  .verify :deep(.adjust) {
    gap: 4px;
  }

  .verify :deep(.adjust b) {
    min-width: 5em;
    max-width: 6em;
  }
}
</style>
