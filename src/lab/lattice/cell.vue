<script setup lang="ts">
import type { Hit, View } from './draw';
import type { Work } from './model';

import { onMounted, ref, watch } from 'vue';

import { at, draw, height, width } from './draw';
import { lattice, titles } from './model';

const props = defineProps<{ readonly?: boolean; s: Work; view: View }>();
const emit = defineEmits<{
  focus: [id: number];
  pick: [id: number];
  rotate: [yaw: number, tilt: number];
}>();
const canvas = ref<HTMLCanvasElement>();
let hits: Hit[] = [];
let buffer: CanvasRenderingContext2D | null = null;
function paint() {
  const c = canvas.value?.getContext('2d');
  if (!c || !buffer) {
    return;
  }
  c.setTransform(2, 0, 0, 2, 0, 0);
  hits = draw(c, buffer, props.s, props.view);
}
onMounted(() => {
  const tmp = document.createElement('canvas');
  tmp.width = 320;
  tmp.height = 320;
  buffer = tmp.getContext('2d');
  paint();
});
watch(() => [props.s, props.view], paint, { deep: true, flush: 'post' });
let drag:
  | undefined
  | {
      hit?: number;
      id: number;
      rotated: boolean;
      tilt: number;
      x: number;
      y: number;
      yaw: number;
    };
function pointer(e: PointerEvent) {
  const el = canvas.value;
  if (!el || !e.isPrimary) {
    return;
  }
  const box = el.getBoundingClientRect();
  const scale = Math.min(box.width / width, box.height / height);
  const x = (e.clientX - box.left - box.width / 2) / scale + width / 2;
  const y = (e.clientY - box.top - box.height / 2) / scale + height / 2;
  if (e.type === 'pointerdown') {
    if (e.button !== 0) {
      return;
    }
    el.focus({ preventScroll: true });
    el.setPointerCapture(e.pointerId);
    drag = {
      id: e.pointerId,
      x,
      y,
      yaw: props.view.yaw,
      tilt: props.view.tilt,
      rotated: false,
      hit: at(hits, x, y),
    };
  }
  if (!drag || drag.id !== e.pointerId) {
    el.style.cursor =
      !props.readonly && at(hits, x, y) !== undefined ? 'pointer' : 'grab';
    return;
  }
  const dx = x - drag.x;
  const dy = y - drag.y;
  if (drag.rotated || Math.hypot(dx, dy) * scale > 4) {
    drag.rotated = true;
    el.style.cursor = 'grabbing';
    emit('rotate', drag.yaw - dx * 0.35, drag.tilt + dy * 0.35);
  }
  if (e.type === 'pointerup') {
    if (!drag.rotated && !props.readonly && drag.hit !== undefined) {
      emit('pick', drag.hit);
    }
    drag = undefined;
    el.style.cursor = 'grab';
  }
}
function key(e: KeyboardEvent) {
  if (e.altKey || e.ctrlKey || e.metaKey) {
    return;
  }
  const { yaw, tilt } = props.view;
  const delta = e.shiftKey ? 1 : 8;
  const angles: Record<string, [number, number]> = {
    ArrowLeft: [yaw - delta, tilt],
    ArrowRight: [yaw + delta, tilt],
    ArrowUp: [yaw, tilt + delta],
    ArrowDown: [yaw, tilt - delta],
  };
  const angle = angles[e.key];
  if (Array.isArray(angle)) {
    emit('rotate', ...angle);
  } else if (!props.readonly && ['[', ']'].includes(e.key)) {
    const list = lattice(props.s.kind).sites.filter(
      (p) => !props.view.filter || p.place === props.view.filter,
    );
    const i = list.findIndex((p) => p.id === props.s.focus);
    const next =
      list[(i + list.length + (e.key === '[' ? -1 : 1)) % list.length];
    if (next) {
      emit('focus', next.id);
    }
  } else if (!props.readonly && [' ', 'Enter'].includes(e.key)) {
    if (!e.repeat) {
      emit('pick', props.s.focus);
    }
  } else {
    return;
  }
  e.preventDefault();
  e.stopPropagation();
}
</script>
<template>
  <canvas
    ref="canvas"
    class="cell"
    tabindex="0"
    :width="width * 2"
    :height="height * 2"
    :aria-label="`${titles[s.kind]}晶胞模型`"
    :aria-description="
      readonly
        ? '拖动或按方向键同步旋转'
        : '拖动或按方向键旋转，用方括号键选粒子，空格圈选'
    "
    @pointerdown.prevent="pointer"
    @pointermove="pointer"
    @pointerup="pointer"
    @pointercancel="drag = undefined"
    @lostpointercapture="drag = undefined"
    @keydown="key"
  ></canvas>
</template>
<style scoped>
.cell {
  display: block;
  width: 100%;
  height: auto;
  touch-action: none;
  cursor: grab;
  user-select: none;
  object-fit: contain;
  border-radius: var(--small);
}

.cell:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
</style>
