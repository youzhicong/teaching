<script setup lang="ts">
import { onBeforeUnmount, onDeactivated, ref, watch } from 'vue';

interface Point {
  x: number;
  y: number;
}
interface Mark {
  color: string;
  width: number;
  points: Point[];
}

const props = defineProps<{ color: string; draw: boolean; src: string }>();
const emit = defineEmits<{
  changed: [hasInk: boolean];
  ready: [ok: boolean];
}>();
const sheet = ref<HTMLCanvasElement>();
const marks: Mark[] = [];
let paper: HTMLCanvasElement | undefined;
let pointer: number | undefined;

function stop() {
  const id = pointer;
  pointer = undefined;
  if (id !== undefined && sheet.value?.hasPointerCapture(id)) {
    sheet.value.releasePointerCapture(id);
  }
}

// 画布固定在图片坐标系，切换双栏、单栏和全屏时只改变展示比例。
watch(
  () => props.src,
  async (src, _, cleanup) => {
    stop();
    marks.length = 0;
    paper = undefined;
    if (sheet.value) {
      sheet.value.width = 1;
      sheet.value.height = 1;
    }
    emit('changed', false);
    if (!src) {
      return;
    }
    // 切换截图期间旧图仍可能在解码。迟到的结果不得覆盖新图或重置新笔迹。
    let cancelled = false;
    cleanup(() => {
      cancelled = true;
    });
    const image = new Image();
    image.src = src;
    try {
      await image.decode();
    } catch {
      if (!cancelled) {
        emit('ready', false);
      }
      return;
    }
    if (cancelled) {
      return;
    }
    const canvas = sheet.value;
    const base = document.createElement('canvas');
    const ctx = base.getContext('2d');
    if (
      !canvas?.getContext('2d') ||
      !ctx ||
      !image.naturalWidth ||
      !image.naturalHeight
    ) {
      emit('ready', false);
      return;
    }
    const ratio = Math.min(
      1,
      2560 / Math.max(image.naturalWidth, image.naturalHeight),
    );
    base.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    base.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    ctx.drawImage(image, 0, 0, base.width, base.height);
    canvas.width = base.width;
    canvas.height = base.height;
    paper = base;
    repaint();
    emit('ready', true);
  },
  { immediate: true },
);

// 与 object-fit: contain 的居中方式一致，忽略留白处的起笔。
function locate(event: PointerEvent, canvas: HTMLCanvasElement) {
  const box = canvas.getBoundingClientRect();
  const scale = Math.min(box.width / canvas.width, box.height / canvas.height);
  if (!scale) {
    return;
  }
  return {
    x: (event.clientX - box.left - box.width / 2) / scale + canvas.width / 2,
    y: (event.clientY - box.top - box.height / 2) / scale + canvas.height / 2,
    scale,
  };
}

function segment(
  ctx: CanvasRenderingContext2D,
  mark: Mark,
  point: Point,
  last?: Point,
) {
  ctx.beginPath();
  if (!last) {
    ctx.fillStyle = mark.color;
    ctx.arc(point.x, point.y, mark.width / 2, 0, 2 * Math.PI);
    ctx.fill();
    return;
  }
  ctx.lineCap = 'round';
  ctx.lineWidth = mark.width;
  ctx.strokeStyle = mark.color;
  ctx.moveTo(last.x, last.y);
  ctx.lineTo(point.x, point.y);
  ctx.stroke();
}

function start(event: PointerEvent) {
  const canvas = sheet.value;
  const ctx = canvas?.getContext('2d');
  if (
    !props.draw ||
    !canvas ||
    !ctx ||
    !paper ||
    pointer !== undefined ||
    event.button !== 0
  ) {
    return;
  }
  const p = locate(event, canvas);
  if (!p || p.x < 0 || p.x > canvas.width || p.y < 0 || p.y > canvas.height) {
    return;
  }
  canvas.setPointerCapture(event.pointerId);
  pointer = event.pointerId;
  const mark = { color: props.color, width: 4 / p.scale, points: [p] };
  marks.push(mark);
  segment(ctx, mark, p);
  emit('changed', true);
}

function trace(event: PointerEvent) {
  if (event.pointerId !== pointer) {
    return;
  }
  const canvas = sheet.value;
  const ctx = canvas?.getContext('2d');
  const mark = marks.at(-1);
  if (!canvas || !ctx || !mark) {
    return;
  }
  const point = locate(event, canvas);
  const last = mark.points.at(-1);
  if (point && last && (point.x !== last.x || point.y !== last.y)) {
    segment(ctx, mark, point, last);
    mark.points.push(point);
  }
}

function finish(event: PointerEvent) {
  if (event.pointerId !== pointer) {
    return;
  }
  if (event.type === 'pointerup') {
    trace(event);
  }
  stop();
}

function repaint() {
  const ctx = sheet.value?.getContext('2d');
  if (!ctx || !paper) {
    return;
  }
  ctx.clearRect(0, 0, paper.width, paper.height);
  ctx.drawImage(paper, 0, 0);
  for (const mark of marks) {
    mark.points.forEach((point, i) =>
      segment(ctx, mark, point, mark.points[i - 1]),
    );
  }
}
function undo() {
  stop();
  marks.pop();
  repaint();
  emit('changed', marks.length > 0);
}
function clear() {
  stop();
  marks.length = 0;
  repaint();
  emit('changed', false);
}
function exportImage() {
  if (!paper || !sheet.value) {
    return '';
  }
  return sheet.value.toDataURL('image/png');
}
watch(() => props.draw, stop);
onDeactivated(stop);
onBeforeUnmount(stop);
defineExpose({ undo, clear, exportImage });
</script>
<template>
  <canvas
    ref="sheet"
    class="picture-canvas"
    :class="{ writing: draw }"
    aria-label="课堂截图与批注"
    @pointerdown="start"
    @pointermove="trace"
    @pointerup="finish"
    @pointercancel="finish"
    @lostpointercapture="finish"
  ></canvas>
</template>
<style scoped>
.picture-canvas {
  display: block;
  width: 100%;
  min-width: 0;
  height: 100%;
  min-height: 0;
  user-select: none;
  object-fit: contain;
}

.writing {
  touch-action: none;
  cursor: crosshair;
}
</style>
