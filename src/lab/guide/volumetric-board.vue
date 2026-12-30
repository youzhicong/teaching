<script setup lang="ts">
import type { Eye, Flask } from '../flask/model';
import type { Volumetric } from './volumetric';

import { computed, ref, useId } from 'vue';

import { fixed, sight } from '../flask/model';
import { atNeck, readVolumetric } from './volumetric';

const props = defineProps<{ flask: Flask; setup: Volumetric }>();
const emit = defineEmits<{ eye: [value: Eye] }>();
const uid = useId();
const paint = (name: string) => 'url(#' + uid + name + ')';
const neck = computed(() => atNeck(props.flask));
const reading = computed(() => readVolumetric(props.setup, props.flask));
const level = computed(() => {
  if (neck.value) {
    return 107 - reading.value.drops * 1.45;
  }
  return props.flask.cup === 'film' ? 244 : 235;
});
const magnifier = ref<SVGSVGElement>();
const surface = computed(() => 174 - reading.value.drops * 4);
const eyeHeight = computed(() => 174 - props.flask.eye * 111);
const projection = computed(() => 174 + props.flask.eye * 40);
let drag: number | undefined;
function begin(e: PointerEvent) {
  if (e.button !== 0 || drag !== undefined || props.flask.removed) {
    return;
  }
  drag = e.pointerId;
  magnifier.value?.setPointerCapture?.(drag);
}
function move(e: PointerEvent) {
  if (drag !== e.pointerId) {
    return;
  }
  const matrix = magnifier.value?.getScreenCTM?.();
  if (!matrix) {
    return;
  }
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    matrix.inverse(),
  );
  emit('eye', Math.max(-1, Math.min(1, Math.round((174 - p.y) / 111))) as Eye);
}
function end(e: PointerEvent) {
  if (drag === e.pointerId) {
    drag = undefined;
  }
}
const outline =
  'M207 51 L207 153 C207 182 140 214 140 272 Q140 320 224 320 T308 272 C308 214 241 182 241 153 L241 51 Z';
