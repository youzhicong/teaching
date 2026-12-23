<script setup lang="ts">
import type { Action, Drop } from './model';

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { brush, ink } from '../mistakes/paint';
import { draw, height, snap, target, width } from './draw';
import { stamp } from './model';
import { pointColumns, pointRows } from './record';

const props = defineProps<{
  active: boolean;
  phase?: number;
  playing?: boolean;
  show: 'history' | 'question' | boolean;
  state: Drop;
}>();
const emit = defineEmits<{ act: [Action] }>();
const canvas = ref<HTMLCanvasElement>();
const sheet = ref(false);
const tableView = ref<HTMLDivElement>();
watch(
  [sheet, () => props.state.tick],
  () => {
    const container = tableView.value;
    const row = container?.querySelector<HTMLElement>('tr.now');
    if (container && row) {
      container.scrollTop =
        row.offsetTop - (container.clientHeight - row.offsetHeight) / 2;
    }
  },
  { flush: 'post' },
);
const dragging = ref(false);
defineExpose({ dragging });
let resize: ResizeObserver | undefined;
let view = { x: 0, y: 0, scale: 1 };
const trail = ref(true);
const count = computed(() => (props.show ? 6 : 5));
let held: undefined | { id: number; key: 'aim' | 'gate' | 'tick' };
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
  draw(p, props.state, props.phase ?? 0, props.show, trail.value);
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
  if (!props.active || held || e.button !== 0) {
    return;
  }
  const { x, y } = local(e);
  const key = target(props.state, x, y);
  if (!key) {
    return;
  }
  held = { id: e.pointerId, key };
  dragging.value = true;
  canvas.value?.setPointerCapture(e.pointerId);
  move(e);
}
function move(e: PointerEvent) {
  if (!props.active || !canvas.value) {
    return;
  }
  const { x, y } = local(e);
  const key = held?.key ?? target(props.state, x, y);
  canvas.value.style.cursor = key ? 'ew-resize' : 'default';
  if (key === 'gate') {
    canvas.value.style.cursor = 'ns-resize';
  }
  if (held?.id === e.pointerId && key) {
    emit('act', { kind: key, value: snap(props.state, key, x, y) });
  }
}
function up(e: PointerEvent) {
  if (held?.id === e.pointerId) {
    move(e);
    cancel();
  }
}
function cancel() {
  held = undefined;
  dragging.value = false;
}
watch(
  () => props.state.task,
  () => {
    trail.value = true;
  },
);
watch(
  () => props.state.seen,
  (n) => {
    if (!n) {
      sheet.value = false;
    }
  },
);
watch([() => props.state.task, () => props.active], () => {
  sheet.value = false;
  cancel();
});
watch(
  () => props.playing,
  (playing) => {
    if (playing) {
      sheet.value = false;
    }
  },
);
watch(() => [props.phase, props.state, props.show, trail.value], paint);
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
    class="drop-bench"
    aria-label="拖动光电门或落点环，沿底部刻度回放"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="cancel"
    @lostpointercapture="cancel"
  ></canvas>
  <template v-if="typeof show !== 'string'">
    <div class="measurements">
      <button
        :disabled="!active || sheet"
        :aria-pressed="trail"
        @click="trail = !trail"
      >
        {{ trail ? '隐藏轨迹' : '显示轨迹' }}
      </button>
      <button
        :disabled="!active || playing || !state.seen"
        :aria-expanded="sheet"
        @click="sheet = !sheet"
      >
        {{ sheet ? '收起表' : '逐帧表' }}
      </button>
    </div>
    <div
      v-if="sheet"
      ref="tableView"
      class="drop-sheet"
      @keydown.esc="sheet = false"
    >
      <table>
        <caption>
          每
          {{
            stamp(state, 1)
          }}
          一点 · 点击时刻回看
          {{
            show ? '' : ' · 展开落体分析可看计算值'
          }}
        </caption>
        <thead>
          <tr>
            <th v-for="name in pointColumns(state).slice(0, count)" :key="name">
              {{ name }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(row, i) in pointRows(state)"
            :key="i"
            :class="{ now: i === state.tick }"
          >
            <td v-for="(v, j) in row.slice(0, count)" :key="j">
              <button
                v-if="!j"
                :aria-label="`查看 ${v}`"
                :aria-pressed="i === state.tick"
                @click="
                  sheet = false;
                  emit('act', { kind: 'tick', value: i });
                "
              >
                {{ v }}</button><template v-else>{{ v }}</template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </template>
</template>
<style scoped>
.drop-bench {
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

.drop-sheet {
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

.now {
  background: var(--mint);
}
</style>
