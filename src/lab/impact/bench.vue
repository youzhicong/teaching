<script setup lang="ts">
import type { Range } from './draw';
import type { Action, Impact } from './model';

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { brush, ink } from '../mistakes/paint';
import { draw, height, range, snap, target, width } from './draw';
import { masses } from './model';
import { pointColumns, pointRows } from './record';

const props = defineProps<{
  active: boolean;
  extent?: Range;
  phase?: number;
  playing?: boolean;
  show: 'history' | 'question' | boolean;
  state: Impact;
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
const extent = computed(() => props.extent ?? range(props.state));
const velocity = ref(props.state.task >= 2);
const energy = ref(false);
let held: undefined | { id: number; key: 'a' | 'b' | 'tick' };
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
    extent.value,
    props.phase ?? 0,
    props.show,
    velocity.value,
    energy.value && props.show === true,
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
  if (!props.active || held || e.button !== 0) {
    return;
  }
  const { x, y } = local(e);
  const key = target(props.state, extent.value, x, y);
  if (!key) {
    return;
  }
  held = { id: e.pointerId, key };
  dragging.value = true;
  canvas.value?.setPointerCapture(e.pointerId);
  if (key === 'tick') {
    move(e);
  }
}
function move(e: PointerEvent) {
  if (!props.active || !canvas.value) {
    return;
  }
  const { x, y } = local(e);
  const key = held?.key ?? target(props.state, extent.value, x, y);
  canvas.value.style.cursor = key ? 'pointer' : 'default';
  if (key === 'tick') {
    canvas.value.style.cursor = 'ew-resize';
  }
  if (held?.id === e.pointerId && key === 'tick') {
    emit('act', { kind: 'tick', value: snap(x) });
  }
}
function up(e: PointerEvent) {
  if (held?.id === e.pointerId && props.active && held.key !== 'tick') {
    const { x, y } = local(e);
    const kind = held.key;
    if (target(props.state, extent.value, x, y) === kind) {
      const value =
        masses[masses.indexOf(props.state[kind]) + 1] ?? masses[0] ?? 1;
      emit('act', { kind, value });
    }
  }
  cancel();
}
function cancel() {
  held = undefined;
  dragging.value = false;
}
watch(
  () => props.state.task,
  (task) => {
    energy.value = false;
    velocity.value = task >= 2;
  },
);
watch(
  () => props.state.reached,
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
watch(
  () => [
    props.phase,
    props.state,
    props.show,
    props.extent,
    velocity.value,
    energy.value,
  ],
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
    class="impact-bench"
    aria-label="点击甲乙车调配重，沿图线拖动竖线回放碰撞"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="cancel"
    @lostpointercapture="cancel"
  ></canvas>
  <template v-if="typeof show !== 'string'">
    <div class="measurements">
      <button
        v-if="state.task >= 2 && show"
        :disabled="!active || sheet"
        :aria-pressed="energy"
        @click="energy = !energy"
      >
        {{ energy ? '返回曲线' : '动量与动能' }}
      </button>
      <button
        v-if="!energy || !show"
        :disabled="!active || sheet"
        @click="velocity = !velocity"
      >
        {{ velocity ? '测力曲线' : '速度曲线' }}
      </button>
      <button
        :disabled="!active || playing || !state.reached"
        :aria-expanded="sheet"
        @click="sheet = !sheet"
      >
        {{ sheet ? '收起表' : '逐帧表' }}
      </button>
    </div>
    <div
      v-if="sheet"
      ref="tableView"
      class="impact-sheet"
      @keydown.esc="sheet = false"
    >
      <table>
        <caption>
          每帧 0.01 s · 向右为正
          {{
            show ? '' : ' · 展开碰撞分析可看乙车接触力、总动量和动能'
          }}
        </caption>
        <thead>
          <tr>
            <th v-for="name in pointColumns.slice(0, show ? 6 : 3)" :key="name">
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
            <td v-for="(v, j) in row.slice(0, show ? 6 : 3)" :key="j">
              <button
                v-if="!j"
                :aria-label="`查看 ${v} 秒`"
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
.impact-bench {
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

.impact-sheet {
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
