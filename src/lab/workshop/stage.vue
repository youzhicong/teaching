<script setup lang="ts">
import type { Arm } from './balance';
import type { Extras } from './cube';
import type { Section } from './section';

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { balance } from './balance';
import { drawCube, shapePath } from './cube';
import { Desk } from './drawing';
import { drawLever } from './lever';

const props = defineProps<{
  arrows: boolean;
  extras: Extras;
  geometry: boolean;
  left: Arm;
  pitch: number;
  position: number;
  right: Arm;
  section: Section;
  yaw: number;
  zoom: number;
}>();
const emit = defineEmits<{
  distance: [side: number, value: number];
  move: [value: number];
  rotate: [yaw: number, pitch: number];
  scale: [amount: number];
}>();
const canvas = ref<HTMLCanvasElement>();
let observer: ResizeObserver | undefined;
let width = 0;
let height = 0;
let frame = 0;
let before = 0;
let angle = 0;
let speed = 0;
let separation = 0;
let lever: ReturnType<typeof drawLever> | undefined;
let cube: ReturnType<typeof drawCube> | undefined;
const drag = ref('');
let pointer = -1;
let ax = 0;
let ay = 0;
let initial = 0;
let ox = 0;
let oy = 0;
let startPitch = 0;
let startYaw = 0;
function render(time: number) {
  frame = 0;
  const ctx = canvas.value?.getContext('2d');
  if (!ctx || !width || !height) {
    return;
  }
  ctx.clearRect(0, 0, width, height);
  const dt = Math.min(0.05, (time - before) / 1000);
  before = time;
  const targetGap = Number(props.extras.open);
  if (separation !== targetGap) {
    const step = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 1
      : dt / 0.65;
    separation += Math.max(-step, Math.min(step, targetGap - separation));
    redraw();
  }
  const gap = separation ** 2 * (3 - 2 * separation);
  const scale = props.geometry
    ? Math.min(width / (4.55 + 2.65 * gap), (height - 54) / 3.7)
    : Math.min(width / 15.4, height / 7.25);
  const d = new Desk(
    ctx,
    width,
    height,
    props.yaw,
    props.pitch,
    scale * props.zoom,
  );
  if (props.geometry) {
    cube = drawCube(d, props.section, props.extras, gap);
  } else {
    const target = balance(props.left, props.right).angle;
    // 有限位的倾斜示意。用阻尼回弹表现钩码换位后的响应。
    speed += ((target - angle) * 125 - 15 * speed) * dt;
    angle += speed * dt;
    if (Math.abs(speed) + Math.abs(target - angle) > 0.0002) {
      redraw();
    } else {
      angle = target;
    }
    lever = drawLever(d, props.left, props.right, angle, props.arrows);
  }
}
function redraw() {
  if (!frame) {
    frame = requestAnimationFrame(render);
  }
}
function fit() {
  const el = canvas.value;
  if (!el) {
    return;
  }
  width = el.clientWidth;
  height = el.clientHeight;
  const ratio = Math.min(window.devicePixelRatio, 2);
  el.width = Math.round(width * ratio);
  el.height = Math.round(height * ratio);
  el.getContext('2d')?.setTransform(ratio, 0, 0, ratio, 0, 0);
  redraw();
}
function hit(x: number, y: number) {
  if (props.geometry && cube) {
    const ctx = canvas.value?.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.resetTransform();
      const inside = cube.cuts.some(
        (poly) =>
          poly.some((p) => Math.hypot(x - p.x, y - p.y) < 18) ||
          ctx.isPointInPath(shapePath(poly), x, y),
      );
      ctx.restore();
      if (inside) {
        return 'plane';
      }
    }
  }
  if (!props.geometry && lever) {
    const side = lever.arms.findIndex(
      (a) =>
        Math.abs(a.x - x) < a.width / 2 && y > a.top - 23 && y < a.bottom + 12,
    );
    if (side >= 0) {
      return side === 0 ? 'left' : 'right';
    }
  }
  return 'orbit';
}
function start(e: PointerEvent) {
  const el = canvas.value;
  if (!el || pointer >= 0 || e.button !== 0) {
    return;
  }
  pointer = e.pointerId;
  el.setPointerCapture(pointer);
  ox = e.offsetX;
  oy = e.offsetY;
  initial = props.position;
  startYaw = props.yaw;
  startPitch = props.pitch;
  drag.value = hit(ox, oy);
  if (cube) {
    const factor =
      1 / Math.max(...props.section.normal.toArray().map(Math.abs), 0.001);
    const total = props.section.normal
      .toArray()
      .reduce((t, k) => t + Math.abs(k), 0);
    ax = (cube.normal.x - cube.at.x) * total;
    ay = (cube.normal.y - cube.at.y) * total;
    if (Math.hypot(ax, ay) < 64 * factor) {
      ax = 0;
      ay = -height * 0.36;
    }
  }
}
function move(e: PointerEvent) {
  if (pointer < 0) {
    if (canvas.value) {
      canvas.value.style.cursor =
        hit(e.offsetX, e.offsetY) === 'orbit' ? 'grab' : 'move';
    }
    return;
  }
  if (pointer !== e.pointerId) {
    return;
  }
  const x = e.offsetX - ox;
  const y = e.offsetY - oy;
  if (drag.value === 'plane') {
    emit(
      'move',
      Math.round(initial + (100 * (x * ax + y * ay)) / (ax ** 2 + ay ** 2)),
    );
  } else if (drag.value === 'orbit') {
    const limit = props.geometry ? Math.PI : 0.87;
    const min = props.geometry ? -1.4 : 0.04;
    const max = props.geometry ? 1.4 : 0.74;
    emit(
      'rotate',
      Math.max(-limit, Math.min(limit, startYaw - x / 110)),
      Math.max(min, Math.min(max, startPitch + y / 120)),
    );
  } else if (lever) {
    const side = drag.value === 'left' ? 0 : 1;
    let dist = Infinity;
    let pos = 1;
    for (let i = 1; i <= 6; i++) {
      const tick = lever.ticks[6 + (side === 0 ? -i : i)];
      if (tick && Math.abs(tick.x - e.offsetX) < dist) {
        pos = i;
        dist = Math.abs(tick.x - e.offsetX);
      }
    }
    emit('distance', side, pos);
  }
}
function end(e: PointerEvent) {
  if (pointer !== e.pointerId) {
    return;
  }
  pointer = -1;
  drag.value = '';
}
function key(e: KeyboardEvent) {
  if (!['ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowUp'].includes(e.key)) {
    return;
  }
  e.preventDefault();
  const delta = ['ArrowRight', 'ArrowUp'].includes(e.key) ? 1 : -1;
  if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
    emit(
      'rotate',
      Math.min(
        props.geometry ? Math.PI : 0.87,
        Math.max(props.geometry ? -Math.PI : -0.87, props.yaw + 0.08 * delta),
      ),
      props.pitch,
    );
  } else if (props.geometry) {
    emit('move', props.position + delta);
  } else {
    emit('distance', 1, props.right.distance + delta);
  }
}
watch(props, redraw, { deep: true });
onMounted(() => {
  if (canvas.value) {
    observer = new ResizeObserver(fit);
    observer.observe(canvas.value);
    fit();
  }
});
onBeforeUnmount(() => {
  observer?.disconnect();
  cancelAnimationFrame(frame);
});
</script>
<template>
  <canvas
    ref="canvas"
    tabindex="0"
    :aria-label="
      geometry
        ? '拖动橙色截面或按上下键移动切面，左右键旋转'
        : '拖动两侧钩码，或按上下键移动右侧钩码'
    "
    @pointerdown="start"
    @pointermove="move"
    @pointerup="end"
    @pointercancel="end"
    @lostpointercapture="end"
    @wheel.prevent="emit('scale', $event.deltaY > 0 ? -0.07 : 0.07)"
    @keydown="key"
  ></canvas>
</template>
<style scoped>
canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
  cursor: grab;
  outline-offset: -4px;
}

canvas:active {
  cursor: grabbing !important;
}
</style>
