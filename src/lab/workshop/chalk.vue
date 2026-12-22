<script setup lang="ts">
import type { Stroke } from './lesson-log';

import { ref } from 'vue';

defineProps<{ enabled: boolean }>();
const ink = ref('rgb(208 57 26)');
const strokes = ref<Stroke[]>([]);
const plane = ref<SVGSVGElement>();
let drawing = false;
function start(e: PointerEvent) {
  if (e.button !== 0) {
    return;
  }
  plane.value?.setPointerCapture(e.pointerId);
  strokes.value.push({ ink: ink.value, points: '' });
  drawing = true;
  trace(e);
}
function trace(e: PointerEvent) {
  const line = strokes.value.at(-1);
  const rect = plane.value?.getBoundingClientRect();
  if (!drawing || !line || !rect) {
    return;
  }
  line.points +=
    Math.round(((e.clientX - rect.left) * 1000) / rect.width) +
    ',' +
    Math.round(((e.clientY - rect.top) * 700) / rect.height) +
    ' ';
}
function reset() {
  drawing = false;
  strokes.value = [];
}
function restore(lines: Stroke[] = []) {
  drawing = false;
  strokes.value = lines.map((line) => ({ ...line }));
}
defineExpose({ reset, restore, strokes });
</script>
<template>
  <svg
    ref="plane"
    class="chalkboard"
    viewBox="0 0 1000 700"
    preserveAspectRatio="none"
    :class="{ enabled }"
    @pointerdown="start"
    @pointermove="trace"
    @pointerup="drawing = false"
    @pointercancel="drawing = false"
  >
    <polyline
      v-for="(line, i) in strokes"
      :key="i"
      :points="line.points"
      :stroke="line.ink"
      stroke-width="4"
      stroke-linecap="round"
      stroke-linejoin="round"
      fill="none"
      vector-effect="non-scaling-stroke"
    />
  </svg>
  <div v-if="enabled" class="pens">
    <button
      v-for="(color, label) in {
        红笔: 'rgb(208 57 26)',
        蓝笔: 'rgb(19 74 176)',
        绿笔: 'rgb(4 112 84)',
      }"
      :aria-label="label"
      :title="label"
      :key="color"
      :style="{ color }"
      :aria-pressed="ink === color"
      @click="ink = color"
    >
      ●
    </button>
    <button @click="strokes.pop()">撤销</button
    ><button @click="reset">清屏</button>
  </div>
</template>
<style scoped>
.chalkboard {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.enabled {
  pointer-events: auto;
  touch-action: none;
  cursor: crosshair;
}

.pens {
  position: absolute;
  bottom: 12px;
  left: 50%;
  display: flex;
  gap: 8px;
  padding: 6px;
  white-space: nowrap;
  background: var(--ivory);
  border-radius: var(--small);
  transform: translateX(-50%);
}

.pens button {
  min-width: 35px;
  padding: 4px;
  font-size: 17px;
  border: 1px solid transparent;
  border-radius: var(--small);
}

.pens button[aria-pressed='true'] {
  background: var(--mint);
  border-color: var(--accent);
}
</style>
