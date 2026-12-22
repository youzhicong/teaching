<script setup lang="ts">
import type { Action, Ray } from './model';

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { brush } from '../mistakes/paint';
import { cx, cy, direction, draw, height, navy, target, width } from './draw';
import { limit, tasks } from './model';
import { measurementColumns, measurementRows } from './record';

const props = defineProps<{
  active: boolean;
  show: 'question' | boolean;
  state: Ray;
}>();
const emit = defineEmits<{ act: [Action] }>();
const canvas = ref<HTMLCanvasElement>();
const dragging = ref(false);
const sheet = ref(false);
defineExpose({ dragging });
let resize: ResizeObserver | undefined;
let view = { x: 0, y: 0, scale: 1 };
let held: undefined | { id: number; kind: 'cursor' | 'source' };
let frame = 0;
let since = 0;
function paint() {
  const el = canvas.value;
  const c = el?.getContext('2d');
  if (!el || !c || !el.clientWidth || !el.clientHeight) {
    return;
  }
  const w = el.clientWidth;
  const h = el.clientHeight;
  c.setTransform(el.width / w, 0, 0, el.height / h, 0, 0);
  const p = brush(c);
  const gradient = c.createLinearGradient(0, 0, w, h);
  gradient.addColorStop(0, navy);
  gradient.addColorStop(1, 'rgb(25 68 77)');
  p.rect(0, 0, w, h, gradient);
  if (
    props.show !== 'question' &&
    (!props.state.points.length || props.state.covered)
  ) {
    p.text(
      '光路 · ' + tasks[props.state.task]?.[0],
      18,
      34,
      'rgb(216 244 243)',
      Math.min(20, w / 36),
      w * 0.33,
      'left',
    );
  }
  c.translate(view.x, view.y);
  c.scale(view.scale, view.scale);
  c.lineCap = 'round';
  const phase = since ? (performance.now() - since) / 770 : 1;
  draw(p, props.state, props.show, phase);
  cancelAnimationFrame(frame);
  if (since && phase < 1 && props.active && !document.hidden) {
    frame = requestAnimationFrame(paint);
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
  if (props.show === 'question') {
    const k = Math.min(w, h) / (height + 12);
    view = { scale: k, x: w / 2 - cx * k, y: h / 2 - cy * k };
    paint();
    return;
  }
  const scale = Math.max(0.01, Math.min((w - 8) / width, (h - 68) / height));
  view = {
    scale,
    x: (w - width * scale) / 2,
    y: 57 + (h - 62 - height * scale) / 2,
  };
  paint();
}
function local(e: PointerEvent) {
  const box = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
  return {
    x: (e.clientX - box.left - view.x) / view.scale,
    y: (e.clientY - box.top - view.y) / view.scale,
  };
}
function down(e: PointerEvent) {
  if (!props.active || held || e.button !== 0) {
    return;
  }
  const { x, y } = local(e);
  const kind = target(props.state, x, y);
  if (kind) {
    held = { id: e.pointerId, kind };
    dragging.value = true;
    canvas.value?.setPointerCapture(e.pointerId);
    move(e);
  }
}
function move(e: PointerEvent) {
  if (!props.active) {
    return;
  }
  const { x, y } = local(e);
  if (held?.id === e.pointerId) {
    const kind = held.kind;
    emit('act', { kind, value: direction(props.state, kind, x, y) });
  } else if (canvas.value) {
    canvas.value.style.cursor = target(props.state, x, y) ? 'grab' : 'default';
  }
}
function cancel() {
  held = undefined;
  dragging.value = false;
}
function end(e: PointerEvent) {
  if (held?.id === e.pointerId) {
    cancel();
  }
}
function review(value: number) {
  emit('act', { kind: 'review', value });
  sheet.value = false;
}
watch(
  () => props.state,
  (s, before) => {
    sheet.value = false;
    if (s.task !== before.task) {
      cancel();
    }
    if (
      s.source !== before.source ||
      s.turn !== before.turn ||
      s.pair !== before.pair ||
      s.covered !== before.covered
    ) {
      since = performance.now();
    }
    paint();
  },
);
watch(
  () => props.active,
  () => {
    cancel();
    sheet.value = false;
    paint();
  },
);
watch(() => props.show, paint);
onMounted(() => {
  resize = new ResizeObserver(fit);
  if (canvas.value) {
    resize.observe(canvas.value);
    fit();
  }
  window.addEventListener('blur', cancel);
});
onBeforeUnmount(() => {
  cancelAnimationFrame(frame);
  resize?.disconnect();
  window.removeEventListener('blur', cancel);
});
</script>
<template>
  <canvas
    ref="canvas"
    class="ray-bench"
    :aria-label="
      show === 'question'
        ? '根据量角盘和入射光预测出射方向'
        : '拖橙色光源，拖黄色游标到光束中心，读取光与法线的夹角'
    "
    @pointerdown="down"
    @pointermove="move"
    @pointerup="end"
    @pointercancel="end"
    @lostpointercapture="end"
  ></canvas>
  <template v-if="state.points.length && active && !state.covered">
    <button class="measurements" :aria-expanded="sheet" @click="sheet = !sheet">
      {{ sheet ? '收起测角表' : `测角表 · ${state.points.length}` }}
    </button>
    <div v-if="sheet" class="ray-sheet" @keydown.esc="sheet = false">
      <table>
        <caption>
          点「复测」回到该组条件 · 同条件订正覆盖原答 · 保留最近
          {{
            limit
          }}
          个测点
        </caption>
        <thead>
          <tr>
            <th v-for="name in measurementColumns" :key="name">{{ name }}</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in measurementRows(state)" :key="i">
            <td v-for="(text, j) in row" :key="j">{{ text }}</td>
            <td><button @click="review(i)">复测</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </template>
</template>
<style scoped>
.ray-bench {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
}

button {
  padding: 6px 10px;
  font: inherit;
  font-weight: bold;
  color: var(--ivory);
  white-space: nowrap;
  cursor: pointer;
  background: var(--accent);
  border: none;
  border-radius: var(--small);
}

.measurements {
  position: absolute;
  top: 18px;
  left: 15px;
  z-index: 4;
  min-width: 145px;
  font-size: 15px;
}

.ray-sheet {
  position: absolute;
  inset: 64px 10px 9px;
  z-index: 4;
  padding: 12px;
  overflow: auto;
  color: var(--ink);
  background: var(--ivory);
  border-radius: var(--small);
}

table {
  width: 100%;
  font-size: clamp(13px, 1.08vw, 18px);
  border-collapse: collapse;
}

caption {
  padding-bottom: 12px;
  color: var(--accent);
}

th,
td {
  padding: 9px 4px;
  text-align: center;
  border-bottom: 1px solid var(--line);
}

th {
  position: sticky;
  top: 0;
  background: var(--mint);
}
</style>
