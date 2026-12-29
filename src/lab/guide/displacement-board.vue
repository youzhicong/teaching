<script setup lang="ts">
import type { Attempt, Displacement, Scale } from './displacement';

import { computed, ref, useId } from 'vue';

import { lifted, rim, topMark } from '../cylinder/model';
import { cylinderReading, masses, readScale } from './displacement';

const props = defineProps<{
  attempt: Attempt;
  immersing: boolean;
  measuring: boolean;
  scale: Scale;
  setup: Displacement;
}>();
const emit = defineEmits<{ bottom: [value: number]; rider: [value: number] }>();
const uid = useId();
const paint = (name: string) => 'url(#' + uid + name + ')';
const svg = ref<SVGSVGElement>();
const balance = computed(() => readScale(props.setup, props.scale));
const level = computed(() =>
  cylinderReading(props.setup, props.attempt.bottom, props.attempt.bubbles),
);
const shift = computed(
  () => Math.sin((balance.value.angle * Math.PI) / 180) * 223,
);
const heights = Array.from({ length: topMark + 1 }, (_, i) => i);
const y = (v: number) => 456 - 4.8 * v;
const near = computed(() =>
  heights.filter((v) => Math.abs(level.value.level - v) < 4.7),
);
const specimenTop = computed(() =>
  y(props.attempt.bottom + level.value.height),
);
const meniscus = computed(
  () => 'M231 ' + (y(level.value.level) - 7) + ' q75 14 150 0',
);
const riderX = computed(() => 184 + props.scale.rider * 16);
let drag: undefined | { id: number; offset: number };
function at(e: PointerEvent) {
  const m = svg.value?.getScreenCTM?.();
  if (!m) {
    return;
  }
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  return props.measuring ? (456 - p.y) / 4.8 : (p.x - 184) / 16;
}
function down(e: PointerEvent) {
  if (e.button !== 0 || drag || (props.measuring && !props.immersing)) {
    return;
  }
  const loc = at(e);
  if (loc === undefined) {
    return;
  }
  drag = {
    id: e.pointerId,
    offset: loc - (props.measuring ? props.attempt.bottom : props.scale.rider),
  };
  svg.value?.setPointerCapture?.(e.pointerId);
}
function move(e: PointerEvent) {
  if (e.pointerId !== drag?.id) {
    return;
  }
  const loc = at(e);
  if (loc === undefined) {
    return;
  }
  const value = loc - drag.offset;
  if (props.measuring) {
    emit('bottom', Math.max(1, Math.min(lifted, Math.round(value * 2) / 2)));
  } else {
    emit('rider', Math.min(25, Math.max(0, Math.round(value))));
  }
}
function end(e: PointerEvent) {
  if (drag?.id === e.pointerId) {
    drag = undefined;
  }
}
</script>
<template>
  <svg
    ref="svg"
    class="apparatus"
    viewBox="0 0 780 500"
    role="img"
    :aria-label="
      measuring
        ? '量筒液面与样品悬线，可用下方滑块下放'
        : '托盘天平和游码，右盘加砝码，指针居中时平衡'
    "
    @pointermove="move"
    @pointerup="end"
    @pointercancel="end"
    @lostpointercapture="end"
  >
    <defs>
      <linearGradient :id="`${uid}back`" x2="0" y2="1">
        <stop stop-color="var(--deep)" />
        <stop offset="1" stop-color="var(--slate)" />
      </linearGradient>
      <linearGradient :id="`${uid}metal`">
        <stop stop-color="var(--steel)" />
        <stop offset=".19" stop-color="var(--ice)" />
        <stop offset=".38" stop-color="var(--steel)" />
        <stop offset=".78" stop-color="var(--slate)" />
        <stop offset="1" stop-color="var(--steel)" />
      </linearGradient>
      <linearGradient :id="`${uid}brass`">
        <stop stop-color="var(--copper)" />
        <stop offset=".3" stop-color="var(--cream)" />
        <stop offset=".7" stop-color="var(--gold)" />
        <stop offset="1" stop-color="var(--copper)" />
      </linearGradient>
      <linearGradient :id="`${uid}water`" x2="0" y2="1">
        <stop stop-color="var(--aqua)" stop-opacity=".7" />
        <stop offset="1" stop-color="var(--blue)" stop-opacity=".35" />
      </linearGradient>
      <linearGradient :id="`${uid}glass`">
        <stop stop-color="white" stop-opacity=".35" />
        <stop offset=".1" stop-color="white" stop-opacity=".04" />
        <stop offset=".26" stop-color="white" stop-opacity=".15" />
        <stop offset=".42" stop-color="white" stop-opacity=".03" />
        <stop offset=".85" stop-color="white" stop-opacity=".02" />
        <stop offset="1" stop-color="white" stop-opacity=".32" />
      </linearGradient>
    </defs>
    <rect width="780" height="500" :fill="paint('back')" />
    <path d="M0 464H780V500H0Z" fill="var(--deep)" />
    <g v-if="!measuring">
      <text x="30" y="42" text-anchor="start">托盘天平 · 200 g</text>
      <text x="748" y="42" text-anchor="end" class="gold">每小格 0.2 g</text>
      <ellipse cx="390" cy="465" rx="304" ry="18" fill="var(--deep)" />
      <path d="M330 421 L373 174 H407 L450 421Z" :fill="paint('metal')" />
      <rect
        x="99"
        y="414"
        width="582"
        height="38"
        rx="12"
        fill="var(--teal)"
        stroke="var(--steel)"
        stroke-width="2"
      />
      <rect
        v-for="x in [151, 583]"
        :key="x"
        :x="x"
        y="451"
        width="46"
        height="13"
        rx="5"
        :fill="paint('metal')"
      />
      <path
        d="M311 85 Q390 59 469 85L450 144Q390 126 330 144Z"
        fill="var(--ivory)"
      />
      <g
        v-for="i in 21"
        :key="i"
        :transform="`rotate(${(i - 11) * 1.9} 390 271)`"
      >
        <path
          :d="i % 5 === 1 ? 'M390 81V110' : 'M390 82V97'"
          :stroke="i === 11 ? 'var(--red)' : 'var(--deep)'"
          :stroke-width="i === 11 ? 4 : 2"
        />
      </g>
      <g class="beam" :style="{ transform: `rotate(${balance.angle}deg)` }">
        <path d="M386 271L390 84L394 271Z" fill="var(--red)" />
        <rect
          x="136"
          y="259"
          width="508"
          height="23"
          rx="8"
          fill="var(--teal)"
          stroke="var(--steel)"
          stroke-width="2"
        />
        <circle cx="390" cy="271" r="16" :fill="paint('brass')" />
        <rect x="649" y="264" width="49" height="12" fill="var(--steel)" />
        <rect
          :x="668 + scale.trim * 3"
          y="255"
          width="16"
          height="30"
          rx="3"
          :fill="paint('brass')"
        />
      </g>
      <g
        v-for="(cx, i) in [167, 613]"
        :key="cx"
        class="tray"
        :style="{
          transform: `translate(${cx}px,${i ? shift : -shift}px)`,
        }"
      >
        <rect x="-9" y="220" width="18" height="52" :fill="paint('metal')" />
        <path
          d="M-119 196H119L94 224H-94Z"
          :fill="paint('metal')"
          stroke="var(--steel)"
        />
        <ellipse
          rx="120"
          ry="10"
          cy="196"
          fill="var(--slate)"
          stroke="var(--ice)"
          stroke-width="2"
        />
        <g v-if="!i && scale.loaded">
          <rect
            x="-38"
            y="122"
            width="76"
            height="72"
            rx="4"
            :fill="paint('metal')"
          />
          <ellipse rx="38" ry="6" cy="122" fill="var(--steel)" />
          <ellipse rx="38" ry="6" cy="194" :fill="paint('metal')" />
          <text y="165">{{ setup.specimen }}</text>
        </g>
        <g v-if="i">
          <g
            v-for="(index, j) in scale.placed"
            :key="index"
            :transform="`translate(${(j - (scale.placed.length - 1) / 2) * 36} 193)`"
          >
            <rect
              x="-17"
              :y="-44 + index * 3"
              width="34"
              :height="44 - index * 3"
              rx="4"
              :fill="paint('brass')"
            />
            <rect
              x="-9"
              :y="-54 + index * 3"
              width="18"
              height="11"
              rx="3"
              :fill="paint('brass')"
            />
            <text y="-9" class="dark">{{ masses[index] }}</text>
          </g>
        </g>
      </g>
      <rect
        x="86"
        y="327"
        width="610"
        height="68"
        rx="8"
        fill="var(--ivory)"
        stroke="var(--steel)"
        stroke-width="3"
      />
      <g
        v-for="i in 26"
        :key="i"
        :transform="`translate(${184 + (i - 1) * 16} 334)`"
      >
        <path
          :d="i % 5 === 1 ? 'M0 0V26' : 'M0 0V15'"
          stroke="var(--deep)"
          stroke-width="2"
        />
        <text v-if="i % 5 === 1" y="51" class="dark">{{ (i - 1) / 5 }}</text>
      </g>
      <text x="130" y="370" class="dark">游码</text>
      <text x="650" y="370" class="dark">g</text>
      <g
        :transform="`translate(${riderX} 315)`"
        class="handle"
        @pointerdown="down"
      >
        <rect x="-8" width="43" height="66" fill="transparent" />
        <path
          d="M0 0H29V26L0 43Z"
          :fill="paint('brass')"
          stroke="var(--deep)"
          stroke-width="2"
        />
        <path d="M0 0V43" stroke="var(--red)" stroke-width="3" />
      </g>
      <text x="390" y="441">读游码左边缘 · 红线指示</text>
    </g>
    <g v-else>
      <text x="28" y="42" text-anchor="start">量筒 · 50 mL</text>
      <text x="751" y="42" text-anchor="end" class="gold">每小格 1 mL</text>
      <ellipse cx="306" cy="469" rx="126" ry="12" fill="var(--deep)" />
      <rect
        x="193"
        y="455"
        rx="7"
        width="226"
        height="14"
        :fill="paint('metal')"
      />
      <path
        :d="`M210 ${y(rim) - 6} L231 ${y(
          rim,
        )}V445 Q231 456 241 456 H371 Q381 456 381 445 V${y(rim)} h15`"
        :fill="paint('glass')"
        stroke="var(--ice)"
        stroke-width="3"
      />
      <ellipse
        cx="306"
        :cy="y(rim)"
        rx="75"
        ry="7"
        fill="none"
        stroke="var(--steel)"
        stroke-width="2"
      />
      <g class="handle" @pointerdown="down">
        <line
          x1="306"
          y1="0"
          x2="306"
          :y2="specimenTop"
          stroke="var(--cream)"
          stroke-width="3"
        />
        <rect
          x="245"
          :y="specimenTop"
          width="122"
          :height="4.8 * level.height"
          rx="4"
          :fill="paint('metal')"
          stroke="var(--steel)"
        />
        <ellipse cx="306" :cy="specimenTop" rx="61" ry="3" fill="var(--ice)" />
        <path
          :d="`M299 ${specimenTop}q7 -14 14 0`"
          fill="none"
          stroke="var(--steel)"
          stroke-width="3"
        />
        <text
          x="306"
          :y="y(attempt.bottom + level.height / 2) + 6"
          class="sample"
        >
          {{ setup.specimen }}
        </text>
        <g v-if="attempt.bubbles && level.fraction">
          <circle
            v-for="i in 5"
            :key="i"
            :cx="i % 2 ? 369 : 243"
            :cy="y(attempt.bottom + (level.height * level.fraction * i) / 6)"
            r="4"
            stroke="white"
            fill="var(--aqua)"
          />
        </g>
      </g>
      <g pointer-events="none">
        <path :d="`${meniscus}V454H231Z`" :fill="paint('water')" />
        <path :d="meniscus" stroke="var(--aqua)" stroke-width="3" fill="none" />
        <path
          d="M237 208V441"
          stroke="white"
          stroke-opacity=".55"
          stroke-width="4"
        />
        <g v-for="i in heights" :key="i">
          <path
            :d="`M381 ${y(i)}${i % 5 ? 'h-12' : 'h-24'}`"
            stroke="var(--ice)"
            stroke-width="1.5"
          />
          <text v-if="i % 5 === 0" x="407" :y="y(i) + 5" class="tick">
            {{ i }}
          </text>
        </g>
        <path
          :d="`M223 ${y(setup.water)} H431`"
          stroke="var(--gold)"
          stroke-dasharray="5 4"
          stroke-width="2"
        />
        <path
          :d="`M306 ${y(level.level)} H464L511 240`"
          stroke="var(--aqua)"
          stroke-dasharray="5 5"
          fill="none"
        />
      </g>
      <text x="624" y="84">平视 · 读凹液面最低点</text>
      <rect
        x="510"
        y="102"
        width="228"
        height="276"
        rx="20"
        :fill="paint('glass')"
        stroke="var(--steel)"
        stroke-width="2"
      />
      <path
        d="M512 217Q624 263 736 217V362Q736 376 718 376H530Q512 376 512 362Z"
        :fill="paint('water')"
      />
      <path
        d="M512 217Q624 263 736 217"
        stroke="var(--aqua)"
        stroke-width="3"
        fill="none"
      />
      <path d="M512 240H735" stroke="white" stroke-dasharray="5 4" />
      <g
        v-for="i in near"
        :key="i"
        :transform="`translate(516 ${240 + 28 * (level.level - i)})`"
      >
        <path
          :d="i % 5 ? 'M0 0H20' : 'M0 0H36'"
          stroke="var(--ivory)"
          stroke-width="2"
        />
        <text v-if="i % 5 === 0" x="62" y="6">{{ i }}</text>
      </g>
      <text x="624" y="412">
        {{ level.within ? '放大读数窗 · mL' : '超出量程' }}
      </text>
      <text x="624" y="442" class="gold">黄色虚线为初始水位</text>
    </g>
  </svg>
</template>
<style scoped>
.apparatus {
  --deep: rgb(11 35 43);
  --slate: rgb(51 82 96);
  --steel: rgb(145 176 184);
  --ice: rgb(224 244 248);
  --cream: rgb(255 233 176);
  --aqua: rgb(116 242 241);
  --blue: rgb(24 147 193);
  --teal: rgb(14 116 107);
  --copper: rgb(172 104 37);
  --red: rgb(218 63 41);

  display: block;
  width: 100%;
  font-size: 18px;
  font-weight: 600;
  user-select: none;
  text-anchor: middle;
  fill: var(--ivory);
}

.dark {
  font-size: 16px;
  fill: var(--deep);
}

.gold {
  fill: var(--gold);
}

.sample {
  font-size: 15px;
  fill: white;
}

.tick {
  font-size: 14px;
}

.beam {
  transform-origin: 390px 271px;
}

.handle {
  touch-action: none;
  cursor: grab;
}

.handle:active {
  cursor: grabbing;
}

@media (prefers-reduced-motion: no-preference) {
  .beam,
  .tray {
    transition: transform 0.4s cubic-bezier(0.25, 1.45, 0.5, 1);
  }
}
</style>
