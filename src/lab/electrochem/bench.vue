<script setup lang="ts">
import type { Action, Cell, Toggle } from './model';

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { brush, ink } from '../mistakes/paint';
import { draw, height, target, width } from './draw';
import { intervalColumns, intervalRows } from './record';

const props = defineProps<{
  active: boolean;
  phase?: number;
  playing?: boolean;
  show: 'history' | 'question' | boolean;
  state: Cell;
}>();
const emit = defineEmits<{ act: [Action] }>();
const canvas = ref<HTMLCanvasElement>();
const sheet = ref(false);
const dragging = ref(false);
defineExpose({ dragging });
let resize: ResizeObserver | undefined;
let view = { x: 0, y: 0, scale: 1 };
let held: undefined | { id: number; key: Toggle; y: number };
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
  draw(p, props.state, props.phase ?? 0, props.show);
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
  if (!props.active || held || props.playing || e.button !== 0) {
    return;
  }
  const { x, y } = local(e);
  const key = target(props.state, x, y);
  if (key) {
    held = { id: e.pointerId, key, y };
    dragging.value = true;
    canvas.value?.setPointerCapture(e.pointerId);
  }
}
function move(e: PointerEvent) {
  const el = canvas.value;
  if (!props.active || !el || props.playing) {
    return;
  }
  const { x, y } = local(e);
  const key = held?.key ?? target(props.state, x, y);
  el.style.cursor = key ? 'ns-resize' : 'default';
  if (key && ['closed', 'reverse'].includes(key)) {
    el.style.cursor = 'pointer';
  }
  if (
    !held ||
    held.id !== e.pointerId ||
    ['closed', 'reverse'].includes(held.key)
  ) {
    return;
  }
  const immersed = props.state.now[held.key];
  if ((immersed && y < held.y - 28) || (!immersed && y > held.y + 28)) {
    emit('act', { kind: held.key });
    held.y = y;
  }
}
function up(e: PointerEvent) {
  if (held && held.id === e.pointerId && props.active) {
    const { x, y } = local(e);
    if (
      held.key === target(props.state, x, y) &&
      ['closed', 'reverse'].includes(held.key)
    ) {
      emit('act', { kind: held.key });
    }
  }
  cancel();
}
function cancel() {
  held = undefined;
  dragging.value = false;
}
watch(
  [
    () => props.state.task,
    () => props.active,
    () => props.playing,
    () => !props.state.history.length,
  ],
  () => {
    sheet.value = false;
    cancel();
  },
);
watch(() => [props.phase, props.state, props.show], paint);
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
    class="cell-bench"
    aria-label="上下拖动金属片或盐桥，点击开关或接线表头"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="cancel"
    @lostpointercapture="cancel"
  ></canvas>
  <template v-if="typeof show !== 'string'">
    <div class="measurements">
      <button
        :disabled="!active || playing || !state.history.length"
        :aria-expanded="sheet"
        @click="sheet = !sheet"
      >
        {{ sheet ? '收起表' : '过程表' }}
      </button>
    </div>
    <div v-if="sheet" class="cell-sheet" @keydown.esc="sheet = false">
      <table>
        <caption>
          {{
            state.task < 2
              ? '按轮记录 · 累计变化保留到换样为止'
              : '每段 30 s · 净变化按左片 / 右片排列'
          }}{{
            show ? '' : ' · 展开金属分析可看计算结果'
          }}
        </caption>
        <thead>
          <tr>
            <th
              v-for="name in intervalColumns.slice(0, show ? 5 : 3)"
              :key="name"
            >
              {{ name }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in intervalRows(state)" :key="i">
            <td v-for="(v, j) in row.slice(0, show ? 5 : 3)" :key="j">
              {{ v }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </template>
</template>
<style scoped>
.cell-bench {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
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

.cell-sheet {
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
