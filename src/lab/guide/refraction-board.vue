<script setup lang="ts">
import type { Disc } from './refraction';

import { computed, ref, useId } from 'vue';

import { radToDeg } from '../ray/model';
import { discAngle, readRefraction } from './refraction';

const props = defineProps<{ setup: Disc }>();
const emit = defineEmits<{ angle: [value: number] }>();
const svg = ref<SVGSVGElement>();
const uid = useId();
const paint = (name: string) => 'url(#' + uid + name + ')';
const reading = computed(() => readRefraction(props.setup));
const source = computed(() => props.setup.parts.includes('光源'));
const screen = computed(() => props.setup.parts.includes('光屏'));
const plate = computed(() => props.setup.parts.includes('光学转盘'));
const glass = computed(() => props.setup.parts.includes('半圆光学块'));
const ticks = Array.from({ length: 360 }, (_, i) => i);
const labels = ticks.filter((i) => i % 15 === 0);
const beams = computed(() => {
  const r = reading.value;
  if (!r.visible) {
    return [];
  }
  const items = [
    { key: 'incident', angle: -props.setup.angle, reverse: true, edge: false },
  ];
  if (r.hasReflection) {
    items.push({
      key: 'reflected',
      angle: props.setup.angle - 2 * props.setup.turn,
      reverse: false,
      edge: false,
    });
  }
  if (r.refracted !== undefined) {
    items.push({
      key: 'refracted',
      angle: 180 - r.refracted,
      reverse: false,
      edge: r.kind === 'edge',
    });
  }
  return items;
});
let pointer: number | undefined;
function drag(e: PointerEvent) {
  if (pointer !== e.pointerId || !source.value) {
    return;
  }
  const matrix = svg.value?.getScreenCTM?.();
  if (!matrix) {
    return;
  }
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    matrix.inverse(),
  );
  const x = 400 - p.x;
  const y = 300 - p.y;
  if (Math.hypot(x, y) > 24) {
    emit('angle', discAngle(radToDeg(Math.atan2(Math.max(0, x), y))));
  }
}
function start(e: PointerEvent) {
  if (e.button !== 0 || pointer !== undefined) {
    return;
  }
  pointer = e.pointerId;
  svg.value?.setPointerCapture?.(e.pointerId);
}
function release(e: PointerEvent) {
  if (e.pointerId === pointer) {
    pointer = undefined;
  }
}
function key(e: KeyboardEvent) {
  const angle = props.setup.angle;
  const step = e.shiftKey ? 0.1 : 1;
  const changes: Record<string, number> = {
    ArrowUp: angle + step,
    ArrowRight: angle + step,
    ArrowDown: angle - step,
    ArrowLeft: angle - step,
    Home: 0,
    End: 85,
  };
  const value = changes[e.key];
  if (value !== undefined) {
    e.preventDefault();
    emit('angle', discAngle(value));
  }
}
</script>
<template>
  <svg
    ref="svg"
    class="optical-board"
    viewBox="0 0 800 600"
    aria-label="光学转盘与光路"
    role="group"
    @pointermove="drag"
    @pointerup="release"
    @pointercancel="release"
    @lostpointercapture="release"
  >
    <defs>
      <radialGradient :id="`${uid}field`">
        <stop stop-color="var(--haze)" />
        <stop offset="1" stop-color="var(--deep)" />
      </radialGradient>
      <linearGradient :id="`${uid}rim`" x2=".75" y2="1">
        <stop stop-color="var(--metal)" />
        <stop offset=".25" stop-color="var(--slate)" />
        <stop offset=".55" stop-color="var(--metal)" />
        <stop offset=".82" stop-color="var(--slate)" />
        <stop offset="1" stop-color="var(--steel)" />
      </linearGradient>
      <linearGradient :id="`${uid}glass`" x2=".35" y2="1">
        <stop stop-color="var(--aqua)" stop-opacity=".22" />
        <stop offset=".7" stop-color="var(--aqua)" stop-opacity=".06" />
        <stop offset="1" stop-color="var(--aqua)" stop-opacity=".34" />
      </linearGradient>
      <linearGradient :id="`${uid}tube`">
        <stop stop-color="var(--slate)" />
        <stop offset=".26" stop-color="var(--steel)" />
        <stop offset=".46" stop-color="var(--metal)" />
        <stop offset=".75" stop-color="var(--steel)" />
        <stop offset="1" stop-color="var(--slate)" />
      </linearGradient>
      <radialGradient :id="`${uid}spot`">
        <stop stop-color="var(--ivory)" />
        <stop offset=".26" stop-color="var(--gold)" stop-opacity=".8" />
        <stop offset="1" stop-color="var(--gold)" stop-opacity="0" />
      </radialGradient>
    </defs>
    <rect width="800" height="600" :fill="paint('field')" />
    <g transform="translate(400 300)">
      <g v-if="plate">
        <circle cy="9" r="247" fill="var(--deep)" opacity=".8" />
        <circle r="242" :fill="paint('rim')" />
        <circle
          r="234"
          fill="var(--deep)"
          stroke="var(--slate)"
          stroke-width="5"
        />
        <circle r="207" :fill="paint('field')" stroke="var(--steel)" />
        <circle
          v-if="screen"
          r="221"
          stroke="var(--metal)"
          stroke-width="10"
          stroke-opacity=".72"
          fill="none"
        />
        <g v-if="glass" :transform="setup.n1 > setup.n2 ? 'rotate(180)' : ''">
          <path
            d="M-155 0A155 155 0 0 0 155 0Z"
            :fill="paint('glass')"
            stroke="var(--aqua)"
            stroke-width="2"
          />
          <path
            d="M-149 1A149 149 0 0 0 149 1"
            fill="none"
            stroke="var(--aqua)"
            stroke-opacity=".4"
            stroke-width="4"
          />
          <path
            d="M-141 24A143 143 0 0 0 -100 102"
            stroke="var(--ivory)"
            fill="none"
            stroke-width="3"
            stroke-opacity=".5"
          />
        </g>
        <g :transform="`rotate(${-setup.turn})`">
          <path d="M-206 0H206" stroke="var(--metal)" stroke-width="1.8" />
          <g v-if="reading.mirror">
            <rect
              x="-158"
              width="316"
              height="14"
              rx="3"
              :fill="paint('rim')"
            />
            <path d="M-158 0H158" stroke="var(--ivory)" stroke-width="3" />
            <path
              v-for="i in 30"
              :key="i"
              :d="`M${i * 10 - 150} 3l-8 9`"
              stroke="var(--slate)"
              opacity=".75"
              stroke-width="2"
            />
          </g>
          <path
            d="M0 -205V205"
            stroke="var(--ivory)"
            stroke-dasharray="7 6"
            stroke-opacity=".88"
            stroke-width="2"
          />
          <g v-if="setup.parts.includes('量角器')" class="scale">
            <path
              v-for="i in ticks"
              :key="i"
              :transform="`rotate(${i})`"
              :d="i % 5 ? 'M0 -206v6' : 'M0 -206v14'"
              :stroke-width="i % 5 ? 1 : 1.8"
              stroke="var(--metal)"
            />
            <g
              v-for="i in labels"
              :key="i"
              :transform="`rotate(${i}) translate(0 -176) rotate(${
                setup.turn - i
              })`"
            >
              <text text-anchor="middle" y="6">
                {{ Math.min(i % 180, 180 - (i % 180)) }}
              </text>
            </g>
          </g>
        </g>
      </g>
      <g
        v-for="beam in beams"
        :key="beam.key"
        class="ray"
        :class="[beam.key, { edge: beam.edge }]"
        :transform="`rotate(${beam.angle})`"
      >
        <path
          v-if="!beam.edge"
          d="M0 0V-221"
          stroke="currentColor"
          stroke-width="11"
          opacity=".18"
        />
        <path
          d="M0 0V-221"
          stroke="currentColor"
          stroke-width="3.6"
          :stroke-dasharray="beam.edge ? '7 5' : undefined"
        />
        <path
          :transform="`translate(0 ${beam.reverse ? -117 : -88}) rotate(${
            beam.reverse ? 180 : 0
          })`"
          d="M0 -10L-7 8L0 5L7 8Z"
          fill="currentColor"
        />
        <g v-if="screen && !beam.reverse && !beam.edge">
          <circle cy="-221" r="18" :fill="paint('spot')" />
          <circle cy="-221" r="5" fill="currentColor" />
        </g>
      </g>
      <circle v-if="reading.visible" r="12" :fill="paint('spot')" />
      <g
        v-if="source"
        class="source"
        role="slider"
        tabindex="0"
        aria-label="转盘光源位置"
        aria-valuemin="0"
        aria-valuemax="85"
        :aria-valuenow="setup.angle"
        :transform="`rotate(${-setup.angle})`"
        @pointerdown="start"
        @keydown="key"
      >
        <rect x="-31" y="-299" width="62" height="83" fill="transparent" />
        <rect
          x="-17"
          y="-292"
          width="34"
          height="58"
          rx="6"
          :fill="paint('tube')"
          stroke="var(--deep)"
          stroke-width="1.5"
        />
        <rect
          x="-12"
          y="-235"
          width="24"
          height="11"
          rx="3"
          :fill="paint('tube')"
        />
        <path
          v-for="i in 4"
          :key="i"
          :d="`M-17 ${-291 + i * 4}h34`"
          stroke="var(--slate)"
          stroke-width="2"
        />
        <rect x="-17" y="-251" width="34" height="8" fill="var(--slate)" />
        <circle
          cy="-261"
          r="5"
          fill="var(--gold)"
          stroke="var(--slate)"
          stroke-width="1.5"
        />
        <circle v-if="reading.visible" cy="-222" r="12" :fill="paint('spot')" />
      </g>
    </g>
    <g class="legend">
      <circle cx="39" cy="46" r="6" fill="var(--gold)" />
      <text x="56" y="53">入射光</text>
      <circle cx="677" cy="46" r="6" fill="var(--rose)" />
      <text x="694" y="53">反射光</text>
      <g v-if="!reading.mirror">
        <circle cx="677" cy="552" r="6" fill="var(--aqua)" />
        <text x="694" y="559">折射光</text>
        <text x="770" y="244" text-anchor="end">
          n₁ {{ setup.n1.toFixed(2) }}
        </text>
        <text x="770" y="368" text-anchor="end">
          n₂ {{ setup.n2.toFixed(2) }}
        </text>
      </g>
      <path
        d="M34 547H83"
        stroke="var(--ivory)"
        stroke-dasharray="6 4"
        stroke-width="2"
      />
      <text x="92" y="554">法线</text>
    </g>
  </svg>
</template>
<style scoped>
.optical-board {
  --deep: rgb(12 29 42);
  --haze: rgb(40 76 85);
  --metal: rgb(217 236 240);
  --slate: rgb(49 76 88);
  --steel: rgb(102 151 163);
  --aqua: rgb(89 236 235);
  --rose: rgb(255 121 124);

  display: block;
  width: 100%;
  max-height: 73dvh;
  user-select: none;
  background: var(--deep);
}

text {
  font-size: 17px;
  font-variant-numeric: tabular-nums;
  fill: var(--ivory);
}

.legend text {
  font-size: 20px;
}

.source {
  touch-action: none;
  cursor: grab;
}

.source:active {
  cursor: grabbing;
}

.source:focus-visible {
  outline: 2px solid var(--gold);
}

.incident {
  color: var(--gold);
}

.refracted {
  color: var(--aqua);
}

.reflected {
  color: var(--rose);
}
</style>
