<script setup lang="ts">
import type { Hit, View } from './draw';
import type { Setup } from './model';

import { onMounted, ref, watch } from 'vue';

import { draw, height, width } from './draw';

const props = defineProps<{
  progress: null | number;
  readonly?: boolean;
  s: Setup;
  view: View;
}>();
const emit = defineEmits<{ flip: [number]; rotate: [View] }>();
const canvas = ref<HTMLCanvasElement>();
let hits: Hit[] = [];
function paint() {
  const ctx = canvas.value?.getContext('2d');
  if (ctx) {
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    hits = draw(ctx, props.s, props.view, props.progress);
  }
}
onMounted(paint);
watch(() => [props.s, props.view, props.progress], paint, {
  deep: true,
  flush: 'post',
});
let drag:
  | undefined
  | {
      id: number;
      index?: number;
      moved: boolean;
      start: View;
      x: number;
      y: number;
    };
function turn(yaw: number, tilt: number) {
  emit('rotate', {
    yaw,
    tilt: Math.max(-Math.PI / 2, Math.min(Math.PI / 2, tilt)),
  });
}
function pointer(e: PointerEvent) {
  const el = canvas.value;
  if (!el || !e.isPrimary) {
    return;
  }
  const box = el.getBoundingClientRect();
  const scale = Math.min(box.width / width, box.height / height);
  const x = (e.clientX - box.left - box.width / 2) / scale + width / 2;
  const y = (e.clientY - box.top - box.height / 2) / scale + height / 2;
  const hit = props.readonly
    ? undefined
    : hits.find((h) => Math.hypot(h.x - x, h.y - y) < 25);
  if (e.type === 'pointerdown') {
    if (e.button !== 0) {
      return;
    }
    el.focus({ preventScroll: true });
    el.setPointerCapture(e.pointerId);
    drag = {
      id: e.pointerId,
      start: props.view,
      index: hit?.index,
      x,
      y,
      moved: false,
    };
  }
  if (!drag || drag.id !== e.pointerId) {
    el.style.cursor = hit ? 'pointer' : 'grab';
    return;
  }
  const dx = x - drag.x;
  const dy = y - drag.y;
  if (drag.moved || Math.hypot(dx, dy) * scale > 4) {
    drag.moved = true;
    el.style.cursor = 'grabbing';
    turn(drag.start.yaw - dx * 0.009, drag.start.tilt + dy * 0.009);
  }
  if (e.type === 'pointerup') {
    if (!drag.moved && drag.index !== undefined) {
      emit('flip', drag.index);
    }
    el.style.cursor = 'grab';
    drag = undefined;
  }
}
function key(e: KeyboardEvent) {
  if (e.altKey || e.ctrlKey || e.metaKey) {
    return;
  }
  const { yaw, tilt } = props.view;
  const controls: Record<string, [number, number]> = {
    ArrowUp: [yaw, tilt + 0.14],
    ArrowDown: [yaw, tilt - 0.14],
    ArrowLeft: [yaw - 0.14, tilt],
    ArrowRight: [yaw + 0.14, tilt],
  };
  const move = controls[e.key];
  if (Array.isArray(move)) {
    turn(...move);
  } else if (
    !props.readonly &&
    ['1', '2', '3'].includes(e.key) &&
    Number(e.key) <= props.s.directions.length
  ) {
    emit('flip', Number(e.key) - 1);
  } else {
    return;
  }
  e.stopPropagation();
  e.preventDefault();
}
</script>
<template>
  <canvas
    ref="canvas"
    class="dp-rig"
    :aria-label="
      readonly ? '旋转分子对照模型' : '旋转分子模型，按数字键切换各键偏向'
    "
    tabindex="0"
    :width="width * 2"
    :height="height * 2"
    @pointerdown.prevent="pointer"
    @pointermove="pointer"
    @pointerup="pointer"
    @pointercancel="drag = undefined"
    @lostpointercapture="drag = undefined"
    @keydown="key"
  />
</template>
<style scoped>
.dp-rig {
  display: block;
  width: 100%;
  touch-action: none;
  cursor: grab;
  object-fit: contain;
}

.dp-rig:active {
  cursor: grabbing;
}
</style>
