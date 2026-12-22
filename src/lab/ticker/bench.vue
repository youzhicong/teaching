<script setup lang="ts">
import type { Action, Mark, Tape } from './model';

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { brush, ink } from '../mistakes/paint';
import { draw, height, pins, scale, snap, target, width } from './draw';
import { pointColumns, pointRows } from './record';

const props = defineProps<{
  active: boolean;
  phase?: number;
  playing?: boolean;
  show: 'history' | 'question' | boolean;
  state: Tape;
}>();
const emit = defineEmits<{ act: [Action] }>();
const canvas = ref<HTMLCanvasElement>();
const sheet = ref(false);
const dragging = ref(false);
defineExpose({ dragging });
let resize: ResizeObserver | undefined;
let view = { x: 0, y: 0, scale: 1 };
const zoom = ref(false);
const plot = ref(false);
let held:
  | undefined
  | {
      id: number;
      key: 'seek' | Mark;
      lens: ReturnType<typeof scale>;
      offset: number;
    };
function lens() {
  return held?.lens ?? scale(props.state, zoom.value);
}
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
  const gradient = c.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, ink);
  gradient.addColorStop(1, 'rgb(15 78 80)');
  p.rect(0, 0, w, h, gradient);
  c.translate(view.x, view.y);
  c.scale(view.scale, view.scale);
  c.lineCap = 'round';
  draw(p, props.state, lens(), props.phase ?? 0, props.show, plot.value);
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
  const top = typeof props.show === 'string' ? 0 : 58;
  const scale = Math.max(
    0.01,
    Math.min((w - 8) / width, (h - top - 8) / height),
  );
  view = {
    scale,
    x: (w - width * scale) / 2,
    y: top + (h - top - height * scale) / 2,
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
  if (!props.active || held || e.button !== 0 || plot.value) {
    return;
  }
  const { x, y } = local(e);
  const view = lens();
  const key = target(props.state, view, x, y);
  if (!key) {
    return;
  }
  const pin = pins(props.state, view).find((item) => item.m === key);
  held = {
    id: e.pointerId,
    key,
    offset: pin && y < 278 ? pin.handle - pin.x : 0,
    lens: view,
  };
  dragging.value = true;
  canvas.value?.setPointerCapture(e.pointerId);
  if (key === 'seek') {
    move(e);
  }
}
function move(e: PointerEvent) {
  if (!props.active || !held || held.id !== e.pointerId) {
    return;
  }
  const { key, lens, offset } = held;
  const value = snap(props.state, lens, key, local(e).x - offset);
  if (value !== (key === 'seek' ? props.state.tick : props.state[key])) {
    emit('act', { kind: key, value });
  }
}
function cancel() {
  held = undefined;
  dragging.value = false;
  paint();
}
watch([() => props.state.task, () => props.active], () => {
  sheet.value = false;
  plot.value = false;
  zoom.value = false;
  cancel();
});
watch(
  () => props.playing,
  () => {
    sheet.value = false;
  },
);
watch(
  () => [props.phase, props.state, props.show, zoom.value, plot.value],
  paint,
);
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
    class="tape-bench"
    :class="{ drag: active && !plot }"
    aria-label="拖动车头回放，拖纸带上的字母标记取点"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="cancel"
    @pointercancel="cancel"
    @lostpointercapture="cancel"
  ></canvas>
  <template v-if="typeof show !== 'string'">
    <div class="measurements">
      <button
        :aria-pressed="zoom"
        :disabled="!active || plot || sheet"
        @click="zoom = !zoom"
      >
        {{ zoom ? '整条纸带' : '放大选段' }}
      </button>
      <button
        :aria-pressed="plot"
        :disabled="!active || sheet"
        @click="plot = !plot"
      >
        {{ plot ? '返回纸带' : '速度图线' }}
      </button>
      <button
        :disabled="!active || playing"
        :aria-expanded="sheet"
        @click="sheet = !sheet"
      >
        {{ sheet ? '收起表' : '逐点表' }}
      </button>
    </div>
    <div v-if="sheet" class="tape-sheet" @keydown.esc="sheet = false">
      <table>
        <caption>
          计时器每 0.02 s 触发一次 · 漏印行的位置与速度按模型推算
        </caption>
        <thead>
          <tr>
            <th v-for="name in pointColumns" :key="name">{{ name }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in pointRows(state)" :key="i">
            <td v-for="(v, j) in row" :key="j">{{ v }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </template>
</template>
<style scoped>
.tape-bench {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
}

.drag {
  cursor: ew-resize;
}

button[aria-pressed='true'] {
  color: var(--ink);
  background: var(--gold);
}

button:disabled {
  opacity: 0.5;
}

@media (max-width: 1180px) {
  .measurements button {
    padding: 6px 8px;
    font-size: 13px;
  }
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
  display: flex;
  gap: 6px;
  font-size: 15px;
}

.tape-sheet {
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
