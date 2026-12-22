<script setup lang="ts">
import type { Action, Corrosion } from './model';

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { brush, ink } from '../mistakes/paint';
import { cursor, draw, height, width, xs } from './draw';
import { dailyColumns, dailyRows } from './record';

const props = defineProps<{
  active: boolean;
  phase?: number;
  playing?: boolean;
  show: 'history' | 'question' | boolean;
  state: Corrosion;
}>();
const emit = defineEmits<{ act: [Action] }>();
const canvas = ref<HTMLCanvasElement>();
const sheet = ref(false);
const dragging = ref(false);
defineExpose({ dragging });
let resize: ResizeObserver | undefined;
let view = { x: 0, y: 0, scale: 1 };
let held: number | undefined;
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
  draw(
    p,
    props.state,
    props.phase ?? 0,
    props.show === 'question',
    typeof props.show === 'string',
  );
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
  if (!props.active || held !== undefined || e.button !== 0) {
    return;
  }
  const { x, y } = local(e);
  if (!props.state.task) {
    const i = xs.findIndex((u) => Math.abs(u - x) < 100);
    if (i >= 0 && y >= 0 && y < height) {
      emit('act', { kind: 'selected', value: i });
    }
  } else if (
    props.state.task === 1 &&
    x >= 185 &&
    x < 930 &&
    y > 80 &&
    y < 320
  ) {
    held = e.pointerId;
    dragging.value = true;
    canvas.value?.setPointerCapture(held);
    move(e);
  }
}
function move(e: PointerEvent) {
  if (props.active && e.pointerId === held) {
    const value = cursor(local(e).x);
    if (value !== props.state.cursor) {
      emit('act', { kind: 'cursor', value });
    }
  }
}
function cancel() {
  held = undefined;
  dragging.value = false;
}
watch(
  () => props.state.task,
  () => {
    sheet.value = false;
    cancel();
  },
);
watch(
  () => props.active,
  () => {
    sheet.value = false;
    cancel();
  },
);
watch(
  () => props.playing,
  () => {
    sheet.value = false;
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
    class="rust-bench"
    :class="{ move: state.task === 1, pick: !state.task }"
    :aria-label="
      ['点击试管选择铁钉', '拖动蓝色游标读气体体积', '反应前后虚拟分项称量'][
        state.task
      ]
    "
    @pointerdown="down"
    @pointermove="move"
    @pointerup="cancel"
    @pointercancel="cancel"
    @lostpointercapture="cancel"
  ></canvas>
  <template v-if="typeof show !== 'string'">
    <button
      class="measurements"
      :disabled="!active || playing"
      :aria-expanded="sheet"
      @click="sheet = !sheet"
    >
      第 {{ state.day }} 天 · {{ sheet ? '收起表' : '逐日表' }}
    </button>
    <div v-if="sheet" class="rust-sheet" @keydown.esc="sheet = false">
      <table>
        <caption>
          {{
            [
              '每天的实际环境 · 切换环境从下一天生效',
              '初温 20 ℃ · 同时列出按本次温度折算的体积',
              '外壳 98.000 g · 密闭装置内虚拟分项称量',
            ][state.task]
          }}
        </caption>
        <thead>
          <tr>
            <th v-for="name in dailyColumns(state)" :key="name">{{ name }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in dailyRows(state)" :key="i">
            <td v-for="(v, j) in row" :key="j">{{ v }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </template>
</template>
<style scoped>
.rust-bench {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
}

.pick {
  cursor: pointer;
}

.move {
  cursor: ew-resize;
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
  min-width: 128px;
  font-size: 15px;
}

.rust-sheet {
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
