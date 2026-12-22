<script setup lang="ts">
import type { Action, Weighing } from './model';

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { brush, ink } from '../mistakes/paint';
import { draw, height, items, riderX, target, width } from './draw';
import { angle } from './model';

const props = defineProps<{ active: boolean; state: Weighing }>();
const emit = defineEmits<{ act: [Action] }>();
const canvas = ref<HTMLCanvasElement>();
const moving = ref(false);
defineExpose({ moving });
let resize: ResizeObserver | undefined;
let frame = 0;
let tilt = angle(props.state);
let view = { x: 0, y: 0, scale: 1 };
let drag: undefined | { id: number; index: number; x: number; y: number };
function paint() {
  const el = canvas.value;
  const c = el?.getContext('2d');
  if (!el || !c || !el.clientHeight || !el.clientWidth) {
    return;
  }
  const w = el.clientWidth;
  const h = el.clientHeight;
  c.setTransform(el.width / w, 0, 0, el.height / h, 0, 0);
  c.lineCap = 'round';
  const bg = c.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, 'rgb(247 251 246)');
  bg.addColorStop(0.62, 'rgb(210 230 230)');
  bg.addColorStop(0.63, 'rgb(249 236 213)');
  bg.addColorStop(1, 'rgb(233 211 179)');
  const p = brush(c);
  p.rect(0, 0, w, h, bg);
  p.text(
    props.state.blind
      ? '托盘天平 · 看放大刻度读数'
      : '托盘天平 · 拖动样品、砝码和游码',
    16,
    32,
    ink,
    Math.min(18, w / 42),
    w * 0.42,
    'left',
  );
  c.translate(view.x, view.y);
  c.scale(view.scale, view.scale);
  draw(
    p,
    props.state,
    tilt,
    moving.value,
    drag?.index === -2 ? undefined : drag,
  );
}
function fit() {
  const el = canvas.value;
  if (!el || !el.clientHeight || !el.clientWidth) {
    return;
  }
  const w = el.clientWidth;
  const h = el.clientHeight;
  const dpr = Math.min(2, devicePixelRatio);
  el.width = Math.round(w * dpr);
  el.height = Math.round(h * dpr);
  const scale = Math.max(0.01, Math.min((w - 6) / width, (h - 66) / height));
  view = {
    scale,
    x: (w - width * scale) / 2,
    y: 56 + (h - 60 - height * scale) / 2,
  };
  paint();
}
function settle() {
  cancelAnimationFrame(frame);
  const from = tilt;
  const to = angle(props.state);
  const started = performance.now();
  // 指针向静止位置衰减摆动。秤量结果只由平衡方程决定。
  function step(now: number) {
    const time = (now - started) / 1000;
    moving.value = props.active && time < 0.7 && Math.abs(to - from) > 0.0001;
    tilt = moving.value
      ? to + (from - to) * Math.exp(-6 * time) * Math.cos(14 * time)
      : to;
    paint();
    if (moving.value) {
      frame = requestAnimationFrame(step);
    }
  }
  step(started);
}
function point(e: PointerEvent) {
  const box = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
  return {
    x: (e.clientX - box.left - view.x) / view.scale,
    y: (e.clientY - box.top - view.y) / view.scale,
  };
}
function hit(x: number, y: number) {
  if (
    Math.abs(y - 261) < 27 &&
    x >= riderX(props.state) - 10 &&
    x < riderX(props.state) + 36
  ) {
    return -2;
  }
  return items(props.state, tilt)
    .filter((a) => Math.abs(a.x - x) < 38 && y >= a.y - 64 && y <= a.y + 9)
    .sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]?.index;
}
function down(e: PointerEvent) {
  if (!props.active || drag || e.button !== 0) {
    return;
  }
  const { x, y } = point(e);
  const index = hit(x, y);
  if (index === undefined) {
    return;
  }
  drag = {
    id: e.pointerId,
    index,
    x: index === -2 ? x - riderX(props.state) : x,
    y: y + 18,
  };
  canvas.value?.setPointerCapture(e.pointerId);
}
function move(e: PointerEvent) {
  const el = canvas.value;
  if (!el || !props.active) {
    return;
  }
  const { x, y } = point(e);
  if (drag?.id !== e.pointerId) {
    el.style.cursor = hit(x, y) === undefined ? 'default' : 'grab';
    return;
  }
  el.style.cursor = 'grabbing';
  if (drag.index === -2) {
    const ticks = Math.max(
      0,
      Math.min(25, Math.round((x - drag.x - 277) / 17.6)),
    );
    emit('act', { kind: 'rider', ticks });
  } else {
    drag.x = x;
    drag.y = y + 18;
    paint();
  }
}
function finish(e?: PointerEvent) {
  if (e && drag?.id !== e.pointerId) {
    return;
  }
  if (drag && e && props.active && drag.index !== -2) {
    const { x, y } = point(e);
    if (
      (y > 334 || target(x, y)) &&
      x >= 0 &&
      x <= width &&
      y > 0 &&
      y <= height
    ) {
      emit('act', { kind: 'move', index: drag.index, to: target(x, y) });
    }
  }
  drag = undefined;
  paint();
}
watch(() => props.state, settle);
watch(
  () => props.active,
  () => {
    finish();
    settle();
  },
);
onMounted(() => {
  resize = new ResizeObserver(fit);
  if (canvas.value) {
    resize.observe(canvas.value);
    fit();
  }
});
onBeforeUnmount(() => {
  resize?.disconnect();
  cancelAnimationFrame(frame);
});
</script>
<template>
  <canvas
    ref="canvas"
    class="balance-bench"
    aria-label="天平操作台，拖动样品、砝码和游码，也可使用下方按钮"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="finish"
    @pointercancel="finish()"
    @lostpointercapture="finish()"
  ></canvas>
</template>
<style scoped>
.balance-bench {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
}
</style>
