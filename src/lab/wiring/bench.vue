<script setup lang="ts">
import type { Board, Pin } from './board';
import type { Measurement } from './solve';

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { useDocumentVisibility, usePreferredReducedMotion } from '@vueuse/core';

import { shown } from '../course/topic';
import { brush, teal } from '../mistakes/paint';
import { connect, pins, removeWire, sameWire, wireName } from './board';
import { drawLead, leadAt, routes } from './leads';
import { equipment, height, socket, sockets, width } from './meters';

const props = defineProps<{
  active: boolean;
  board: Board;
  cutting: boolean;
  highlight: number;
  masked: boolean;
  reading: Measurement;
  showCurrent: boolean;
}>();
const emit = defineEmits<{
  change: [b: Board];
  hint: [message: string];
  slide: [value: number];
}>();
const canvas = ref<HTMLCanvasElement>();
const selected = ref<Pin>();
const hover = ref<Pin>();
const overLine = ref(-1);
const terminals = Object.keys(pins) as Pin[];
const leads = computed(() => routes(props.board.wires));
const motion = usePreferredReducedMotion();
const visibility = useDocumentVisibility();
const animate = computed(
  () =>
    props.active && visibility.value === 'visible' && motion.value !== 'reduce',
);
const currentRuns = computed(
  () => animate.value && props.showCurrent && props.reading.total > 0.000001,
);
const preview = computed(() => {
  const from = selected.value;
  const to = hover.value;
  if (!from || !to || from === to) {
    return;
  }
  if (props.board.wires.some((w) => sameWire(w, [from, to]))) {
    return 'duplicate';
  }
  return routes([...props.board.wires, [from, to]]).at(-1);
});
const frame = ref({ x: 0, y: 0, scale: 1 });
let cursor: [number, number] | undefined;
let down: Pin | undefined;
let sliding = false;
let animation = 0;
let resize: ResizeObserver;
let last = 0;
let started = 0;
let thermal = false;
let prior = {
  power: props.reading.power,
  otherPower: props.reading.otherPower,
};
// 仅对灯丝亮度做短时热惯性过渡，表头和功率栏始终取当前电路的稳态值。
function glow(now: number, m = props.reading) {
  if (!thermal) {
    return m;
  }
  const elapsed = Math.max(0, now - started);
  function fade(from: number, to: number) {
    const duration = to > from ? 180 : 320;
    const t = Math.min(1, elapsed / duration);
    return to + (from - to) * (1 - t) ** 4;
  }
  return {
    power: fade(prior.power, m.power),
    otherPower: fade(prior.otherPower, m.otherPower),
  };
}
const tip = computed(() => {
  if (props.cutting) {
    return '点导线拆除 · 也可从下方列表选线';
  }
  if (selected.value) {
    if (preview.value === 'duplicate') {
      return '这两个接线柱已有导线，请更换另一端。';
    }
    return (
      pins[selected.value] +
      ' → ' +
      (hover.value ? pins[hover.value] : '请点另一端，Esc 取消')
    );
  }
  if (hover.value) {
    return pins[hover.value] + ' · 点选或拖到另一接线柱';
  }
  if (overLine.value >= 0) {
    const w = props.board.wires[overLine.value];
    if (w) {
      const amps = props.reading.flow[overLine.value];
      if (props.showCurrent && !props.masked && !props.reading.short) {
        if (amps === null) {
          return wireName(w) + ' · 并行理想导线，电流分配不唯一';
        }
        if (amps !== undefined) {
          const [a, b] = w;
          const direction = amps < 0 ? [b, a] : [a, b];
          const label = direction
            .map((pin) => pins[pin])
            .join(amps ? ' → ' : ' — ');
          return label + ' · ' + shown(Math.abs(amps), 'A');
        }
      }
      return wireName(w) + ' · 右键拆线';
    }
  }
  return '点两端或拖动接线 · 右键拆线';
});
function locate(x: number, y: number) {
  const f = frame.value;
  return { left: f.x + x * f.scale + 'px', top: f.y + y * f.scale + 'px' };
}
function size() {
  const el = canvas.value;
  if (!el || !el.clientWidth || !el.clientHeight) {
    return;
  }
  const h = el.clientHeight;
  const w = el.clientWidth;
  const ratio = Math.min(window.devicePixelRatio, 2);
  el.width = Math.round(w * ratio);
  el.height = Math.round(h * ratio);
  const scale = Math.min((w - 26) / width, (h - 75) / height);
  frame.value = {
    x: (w - width * scale) / 2,
    y: 62 + (h - 73 - height * scale) / 2,
    scale,
  };
  paint();
}
function paint(now = performance.now()) {
  const el = canvas.value;
  const c = el?.getContext('2d');
  if (!el || !c || !el.clientWidth || !el.clientHeight) {
    return;
  }
  const h = el.clientHeight;
  const w = el.clientWidth;
  const f = frame.value;
  c.setTransform(el.width / w, 0, 0, el.height / h, 0, 0);
  c.clearRect(0, 0, w, h);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const p = brush(c);
  p.rect(11, 62, w - 22, h - 73, 'rgb(251 249 239 / 98%)', 18);
  c.translate(f.x, f.y);
  c.scale(f.scale, f.scale);
  for (let x = 19; x < 953; x += 19) {
    for (let y = 14; y < 389; y += 19) {
      p.dot(x, y, 1.1, 'rgb(65 117 107 / 17%)');
    }
  }
  equipment(p, props.board, props.reading, props.masked, glow(now));
  const time = currentRuns.value ? now : 0;
  leads.value.forEach((wire, i) => {
    const amps = props.showCurrent ? (props.reading.flow[i] ?? 0) : 0;
    drawLead(
      p,
      wire,
      i === overLine.value || i === props.highlight,
      amps,
      time,
    );
  });
  if (preview.value && preview.value !== 'duplicate') {
    c.save();
    c.globalAlpha = 0.7;
    drawLead(p, preview.value, true, 0, 0);
    c.restore();
  } else if (selected.value && cursor) {
    const [x, y] = sockets[selected.value];
    c.setLineDash([10, 7]);
    p.line(x, y, cursor[0], cursor[1], teal, 5);
    c.setLineDash([]);
  }
  const joined = new Set(props.board.wires.flat());
  for (const pin of terminals) {
    socket(
      p,
      pin,
      joined.has(pin),
      pin === selected.value || pin === hover.value,
    );
  }
}
function tick(now: number) {
  animation = 0;
  if (thermal && now - started >= 320) {
    thermal = false;
    paint(now);
  } else if (now - last > (thermal ? 16 : 40)) {
    paint(now);
    last = now;
  }
  schedule();
}
function schedule() {
  if (!animation && (currentRuns.value || thermal)) {
    animation = requestAnimationFrame(tick);
  }
}
function stop() {
  cancelAnimationFrame(animation);
  animation = 0;
  thermal = false;
}
function reset() {
  down = undefined;
  selected.value = undefined;
  cursor = undefined;
  sliding = false;
  hover.value = undefined;
  overLine.value = -1;
  paint();
}
function link(pin: Pin) {
  const from = selected.value;
  if (!from) {
    selected.value = pin;
    paint();
    return;
  }
  const next = connect(props.board, from, pin);
  reset();
  if (next !== props.board) {
    emit('change', next);
  } else if (from !== pin) {
    emit('hint', '两个接线柱已经连接。');
  }
}
function coords(e: MouseEvent): [number, number] {
  const box = canvas.value?.getBoundingClientRect();
  const { x, y, scale } = frame.value;
  return [
    (e.clientX - (box?.left ?? 0) - x) / scale,
    (e.clientY - (box?.top ?? 0) - y) / scale,
  ];
}
function find([x, y]: [number, number]) {
  return terminals.find((pin) => {
    const [u, v] = sockets[pin];
    return Math.hypot(x - u, y - v) < Math.max(23, 15 / frame.value.scale);
  });
}
function point(e: PointerEvent) {
  const [x, y] = coords(e);
  if (sliding) {
    emit('slide', Math.max(1, Math.min(40, 1 + Math.round((x - 740) / 4))));
    return;
  }
  cursor = [x, y];
  hover.value = props.cutting ? undefined : find(cursor);
  overLine.value =
    hover.value || selected.value ? -1 : leadAt(leads.value, x, y);
  const onSwitch = x > 250 && x < 421 && y > 38 && y < 115;
  const slider = x > 712 && x < 918 && y > 50 && y < 109;
  const el = canvas.value;
  if (el) {
    el.style.cursor =
      hover.value || onSwitch || overLine.value >= 0 ? 'pointer' : 'crosshair';
    if (slider) {
      el.style.cursor = 'ew-resize';
    }
  }
  if (e.type === 'pointerdown' && e.button === 0) {
    if (props.cutting) {
      cut(e);
      return;
    }
    if (!hover.value && onSwitch) {
      toggle();
      return;
    }
    if (!hover.value && slider) {
      el?.setPointerCapture(e.pointerId);
      sliding = true;
      point(e);
      return;
    }
    if (!hover.value) {
      reset();
      return;
    }
    down = hover.value;
    if (!selected.value) {
      selected.value = down;
    }
    el?.setPointerCapture(e.pointerId);
  }
  if (e.type === 'pointerup' && e.button === 0 && down) {
    const from = down;
    down = undefined;
    if (hover.value && selected.value !== hover.value) {
      link(hover.value);
      return;
    }
    if (!hover.value || from !== selected.value) {
      reset();
    }
  }
  paint();
}
function cut(e: MouseEvent) {
  const [x, y] = coords(e);
  const index = leadAt(leads.value, x, y);
  reset();
  if (index >= 0) {
    emit('change', removeWire(props.board, index));
  } else {
    emit('hint', '点导线的中段，或在下方列表选择要拆的导线。');
  }
}
function leave() {
  if (sliding || down) {
    return;
  }
  cursor = undefined;
  hover.value = undefined;
  overLine.value = -1;
  paint();
}
function toggle() {
  reset();
  emit('change', { ...props.board, closed: !props.board.closed });
}
function escape(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    reset();
  }
}
watch(
  () => [props.board, props.cutting, props.active],
  () => {
    if (!sliding) {
      reset();
    } else {
      paint();
    }
  },
  { flush: 'post' },
);
watch(
  () => [props.masked, props.highlight],
  () => paint(),
);
watch(
  () => props.reading,
  (next, prev) => {
    if (
      !animate.value ||
      (next.power === prev.power && next.otherPower === prev.otherPower)
    ) {
      return;
    }
    const now = performance.now();
    prior = thermal ? glow(now, prev) : prev;
    started = now;
    thermal = true;
    schedule();
  },
);
watch([animate, currentRuns, () => props.showCurrent], () => {
  if (!animate.value || (!currentRuns.value && !thermal)) {
    stop();
  }
  schedule();
  paint();
});
onMounted(() => {
  resize = new ResizeObserver(size);
  if (canvas.value) {
    resize.observe(canvas.value);
  }
  window.addEventListener('keydown', escape);
  size();
  schedule();
});
onBeforeUnmount(() => {
  stop();
  resize?.disconnect();
  window.removeEventListener('keydown', escape);
});
</script>
<template>
  <canvas
    ref="canvas"
    class="wire-bench"
    aria-label="直流接线实验台"
    @pointerdown="point"
    @pointermove="point"
    @pointerup="point"
    @pointercancel="reset"
    @pointerleave="leave"
    @lostpointercapture="
      sliding = false;
      down = undefined;
    "
    @contextmenu.prevent="cut"
  ></canvas>
  <button
    v-for="pin in terminals"
    :key="pin"
    class="focus-pin"
    :style="locate(...sockets[pin])"
    :aria-label="pins[pin]"
    :disabled="cutting"
    :aria-pressed="selected === pin"
    @focus="
      hover = pin;
      paint();
    "
    @blur="leave"
    @pointerdown.prevent="point"
    @pointermove="point"
    @pointerup="point"
    @contextmenu.prevent="cut"
    @click="!$event.detail && link(pin)"
  ></button>
  <button
    class="focus-pin"
    aria-label="切换刀闸"
    :style="locate(336, 83)"
    @click="toggle"
  ></button>
  <span class="helper" role="status">{{ tip }}</span>
</template>
<style scoped>
.wire-bench {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
}

.focus-pin {
  position: absolute;
  width: 30px;
  height: 30px;
  touch-action: none;
  cursor: pointer;
  opacity: 0;
  transform: translate(-50%, -50%);
}

.focus-pin:disabled {
  pointer-events: none;
}

.focus-pin:focus-visible {
  outline: 3px solid var(--gold);
  background: transparent;
  border-radius: 50%;
  opacity: 1;
}

.helper {
  position: absolute;
  top: 16px;
  left: 17px;
  display: block;
  padding: 9px 13px;
  font-size: 0.91em;
  font-weight: 600;
  color: var(--ink);
  pointer-events: none;
  background: var(--ivory);
  border-radius: 22px;
}

@media (max-width: 1160px) {
  .helper {
    top: 19px;
    max-width: 53%;
    padding: 6px 10px;
    font-size: 13px;
  }
}
</style>
