<script setup lang="ts">
import type { Torque } from './torque';

import { computed, onBeforeUnmount, ref, useId, watch } from 'vue';

import { holeName, holes, torqueModel } from './torque';

const props = defineProps<{ selected: number; setup: Torque }>();
const emit = defineEmits<{
  change: [index: number, amount: number];
  move: [from: number, to: number];
}>();
const model = computed(() => torqueModel(props.setup));
const uid = useId();
const svg = ref<SVGSVGElement>();
const origin = { x: 440, y: 178 };
const pitch = 57;
const tilt = ref(model.value.angle);
const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
let animation = 0;
watch(
  () => model.value.angle,
  (target) => {
    cancelAnimationFrame(animation);
    if (!model.value.ready || reduced?.matches) {
      tilt.value = target;
      return;
    }
    const delta = tilt.value - target;
    const start = performance.now();
    // 带阻尼的转动只演示趋势，数据计算始终取横杆水平时的力臂。
    function frame(now: number) {
      const t = Math.max(0, (now - start) / 1000);
      if (t >= 0.8) {
        tilt.value = target;
        return;
      }
      tilt.value =
        target +
        delta * Math.exp(-9 * t) * (Math.cos(10 * t) + 0.9 * Math.sin(10 * t));
      animation = requestAnimationFrame(frame);
    }
    animation = requestAnimationFrame(frame);
  },
);
onBeforeUnmount(() => cancelAnimationFrame(animation));
const angle = computed(() => (-tilt.value * 180) / Math.PI);
const points = computed(() =>
  holes.map((hole, i) => ({
    x: origin.x + hole * pitch * Math.cos(tilt.value),
    y: origin.y - hole * pitch * Math.sin(tilt.value),
    count: props.setup.loads[i] ?? 0,
    hole,
  })),
);
function has(name: string) {
  return props.setup.parts.includes(name);
}
const assembled = computed(() => has('铁架台') && has('支点轴') && has('杠杆'));
function fill(s: string) {
  return 'url(#' + uid + s + ')';
}
const over = ref(-1);
const held = ref(-1);
let pointer: undefined | { id: number; x: number; y: number };
let moved = false;
function down(event: PointerEvent, i: number) {
  if (!model.value.ready || event.button !== 0 || pointer) {
    return;
  }
  moved = false;
  if (!props.setup.loads[i]) {
    return;
  }
  (event.currentTarget as SVGElement).setPointerCapture?.(event.pointerId);
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  held.value = i;
}
function drag(e: PointerEvent) {
  if (!pointer || pointer.id !== e.pointerId) {
    return;
  }
  if (!moved && Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) < 5) {
    return;
  }
  moved = true;
  const rect = svg.value?.getBoundingClientRect();
  if (!rect?.width) {
    return;
  }
  const x = ((e.clientX - rect.left) * 880) / rect.width;
  over.value = points.value.findIndex((p) => Math.abs(x - p.x) < pitch / 2);
}
function cancel() {
  pointer = undefined;
  held.value = -1;
  over.value = -1;
}
watch(() => props.setup, cancel);
function up(e: PointerEvent) {
  if (pointer?.id !== e.pointerId) {
    return;
  }
  drag(e);
  if (moved && over.value !== -1 && held.value !== over.value) {
    emit('move', held.value, over.value);
  }
  cancel();
}
function click(e: MouseEvent, i: number) {
  if (!moved || e.detail === 0) {
    emit('change', i, 1);
  }
  moved = false;
}
</script>
<template>
  <svg
    ref="svg"
    viewBox="0 0 880 454"
    class="lever"
    role="group"
    aria-label="杠杆实物台，点击挂孔加一枚，拖动钩码换孔"
    @pointermove="drag"
    @pointerup="up"
    @pointercancel="cancel"
    @lostpointercapture="cancel"
  >
    <defs>
      <linearGradient :id="`${uid}back`" x2="0" y2="1">
        <stop stop-color="rgb(213 230 228)" />
        <stop offset=".85" stop-color="rgb(247 246 232)" />
        <stop offset="1" stop-color="rgb(179 197 185)" />
      </linearGradient>
      <linearGradient :id="`${uid}alloy`">
        <stop stop-color="rgb(68 87 98)" />
        <stop offset=".33" stop-color="rgb(247 250 245)" />
        <stop offset=".62" stop-color="rgb(165 184 187)" />
        <stop offset="1" stop-color="rgb(62 84 98)" />
      </linearGradient>
      <linearGradient :id="`${uid}beam`" x2="0" y2="1">
        <stop stop-color="rgb(255 235 162)" />
        <stop offset=".5" stop-color="rgb(238 184 103)" />
        <stop offset="1" stop-color="rgb(158 84 36)" />
      </linearGradient>
      <linearGradient :id="`${uid}teal`">
        <stop stop-color="rgb(11 66 78)" />
        <stop offset=".19" stop-color="rgb(14 133 136)" />
        <stop offset=".39" stop-color="rgb(164 235 218)" />
        <stop offset=".58" stop-color="rgb(42 177 172)" />
        <stop offset="1" stop-color="rgb(4 84 102)" />
      </linearGradient>
      <linearGradient :id="`${uid}copper`">
        <stop stop-color="rgb(132 48 25)" />
        <stop offset=".19" stop-color="rgb(225 108 54)" />
        <stop offset=".4" stop-color="rgb(255 229 162)" />
        <stop offset=".7" stop-color="rgb(220 107 36)" />
        <stop offset="1" stop-color="rgb(135 47 9)" />
      </linearGradient>
      <pattern
        :id="`${uid}grid`"
        width="28.5"
        height="28.5"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M28.5 0H0V28.5"
          stroke="var(--ink)"
          fill="none"
          opacity=".15"
        />
      </pattern>
    </defs>
    <rect width="880" height="454" :fill="fill('back')" />
    <rect width="880" height="394" :fill="fill('grid')" />
    <path d="M0 394H880V454H0Z" :fill="fill('beam')" />
    <path
      d="M0 412L880 407M0 437L880 425M0 446L880 440"
      stroke="var(--ink)"
      opacity=".16"
    />
    <g v-if="has('铁架台')">
      <ellipse
        cx="451"
        cy="428"
        rx="136"
        ry="12"
        fill="var(--ink)"
        opacity=".25"
      />
      <path d="M353 400H527L546 418V428H334V418Z" fill="var(--ink)" />
      <path d="M353 399H527L546 418H334Z" fill="rgb(78 107 112)" />
      <rect
        x="427"
        y="153"
        width="26"
        height="256"
        rx="7"
        :fill="fill('alloy')"
      />
      <rect x="414" y="380" width="52" height="29" rx="5" fill="var(--ink)" />
      <rect
        x="411"
        y="380"
        width="58"
        height="7"
        rx="3"
        :fill="fill('alloy')"
      />
      <circle cx="440" cy="396" r="6" :fill="fill('beam')" />
      <path d="M436 396H444" stroke="var(--ink)" stroke-width="2" />
    </g>
    <g v-if="has('刻度尺')">
      <path
        d="M38 178H842"
        stroke="var(--muted)"
        stroke-width="2"
        stroke-dasharray="8 6"
      />
      <text x="125" y="35">每格 1 cm</text>
      <text x="751" y="35">每枚 1 N</text>
    </g>
    <g v-if="assembled">
      <path
        d="M373 57Q440 21 507 57L492 92Q440 70 388 92Z"
        fill="var(--ivory)"
        stroke="var(--muted)"
      />
      <path
        v-for="n in 21"
        :key="n"
        :transform="`rotate(${(n - 11) * 2.4} 440 178)`"
        :d="(n - 1) % 5 ? 'M440 48v10' : 'M440 48v20'"
        stroke="var(--ink)"
        stroke-width="1.6"
      />
      <text x="440" y="32">0</text>
      <g :transform="`translate(440 178) rotate(${angle})`">
        <path d="M-4 -13L0 -127L4 -13Z" fill="rgb(175 50 32)" stroke="white" />
        <rect
          x="-368"
          y="-18"
          width="736"
          height="38"
          rx="6"
          :fill="fill('beam')"
          stroke="rgb(114 72 29)"
          stroke-width="2"
        />
        <path
          d="M-366 -14H366M-365 15H365"
          stroke="white"
          stroke-width="2"
          opacity=".55"
        />
        <g v-if="has('刻度尺')">
          <path
            v-for="n in 61"
            :key="n"
            :d="`M${(n - 31) * 11.4} -16v${(n - 1) % 5 ? 5 : 9}`"
            stroke="var(--ink)"
            stroke-width="1.3"
          />
          <text v-for="h in holes" :key="h" :x="pitch * h" y="-26">
            {{ Math.abs(h) }}
          </text>
        </g>
        <g v-if="has('平衡螺母')">
          <g
            v-for="side in [-1, 1]"
            :key="side"
            :transform="`scale(${side} 1)`"
          >
            <rect
              x="368"
              y="-5"
              width="39"
              height="10"
              rx="4"
              :fill="fill('alloy')"
            />
            <rect
              x="378"
              y="-17"
              width="19"
              height="34"
              rx="4"
              :fill="fill('alloy')"
              stroke="var(--ink)"
            />
            <path
              d="M382 -14V14M387 -14V14M392 -14V14"
              stroke="var(--ink)"
              opacity=".56"
            />
          </g>
        </g>
      </g>
      <circle cx="440" cy="178" r="23" fill="var(--ink)" />
      <circle cx="440" cy="178" r="14" :fill="fill('alloy')" />
      <path d="M431 178H449" stroke="var(--ink)" stroke-width="3" />
      <g
        v-for="(p, i) in points"
        :key="p.hole"
        class="pin"
        :class="{ held: held === i }"
        :transform="`translate(${p.x} ${p.y})`"
        role="button"
        :tabindex="model.ready ? 0 : -1"
        :aria-disabled="!model.ready"
        :aria-label="`${holeName(p.hole)}，${model.ready ? p.count : 0} 枚，上下键增减`"
        @pointerdown="down($event, i)"
        @click="click($event, i)"
        @keydown.enter.prevent="emit('change', i, 1)"
        @keydown.space.prevent="emit('change', i, 1)"
        @keydown.up.prevent="emit('change', i, 1)"
        @keydown.down.prevent="emit('change', i, -1)"
      >
        <circle
          r="16"
          class="halo"
          :class="{ active: (over >= 0 ? over : selected) === i }"
        />
        <circle r="8" fill="var(--ink)" stroke="white" stroke-width="2" />
        <g v-if="model.ready && p.count">
          <ellipse
            cy="3"
            rx="5"
            ry="7"
            fill="none"
            stroke="rgb(204 222 223)"
            stroke-width="3"
          />
          <path d="M0 10V28" stroke="var(--ink)" stroke-width="3" />
          <g
            v-for="n in p.count"
            :key="n"
            :transform="`translate(0 ${26 + (n - 1) * 22})`"
          >
            <rect
              x="-19"
              width="38"
              height="21"
              rx="5"
              :fill="fill(p.hole < 0 ? 'teal' : 'copper')"
              stroke="var(--ink)"
            />
            <path
              d="M-17 3H17M-17 17H17"
              stroke="white"
              opacity=".5"
              stroke-width="1.5"
            />
          </g>
          <text :y="47 + p.count * 22">{{ p.count }} N</text>
        </g>
        <rect
          x="-25"
          y="-20"
          width="50"
          :height="p.count * 22 + 60"
          fill="transparent"
        />
      </g>
    </g>
    <text v-else x="440" y="112">装好铁架台、支点轴和杠杆</text>
  </svg>
</template>
<style scoped>
.lever {
  display: block;
  width: 100%;
  user-select: none;
}

.pin {
  touch-action: none;
  cursor: pointer;
  outline: none;
}

.pin.held {
  cursor: grabbing;
}

.halo {
  fill: transparent;
}

.pin:hover .halo,
.pin:focus-visible .halo,
.halo.active {
  fill: var(--ivory);
  fill-opacity: 0.7;
  stroke: var(--accent);
  stroke-width: 3;
}

.pin:focus-visible .halo {
  stroke: var(--ink);
  stroke-width: 5;
}

text {
  font:
    600 18px system-ui,
    sans-serif;
  text-anchor: middle;
  fill: var(--ink);
  stroke: var(--ivory);
  stroke-width: 2.5;
  paint-order: stroke;
}
</style>
