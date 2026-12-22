<script setup lang="ts">
import type { Attempt, Mistake, Settings } from './case';
import type { diagnose } from './diagnosis';
import type { Task } from './tasks';

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { electric } from './electric';
import { brush } from './paint';
import { filterBench, titrate } from './wet-bench';
import {
  axisX,
  base,
  cylinder,
  opticalBench,
  scale,
  sightStep,
  sightX,
  sightY,
} from './worktop';

const props = defineProps<{
  attempt: Attempt;
  example: Mistake;
  progress: number;
  task: Task;
  verdict: ReturnType<typeof diagnose>;
}>();
const emit = defineEmits<{ edit: [values: Settings] }>();
const canvas = ref<HTMLCanvasElement>();
let observer: ResizeObserver;
let frame = 0;
let drop = 1;
let drag = -1;
function bounds(el: HTMLCanvasElement) {
  const height = el.clientHeight;
  const width = el.clientWidth;
  const unit = Math.min((width - 36) / 900, (height - 86) / 360);
  return {
    width,
    height,
    unit,
    left: (width - unit * 900) / 2,
    top: 68 + (height - 86 - unit * 360) / 2,
  };
}
function paint() {
  const el = canvas.value;
  const c = el?.getContext('2d');
  if (!el || !c || !el.clientWidth || !el.clientHeight) {
    return;
  }
  const { width, height, unit, left, top } = bounds(el);
  const dpr = Math.min(2, window.devicePixelRatio);
  if (
    el.width !== Math.round(width * dpr) ||
    el.height !== Math.round(height * dpr)
  ) {
    el.width = Math.round(width * dpr);
    el.height = Math.round(height * dpr);
  }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, width, height);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const p = brush(c);
  c.save();
  c.shadowColor = 'rgb(16 53 50 / 18%)';
  c.shadowBlur = 15;
  p.rect(14, 65, width - 28, height - 80, 'rgb(255 254 249 / 98%)', 18);
  c.restore();
  c.translate(left, top);
  c.scale(unit, unit);
  base(p);
  const { task, attempt, verdict, progress, example } = props;
  const values = attempt.values;
  switch (task.kind) {
    case 'circuit':
    case 'meter':
      electric(p, example, values, task.kind === 'meter', verdict.observation);
      break;
    case 'filter':
      filterBench(p, values, attempt.checked, progress);
      break;
    case 'lens':
      opticalBench(p, values, verdict.observation);
      break;
    case 'meniscus':
      cylinder(p, values);
      break;
    case 'titration':
      titrate(p, values, drop);
      break;
  }
}
function target(x: number, y: number) {
  const near = (u: number, v: number, w: number, h: number) =>
    Math.abs(x - u) < w && Math.abs(y - v) < h;
  const [a, b] = props.attempt.values;
  switch (props.task.kind) {
    case 'circuit': {
      const parallel = props.example.illustration === 'parallel';
      if (near(376, 277, 56, 38)) {
        return 0;
      }
      if (near(parallel ? 177 : 137, 102, 46, 38)) {
        return 1;
      }
      if (near(parallel ? 177 : 328, parallel ? 191 : 102, 46, 38)) {
        return 2;
      }
      break;
    }
    case 'filter':
      if (near(432, 121, 43, 69)) {
        return 1;
      }
      break;
    case 'lens':
      if (near(axisX - a * scale, 196, 28, 105)) {
        return 0;
      }
      if (near(axisX + b * scale, 175, 27, 124)) {
        return 1;
      }
      break;
    case 'meniscus':
      if (near(sightX, sightY, 47, 133)) {
        return 0;
      }
      break;
    case 'meter':
      if (near(376, 277, 56, 38)) {
        return 2;
      }
      break;
    case 'titration':
      if (near(411, 181, 77, 17) && a <= 20.95) {
        return 0;
      }
      break;
  }
  return -1;
}
function pointer(e: PointerEvent) {
  const el = canvas.value;
  if (!el) {
    return;
  }
  const box = el.getBoundingClientRect();
  const { unit, left, top } = bounds(el);
  const x = (e.clientX - box.left - left) / unit;
  const y = (e.clientY - box.top - top) / unit;
  const hit = target(x, y);
  el.style.cursor = hit >= 0 || drag >= 0 ? 'pointer' : 'default';
  const kind = props.task.kind;
  const next: Settings = [...props.attempt.values];
  if (e.type === 'pointerdown') {
    if (hit === -1 || e.button !== 0) {
      return;
    }
    if (kind === 'titration') {
      next[0] = Number((next[0] + 0.05).toFixed(2));
      emit('edit', next);
      return;
    }
    if (['circuit', 'meter'].includes(kind)) {
      next[hit] = Number(!next[hit]);
      emit('edit', next);
      return;
    }
    el.setPointerCapture(e.pointerId);
    drag = hit;
  }
  const field = props.task.fields[drag];
  if (!field || drag < 0 || !el.hasPointerCapture(e.pointerId)) {
    return;
  }
  const [, , min, max, , step = 1] = field.axis;
  let value = (175 - y) / 10;
  if (kind === 'lens') {
    value = ((x - axisX) * (drag === 0 ? -1 : 1)) / scale;
  } else if (kind === 'meniscus') {
    value = (sightY - y) / sightStep;
  }
  const normalized = Math.max(
    min,
    Math.min(max, Math.round(value / step) * step),
  );
  if (next[drag] !== normalized) {
    next[drag] = normalized;
    emit('edit', next);
  }
}
watch(
  () => props.attempt.values[0],
  (value, old) => {
    if (props.task.kind !== 'titration' || value <= old) {
      return;
    }
    cancelAnimationFrame(frame);
    const start = performance.now();
    function tick(now: number) {
      drop = Math.min(1, Math.max(0, (now - start) / 350));
      paint();
      if (drop < 1) {
        frame = requestAnimationFrame(tick);
      }
    }
    frame = requestAnimationFrame(tick);
  },
);
watch(() => [props.attempt, props.progress], paint);
onMounted(() => {
  observer = new ResizeObserver(paint);
  if (canvas.value) {
    observer.observe(canvas.value);
  }
  paint();
});
onBeforeUnmount(() => {
  observer?.disconnect();
  cancelAnimationFrame(frame);
});
</script>
<template>
  <canvas
    ref="canvas"
    class="instrument"
    :aria-label="task.prompt"
    @pointerdown="pointer"
    @pointermove="pointer"
    @lostpointercapture="drag = -1"
  ></canvas>
</template>
<style scoped>
.instrument {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
}
</style>
