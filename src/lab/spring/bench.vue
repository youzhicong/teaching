<script setup lang="ts">
import type { Operation, Spring } from './model';

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { brush, ink } from '../mistakes/paint';
import {
  draw,
  height,
  hookX,
  hookY,
  trayX,
  trayY,
  weight,
  width,
} from './draw';
import { canAdd, masses, tasks } from './model';
import { pointColumns, pointRows } from './record';
const props = defineProps<{
  active: boolean;
  moving: boolean;
  position: number;
  show: boolean;
  state: Spring;
}>();
const emit = defineEmits<{ act: [Operation]; hint: [string] }>();
const canvas = ref<HTMLCanvasElement>();
const sheet = ref(false);
const dragging = ref(false);
defineExpose({ dragging });
let resize: ResizeObserver | undefined;
let view = { scale: 1, x: 0, y: 0 };
let drag: undefined | { id: number; mass: number; x: number; y: number };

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
    '弹簧 · ' + tasks[props.state.task][0],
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
  draw(p, props.state, props.position, props.moving, props.show, !!drag);
  if (drag) {
    weight(p, drag.x, drag.y, drag.mass);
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
  const item = masses.find(
    (_, i) => Math.abs(x - trayX(i)) < 61 && Math.abs(y - trayY) < 36,
  );
  const hook = hookY(props.position);
  const hit =
    Math.abs(x - hookX) < 64 &&
    y >= hook - 28 &&
    y <= hook + 41 + props.state.weights.length * 9;
  return { x, y, item, hit };
}
function down(e: PointerEvent) {
  if (!props.active || e.button !== 0 || drag) {
    return;
  }
  const { x, y, item, hit } = local(e);
  if (hit && props.state.weights.length) {
    emit('act', { kind: 'remove' });
    return;
  }
  if (item) {
    if (!canAdd(props.state, item)) {
      emit('hint', '达到模拟限位或挂架上限，请先取下钩码。');
      return;
    }
    drag = { x, y, id: e.pointerId, mass: item };
    dragging.value = true;
    canvas.value?.setPointerCapture(e.pointerId);
    paint();
  }
}
function move(e: PointerEvent) {
  const { x, y, item, hit } = local(e);
  if (canvas.value) {
    canvas.value.style.cursor = drag ? 'grabbing' : 'default';
    if (!drag && (item || hit)) {
      canvas.value.style.cursor = 'grab';
    }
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
  const { hit } = local(e);
  const mass = drag.mass;
  cancel();
  if (hit) {
    emit('act', { kind: 'add', mass });
  } else {
    emit('hint', '请把钩码拖到挂钩上再松手。');
  }
}
watch(
  () => [props.state, props.active],
  () => {
    sheet.value = false;
    cancel();
  },
  { flush: 'post' },
);
watch(() => [props.show, props.position, props.moving], paint);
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
  <div v-if="state.points.length && !moving && active" class="spring-log">
    <button :aria-expanded="sheet" @click="sheet = !sheet">
      {{ sheet ? '收起测点表' : `测点表 · ${state.points.length}` }}
    </button>
    <div v-if="sheet" class="spring-sheet" @keydown.esc="sheet = false">
      <table>
        <caption>
          同一质量保留最新作答 · 调零和换器材前请先记录
        </caption>
        <thead>
          <tr>
            <th v-for="title in pointColumns(state)" :key="title">
              {{ title }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in pointRows(state)" :key="i">
            <td v-for="(value, j) in row" :key="j">{{ value }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
  <canvas
    ref="canvas"
    class="spring-bench"
    aria-label="拖动钩码到挂钩，点击已挂钩码可以取下一个"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="drop"
    @pointercancel="cancel"
    @lostpointercapture="cancel"
  ></canvas>
</template>
<style scoped>
.spring-log button {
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

.spring-sheet {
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

.spring-sheet td:nth-child(4) {
  font-weight: bold;
  color: var(--accent);
}

.spring-bench {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
}
</style>
