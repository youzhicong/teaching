<script setup lang="ts">
import type { Action, Batch, Reading } from './model';

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { brush, ink } from '../mistakes/paint';
import { drawLab, height, width } from './draw';
import { salt } from './model';

const props = defineProps<{
  active: boolean;
  batch: Batch;
  show: boolean;
  tray: Reading;
}>();
const emit = defineEmits<{ act: [Action]; hint: [string] }>();
const canvas = ref<HTMLCanvasElement>();
let frame = { x: 0, y: 0, scale: 1 };
let animation = 0;
let rod = 48;
let drag: undefined | { distance: number; moved: boolean; x: number };
let motion: Action | undefined;
let start = 0;
let observer: ResizeObserver;

function paint(now = performance.now()) {
  cancelAnimationFrame(animation);
  const el = canvas.value;
  const c = el?.getContext('2d');
  if (!c || !el || !el.clientWidth || !el.clientHeight) {
    return;
  }
  const h = el.clientHeight;
  const w = el.clientWidth;
  const progress = motion ? Math.min(1, Math.max(0, (now - start) / 860)) : 1;
  const p = brush(c);
  c.setTransform(el.width / w, 0, 0, el.height / h, 0, 0);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const back = c.createLinearGradient(0, 0, 0, h);
  back.addColorStop(0, 'rgb(239 246 238)');
  back.addColorStop(0.64, 'rgb(189 220 218)');
  back.addColorStop(0.65, 'rgb(230 244 237)');
  back.addColorStop(1, 'rgb(248 240 220)');
  p.rect(0, 0, w, h, back);
  for (let x = -20; x < w; x += 56) {
    p.line(x, 0, x, h * 0.64, 'rgb(255 255 255 / 25%)', 1);
  }
  for (let y = 0; y < h * 0.64; y += 56) {
    p.line(0, y, w, y, 'rgb(255 255 255 / 25%)', 1);
  }
  p.text(
    '粗盐 10 g  ·  食盐 9 g ＋ 泥沙 1 g',
    18,
    36,
    ink,
    Math.min(18, w / 44),
    w * 0.46,
    'left',
  );
  c.translate(frame.x, frame.y);
  c.scale(frame.scale, frame.scale);
  drawLab(p, props.tray, rod, motion, progress, props.show);
  if (progress < 1 && props.active) {
    animation = requestAnimationFrame(paint);
  }
}
function resize() {
  const el = canvas.value;
  if (!el || !el.clientWidth || !el.clientHeight) {
    return;
  }
  const h = el.clientHeight;
  const w = el.clientWidth;
  const ratio = Math.min(window.devicePixelRatio, 2);
  el.width = Math.round(w * ratio);
  el.height = Math.round(h * ratio);
  const scale = Math.min((w - 6) / width, (h - 68) / height);
  frame = {
    scale,
    x: (w - width * scale) / 2,
    y: 61 + (h - 63 - height * scale) / 2,
  };
  paint();
}
function locate(e: PointerEvent) {
  const box = canvas.value!.getBoundingClientRect();
  return {
    x: (e.clientX - box.left - frame.x) / frame.scale,
    y: (e.clientY - box.top - frame.y) / frame.scale,
  };
}
function target(e: PointerEvent) {
  const { x, y } = locate(e);
  if (!props.active || y < 0 || y > 321) {
    return;
  }
  const t = props.tray;
  if (t.stage === 'mix' && x > 36 && x < 288) {
    return 'stir';
  }
  if (
    x > 345 &&
    x < 608 &&
    (t.stage === 'mix' || (t.stage === 'filter' && t.torn))
  ) {
    return 'filter';
  }
  if (x > 657 && x < 935 && !t.done) {
    return t.stage === 'dish' ? 'evaporate' : 'dish';
  }
}
function down(e: PointerEvent) {
  if (e.button !== 0) {
    return;
  }
  const kind = target(e);
  if (!kind) {
    return;
  }
  const t = props.tray;
  if (!t.water) {
    emit('hint', '先在下方输入用水量并加水。');
  } else if (kind === 'stir') {
    if (t.dissolved >= Math.min(t.capacity, salt)) {
      emit('hint', '已达到当前溶解上限，再搅拌也不会多溶。');
      return;
    }
    canvas.value?.setPointerCapture(e.pointerId);
    drag = { x: locate(e).x, distance: 0, moved: false };
  } else if (kind === 'evaporate') {
    emit('act', { kind, grams: Math.min(t.water / 100, 5) });
  } else {
    emit('act', { kind });
  }
}
function move(e: PointerEvent) {
  if (!canvas.value) {
    return;
  }
  const item = target(e);
  let cursor = item ? 'pointer' : 'default';
  if (item === 'stir') {
    cursor = 'grab';
  }
  canvas.value.style.cursor = drag ? 'grabbing' : cursor;
  if (!drag) {
    return;
  }
  const x = Math.max(90, Math.min(232, locate(e).x));
  rod = x - 161;
  drag.distance += Math.abs(x - drag.x);
  drag.x = x;
  if (drag.distance >= 80) {
    drag.distance -= 80;
    drag.moved = true;
    emit('act', { kind: 'stir' });
  }
  paint();
}
function up() {
  if (drag && !drag.moved) {
    emit('act', { kind: 'stir' });
  }
  drag = undefined;
}
watch(
  () => props.batch,
  (b, old) => {
    motion = b.cursor === old.cursor + 1 ? b.steps[b.cursor - 1] : undefined;
    if (!b.cursor) {
      rod = 48;
      drag = undefined;
    }
    start = performance.now();
    paint();
  },
);
watch(
  () => [props.show, props.active],
  () => paint(),
);
onMounted(() => {
  observer = new ResizeObserver(resize);
  observer.observe(canvas.value!);
  resize();
});
onBeforeUnmount(() => {
  observer.disconnect();
  cancelAnimationFrame(animation);
});
</script>
<template>
  <canvas
    ref="canvas"
    class="salt-bench"
    aria-label="粗盐提纯实验台，可拖动玻璃棒，点漏斗过滤或点蒸发皿转移样品。下方有对应操作按钮。"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @lostpointercapture="drag = undefined"
    @pointercancel="drag = undefined"
  ></canvas>
</template>
<style scoped>
.salt-bench {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
}
</style>
