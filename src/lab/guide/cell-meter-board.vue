<script setup lang="ts">
import type { CellMeterSetup } from './cell-meter';

import { computed, useId } from 'vue';

import { shown } from '../course/topic';
import { cellMeterReading, currentAxis } from './cell-meter';

const props = defineProps<{ closed: boolean; setup: CellMeterSetup }>();
const emit = defineEmits<{ slide: [current: number]; toggle: [] }>();
const uid = useId();
const paint = (id: string) => 'url(#' + uid + id + ')';
const reading = computed(() => cellMeterReading(props.setup, props.closed));
const meters = computed(() => [
  { x: 183, unit: 'V', name: '电压表', limit: 2, value: reading.value.voltage },
  { x: 543, unit: 'A', name: '电流表', limit: 1, value: reading.value.current },
]);
const labels = Array.from({ length: 5 }, (_, i) => {
  const a = ((i - 2) * Math.PI) / 6;
  return {
    x: 109 * Math.sin(a),
    y: 143 - 109 * Math.cos(a) + 6,
    fraction: i / 4,
  };
});
// 滑片位置按电流档标定，向右接入更多电阻丝，电流逐级减小。
const step = currentAxis[5] ?? 0.05;
const slider = computed(
  () => 390 + (250 * (1 - (props.setup.current || step))) / (1 - step),
);
let pointer: number | undefined;
function seek(e: PointerEvent) {
  const rect = (e.currentTarget as SVGRectElement).getBoundingClientRect();
  if (rect.width) {
    const t = (((e.clientX - rect.left) / rect.width) * 300 - 25) / 250;
    emit('slide', 1 - Math.min(1, Math.max(0, t)) * (1 - step));
  }
}
function start(e: PointerEvent) {
  if (e.button !== 0 || !e.isPrimary) {
    return;
  }
  pointer = e.pointerId;
  (e.currentTarget as SVGRectElement).setPointerCapture?.(pointer);
  seek(e);
}
function drag(e: PointerEvent) {
  if (pointer !== undefined && e.pointerId === pointer) {
    seek(e);
  }
}
function stop(e: PointerEvent) {
  if (e.pointerId === pointer) {
    pointer = undefined;
  }
}
</script>
<template>
  <svg
    class="board"
    viewBox="0 0 720 442"
    role="group"
    aria-label="伏安法电路，电压表并联在电源两端，电流表与负载串联"
  >
    <defs>
      <linearGradient :id="`${uid}shell`" x2="0.3" y2="1">
        <stop stop-color="var(--edge)" />
        <stop offset=".3" stop-color="var(--ink)" />
        <stop offset="1" stop-color="var(--black)" />
      </linearGradient>
      <linearGradient :id="`${uid}metal`" x2="0" y2="1">
        <stop stop-color="var(--edge)" />
        <stop offset=".28" stop-color="var(--ivory)" />
        <stop offset=".53" stop-color="var(--steel)" />
        <stop offset="1" stop-color="var(--muted)" />
      </linearGradient>
      <linearGradient :id="`${uid}battery`">
        <stop stop-color="var(--ink)" />
        <stop offset=".33" stop-color="var(--teal)" />
        <stop offset=".6" stop-color="var(--accent)" />
        <stop offset="1" stop-color="var(--ink)" />
      </linearGradient>
      <pattern
        :id="`${uid}dots`"
        width="20"
        height="20"
        patternUnits="userSpaceOnUse"
      >
        <circle cx="10" cy="10" r="1.25" fill="var(--line)" />
      </pattern>
    </defs>
    <rect width="720" height="442" :fill="paint('dots')" />
    <g class="wire">
      <path
        d="M56 270V251H343M429 251H486V210M126 251V210"
        stroke="var(--red)"
      />
      <path
        d="M56 383V401H350V354M600 210V241Q600 251 610 251H673Q691 251 691 269V317H657"
        stroke="var(--ink)"
      />
      <path
        v-if="reading.current"
        class="flow"
        :style="{ animationDuration: `${0.18 / reading.current}s` }"
        d="M56 270V251H343M429 251H486V210M600 210V241Q600 251 610 251H673Q691 251 691 269V317H657M350 354V401H56V383"
      />
      <path
        d="M240 239Q261 251 240 263"
        stroke="var(--wash)"
        stroke-width="13"
      />
      <path d="M240 210V239Q261 251 240 263V401" stroke="var(--ink)" />
    </g>
    <circle cx="126" cy="251" r="8" fill="var(--red)" />
    <circle cx="240" cy="401" r="8" fill="var(--ink)" />
    <g
      v-for="m in meters"
      :key="m.unit"
      :transform="`translate(${m.x} 0)`"
      role="img"
      :aria-label="`${m.name} ${m.value.toFixed(3)} ${m.unit}`"
    >
      <rect
        x="-144"
        y="19"
        width="288"
        height="206"
        rx="21"
        fill="var(--shadow)"
      />
      <rect
        x="-144"
        y="13"
        width="288"
        height="205"
        rx="21"
        :fill="paint('shell')"
      />
      <rect
        x="-132"
        y="24"
        width="264"
        height="132"
        rx="13"
        fill="var(--ivory)"
      />
      <path
        d="M-78 98A90 90 0 0 1 78 98"
        fill="none"
        stroke="var(--edge)"
        stroke-width="2"
      />
      <path
        v-for="i in 21"
        :key="i"
        :transform="`rotate(${(i - 11) * 6} 0 143)`"
        :d="(i - 1) % 5 ? 'M0 53v6' : 'M0 53v14'"
        stroke="var(--ink)"
        stroke-width="2"
      />
      <text v-for="tick of labels" :key="tick.fraction" :x="tick.x" :y="tick.y">
        {{ tick.fraction * m.limit }}
      </text>
      <text y="107" class="unit">{{ m.unit }}</text>
      <path
        class="needle"
        :style="{
          transform: `rotate(${(120 * m.value) / m.limit - 60}deg)`,
        }"
        d="M-3 143L0 49L3 143Z"
        fill="var(--red)"
      />
      <circle cy="143" r="8" :fill="paint('metal')" stroke="var(--black)" />
      <rect x="-90" y="163" width="180" height="34" rx="5" fill="var(--lcd)" />
      <text y="188" class="digits">{{ m.value.toFixed(3) }} {{ m.unit }}</text>
      <text x="-112" y="186" fill="var(--ivory)">+</text>
      <text x="112" y="186" fill="var(--ivory)">−</text>
      <path
        d="M-112 192L-57 210M112 192L57 210"
        stroke="var(--steel)"
        fill="none"
      />
      <circle
        v-for="x in [-57, 57]"
        :key="x"
        :cx="x"
        cy="210"
        r="10"
        :fill="x < 0 ? 'var(--red)' : 'var(--black)'"
        stroke="var(--steel)"
        stroke-width="3"
      />
    </g>
    <rect
      x="18"
      y="268"
      width="76"
      height="120"
      rx="10"
      :fill="paint('shell')"
    />
    <rect x="47" y="271" width="18" height="8" :fill="paint('metal')" />
    <rect
      x="31"
      y="278"
      width="50"
      height="98"
      rx="5"
      :fill="paint('battery')"
    />
    <rect x="31" y="278" width="50" height="26" rx="5" fill="var(--gold)" />
    <text x="56" y="298">+</text>
    <text x="56" y="369" fill="var(--ivory)">−</text>
    <text x="161" y="319">模拟电池</text>
    <text x="161" y="348">r = {{ setup.resistance }} Ω</text>
    <g
      class="lever"
      tabindex="0"
      role="button"
      :aria-label="closed ? '断开电路' : '闭合电路'"
      :aria-pressed="closed"
      @click="emit('toggle')"
      @keydown.enter.prevent="emit('toggle')"
      @keydown.space.prevent="emit('toggle')"
    >
      <rect x="311" y="193" width="148" height="91" fill="transparent" />
      <rect
        x="322"
        y="241"
        width="128"
        height="33"
        rx="7"
        :fill="paint('shell')"
      />
      <path
        d="M343 251L429 251"
        :transform="closed ? '' : 'rotate(-27 343 251)'"
        stroke="var(--copper)"
        stroke-linecap="round"
        stroke-width="10"
      />
      <circle
        v-for="x in [343, 429]"
        :key="x"
        :cx="x"
        cy="251"
        r="8"
        :fill="paint('metal')"
      />
      <circle
        cx="385"
        cy="262"
        r="6"
        :fill="closed ? 'var(--lcd)' : 'var(--muted)'"
      />
    </g>
    <rect
      x="330"
      y="331"
      width="350"
      height="51"
      rx="9"
      :fill="paint('shell')"
    />
    <rect
      x="350"
      y="338"
      width="307"
      height="32"
      rx="5"
      :fill="paint('metal')"
    />
    <path
      v-for="n in 49"
      :key="n"
      :d="`M${350 + 6 * n} 338l-2 32`"
      stroke="var(--copper)"
      stroke-width="3.5"
    />
    <rect
      x="350"
      y="311"
      width="312"
      height="12"
      rx="4"
      :fill="paint('metal')"
    />
    <path
      :d="`M350 374H${slider}`"
      stroke-width="5"
      stroke="var(--gold)"
      stroke-linecap="round"
    />
    <g :transform="`translate(${slider} 0)`">
      <rect
        x="-10"
        y="303"
        width="20"
        height="43"
        rx="5"
        fill="var(--teal)"
        stroke="var(--ink)"
        stroke-width="2"
      />
      <rect x="-21" y="297" width="42" height="18" rx="5" fill="var(--ink)" />
      <path
        d="M-8 301v10M0 301v10M8 301v10"
        stroke="var(--steel)"
        stroke-width="3"
      />
      <path d="M-10 350H10L0 361Z" fill="var(--ink)" />
    </g>
    <text x="514" y="413">
      {{
        reading.load === undefined
          ? '开路 · 电流为零'
          : `接入电阻 ≈ ${shown(reading.load, 'Ω')}`
      }}
    </text>
    <rect
      class="slider"
      x="365"
      y="286"
      width="300"
      height="99"
      fill="transparent"
      @pointerdown="start"
      @pointermove="drag"
      @pointerup="stop"
      @pointercancel="stop"
      @lostpointercapture="stop"
    />
  </svg>
