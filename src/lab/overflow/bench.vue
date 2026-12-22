<script setup lang="ts">
import type { Overflow } from './model';

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { brush, ink } from '../mistakes/paint';
import { drawOverflow, height, onBlock, unit, width } from './draw';
import { moveBlock, spilling } from './model';
const props = defineProps<{ active: boolean; show: boolean; tank: Overflow }>();
const emit = defineEmits<{ edit: [Overflow] }>();
const canvas = ref<HTMLCanvasElement>();
let observer: ResizeObserver;
let view = { x: 0, y: 0, scale: 1 };
let drag: undefined | { depth: number; id: number; y: number };
let frame = 0;
let until = 0;

function paint(now = performance.now()) {
  cancelAnimationFrame(frame);
  const el = canvas.value;
  const c = el?.getContext('2d');
  if (!el || !c || !el.clientWidth || !el.clientHeight) {
    return;
  }
  const w = el.clientWidth;
  const h = el.clientHeight;
  c.setTransform(el.width / w, 0, 0, el.height / h, 0, 0);
  c.lineCap = 'round';
  const p = brush(c);
  const bg = c.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, 'rgb(237 248 243)');
  bg.addColorStop(0.78, 'rgb(195 222 223)');
  bg.addColorStop(0.79, 'rgb(232 239 224)');
  bg.addColorStop(1, 'rgb(241 232 211)');
  p.rect(0, 0, w, h, bg);
  p.text(
    '杯横截面 50 cm²  ·  方柱 100 cm³',
    18,
    34,
    ink,
    Math.min(19, w / 40),
    w * 0.45,
    'left',
  );
  c.translate(view.x, view.y);
  c.scale(view.scale, view.scale);
  const flowing = props.active && now < until;
  drawOverflow(p, props.tank, props.show, flowing ? (now % 410) / 410 : 0);
  if (flowing) {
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
  const ratio = Math.min(2, devicePixelRatio);
  el.width = Math.round(w * ratio);
  el.height = Math.round(h * ratio);
  const scale = Math.min((w - 8) / width, (h - 74) / height);
  view = {
    x: (w - width * scale) / 2,
    y: 60 + (h - 68 - height * scale) / 2,
    scale,
  };
  paint();
}
function hit(e: PointerEvent) {
  const box = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
  return onBlock(
    props.tank,
    (e.clientX - box.left - view.x) / view.scale,
    (e.clientY - box.top - view.y) / view.scale,
  );
}
function down(e: PointerEvent) {
  if (!props.active || e.button !== 0 || drag || !hit(e)) {
    return;
  }
  drag = { id: e.pointerId, y: e.clientY, depth: props.tank.depth };
  canvas.value?.setPointerCapture(e.pointerId);
}
function move(e: PointerEvent) {
  if (!canvas.value || !props.active) {
    return;
  }
  canvas.value.style.cursor = hit(e) || drag ? 'ns-resize' : 'default';
  if (drag?.id === e.pointerId) {
    emit(
      'edit',
      moveBlock(
        props.tank,
        drag.depth + (e.clientY - drag.y) / (view.scale * unit),
      ),
    );
  }
}
function clear() {
  drag = undefined;
}
watch(
  () => props.tank,
  (t, before) => {
    if (spilling(t, before)) {
      until = performance.now() + 750;
    } else if (t.depth !== before.depth || t.cup !== before.cup) {
      until = 0;
    }
    paint();
  },
);
watch(
  () => [props.show, props.active],
  () => {
    clear();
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
    class="overflow-bench"
    ref="canvas"
    aria-label="溢水杯实验，上下拖动方柱或使用下方深度输入框"
    @pointerdown="down"
    @pointermove="move"
    @lostpointercapture="clear"
    @pointercancel="clear"
  ></canvas>
</template>
<style scoped>
.overflow-bench {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
}
</style>
