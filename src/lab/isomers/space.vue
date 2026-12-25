<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';

import { draw } from './spatial';

const props = defineProps<{ bonds: number[]; hydrogen: boolean }>();
const canvas = ref<HTMLCanvasElement>();
const yaw = ref(0.24);
const tilt = ref(0.34);
let drag:
  undefined | { az: number; el: number; id: number; x: number; y: number };
function paint() {
  const c = canvas.value?.getContext('2d');
  if (c) {
    c.setTransform(2, 0, 0, 2, 0, 0);
    draw(c, props.bonds, yaw.value, tilt.value, props.hydrogen);
  }
}
onMounted(paint);
watch([yaw, tilt, () => props.hydrogen, () => props.bonds], paint);
function turn(a: number, t: number) {
  yaw.value = a;
  tilt.value = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, t));
}
function pointer(e: PointerEvent) {
  const el = canvas.value;
  if (!el || !e.isPrimary) {
    return;
  }
  if (e.type === 'pointerdown') {
    if (e.button !== 0) {
      return;
    }
    el.focus({ preventScroll: true });
    el.setPointerCapture(e.pointerId);
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      az: yaw.value,
      el: tilt.value,
    };
  }
  if (drag && drag.id === e.pointerId) {
    turn(
      drag.az + (drag.x - e.clientX) * 0.011,
      drag.el + (e.clientY - drag.y) * 0.011,
    );
  }
}
function key(e: KeyboardEvent) {
  if (e.altKey || e.ctrlKey || e.metaKey) {
    return;
  }
  const controls: Record<string, number[]> = {
    ArrowUp: [0, 0.14],
    ArrowDown: [0, -0.14],
    ArrowLeft: [-0.14, 0],
    ArrowRight: [0.14, 0],
  };
  const move = controls[e.key];
  if (Array.isArray(move)) {
    e.stopPropagation();
    e.preventDefault();
    turn(yaw.value + (move[0] ?? 0), tilt.value + (move[1] ?? 0));
  }
}
</script>
<template>
  <canvas
    ref="canvas"
    class="iso-rig space"
    aria-label="戊烷球棍模型，拖动或用方向键旋转"
    tabindex="0"
    width="1640"
    height="828"
    @pointerdown.prevent="pointer"
    @pointermove="pointer"
    @pointerup="drag = undefined"
    @lostpointercapture="drag = undefined"
    @keydown="key"
  />
</template>
<style scoped>
.space {
  width: 100%;
  height: 100%;
  touch-action: none;
  cursor: grab;
  object-fit: contain;
  border-radius: var(--small);
}

.space:active {
  cursor: grabbing;
}
</style>
