<script setup lang="ts">
import type { Apparatus, Side } from './apparatus';
import type { Pin } from './lab-renderer';

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { advance, atRest, detach, hang } from './apparatus';
import { apparatusView } from './lab-renderer';

const props = defineProps<{
  guides: boolean;
  held: boolean;
  locked: boolean;
}>();
const emit = defineEmits<{
  message: [value: string];
  settled: [value: boolean];
}>();
const rig = defineModel<Apparatus>({ required: true });
const canvas = ref<HTMLCanvasElement>();
let resize: ResizeObserver;
let size = { width: 0, height: 0 };
let motion = { angle: 0, speed: 0 };
const view = { yaw: 0.085, pitch: 0.22, angle: 0, hover: 0, guides: false };
let projected: ReturnType<typeof apparatusView> | undefined;
let frame = 0;
let before = 0;
let dragging: 'nut' | 'view' | Side | undefined;
let start = { x: 0, y: 0, trim: 0, yaw: 0, pitch: 0 };
let down: Pin | undefined;
let settled = false;
function render(time: number) {
  frame = 0;
  const ctx = canvas.value?.getContext('2d');
  if (!ctx || !size.width || !size.height) {
    return;
  }
  const dt = Math.max(0.001, Math.min(0.07, (time - before) / 1000));
  before = time;
  motion = props.held ? { angle: 0, speed: 0 } : advance(rig.value, motion, dt);
  const stable = props.held || atRest(rig.value, motion);
  if (stable !== settled) {
    settled = stable;
    emit('settled', stable);
  }
  view.angle = motion.angle;
  view.guides = props.guides;
  ctx.clearRect(0, 0, size.width, size.height);
  projected = apparatusView(ctx, size.width, size.height, rig.value, view);
  if (!stable) {
    redraw();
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
  const ratio = Math.min(2, window.devicePixelRatio);
  size = { width: el.clientWidth, height: el.clientHeight };
  el.width = Math.round(size.width * ratio);
  el.height = Math.round(size.height * ratio);
  el.getContext('2d')?.setTransform(ratio, 0, 0, ratio, 0, 0);
  redraw();
}
function hit(x: number, y: number) {
  if (!projected) {
    return;
  }
  const s = projected.s;
  return projected.pins.find((pin) => {
    const arm = rig.value[pin.side];
    const tail =
      arm.distance === pin.index && arm.count
        ? (1.05 + arm.count * 0.52) * s
        : 0.54 * s;
    return (
      Math.abs(x - pin.x) < 0.49 * s &&
      y >= pin.y - 0.82 * s &&
      y <= pin.y + tail
    );
  });
}
function begin(e: PointerEvent) {
  if (e.button !== 0 || !projected || props.locked) {
    return;
  }
  canvas.value?.setPointerCapture(e.pointerId);
  const { offsetX: x, offsetY: y } = e;
  start = { x, y, trim: rig.value.trim, yaw: view.yaw, pitch: view.pitch };
  down = hit(x, y);
  if (down) {
    if (rig.value.trim !== 0) {
      emit('message', '先调节右端螺母，让空杆在水平位置平衡。');
      return;
    }
    dragging = down.side;
  } else if (
    Math.hypot(projected.knob.x - x, projected.knob.y - y) <
      projected.s * 0.7 &&
    rig.value.mounted
  ) {
    if (props.held || rig.value.left.count || rig.value.right.count) {
      emit('message', '请先松手并取下全部钩码，再调节空杆。');
      return;
    }
    dragging = 'nut';
  } else {
    dragging = 'view';
  }
}
function move(e: PointerEvent) {
  if (!projected || props.locked) {
    return;
  }
  const { offsetX: x, offsetY: y } = e;
  const dx = x - start.x;
  const dy = y - start.y;
  if (dragging === 'view') {
    view.yaw = Math.max(-0.73, Math.min(0.73, start.yaw - dx / 220));
    view.pitch = Math.max(0.04, Math.min(0.52, start.pitch + dy / 320));
  } else if (dragging === 'nut') {
    const trim = Math.min(3, Math.max(-3, start.trim + Math.round(dx / 14)));
    if (trim !== rig.value.trim) {
      rig.value = { ...rig.value, trim };
    }
  } else if (dragging && Math.abs(dx) > 5) {
    const side = dragging;
    const arm = rig.value[side];
    const pin = projected.pins.find(
      (p) => p.side === side && Math.abs(p.x - x) <= projected!.s * 0.5,
    );
    if (pin && pin.index !== arm.distance) {
      rig.value = hang(rig.value, side, pin.index, true);
    }
  } else {
    const pin = hit(x, y);
    view.hover = pin ? pin.sign * pin.index : 0;
  }
  redraw();
}
function end(e: PointerEvent) {
  if (
    down &&
    dragging === down.side &&
    Math.hypot(e.offsetX - start.x, e.offsetY - start.y) < 5
  ) {
    rig.value = hang(rig.value, down.side, down.index);
  }
  clear();
}
function clear() {
  dragging = undefined;
  down = undefined;
  view.hover = 0;
  redraw();
}
function remove(e: MouseEvent) {
  if (props.locked) {
    return;
  }
  const pin = hit(e.offsetX, e.offsetY);
  if (pin && rig.value[pin.side].distance === pin.index) {
    rig.value = detach(rig.value, pin.side);
  }
}
function home() {
  view.yaw = 0;
  view.pitch = 0.16;
  redraw();
}
watch(
  [rig, () => props.held],
  () => {
    settled = false;
    emit('settled', false);
    before = performance.now() - 16;
    redraw();
  },
  { deep: true },
);
watch(() => props.guides, redraw);
onMounted(() => {
  resize = new ResizeObserver(fit);
  if (canvas.value) {
    resize.observe(canvas.value);
  }
  fit();
});
onBeforeUnmount(() => {
  cancelAnimationFrame(frame);
  resize?.disconnect();
});
function snapshot() {
  return { yaw: view.yaw, pitch: view.pitch };
}
function restore(angles: ReturnType<typeof snapshot>) {
  Object.assign(view, angles);
  redraw();
}
defineExpose({ home, snapshot, restore });
</script>
<template>
  <canvas
    ref="canvas"
    aria-label="杠杆实验仪，点挂孔添加，拖动钩码换位，右键取下"
    @pointerdown="begin"
    @pointermove="move"
    @pointerup="end"
    @pointercancel="clear"
    @lostpointercapture="clear"
    @contextmenu.prevent="remove"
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
}

canvas:active {
  cursor: grabbing;
}
</style>