</template>
<style scoped>
.board {
  --edge: rgb(76 107 115);
  --black: rgb(18 34 37);
  --shadow: rgb(24 59 61 / 16%);
  --steel: rgb(178 199 203);
  --red: rgb(186 60 39);
  --lcd: rgb(180 246 204);
  --teal: rgb(33 171 141);
  --copper: rgb(169 92 46);

  display: block;
  width: 100%;
  font-size: 18px;
  font-weight: 650;
  background: var(--wash);
  text-anchor: middle;
  fill: var(--ink);
}

.wire {
  fill: none;
  stroke-width: 6;
  stroke-linejoin: round;
}

.digits {
  font-family: monospace;
  font-size: 24px;
}

.flow {
  stroke: var(--gold);
  stroke-width: 3;
  stroke-dasharray: 7 21;
}

.unit {
  font-size: 26px;
  opacity: 0.7;
}

.needle {
  transform-origin: 0 143px;
}

.lever {
  cursor: pointer;
}

.slider {
  touch-action: none;
  cursor: ew-resize;
}

@media (prefers-reduced-motion: no-preference) {
  .needle {
    transition: transform 0.16s ease-out;
  }

  .flow {
    animation: current-flow linear infinite;
  }
}

@keyframes current-flow {
  to {
    stroke-dashoffset: -28;
  }
}
</style>
