<script setup lang="ts">
import type { Action, Hit, View } from './draw';
import type { Setup } from './model';

import { onMounted, ref, watch } from 'vue';

import { draw, height, width } from './draw';

const props = defineProps<{
  masked: boolean;
  readonly?: boolean;
  s: Setup;
  view: View;
}>();
const emit = defineEmits<{ edit: [Action]; rotate: [View] }>();
const canvas = ref<HTMLCanvasElement>();
let hits: Hit[] = [];
function paint() {
  const ctx = canvas.value?.getContext('2d');
  if (ctx) {
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    hits = draw(ctx, props.s, props.view, props.masked, !!props.readonly);
  }
}
onMounted(paint);
watch(() => [props.s, props.view, props.masked], paint, {
  deep: true,
  flush: 'post',
});
let drag:
  | undefined
  | {
      action?: Action;
      id: number;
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
      action: hit?.action,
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
    if (!drag.moved && drag.action) {
      emit('edit', drag.action);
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
  } else if (!props.readonly && e.key === 'Enter') {
    emit('edit', 'bond');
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
    class="cb-rig"
    :aria-label="
      readonly ? '旋转分子对照模型' : '旋转碳键模型，按回车键切换碳碳键'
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
.cb-rig {
  display: block;
  width: 100%;
  touch-action: none;
  cursor: grab;
  object-fit: contain;
}

.cb-rig:active {
  cursor: grabbing;
}
</style>
