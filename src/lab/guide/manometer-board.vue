<script setup lang="ts">
import type { Manometer, PressurePart } from './manometer';

import { computed, ref, useId } from 'vue';

import { liquids } from '../overflow/model';
import { faces, readManometer } from './manometer';

const props = defineProps<{ previous?: number; setup: Manometer }>();
const emit = defineEmits<{ depth: [value: number] }>();
const model = computed(() => readManometer(props.setup));
const uid = useId();
const board = ref<SVGSVGElement>();
const has = (p: PressurePart) => props.setup.parts.includes(p);
const paint = (name: string) => 'url(#' + uid + name + ')';
const sample = computed(
  () =>
    liquids.find((row) => row.density === props.setup.density)?.color ??
    'rgb(88 155 180)',
);
const surface = 151;
const zero = 231;
const scale = 4;
const height = computed(() => surface + props.setup.depth * scale);
const filled = computed(() => has('烧杯') && has('液体样品'));
const movable = computed(() => filled.value && has('橡皮膜探头'));
const probeY = computed(() => (movable.value ? height.value : surface));
const tubes = computed(() => [
  { x: 556, y: zero + scale * model.value.half, sign: 1, label: '左管' },
  { x: 716, y: zero - scale * model.value.half, sign: -1, label: '右管' },
]);
let drag: undefined | { id: number; offset: number };
function point(e: PointerEvent) {
  const matrix = board.value?.getScreenCTM();
  if (matrix) {
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
      .y;
  }
}
function change(depth: number) {
  if (movable.value) {
    emit('depth', Math.min(60, Math.max(0, Math.round(depth))));
  }
}
function down(e: PointerEvent) {
  const y = point(e);
  if (!movable.value || drag || e.button !== 0 || y === undefined) {
    return;
  }
  board.value?.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, offset: y - probeY.value };
}
function move(e: PointerEvent) {
  if (!drag || drag.id !== e.pointerId) {
    return;
  }
  const y = point(e);
  if (y !== undefined) {
    change((y - drag.offset - surface) / scale);
  }
}
function release(e: PointerEvent) {
  if (drag?.id === e.pointerId) {
    drag = undefined;
  }
}
</script>
<template>
  <svg
    ref="board"
    class="apparatus"
    viewBox="0 0 880 530"
    role="group"
    aria-label="液体压强测量装置"
    @pointermove="move"
    @pointerup="release"
    @pointercancel="release"
    @lostpointercapture="release"
  >
    <defs>
      <linearGradient :id="`${uid}sky`" x2="0" y2="1">
        <stop stop-color="rgb(205 224 223)" />
        <stop offset="1" stop-color="rgb(250 246 228)" />
      </linearGradient>
      <linearGradient :id="`${uid}steel`">
        <stop stop-color="rgb(49 72 80)" />
        <stop offset=".35" stop-color="white" />
        <stop offset=".68" stop-color="rgb(164 190 193)" />
        <stop offset="1" stop-color="rgb(50 75 83)" />
      </linearGradient>
      <linearGradient :id="`${uid}glass`">
        <stop stop-color="white" stop-opacity=".78" />
        <stop offset=".06" stop-color="white" stop-opacity=".04" />
        <stop offset=".12" stop-color="white" stop-opacity=".45" />
        <stop offset=".18" stop-color="white" stop-opacity=".06" />
        <stop offset=".78" stop-color="white" stop-opacity=".05" />
        <stop offset=".93" stop-color="white" stop-opacity=".45" />
        <stop offset="1" stop-color="rgb(108 157 167)" stop-opacity=".4" />
      </linearGradient>
      <linearGradient :id="`${uid}fluid`" x2="0" y2="1">
        <stop :stop-color="sample" stop-opacity=".4" />
        <stop offset="1" :stop-color="sample" stop-opacity=".85" />
      </linearGradient>
      <linearGradient :id="`${uid}wood`" x2=".12" y2="1">
        <stop stop-color="rgb(246 212 149)" />
        <stop offset="1" stop-color="rgb(173 108 60)" />
      </linearGradient>
      <pattern
        :id="`${uid}grid`"
        patternUnits="userSpaceOnUse"
        width="28"
        height="28"
      >
        <path d="M0 28V0H28" fill="none" stroke="var(--ink)" opacity=".12" />
      </pattern>
    </defs>
    <rect width="880" height="530" :fill="paint('sky')" />
    <rect width="880" height="426" :fill="paint('grid')" />
    <rect y="426" width="880" height="104" :fill="paint('wood')" />
    <ellipse cx="242" cy="470" rx="180" ry="18" opacity=".12" />
    <g v-if="has('烧杯')">
      <path
        d="M102 105V438Q102 478 245 478T388 438V105"
        :fill="paint('glass')"
        stroke="var(--muted)"
        stroke-width="3"
      />
      <ellipse
        cx="245"
        cy="105"
        rx="143"
        ry="17"
        fill="none"
        stroke="white"
        stroke-width="6"
      />
      <path
        d="M102 105C102 82 388 82 388 105"
        stroke="var(--muted)"
        stroke-width="2"
        fill="none"
      />
      <g v-if="filled">
        <path
          d="M108 151V435Q108 469 245 469T382 435V151Z"
          :fill="paint('fluid')"
        />
        <ellipse
          cx="245"
          cy="151"
          rx="137"
          ry="16"
          :fill="sample"
          opacity=".48"
          stroke="white"
          stroke-width="3"
        />
      </g>
      <path
        d="M119 128V431M372 127V435"
        stroke="white"
        stroke-width="9"
        opacity=".55"
        stroke-linecap="round"
      />
      <path d="M147 139V422" stroke="white" stroke-width="4" opacity=".32" />
      <path
        d="M102 105C102 129 388 129 388 105"
        stroke="white"
        stroke-width="4"
        fill="none"
      />
      <text v-if="!filled" x="245" y="309">加入液体样品</text>
    </g>
    <text v-else x="237" y="307">请装上烧杯</text>
    <g v-if="has('刻度尺')">
      <rect
        x="26"
        y="122"
        width="59"
        height="290"
        rx="5"
        fill="var(--scale)"
        stroke="var(--muted)"
      />
      <text x="53" y="143">cm</text>
      <g
        v-for="n in 61"
        :key="n"
        :transform="`translate(84 ${surface + (n - 1) * scale})`"
      >
        <path
          :d="(n - 1) % 5 ? 'M0 0h-8' : 'M0 0h-17'"
          stroke="var(--ink)"
          stroke-width="1.5"
        />
        <text v-if="(n - 1) % 10 === 0" x="-34" y="6">{{ n - 1 }}</text>
      </g>
      <path
        v-if="movable"
        :d="`M84 ${probeY}H246`"
        stroke="var(--ink)"
        stroke-width="2"
        stroke-dasharray="6 5"
      />
    </g>
    <g v-if="has('压强计')">
      <ellipse cx="644" cy="501" rx="174" ry="12" opacity=".17" />
      <rect x="474" y="477" width="324" height="21" rx="6" fill="var(--ink)" />
      <rect
        x="499"
        y="49"
        width="274"
        height="435"
        rx="14"
        fill="rgb(83 108 111)"
      />
      <rect
        x="503"
        y="49"
        width="266"
        height="429"
        rx="13"
        fill="var(--ivory)"
        stroke="var(--ink)"
        stroke-width="2"
      />
      <text x="716" y="34">通大气</text>
      <path
        d="M556 55V390A80 72 0 0 0 716 390V55"
        stroke="var(--muted)"
        stroke-width="42"
        fill="none"
      />
      <path
        d="M556 55V390A80 72 0 0 0 716 390V55"
        stroke="rgb(211 231 231)"
        stroke-width="38"
        fill="none"
      />
      <path
        d="M556 390A80 72 0 0 0 716 390"
        stroke="var(--gauge)"
        stroke-width="30"
        fill="none"
      />
      <path
        d="M548 389A88 80 0 0 0 724 389"
        stroke="white"
        stroke-width="4"
        fill="none"
        opacity=".52"
      />
      <g v-for="tube in tubes" :key="tube.x">
        <path
          :d="`M${tube.x - 15} ${tube.y - 3} q15 6 30 0 V391h-30Z`"
          fill="var(--gauge)"
          class="liquid-column"
        />
        <rect
          :x="tube.x - 18"
          y="55"
          width="36"
          height="335"
          :fill="paint('glass')"
        />
        <ellipse
          :cx="tube.x"
          cy="55"
          rx="21"
          ry="5"
          fill="var(--wash)"
          stroke="var(--muted)"
          stroke-width="2"
        />
        <path
          v-if="previous !== undefined"
          :d="`M${tube.x - 25} ${zero + (tube.sign * previous * scale) / 2}h50`"
          stroke="var(--accent)"
          stroke-width="3"
          stroke-dasharray="4 4"
        />
        <path
          v-if="has('刻度尺')"
          :d="`M${tube.x} ${tube.y}h${tube.sign * 43}`"
          stroke="var(--gauge)"
          stroke-width="2.5"
        />
      </g>
      <g v-if="has('刻度尺')">
        <rect
          x="598"
          y="60"
          width="76"
          height="349"
          rx="4"
          fill="var(--scale)"
        />
        <g
          v-for="i in 81"
          :key="i"
          :transform="`translate(598 ${zero + scale * (i - 41)})`"
        >
          <path
            :d="(i - 1) % 5 ? 'M0 0h8M76 0h-8' : 'M0 0h17M76 0h-17'"
            stroke="var(--ink)"
            stroke-width="1.4"
          />
          <text v-if="(i - 1) % 10 === 0" x="38" y="6">{{ 41 - i }}</text>
        </g>
        <text x="636" y="429">cm</text>
        <path
          d="M511 231H592M680 231H757"
          stroke="var(--muted)"
          stroke-width="2"
          stroke-dasharray="5 4"
        />
        <g
          v-if="model.ready && model.half > 0"
          stroke="var(--gauge)"
          stroke-width="2"
          fill="none"
        >
          <path
            :d="`M740 ${zero - model.half * scale}H820v${model.difference * scale}H740`"
          />
          <path
            :d="`M812 ${zero - model.half * scale}h16M812 ${zero + model.half * scale}h16`"
          />
        </g>
        <text v-if="model.ready && model.half > 0" x="845" y="236">ΔH</text>
      </g>
    </g>
    <text v-else x="642" y="250">请装上压强计</text>
    <g v-if="has('密封导管')">
      <path
        d="M246 59C255 6 404 24 421 28"
        stroke="var(--ink)"
        stroke-width="13"
        fill="none"
      />
      <path
        d="M246 57C255 4 404 22 421 26"
        stroke="white"
        stroke-opacity=".46"
        stroke-width="3"
        fill="none"
      />
      <path
        :d="`M${setup.leak ? 450 : 418} 28 Q556 14 556 57`"
        stroke="var(--ink)"
        stroke-width="13"
        fill="none"
      />
      <path
        :d="`M${setup.leak ? 450 : 418} 26 Q556 12 556 55`"
        stroke="white"
        stroke-opacity=".46"
        stroke-width="3"
        fill="none"
      />
      <path
        v-if="setup.leak"
        d="M421 12l9 17 -6 10 11 8"
        stroke="var(--gauge)"
        stroke-width="4"
        fill="none"
      />
      <rect
        v-else
        x="406"
        y="17"
        width="35"
        height="22"
        rx="4"
        :fill="paint('steel')"
      />
    </g>
    <g v-if="has('橡皮膜探头')">
      <rect
        x="237"
        y="51"
        width="18"
        :height="probeY - 51"
        :fill="paint('steel')"
        rx="6"
      />
      <rect x="232" y="55" width="28" height="17" rx="4" fill="var(--ink)" />
      <g
        class="handle"
        :transform="`translate(246 ${probeY})`"
        :tabindex="movable ? 0 : -1"
        role="slider"
        aria-label="探头深度"
        aria-orientation="vertical"
        aria-valuemin="0"
        aria-valuemax="60"
        :aria-disabled="!movable"
        :aria-valuenow="setup.depth"
        :aria-valuetext="`${setup.depth} 厘米`"
        @pointerdown="down"
        @keydown.down.prevent="change(setup.depth + 1)"
        @keydown.up.prevent="change(setup.depth - 1)"
        @keydown.home.prevent="change(0)"
        @keydown.end.prevent="change(60)"
      >
        <title>上下拖动探头，或按上下方向键微调深度</title>
        <g :transform="`rotate(${setup.face * 90})`">
          <rect
            x="-45"
            y="-20"
            width="46"
            height="40"
            rx="12"
            :fill="paint('steel')"
            stroke="var(--ink)"
            stroke-width="2"
          />
          <rect
            x="-15"
            y="-27"
            width="14"
            height="54"
            rx="4"
            fill="var(--ink)"
          />
          <path
            d="M0 -24Q-4 0 0 24"
            stroke="var(--gold)"
            stroke-width="7"
            fill="none"
          />
          <path
            v-if="movable && setup.depth > 0"
            d="M45 0H10m11 -8l-11 8 11 8"
            stroke="var(--ink)"
            stroke-width="4"
            fill="none"
          />
        </g>
        <circle r="49" fill="transparent" />
        <circle r="4" fill="white" stroke="var(--ink)" stroke-width="2" />
      </g>
    </g>
    <text v-if="movable" x="245" y="510">
      膜面{{ faces[setup.face] }} · {{ setup.depth }} cm
    </text>
  </svg>
</template>
<style scoped>
.apparatus {
  --scale: rgb(251 235 192);
  --gauge: rgb(176 41 56);

  display: block;
  width: 100%;
  user-select: none;
}

text {
  font:
    600 18px system-ui,
    sans-serif;
  font-variant-numeric: tabular-nums;
  text-anchor: middle;
  fill: var(--ink);
}

.handle {
  touch-action: none;
  cursor: ns-resize;
}

.handle:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}
</style>