</script>
<template>
  <div class="glassware">
    <svg
      class="vessels"
      viewBox="0 0 340 368"
      role="img"
      :aria-label="`烧杯与容量瓶，当前瓶中体积 ${fixed(reading.volume)} mL`"
    >
      <defs>
        <linearGradient :id="`${uid}glass`">
          <stop stop-color="var(--steel)" stop-opacity=".75" />
          <stop offset=".1" stop-color="var(--ice)" stop-opacity=".12" />
          <stop offset=".25" stop-color="white" stop-opacity=".38" />
          <stop offset=".65" stop-color="var(--ice)" stop-opacity=".08" />
          <stop offset=".92" stop-color="var(--ice)" stop-opacity=".38" />
          <stop offset="1" stop-color="var(--steel)" stop-opacity=".7" />
        </linearGradient>
        <linearGradient :id="`${uid}water`" x2="0" y2="1">
          <stop
            :stop-color="flask.mixed ? 'var(--water)' : 'var(--ice)'"
            stop-opacity=".72"
          />
          <stop
            offset=".48"
            stop-color="var(--water)"
            :stop-opacity="flask.mixed ? 0.94 : 0.55"
          />
          <stop
            offset="1"
            :stop-color="flask.mixed ? 'var(--water)' : 'var(--deep)'"
          />
        </linearGradient>
        <clipPath :id="`${uid}flask`"><path :d="outline" /></clipPath>
      </defs>
      <path d="M0 307 H340 V368 H0 Z" fill="var(--bench)" />
      <ellipse cx="224" cy="317" rx="88" ry="10" fill="var(--shadow)" />
      <ellipse cx="68" cy="322" rx="60" ry="7" fill="var(--shadow)" />
      <path
        d="M39 304 L80 137"
        stroke="var(--steel)"
        stroke-width="8"
        stroke-linecap="round"
      />
      <path d="M41 303 L82 137" stroke="var(--ice)" stroke-width="2" />
      <path
        v-if="flask.cup === 'full'"
        d="M22 243 Q69 250 116 243 V312 Q111 321 69 321 T22 312 Z"
        :fill="paint('water')"
      />
      <g v-if="flask.cup === 'film'" fill="var(--water)">
        <ellipse cx="68" cy="316" rx="44" ry="4" />
        <path
          v-for="x in [31, 55, 92, 110]"
          :key="x"
          :transform="`translate(${x} ${248 + (x % 42)})`"
          d="M0 0 Q-8 15 0 15 Q8 15 0 0Z"
        />
      </g>
      <path
        d="M20 198 H128 L118 212 V311 Q116 322 69 322 T20 311Z"
        :fill="paint('glass')"
        stroke="var(--steel)"
        stroke-width="2"
      />
      <ellipse
        cx="72"
        cy="198"
        rx="53"
        ry="6"
        fill="none"
        stroke="var(--ice)"
        stroke-width="2"
      />
      <path
        v-for="i in 8"
        :key="i"
        :d="`M26 ${304 - 11 * i} h${i % 2 ? 12 : 20}`"
        stroke="var(--ice)"
        stroke-width="2"
      />
      <g :class="{ swirl: flask.mixed }">
        <g :clip-path="paint('flask')">
          <path
            v-if="flask.volume"
            :d="`M140 ${level - 4} H207 q17 8 34 0 H310 V322 H140Z`"
            :fill="paint('water')"
          />
          <path
            v-if="neck"
            :d="`M207 ${level - 4} q17 8 34 0`"
            fill="none"
            stroke="var(--ice)"
            stroke-width="2"
          />
        </g>
        <path
          :d="outline"
          :fill="paint('glass')"
          stroke="var(--steel)"
          stroke-width="2"
        />
        <path
          d="M214 60 V155 C214 184 153 209 152 267"
          stroke="white"
          opacity=".55"
          stroke-width="4"
          stroke-linecap="round"
          fill="none"
        />
        <path d="M204 107 H244" stroke="var(--gold)" stroke-width="3" />
        <path d="M247 107 H329" stroke="var(--gold)" stroke-dasharray="5 5" />
        <rect
          x="201"
          y="45"
          width="46"
          height="10"
          rx="4"
          :fill="paint('glass')"
          stroke="var(--ice)"
        />
        <path
          v-if="flask.mixed"
          d="M209 48 L212 73 H236 L239 48 L242 29 H206Z"
          fill="var(--steel)"
          stroke="var(--ice)"
          stroke-width="2"
        />
        <rect
          x="175"
          y="252"
          width="98"
          height="38"
          rx="6"
          fill="var(--night)"
          opacity=".73"
        />
        <text x="224" y="277">{{ setup.volume }} mL</text>
      </g>
      <text x="68" y="349">
        {{ flask.cup === 'film' ? '杯壁挂液' : '烧杯' }}
      </text>
      <text x="224" y="349">{{ flask.mixed ? '已摇匀' : '容量瓶' }}</text>
    </svg>
    <svg
      v-if="neck"
      ref="magnifier"
      class="zoom"
      viewBox="0 0 304 368"
      role="group"
      aria-label="放大观察瓶颈液面"
      @pointermove="move"
      @pointerup="end"
      @pointercancel="end"
      @lostpointercapture="end"
    >
      <text x="99" y="27">瓶颈放大</text>
      <path d="M50 43 H150 V300 H50Z" :fill="paint('glass')" />
      <path
        :d="`M56 ${surface - 14} Q100 ${surface + 14} 144 ${
          surface - 14
        } V300 H56 Z`"
        :fill="paint('water')"
      />
      <path
        :d="`M56 ${surface - 14} Q100 ${surface + 14} 144 ${surface - 14}`"
        stroke="var(--ice)"
        stroke-width="3"
        fill="none"
      />
      <path d="M56 43 V300 M144 43 V300" stroke="var(--ice)" stroke-width="2" />
      <path d="M33 174 H164" stroke="var(--gold)" stroke-width="2.5" />
      <circle cx="100" :cy="surface" r="4" fill="var(--ivory)" />
      <path
        :d="`M100 ${projection} L266 ${eyeHeight}`"
        stroke="var(--gold)"
        stroke-dasharray="5 5"
        stroke-width="2"
      />
      <path d="M266 63 V285" stroke="var(--steel)" opacity=".6" />
      <circle
        v-for="y in [63, 174, 285]"
        :key="y"
        cx="266"
        :cy="y"
        r="5"
        fill="var(--steel)"
      />
      <g
        class="eye"
        :transform="`translate(266 ${eyeHeight})`"
        role="slider"
        :tabindex="flask.removed ? -1 : 0"
        aria-label="视线高度"
        aria-orientation="vertical"
        :aria-disabled="!!flask.removed"
        :aria-valuenow="flask.eye"
        :aria-valuetext="sight(flask.eye)"
        aria-valuemin="-1"
        aria-valuemax="1"
        @pointerdown="begin"
        @keydown.up.prevent="emit('eye', flask.eye < 0 ? 0 : 1)"
        @keydown.down.prevent="emit('eye', flask.eye > 0 ? 0 : -1)"
        @keydown.home.prevent="emit('eye', 0)"
      >
        <rect x="-36" y="-35" width="72" height="70" fill="transparent" />
        <path
          d="M-29 0 Q0 -35 29 0 Q0 35 -29 0"
          fill="var(--ivory)"
          stroke="var(--steel)"
          stroke-width="2"
        />
        <circle r="13" fill="var(--accent)" />
        <circle r="7" fill="var(--night)" />
        <circle r="3" cx="-4" cy="-4" fill="white" />
        <text y="39">{{ sight(flask.eye) }}</text>
      </g>
      <text x="152" y="349" class="mark">
        {{ flask.removed ? '吸回后平视检查' : '黄线为刻线 · 拖动眼睛' }}
      </text>
    </svg>
    <div v-else class="recipe">
      <span>本次配制</span>
      <b>{{ setup.amount }} mmol</b>
      <span>定容至</span>
      <b>{{ setup.volume }} mL</b>
      <p>加水接近刻线后，这里会放大显示凹液面。</p>
    </div>
  </div>
</template>
<style scoped>
.glassware {
  --night: rgb(12 39 50);
  --bench: rgb(39 80 91);
  --shadow: rgb(5 27 33 / 50%);
  --steel: rgb(151 194 210);
  --ice: rgb(216 246 255);
  --water: rgb(48 195 210);
  --deep: rgb(16 105 154);

  display: grid;
  grid-template-columns: 340fr 304fr;
  align-items: center;
  font-size: 18px;
  color: var(--ivory);
  background: var(--night);
}

svg {
  display: block;
  width: 100%;
  user-select: none;
  text-anchor: middle;
  fill: var(--ivory);
}

.zoom {
  background: var(--shadow);
}

.mark {
  fill: var(--gold);
}

.eye {
  touch-action: none;
  cursor: grab;
}

.recipe {
  display: grid;
  gap: 4px;
  padding: 16px;
  font-size: clamp(14px, 1.6vw, 18px);
}

.recipe b {
  font-size: 1.35em;
  color: var(--gold);
}

.recipe p {
  margin: 8px 0 0;
}

@media (max-width: 620px) {
  .glassware:has(.zoom) {
    grid-template-columns: 1fr;
  }

  .glassware:has(.zoom) .vessels {
    position: absolute;
    width: 0;
    height: 0;
  }

  .recipe {
    padding: 8px;
  }

  .zoom {
    max-height: 320px;
  }
}

@media (prefers-reduced-motion: no-preference) {
  @keyframes shake {
    0%,
    100% {
      transform: rotate(0);
    }

    45% {
      transform: rotate(-160deg) scale(0.76);
    }
  }

  .swirl {
    transform-origin: 224px 180px;
    animation: shake 1s ease-in-out;
  }
}
</style>
