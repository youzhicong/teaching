<script setup lang="ts">
import type { Desk, Index, Operation, Target } from './model';
import type { Flight } from './use-colorimetry';

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { brush, ink } from '../mistakes/paint';
import { draw, height, hit, pipette, width } from './draw';
import { canAnswer, tasks } from './model';

const props = defineProps<{
  active: boolean;
  flight?: Flight;
  guess?: '' | number;
  show: boolean;
  state: Desk;
}>();
const emit = defineEmits<{
  act: [Operation];
  hint: [string];
  pick: [number];
}>();
const canvas = ref<HTMLCanvasElement>();
const dragging = ref(false);
defineExpose({ dragging });
let resize: ResizeObserver | undefined;
let view = { scale: 1, x: 0, y: 0 };
let drag: undefined | { id: number; index: Index; x: number; y: number };

function paint() {
  const el = canvas.value;
  const c = el?.getContext('2d');
  if (!el || !c || !el.clientWidth || !el.clientHeight) {
    return;
  }
  const w = el.clientWidth;
  const h = el.clientHeight;
  c.setTransform(el.width / w, 0, 0, el.height / h, 0, 0);
  const bg = c.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, 'rgb(242 249 242)');
  bg.addColorStop(0.81, 'rgb(198 224 227)');
  bg.addColorStop(0.82, 'rgb(250 235 212)');
  bg.addColorStop(1, 'rgb(225 205 175)');
  const p = brush(c);
  p.rect(0, 0, w, h, bg);
  p.text(
    '比色 · ' + tasks[props.state.task][0],
    16,
    32,
    ink,
    Math.min(19, w / 39),
    w * 0.32,
    'left',
  );
  c.translate(view.x, view.y);
  c.scale(view.scale, view.scale);
  c.lineCap = 'round';
  draw(p, props.state, props.show, props.flight, props.guess);
  if (drag) {
    pipette(p, drag.x, drag.y, true, false);
  }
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
function local(e: PointerEvent) {
  const r = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
  const x = (e.clientX - r.left - view.x) / view.scale;
  const y = (e.clientY - r.top - view.y) / view.scale;

  return { x, y, target: hit(x, y) };
}
function test(index: Index, target: Target) {
  if (target !== 'paper' && props.state.rows[index][target]) {
    emit('hint', '该孔已检验。点「重做本杯」换用新的一套。');
    return;
  }
  emit('act', { kind: 'test', index, target });
}
function down(e: PointerEvent) {
  if (!props.active || props.flight || drag || e.button !== 0) {
    return;
  }
  const { x, y, target } = local(e);
  if (!target) {
    return;
  }
  if (target.kind === 'band') {
    if (!canAnswer(props.state.rows[props.state.selected])) {
      emit('hint', '先在一张新试纸上滴样，再对照色卡。');
      return;
    }
    emit('pick', target.value);
  } else if (target.kind === 'test') {
    test(target.index, target.target);
  } else {
    drag = { id: e.pointerId, index: target.index, x, y };
    canvas.value?.setPointerCapture(e.pointerId);
    dragging.value = true;
    paint();
  }
}
function move(e: PointerEvent) {
  const { x, y, target } = local(e);
  if (canvas.value) {
    canvas.value.style.cursor = target ? 'pointer' : 'default';
  }
  if (drag?.id === e.pointerId) {
    drag.x = x;
    drag.y = y;
    paint();
  }
}
function cancel() {
  drag = undefined;
  dragging.value = false;
  paint();
}
function drop(e: PointerEvent) {
  if (drag?.id !== e.pointerId) {
    return;
  }
  const { target } = local(e);
  const index = drag.index;
  cancel();
  if (target?.kind === 'test' && target.index === index) {
    test(index, target.target);
  } else if (target?.kind === 'cup' && target.index === index) {
    emit('act', { kind: 'take', index });
  } else {
    emit('hint', '请把样滴拖到同一杯下方的试纸或指示剂孔。');
  }
}
watch(() => [props.flight, props.show, props.guess], paint);
watch(() => [props.state, props.active], cancel, { flush: 'post' });
onMounted(() => {
  resize = new ResizeObserver(fit);
  if (canvas.value) {
    resize.observe(canvas.value);
    fit();
  }
  window.addEventListener('blur', cancel);
});
onBeforeUnmount(() => {
  resize?.disconnect();
  window.removeEventListener('blur', cancel);
});
</script>
<template>
  <canvas
    ref="canvas"
    class="color-bench"
    aria-label="从样品杯拖一滴到本杯下方的试纸或指示剂孔，点击比色卡选择色阶"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="drop"
    @pointercancel="cancel"
    @lostpointercapture="cancel"
  ></canvas>
</template>
<style scoped>
.color-bench {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
}
</style>
