<script setup lang="ts">
import type { Burette } from './model';

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { brush, ink } from '../mistakes/paint';
import { draw, height, valve, width } from './draw';
import { read } from './model';
const props = defineProps<{
  active: boolean;
  running: boolean;
  show: boolean;
  state: Burette;
}>();
const emit = defineEmits<{ open: []; pause: []; shake: [] }>();
const canvas = ref<HTMLCanvasElement>();
const moving = ref(false);
defineExpose({ moving });
let resize: ResizeObserver | undefined;
let view = { scale: 1, x: 0, y: 0 };
let frame = 0;
let held: number | undefined;
function paint(flow = -1, wiggle = 0, flask = props.state) {
  const el = canvas.value;
  const c = el?.getContext('2d');
  if (!el || !c || !el.clientWidth || !el.clientHeight) {
    return;
  }
  const w = el.clientWidth;
  const h = el.clientHeight;
  c.setTransform(el.width / w, 0, 0, el.height / h, 0, 0);
  const bg = c.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, 'rgb(244 249 244)');
  bg.addColorStop(0.79, 'rgb(205 229 231)');
  bg.addColorStop(0.8, 'rgb(251 238 215)');
  bg.addColorStop(1, 'rgb(225 205 175)');
  const p = brush(c);
  p.rect(0, 0, w, h, bg);
  p.text('滴定管 · 50 mL', 16, 32, ink, Math.min(19, w / 39), w * 0.3, 'left');
  c.translate(view.x, view.y);
  c.scale(view.scale, view.scale);
  c.lineCap = 'round';
  draw(p, props.state, props.show, flow, wiggle, props.running, flask);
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
function hit(e: PointerEvent) {
  const bounds = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
  const x = (e.clientX - bounds.left - view.x) / view.scale;
  const y = (e.clientY - bounds.top - view.y) / view.scale;
  if (Math.abs(x - valve.x) < 53 && Math.abs(y - valve.y) < 26) {
    return 'valve';
  }
  if (y >= 300 && y <= 446 && Math.abs(x - valve.x) < Math.max(30, y - 330)) {
    return 'flask';
  }
}
function down(e: PointerEvent) {
  if (!props.active || e.button !== 0 || held !== undefined) {
    return;
  }
  const target = hit(e);
  if (target === 'valve') {
    held = e.pointerId;
    canvas.value?.setPointerCapture(e.pointerId);
    emit('open');
  } else if (target === 'flask') {
    emit('shake');
  }
}
function move(e: PointerEvent) {
  if (canvas.value) {
    canvas.value.style.cursor = props.active && hit(e) ? 'pointer' : 'default';
  }
}
function release() {
  if (held !== undefined) {
    held = undefined;
    emit('pause');
  }
}
function stop() {
  moving.value = false;
  cancelAnimationFrame(frame);
}
watch(
  () => props.state,
  (s, prev) => {
    stop();
    const dose = read(s).actual > read(prev).actual && s.passed > prev.passed;
    const mix = s.mixed > prev.mixed;
    if (!props.active || (!dose && !mix)) {
      paint();
      return;
    }
    const begin = performance.now();
    const duration = props.running ? 135 : 480;
    function step(t: number) {
      const f = Math.max(0, Math.min(1, (t - begin) / duration));
      const fall = dose ? Math.min(1, 2 * f) : 1;
      const turn = dose ? Math.max(0, 2 * f - 1) : f;
      moving.value = f < 1;
      const shake = mix ? Math.sin(turn * Math.PI * 4) * (1 - turn) : 0;
      paint(fall, shake, fall < 1 ? prev : s);
      if (moving.value) {
        frame = requestAnimationFrame(step);
      }
    }
    step(begin);
  },
);
watch(
  () => [props.show, props.running],
  () => {
    if (!moving.value) {
      paint();
    }
  },
);
watch(
  () => props.active,
  () => {
    release();
    stop();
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
  window.addEventListener('blur', release);
});
onBeforeUnmount(() => {
  release();
  stop();
  resize?.disconnect();
  window.removeEventListener('blur', release);
});
</script>
<template>
  <canvas
    ref="canvas"
    class="burette-bench"
    aria-label="按住滴定管旋塞连续滴加，松开停止。点击锥形瓶振荡混匀。"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="release"
    @pointercancel="release"
    @lostpointercapture="release"
  ></canvas>
</template>
<style scoped>
.burette-bench {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
}
</style>
