<script setup lang="ts">
import type { Inquiry } from '../workshop/inquiry';
import type { CameraView } from '../workshop/lesson-log';
import type { Panel } from './plot/panel';
import type { Topic } from './topic';

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import Viewer from '../viewer.vue';
import { setValue } from '../workshop/inquiry';
import { sample } from './figures';
import { paintPanel } from './plot/panel';
import { numberText, ratio, shown } from './topic';

const props = defineProps<{
  panel?: Panel;
  preview?: string;
  revealed: boolean;
  topic: Topic;
}>();
const state = defineModel<Inquiry>({ required: true });
const running = defineModel<boolean>('running', { required: true });
const sheet = ref<HTMLCanvasElement>();
const viewer = ref<InstanceType<typeof Viewer>>();
const fallback = ref(false);
const t = props.topic;
const ink = 'rgb(22 57 53)';
const accent = 'rgb(8 118 105)';
const muted = 'rgb(77 103 98)';
const gold = 'rgb(201 85 21)';
const rule = 'rgb(211 226 220)';
let resize: ResizeObserver;
let width = 0;
let height = 0;
let left = 0;
let right = 0;
let top = 0;
let bottom = 0;
let dragging = false;
const cover = new Image();
function paint() {
  const canvas = sheet.value;
  if (!canvas || !canvas.clientWidth || !canvas.clientHeight) {
    return;
  }
  const dpr = Math.min(devicePixelRatio, 2);
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }
  ctx.scale(dpr, dpr);
  const font = Math.min(23, Math.max(14, Math.min(height / 25, width / 54)));
  const { value: a, second: b } = state.value;
  const px = width * 0.54;
  const panel = width * 0.435;
  const pad = font;
  const py = Math.min(79, height * 0.176);
  const ph = height - py - Math.min(67, height * 0.145);
  function label(
    text: string,
    x: number,
    y: number,
    weight = 500,
    size = 1,
    color = ink,
    align: CanvasTextAlign = 'left',
    limit = panel - pad * 2,
  ) {
    if (!ctx) {
      return;
    }
    ctx.save();
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.font = weight + ' ' + font * size + 'px "Microsoft YaHei",sans-serif';
    ctx.fillText(text, x, y, limit);
    ctx.restore();
  }
  function line(
    x: number,
    y: number,
    u: number,
    v: number,
    color = rule,
    size = 1,
  ) {
    if (!ctx) {
      return;
    }
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.stroke();
  }
  ctx.save();
  ctx.shadowColor = 'rgb(22 57 53 / 16%)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = 'rgb(255 254 248 / 97%)';
  ctx.beginPath();
  ctx.roundRect(px, py, panel, ph, 15);
  ctx.fill();
  ctx.restore();
  const cx = px + pad;
  const base = py + ph;
  if (fallback.value && cover.naturalWidth) {
    const h = (width * 0.48 * cover.naturalHeight) / cover.naturalWidth;
    ctx.drawImage(cover, width * 0.028, (height - h) / 2, width * 0.48, h);
  }
  label(
    fallback.value ? '静态示意 · 右侧可操作' : '模型示意 · 拖动旋转',
    width * 0.264,
    base - font * 0.16,
    700,
    0.88,
    muted,
    'center',
  );
  if (props.panel) {
    dragging = false;
    paintPanel(ctx, t, state.value, props.panel, px, py, panel, ph);
    return;
  }
  if (t.evidence) {
    label('观察材料　' + (a + 1) + ' / 3', cx, py + pad * 1.72, 700, 1, accent);
    line(cx, py + pad * 2.44, px + panel - pad, py + pad * 2.44);
    const text = t.evidence.clues[a] ?? '';
    const n = Math.max(8, Math.floor((panel - 2 * pad) / (font * 1.25)));
    const count = Math.ceil(text.length / n);
    for (let i = 0; i < count; i++) {
      const lineY = py + ph * 0.47 + (i - (count - 1) / 2) * font * 1.68;
      label(text.slice(i * n, (i + 1) * n), cx, lineY, 700, 1.23);
    }
    left = cx;
    right = px + panel - pad;
    top = base - pad * 3.75;
    bottom = base - pad * 0.6;
    const tile = (right - left) / 3;
    t.evidence.names.forEach((s, i) => {
      ctx.fillStyle = i === a ? accent : 'rgb(226 239 231)';
      ctx.beginPath();
      ctx.roundRect(
        cx + i * tile + 2,
        base - pad * 3.56,
        tile - 4,
        pad * 2.64,
        8,
      );
      ctx.fill();
      label(
        s,
        cx + (i + 0.5) * tile,
        base - pad * 1.92,
        700,
        1,
        i === a ? 'white' : ink,
        'center',
        tile - 11,
      );
    });
    return;
  }
  const { lo, hi, values, normalize } = sample(t, b);
  left = cx + font * 3.22;
  right = px + panel - pad * 1.6;
  top = py + pad * 4.13;
  bottom = base - pad * 2.82;
  const xx = (n: number) => left + (right - left) * n;
  const yy = (n: number) => bottom - (bottom - top) * normalize(n);
  const value = t.read(a, b);
  label(
    t.output + (t.unit ? ' / ' + t.unit : ''),
    cx,
    py + pad * 1.66,
    700,
    1.06,
    accent,
    'left',
    panel * 0.49,
  );
  label(
    props.revealed ? shown(value, t.unit) : '拖动取值',
    px + panel - pad,
    py + pad * 1.66,
    700,
    1.02,
    gold,
    'right',
    panel * 0.43,
  );
  label(
    t.y[0] + '固定为 ' + shown(b, t.y[1]),
    cx,
    py + pad * 3,
    500,
    0.88,
    muted,
  );
  for (let i = 0; i <= 4; i++) {
    const yy0 = top + ((bottom - top) * i) / 4;
    line(left, yy0, right, yy0);
    label(
      numberText(hi - ((hi - lo) * i) / 4),
      left - pad * 0.45,
      yy0 + font * 0.31,
      500,
      0.84,
      muted,
      'right',
      pad * 3.06,
    );
    line(xx(i / 4), top, xx(i / 4), bottom);
  }
  line(left, top, left, bottom, muted);
  line(left, yy(0), right, yy(0), muted);
  const discrete =
    [
      'arithmetic',
      'binomial',
      'bisection',
      'diversity',
      'geometric',
      'ion',
      'isotope',
      'median',
      'periodic',
      'polygon',
      'polyhedron',
      'powerfn',
      'pulse',
    ].includes(t.scene) && t.x[5] === undefined;
  ctx.beginPath();
  for (const [i, v] of values.entries()) {
    const pos = xx(i / (values.length - 1));
    if (discrete) {
      ctx.fillStyle = accent;
      ctx.fillRect(pos - 4, yy(v), 8, yy(0) - yy(v));
    } else {
      if (i > 0 && ['heatengine', 'nightlight'].includes(t.scene)) {
        ctx.lineTo(pos, yy(values[i - 1] ?? v));
      }
      ctx.lineTo(pos, yy(v));
    }
  }
  ctx.lineWidth = 3;
  ctx.strokeStyle = accent;
  ctx.stroke();
  const cursor = xx(ratio(t.x, a));
  line(cursor, top, cursor, bottom, gold, 2);
  ctx.beginPath();
  ctx.arc(cursor, yy(value), 6.5, 0, Math.PI * 2);
  ctx.fillStyle = gold;
  ctx.fill();
  label(
    numberText(t.x[2]),
    left,
    bottom + font * 1.22,
    500,
    0.84,
    muted,
    'center',
  );
  label(
    numberText(t.x[3]),
    right,
    bottom + font * 1.22,
    500,
    0.84,
    muted,
    'center',
  );
  label(
    t.x[0] + '　' + shown(a, t.x[1]),
    (right + left) / 2,
    bottom + font * 1.88,
    700,
    0.95,
    gold,
    'center',
    right - left - font * 2,
  );
}
function move(e: PointerEvent) {
  if (!dragging || !sheet.value) {
    return;
  }
  const box = sheet.value.getBoundingClientRect();
  const fraction = Math.min(
    1,
    Math.max(0, (e.clientX - box.left - left) / (right - left)),
  );
  const [, , min, max, , step = 1] = t.x;
  const value = t.evidence
    ? Math.min(2, Math.floor(fraction * 3))
    : Number(
        (min + Math.round((fraction * (max - min)) / step) * step).toFixed(6),
      );
  setValue(state.value, Math.min(max, value));
}
function start(e: PointerEvent) {
  const box = sheet.value?.getBoundingClientRect();
  if (
    props.panel ||
    !box ||
    e.button !== 0 ||
    e.clientY - box.top < top - 12 ||
    e.clientY - box.top > bottom + 12 ||
    e.clientX - box.left < left - 14 ||
    e.clientX - box.left > right + 14
  ) {
    return;
  }
  running.value = false;
  dragging = true;
  sheet.value?.setPointerCapture(e.pointerId);
  move(e);
}
onMounted(() => {
  resize = new ResizeObserver(paint);
  if (sheet.value) {
    resize.observe(sheet.value);
  }
  paint();
});
function unavailable() {
  fallback.value = true;
  cover.onload = paint;
  cover.src = props.preview ?? '/models/' + t.scene + '.webp';
  paint();
}
onBeforeUnmount(() => resize?.disconnect());
watch(
  () => [state.value.value, state.value.second, props.revealed, props.panel],
  paint,
);
defineExpose({
  snapshot: () => viewer.value?.snapshot(),
  restore: (view: CameraView) => viewer.value?.restore(view),
  reset: () => viewer.value?.reset(),
});
</script>
<template>
  <canvas
    ref="sheet"
    class="study-sheet"
    :aria-label="panel ? '分组作图条件与核对' : '观察卡与数据图'"
    @pointerdown="start"
    @pointermove="move"
    @pointerup="dragging = false"
    @pointercancel="dragging = false"
  ></canvas>
  <div v-if="!fallback" class="specimen">
    <Viewer
      ref="viewer"
      :scene="t.scene"
      :value="state.value"
      :inquiry="state"
      @unavailable="unavailable"
    />
  </div>
</template>
<style scoped>
.study-sheet {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
}

.specimen {
  position: absolute;
  inset: 13% 46% 18% 0;
}
</style>
