<script setup lang="ts">
import type { Release } from './draw';
import type { Cylinder, Operation } from './model';

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { brush, ink } from '../mistakes/paint';
import {
  draw,
  eyeAt,
  eyeFromY,
  height,
  stoneX,
  stoneY,
  width,
  yAt,
} from './draw';
import { airVolume, lifted, read, stoneHeight } from './model';

const props = defineProps<{
  active: boolean;
  show: boolean;
  state: Cylinder;
}>();
const emit = defineEmits<{ act: [Operation] }>();
const canvas = ref<HTMLCanvasElement>();
const moving = ref(false);
defineExpose({ moving });
let resize: ResizeObserver | undefined;
let frame = 0;
let view = { x: 0, y: 0, scale: 1 };
let drag: undefined | { index: number; kind: 'eye' | 'stone'; offset: number };
function paint(s = props.state, phase = 1, release?: Release) {
  const el = canvas.value;
  const c = el?.getContext('2d');
  if (!el || !c || !el.clientWidth || !el.clientHeight) {
    return;
  }
  const w = el.clientWidth;
  const h = el.clientHeight;
  c.setTransform(el.width / w, 0, 0, el.height / h, 0, 0);
  const bg = c.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, 'rgb(243 249 242)');
  bg.addColorStop(0.81, 'rgb(202 225 225)');
  bg.addColorStop(0.82, 'rgb(247 231 208)');
  bg.addColorStop(1, 'rgb(226 206 178)');
  c.lineCap = 'round';
  const pen = brush(c);
  pen.rect(0, 0, w, h, bg);
  pen.text(
    s.mode === 'density' ? '量筒排水 · 50 mL' : '量筒取水 · 50 mL',
    16,
    32,
    ink,
    Math.min(19, w / 39),
    w * 0.33,
    'left',
  );
  c.translate(view.x, view.y);
  c.scale(view.scale, view.scale);
  draw(pen, s, props.show && !moving.value, phase, release);
}
function fit() {
  const el = canvas.value;
  if (!el?.clientWidth || !el.clientHeight) {
    return;
  }
  const w = el.clientWidth;
  const h = el.clientHeight;
  const dpr = Math.min(2, devicePixelRatio);
  el.width = Math.round(w * dpr);
  el.height = Math.round(h * dpr);
  const scale = Math.max(0.01, Math.min((w - 8) / width, (h - 68) / height));
  view = {
    scale,
    x: (w - width * scale) / 2,
    y: 57 + (h - 62 - height * scale) / 2,
  };
  paint();
}
function point(e: PointerEvent) {
  const rect = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
  const x = (e.clientX - rect.left - view.x) / view.scale;
  const y = (e.clientY - rect.top - view.y) / view.scale;
  const eye = eyeAt(props.state);
  if (Math.abs(x - eye.x) < 60 && Math.abs(y - eye.y) < 42) {
    return { kind: 'eye' as const, y, offset: y - eye.y };
  }
  if (
    props.state.mode === 'density' &&
    Math.abs(x - stoneX) < 45 &&
    Math.abs(y - stoneY(props.state)) < 55
  ) {
    return { kind: 'stone' as const, y, offset: y - stoneY(props.state) };
  }
  return { kind: undefined, y, offset: 0 };
}
function down(e: PointerEvent) {
  if (!props.active || moving.value || drag || e.button !== 0) {
    return;
  }
  const { kind, offset } = point(e);
  if (kind) {
    drag = { index: e.pointerId, kind, offset };
    canvas.value?.setPointerCapture(e.pointerId);
  }
}
function move(e: PointerEvent) {
  if (!canvas.value || !props.active) {
    return;
  }
  const { y, kind } = point(e);
  canvas.value.style.cursor = drag || kind ? 'ns-resize' : 'default';
  if (drag?.index !== e.pointerId) {
    return;
  }
  const pos = y - drag.offset;
  if (drag.kind === 'eye') {
    emit('act', { kind: 'eye', eye: eyeFromY(props.state, pos) });
  } else {
    const bottom = (yAt(0) - pos) / (yAt(0) - yAt(1)) - stoneHeight / 2;
    emit('act', {
      kind: 'lower',
      value: Math.max(2, Math.min(lifted, Math.round(bottom))),
    });
  }
}
function finish() {
  drag = undefined;
}
function stop() {
  cancelAnimationFrame(frame);
  moving.value = false;
}
watch(
  () => props.state,
  (s, before) => {
    stop();
    const spilled = s.lost > before.lost;
    const travel = Math.abs(s.bottom - before.bottom);
    const released =
      before.bubbles &&
      !s.bubbles &&
      !travel &&
      before.water === s.water &&
      before.lost === s.lost
        ? read(before).fraction
        : 0;
    if (!props.active || (!spilled && !released && (drag || travel < 5))) {
      paint();
      return;
    }
    const begin = performance.now();
    const duration = spilled || released ? 950 : 470;
    function step(now: number) {
      const progress = Math.min(1, (now - begin) / duration);
      const d = Math.min(1, progress * (spilled ? 1.65 : 1));
      const bottom =
        before.bottom + (s.bottom - before.bottom) * d * d * (3 - 2 * d);
      moving.value = progress < 1;
      // 气泡脱离后仍在液面下占体积。仅动画帧将其等效为水量，终态和记录使用原始测量值。
      if (released && moving.value) {
        const air = airVolume * released * Math.min(1, (1 - progress) / 0.3);
        paint({ ...s, water: s.water + air }, 1, {
          fraction: released,
          progress,
        });
      } else if (spilled && moving.value) {
        const frameState = { ...s, bottom, lost: before.lost };
        const t = read(frameState);
        const lost = Math.min(
          s.lost,
          Math.max(before.lost, s.water + t.displaced - t.level),
        );
        paint({ ...frameState, lost }, Math.max(0, (progress - 0.45) / 0.55));
      } else {
        paint({ ...s, bottom });
      }
      if (moving.value) {
        frame = requestAnimationFrame(step);
      }
    }
    step(begin);
  },
);
watch(
  () => props.active,
  () => {
    finish();
    stop();
    paint();
  },
);
watch(
  () => props.show,
  () => paint(),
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
  stop();
});
</script>
<template>
  <canvas
    ref="canvas"
    class="cylinder-bench"
    aria-label="量筒、液面放大图和观察视线，支持鼠标拖动及下方按钮操作"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="finish"
    @pointercancel="finish"
    @lostpointercapture="finish"
  ></canvas>
</template>
<style scoped>
.cylinder-bench {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
}
</style>
