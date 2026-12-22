<script setup lang="ts">
import type { Operation, Probe } from './model';

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { brush, ink } from '../mistakes/paint';
import {
  center,
  draw,
  height,
  point,
  stem,
  top,
  unitX,
  unitY,
  width,
} from './draw';
import { tasks } from './model';
import { pointColumns, pointRows } from './record';

const props = defineProps<{
  active: boolean;
  probe: Probe;
  running: boolean;
  show: boolean;
}>();
const emit = defineEmits<{ act: [Operation] }>();
const canvas = ref<HTMLCanvasElement>();
const sheet = ref(false);
watch(
  () => [props.probe, props.active, props.running],
  () => {
    sheet.value = false;
  },
);
let resize: ResizeObserver | undefined;
let view = { scale: 1, x: 0, y: 0 };
let drag: undefined | { id: number; x: number; y: number };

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
    '温度计 · ' + tasks[props.probe.task][0],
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
  draw(p, props.probe, props.show, props.probe.elapsed * 0.11);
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
  const bounds = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
  const x = (e.clientX - bounds.left - view.x) / view.scale;
  const y = (e.clientY - bounds.top - view.y) / view.scale;
  const pos = point(props.probe);
  const hit =
    Math.abs(x - pos.x) < 28 && y >= pos.y - stem - 10 && y <= pos.y + 22;
  return { x, y, pos, hit };
}
function down(e: PointerEvent) {
  if (!props.active || drag || e.button !== 0) {
    return;
  }
  const { x, y, hit, pos } = local(e);
  if (hit) {
    canvas.value?.setPointerCapture(e.pointerId);
    drag = { x: x - pos.x, y: y - pos.y, id: e.pointerId };
  }
}
function move(e: PointerEvent) {
  if (!canvas.value || !props.active) {
    return;
  }
  const { x, y, hit } = local(e);
  canvas.value.style.cursor = drag ? 'grabbing' : 'default';
  if (!drag && hit) {
    canvas.value.style.cursor = 'grab';
  }
  if (drag?.id === e.pointerId) {
    emit('act', {
      kind: 'move',
      x: Math.max(
        -100,
        Math.min(100, Math.round((x - drag.x - center) / unitX)),
      ),
      depth: Math.max(0, Math.min(100, Math.round((y - drag.y - top) / unitY))),
    });
  }
}
function finish() {
  drag = undefined;
}
watch(() => [props.probe, props.show, props.running], paint);
watch(
  () => props.active,
  () => {
    finish();
    fit();
  },
  { flush: 'post' },
);
onMounted(() => {
  resize = new ResizeObserver(fit);
  if (canvas.value) {
    resize.observe(canvas.value);
    fit();
  }
});
onBeforeUnmount(() => resize?.disconnect());
</script>
<template>
  <div v-if="probe.points.length && !running && active" class="probe-log">
    <button :aria-expanded="sheet" @click="sheet = !sheet">
      {{ sheet ? '收起测温表' : `测温表 · ${probe.points.length}` }}
    </button>
    <div v-if="sheet" class="probe-sheet" @keydown.esc="sheet = false">
      <table>
        <caption>
          小组连续测温 · 同一时刻保留最新作答
        </caption>
        <thead>
          <tr>
            <th v-for="title in pointColumns" :key="title">{{ title }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in pointRows(probe)" :key="i">
            <td v-for="(value, j) in row" :key="j">{{ value }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
  <canvas
    ref="canvas"
    class="thermometer-bench"
    aria-label="拖动温度计，观察液柱刻度和温度随时间的变化"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="finish"
    @pointercancel="finish"
    @lostpointercapture="finish"
  ></canvas>
</template>
<style scoped>
.probe-log button {
  position: absolute;
  top: 17px;
  left: 11px;
  z-index: 4;
  min-width: max(23%, 160px);
  padding: 6px 12px;
  font: inherit;
  font-size: 15px;
  font-weight: bold;
  color: var(--ivory);
  cursor: pointer;
  background: var(--accent);
  border: 0;
  border-radius: var(--small);
}

.probe-sheet {
  position: absolute;
  inset: 62px 10px 10px;
  z-index: 4;
  padding: 12px;
  overflow: auto;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

table {
  width: 100%;
  font-size: clamp(13px, 1vw, 18px);
  border-collapse: collapse;
}

caption {
  padding: 10px;
  font-size: 1.1em;
  font-weight: bold;
  color: var(--accent);
}

th,
td {
  padding: 10px 3px;
  text-align: center;
  border-bottom: 1px solid var(--line);
}

th {
  position: sticky;
  top: 0;
  background: var(--mint);
}

.probe-sheet td:nth-child(4) {
  font-weight: bold;
  color: var(--accent);
}

.thermometer-bench {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
}
</style>
