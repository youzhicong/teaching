<script setup lang="ts">
import type { Action, Flask } from './model';

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { brush, ink } from '../mistakes/paint';
import { drawFlask, drawSight, eyeAt, eyeFromY } from './draw';

const props = defineProps<{
  active: boolean;
  flask: Flask;
  observing: boolean;
  show: boolean;
}>();
const emit = defineEmits<{ act: [Action] }>();
const canvas = ref<HTMLCanvasElement>();
const width = 960;
const height = 434;
let view = { x: 0, y: 0, scale: 1 };
let observer: ResizeObserver;
let drag: number | undefined;
let frame = 0;
let begin = -Infinity;
let action = '';

function paint(now = performance.now()) {
  cancelAnimationFrame(frame);
  const el = canvas.value;
  const c = el?.getContext('2d');
  if (!el || !c || !el.clientHeight || !el.clientWidth) {
    return;
  }
  const w = el.clientWidth;
  const h = el.clientHeight;
  c.setTransform(el.width / w, 0, 0, el.height / h, 0, 0);
  c.lineCap = 'round';
  const p = brush(c);
  const bg = c.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, 'rgb(237 247 246)');
  bg.addColorStop(0.78, 'rgb(203 226 228)');
  bg.addColorStop(0.79, 'rgb(233 237 221)');
  bg.addColorStop(1, 'rgb(244 232 212)');
  p.rect(0, 0, w, h, bg);
  p.text(
    '容量瓶  ·  250 mL  /  蓝色示踪',
    16,
    34,
    ink,
    Math.min(19, w / 40),
    w * 0.43,
    'left',
  );
  c.translate(view.x, view.y);
  c.scale(view.scale, view.scale);
  if (props.observing) {
    drawSight(p, props.flask);
    return;
  }
  const phase = props.active ? Math.max(0, (now - begin) / 680) : 1;
  drawFlask(p, props.flask, props.show, phase, action);
  if (phase < 1) {
    frame = requestAnimationFrame(paint);
  }
}
function resize() {
  const el = canvas.value;
  if (!el || !el.clientWidth || !el.clientHeight) {
    return;
  }
  const w = el.clientWidth;
  const h = el.clientHeight;
  const scale = Math.min((w - 8) / width, (h - 73) / height);
  const ratio = Math.min(2, devicePixelRatio);
  el.width = Math.round(w * ratio);
  el.height = Math.round(h * ratio);
  view = {
    scale,
    x: (w - width * scale) / 2,
    y: 60 + (h - 68 - height * scale) / 2,
  };
  paint();
}
function position(e: PointerEvent) {
  const box = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
  const x = (e.clientX - box.left - view.x) / view.scale;
  const y = (e.clientY - box.top - view.y) / view.scale;
  const eye = eyeAt(props.flask);
  return {
    y,
    hit:
      !props.observing &&
      props.flask.volume >= 247 &&
      Math.abs(eye.x - x) < 58 &&
      Math.abs(eye.y - y) < 42,
  };
}
function down(e: PointerEvent) {
  if (
    !props.active ||
    drag !== undefined ||
    e.button !== 0 ||
    !position(e).hit
  ) {
    return;
  }
  drag = e.pointerId;
  canvas.value?.setPointerCapture(e.pointerId);
}
function move(e: PointerEvent) {
  if (!props.active || !canvas.value) {
    return;
  }
  const { y, hit } = position(e);
  canvas.value.style.cursor =
    hit || drag !== undefined ? 'ns-resize' : 'default';
  if (drag === e.pointerId) {
    emit('act', { kind: 'eye', eye: eyeFromY(props.flask, y) });
  }
}
function finish() {
  drag = undefined;
}
watch(
  () => props.flask,
  (f, before) => {
    if (f.volume > before.volume) {
      begin = performance.now();
      action = f.volume - before.volume < 0.051 ? 'drop' : 'water';
    } else if (f.mixed && !before.mixed) {
      begin = performance.now();
      action = 'mix';
    } else if (f.volume < before.volume) {
      begin = -Infinity;
    }
    paint();
  },
);
watch(
  () => [props.active, props.show, props.observing],
  () => {
    finish();
    paint();
  },
);
onMounted(() => {
  observer = new ResizeObserver(resize);
  if (canvas.value) {
    observer.observe(canvas.value);
  }
  resize();
});
onBeforeUnmount(() => {
  observer.disconnect();
  cancelAnimationFrame(frame);
});
</script>
<template>
  <canvas
    ref="canvas"
    class="flask-bench"
    aria-label="容量瓶定容，拖动眼睛调整视线，也可用下方视线按钮"
    @pointerdown="down"
    @pointermove="move"
    @pointercancel="finish"
    @lostpointercapture="finish"
  ></canvas>
</template>
<style scoped>
.flask-bench {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
}
</style>
