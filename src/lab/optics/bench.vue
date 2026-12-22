<script setup lang="ts">
import type { Rail, Stand } from './model';

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { brush, paper } from '../mistakes/paint';
import { distance, drawRail, findStand, height, vertical, width } from './draw';
import { cm, mystery, place } from './model';

const props = defineProps<{ active: boolean; rail: Rail }>();
const emit = defineEmits<{ edit: [Rail] }>();
const canvas = ref<HTMLCanvasElement>();
let frame = { x: 0, y: 0, scale: 1 };
let observer: ResizeObserver;
let hover: Stand | undefined;
let drag:
  | undefined
  | {
      horizontal: boolean;
      id: number;
      key: Stand;
      start: Rail;
      x: number;
      y: number;
    };
function paint() {
  const el = canvas.value;
  const c = el?.getContext('2d');
  if (!el || !c || !el.clientWidth || !el.clientHeight) {
    return;
  }
  const w = el.clientWidth;
  const h = el.clientHeight;
  const p = brush(c);
  c.setTransform(el.width / w, 0, 0, el.height / h, 0, 0);
  c.lineCap = 'round';
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgb(33 71 78)');
  g.addColorStop(0.7, 'rgb(11 29 42)');
  g.addColorStop(1, 'rgb(21 44 53)');
  p.rect(0, 0, w, h, g);
  const f =
    props.rail.task === mystery ? '未知焦距' : 'f = ' + cm(props.rail.f);
  p.text(
    '光具座   /   ' + f,
    20,
    35,
    paper,
    Math.min(19, w / 38),
    w * 0.33,
    'left',
  );
  c.translate(frame.x, frame.y);
  c.scale(frame.scale, frame.scale);
  for (let i = 0; i < 22; i++) {
    p.line(22 + i * 32, 46, 22 + i * 32, 302, 'rgb(195 241 235 / 6%)', 1);
  }
  drawRail(p, props.rail, hover);
}
function size() {
  const el = canvas.value;
  if (!el || !el.clientWidth || !el.clientHeight) {
    return;
  }
  const w = el.clientWidth;
  const h = el.clientHeight;
  const ratio = Math.min(2, window.devicePixelRatio);
  el.width = Math.round(w * ratio);
  el.height = Math.round(h * ratio);
  const scale = Math.min((w - 12) / width, (h - 70) / height);
  frame = {
    x: (w - width * scale) / 2,
    y: 62 + (h - 68 - height * scale) / 2,
    scale,
  };
  paint();
}
function locate(e: PointerEvent) {
  const box = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
  return {
    x: (e.clientX - box.left - frame.x) / frame.scale,
    y: (e.clientY - box.top - frame.y) / frame.scale,
  };
}
function down(e: PointerEvent) {
  if (!props.active || e.button !== 0 || drag) {
    return;
  }
  const { x, y } = locate(e);
  const key = findStand(props.rail, x, y);
  if (key) {
    drag = {
      id: e.pointerId,
      key,
      x,
      y,
      start: props.rail,
      horizontal: y > 268 || key === 'lens',
    };
    canvas.value?.setPointerCapture(e.pointerId);
    hover = key;
    paint();
  }
}
function move(e: PointerEvent) {
  const { x, y } = locate(e);
  if (!drag) {
    const key = findStand(props.rail, x, y);
    if (key !== hover) {
      hover = key;
      paint();
    }
    return;
  }
  if (!props.active || drag.id !== e.pointerId) {
    return;
  }
  const { key, start } = drag;
  const offset = key === 'source' ? start.rise : start.lift;
  const next = drag.horizontal
    ? place(props.rail, key, start[key] + distance(x) - distance(drag.x))
    : place(props.rail, key, start[key], offset + (drag.y - y) / vertical);
  if (next !== props.rail) {
    emit('edit', next);
  }
}
function clear() {
  drag = undefined;
  hover = undefined;
  paint();
}
onMounted(() => {
  observer = new ResizeObserver(size);
  if (canvas.value) {
    observer.observe(canvas.value);
  }
  size();
});
onBeforeUnmount(() => observer.disconnect());
watch(() => props.rail, paint);
watch(() => props.active, clear);
</script>
<template>
  <canvas
    ref="canvas"
    class="optical-rail"
    aria-label="光具座，左右拖动底座，竖直拖动光源和光屏。也可以在下方输入位置。"
    @pointerdown="down"
    @pointermove="move"
    @lostpointercapture="clear"
    @pointercancel="clear"
    @pointerleave="clear"
  ></canvas>
</template>
<style scoped>
.optical-rail {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
  cursor: crosshair;
}

.optical-rail:active {
  cursor: grabbing;
}
</style>
