<script setup lang="ts">
import type { Mixture, Observation } from './mixture';

import { computed, ref, useId } from 'vue';

import { blockVolume } from './mixture';

const props = defineProps<{
  drop?: { id: number; sample: 'acid' | 'base' };
  mix: Mixture;
  reference?: number;
  result: Observation;
}>();
const emit = defineEmits<{
  depth: [value: number];
  dispense: [sample: 'acid' | 'base'];
}>();
const droppers = [
  { sample: 'acid', x: 124, label: '酸液' },
  { sample: 'base', x: 183, label: '碱液' },
] as const;
const pipettes = computed(
  () =>
    props.mix.tools.includes('酸碱样品') &&
    props.mix.tools.includes('胶头滴管'),
);
const drag = ref<{ depth: number; distance: number; id: number; y: number }>();
function lower(depth: number) {
  emit('depth', Math.max(0, Math.min(100, Math.round(depth))));
}
function startDrag(e: PointerEvent) {
  const target = e.currentTarget as SVGRectElement;
  const scale = target.getScreenCTM()?.d;
  if (!scale || drag.value || e.button !== 0) {
    return;
  }
  target.setPointerCapture(e.pointerId);
  // 浸入方柱一段，水面会上升这段高度的三分之一。
  drag.value = {
    id: e.pointerId,
    y: e.clientY,
    depth: (props.result.displaced * 100) / blockVolume,
    distance: (column * 2 * scale) / 3,
  };
}
function pull(e: PointerEvent) {
  const start = drag.value;
  if (start && start.id === e.pointerId) {
    lower(start.depth + ((e.clientY - start.y) * 100) / start.distance);
  }
}
function finishDrag(e: PointerEvent) {
  if (drag.value?.id === e.pointerId) {
    drag.value = undefined;
  }
}
const uid = useId();
const paint = (name: string) => 'url(#' + uid + name + ')';
const surface = computed(() => 370 - props.result.level * 0.65);
const base = computed(() => 370 - props.result.solidVolume * 0.65);
const column = blockVolume * 3 * 0.65;
const top = computed(() => {
  const r = props.result;
  const limit = base.value - column;
  if (r.grounded) {
    return limit;
  }
  if (r.suspended) {
    return (limit + surface.value) / 2;
  }
  const rise = (blockVolume - r.displaced) * 3 * 0.65;
  return Math.min(limit, surface.value - rise);
});
const liquid = computed(() =>
  props.result.tint?.name && props.result.tint.name !== '无色'
    ? props.result.tint.color
    : 'var(--water)',
);
const stirred = computed(() => props.mix.clock?.stirred ?? 0);
const rodX = computed(() => 335 + 16 * Math.sin(stirred.value * 0.48));
const rodTip = computed(
  () => base.value - Math.min(6, (base.value - surface.value) / 3),
);
// 盐粒是未溶部分的放大示意，沿搅拌方向卷起，静置时逐渐沉降。
const grains = computed(() => {
  const clock = props.mix.clock;
  const depth = base.value - surface.value;
  if (!clock || props.result.fraction === 1 || depth < 4) {
    return [];
  }
  const swirl = props.mix.rod ? 0.88 : 0.12;
  const count = Math.ceil(36 * (1 - props.result.fraction));
  return Array.from({ length: count }, (_, i) => {
    const phase = i * 2.4 + clock.stirred * 0.31;
    const lift = (1 + Math.sin(phase + clock.elapsed * 0.03)) / 2;
    const x = 265 + (70 + (i % 7) * 11) * Math.cos(phase);
    const y = base.value - depth * swirl * lift;
    const size = (1.6 + (i % 3)) * (1 - 0.6 * props.result.fraction);
    return { x, y, size, angle: phase * 40 };
  });
});
</script>
<template>
  <svg
    class="beaker"
    viewBox="0 0 530 440"
    :role="pipettes || result.spring ? 'group' : 'img'"
    :aria-label="
      ['烧杯实验示意', result.motion, result.tint?.name]
        .filter(Boolean)
        .join(' · ')
    "
  >
    <defs>
      <linearGradient :id="`${uid}glass`">
        <stop stop-color="white" stop-opacity=".52" />
        <stop offset=".08" stop-color="white" stop-opacity=".025" />
        <stop offset=".27" stop-color="white" stop-opacity=".13" />
        <stop offset=".77" stop-color="white" stop-opacity=".02" />
        <stop offset=".95" stop-color="white" stop-opacity=".22" />
        <stop offset="1" stop-color="white" stop-opacity=".56" />
      </linearGradient>
      <linearGradient :id="`${uid}steel`">
        <stop stop-color="var(--alloy)" />
        <stop offset=".32" stop-color="white" />
        <stop offset="1" stop-color="var(--alloy)" />
      </linearGradient>
      <linearGradient
        :id="`${uid}rod`"
        gradientUnits="userSpaceOnUse"
        x1="-5"
        x2="5"
      >
        <stop stop-color="var(--ice)" />
        <stop offset=".3" stop-color="white" />
        <stop offset=".55" stop-color="var(--ice)" stop-opacity=".36" />
        <stop offset="1" stop-color="var(--ice)" />
      </linearGradient>
      <linearGradient :id="`${uid}liquid`" x2="0" y2="1">
        <stop :stop-color="liquid" stop-opacity=".92" />
        <stop offset="1" :stop-color="liquid" stop-opacity=".6" />
      </linearGradient>
      <linearGradient :id="`${uid}rim`" x2="0" y2="1">
        <stop stop-color="white" stop-opacity=".78" />
        <stop offset=".5" :stop-color="liquid" stop-opacity=".14" />
        <stop offset="1" stop-color="var(--ice)" stop-opacity=".65" />
      </linearGradient>
      <linearGradient :id="`${uid}brick`" x2="0" y2="1">
        <stop stop-color="var(--gold)" />
        <stop offset="1" stop-color="var(--clay)" />
      </linearGradient>
      <pattern
        :id="`${uid}lines`"
        width="26"
        height="26"
        patternUnits="userSpaceOnUse"
      >
        <path d="M26 0H0V26" stroke="white" stroke-opacity=".07" fill="none" />
      </pattern>
      <pattern
        :id="`${uid}grains`"
        width="13"
        height="9"
        patternUnits="userSpaceOnUse"
      >
        <path d="M1 2l4-2 1 4-4 1ZM7 7l3-4 3 4-4 2Z" fill="white" />
      </pattern>
      <clipPath :id="`${uid}wet`">
        <rect x="118" :y="surface" width="294" :height="370 - surface" />
      </clipPath>
    </defs>
    <rect width="530" height="440" :fill="paint('lines')" />
    <ellipse cx="265" cy="390" rx="207" ry="19" fill="black" opacity=".23" />
    <g v-if="mix.tools.includes('电子天平')">
      <rect
        x="76"
        y="389"
        width="378"
        height="41"
        rx="10"
        :fill="paint('steel')"
      />
      <rect
        x="63"
        y="378"
        width="404"
        height="13"
        rx="6"
        :fill="paint('steel')"
      />
      <rect x="195" y="395" width="140" height="29" rx="5" fill="var(--ink)" />
      <text x="265" y="416" class="lcd">{{ result.load.toFixed(2) }} g</text>
      <text x="142" y="415" fill="var(--ink)">已去皮</text>
      <circle cx="395" cy="410" r="9" fill="var(--accent)" />
    </g>
    <ellipse
      cx="265"
      cy="92"
      rx="152"
      ry="8"
      fill="none"
      stroke="white"
      opacity=".44"
      stroke-width="2"
    />
    <path
      d="M110 92H83L113 115V357Q113 375 131 375H399Q417 375 417 357V92"
      :fill="paint('glass')"
      stroke="var(--ice)"
      stroke-width="3"
      stroke-linejoin="round"
    />
    <g v-if="result.wet">
      <rect
        x="118"
        :y="surface"
        width="294"
        :height="370 - surface"
        :fill="paint('liquid')"
      />
      <ellipse
        cx="265"
        :cy="surface"
        rx="147"
        :ry="Math.min(5, (370 - surface) / 3)"
        :fill="liquid"
        stroke="var(--ice)"
        stroke-opacity=".7"
      />
      <ellipse
        cx="265"
        :cy="surface"
        rx="146"
        :ry="Math.min(5, (370 - surface) / 3)"
        :fill="paint('rim')"
      />
    </g>
    <g v-if="result.residue > 0">
      <rect
        x="118"
        :y="base"
        width="294"
        :height="370 - base"
        fill="var(--ice)"
        opacity=".75"
      />
      <rect
        x="118"
        :y="base - 2"
        width="294"
        :height="372 - base"
        :fill="paint('grains')"
      />
    </g>
    <g v-if="mix.rod" class="rod" :transform="`translate(${rodX} 0)`">
      <rect
        x="-5"
        y="84"
        width="10"
        :height="rodTip - 84"
        rx="5"
        :fill="paint('rod')"
      />
      <ellipse
        v-if="result.wet"
        :cy="surface"
        rx="11"
        ry="2"
        stroke="var(--ice)"
        fill="none"
      />
    </g>
    <g v-if="grains.length" class="grains" :clip-path="paint('wet')">
      <rect
        v-for="(grain, i) in grains"
        :key="i"
        :transform="`translate(${grain.x} ${grain.y}) rotate(${grain.angle})`"
        :width="grain.size"
        :height="grain.size"
        fill="white"
        opacity=".91"
      />
      <path
        v-if="mix.rod && stirred > 0"
        :d="`M142 ${surface + 1} Q260 ${surface + 8} ${rodX} ${surface + 1} T404 ${surface + 2}`"
        stroke="white"
        stroke-width="1.8"
        fill="none"
        opacity=".5"
      />
    </g>
    <g v-if="result.spring">
      <path d="M261 0V14M261 62V73" stroke="var(--alloy)" stroke-width="6" />
      <rect
        x="211"
        y="10"
        width="100"
        height="56"
        rx="10"
        :fill="paint('steel')"
      />
      <rect x="217" y="17" width="88" height="28" rx="5" fill="var(--ink)" />
      <text x="261" y="37" class="lcd">{{ result.tension.toFixed(3) }} N</text>
      <path
        d="M238 53h46"
        stroke="var(--ink)"
        stroke-dasharray="2 4"
        stroke-width="5"
      />
      <path
        :d="`M261 71${
          result.tension > 0 ? `V${top}` : ` Q229 ${(top + 71) / 2} 261 ${top}`
        }`"
        fill="none"
        stroke="white"
        stroke-width="2"
      />
    </g>
    <g
      v-if="result.block"
      class="sample"
      :style="{ transform: `translateY(${top}px)` }"
    >
      <rect
        x="212"
        width="98"
        :height="column"
        rx="4"
        :fill="paint('brick')"
        stroke="var(--gold)"
        stroke-width="2"
      />
      <path d="M216 4H306L296 13H226Z" fill="white" opacity=".38" />
      <path
        d="M215 14V73H307"
        fill="none"
        stroke="var(--clay)"
        stroke-width="4"
      />
      <text x="261" y="46" class="mass">{{ mix.mass }} g</text>
    </g>
    <g v-if="mix.tools.includes('pH计')">
      <path d="M369 66V87" stroke="var(--alloy)" stroke-width="7" />
      <rect
        x="361"
        y="79"
        width="16"
        :height="base - 84"
        rx="6"
        :fill="paint('steel')"
      />
      <rect
        x="357"
        :y="base - 35"
        width="24"
        height="34"
        rx="7"
        fill="var(--ink)"
      />
      <circle cx="369" :cy="base - 5" r="5" fill="var(--ice)" />
      <rect x="325" y="10" width="91" height="56" rx="10" fill="var(--mint)" />
      <rect x="331" y="17" width="79" height="28" rx="5" fill="var(--ink)" />
      <text x="370" y="37" class="lcd">{{ result.ph?.toFixed(2) ?? '—' }}</text>
      <text x="370" y="60" fill="var(--ink)">pH</text>
    </g>
    <g v-if="result.wet" :clip-path="paint('wet')">
      <rect
        x="118"
        y="90"
        width="294"
        height="280"
        :fill="liquid"
        opacity=".22"
      />
      <path
        :d="`M118 ${surface}h294`"
        stroke="white"
        stroke-width="3"
        opacity=".85"
      />
    </g>
    <path
      d="M124 119V351M402 110V350"
      stroke="white"
      stroke-width="5"
      stroke-linecap="round"
      opacity=".32"
    />
    <g fill="white" class="ticks">
      <text x="75" y="79">mL</text>
      <g
        v-for="i in 16"
        :key="i"
        :transform="`translate(0 ${370 - i * 16.25})`"
      >
        <path
          :d="i % 2 ? 'M135 0h9' : 'M135 0h20'"
          stroke="white"
          stroke-width="2"
        />
        <text v-if="!(i % 2)" x="177" y="5">{{ i * 25 }}</text>
      </g>
    </g>
    <g v-if="pipettes">
      <g
        v-for="tool in droppers"
        :key="tool.sample"
        :transform="`translate(${tool.x} 0)`"
        class="pipette"
        role="button"
        tabindex="0"
        :aria-disabled="mix[tool.sample] >= 800"
        :aria-label="`挤压滴管，滴加一滴${tool.label}`"
        @click="emit('dispense', tool.sample)"
        @keydown.enter.prevent="emit('dispense', tool.sample)"
        @keydown.space.prevent="emit('dispense', tool.sample)"
      >
        <rect x="-26" width="52" height="100" fill="transparent" />
        <path
          d="M-8 36H8V66L2 88V98H-2V88L-8 66Z"
          :fill="paint('glass')"
          stroke="var(--ice)"
          stroke-width="2"
        />
        <path d="M-6 58H6V66L0 87L-6 66Z" fill="var(--ice)" opacity=".72" />
        <rect
          x="-23"
          y="8"
          width="46"
          height="34"
          rx="12"
          :fill="tool.sample === 'acid' ? 'var(--gold)' : 'var(--mint)'"
          class="bulb"
        />
        <path
          d="M-14 13H14"
          stroke="white"
          stroke-width="3"
          opacity=".55"
          stroke-linecap="round"
        />
        <text y="31" fill="var(--ink)">{{ tool.label }}</text>
        <g
          v-if="drop?.sample === tool.sample"
          :key="drop.id"
          pointer-events="none"
        >
          <path
            d="M0 98 Q-9 111 0 112 Q9 111 0 98"
            class="fall"
            :style="{ '--fall': `${surface - 109}px` }"
            fill="var(--ice)"
          />
          <ellipse
            :cy="surface"
            rx="9"
            ry="2"
            fill="none"
            stroke="white"
            class="ripple"
          />
        </g>
      </g>
    </g>
    <rect
      v-if="result.spring"
      class="grip"
      x="212"
      :y="top"
      width="98"
      :height="column"
      rx="4"
      fill="transparent"
      role="slider"
      tabindex="0"
      aria-label="拖动方柱调节目标浸入比例"
      aria-orientation="vertical"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="mix.depth"
      :aria-valuetext="`目标 ${mix.depth}%，实际 ${Math.round((result.displaced * 100) / blockVolume)}%`"
      @pointerdown="startDrag"
      @pointermove="pull"
      @pointerup="finishDrag"
      @pointercancel="finishDrag"
      @lostpointercapture="finishDrag"
      @keydown.up.prevent="lower(mix.depth - 5)"
      @keydown.down.prevent="lower(mix.depth + 5)"
      @keydown.home.prevent="lower(0)"
      @keydown.end.prevent="lower(100)"
    />
    <g
      v-if="
        reference !== undefined && Math.abs(result.level - reference) > 0.01
      "
    >
      <path
        :d="`M18 42h72 M118 ${370 - reference * 0.65}h294`"
        stroke="var(--gold)"
        stroke-width="2.5"
        stroke-dasharray="7 5"
      />
      <text x="54" y="30" fill="var(--gold)">上次液面</text>
    </g>
    <g v-if="mix.tools.includes('pH试纸')" fill="white">
      <text x="472" y="143">试纸</text>
      <rect x="456" y="158" width="32" height="91" rx="3" fill="var(--ivory)" />
      <rect
        x="456"
        y="208"
        width="32"
        height="41"
        rx="2"
        :fill="result.paper?.color ?? 'var(--gold)'"
      />
      <text x="472" y="272">{{ result.paper?.name ?? '待测' }}</text>
    </g>
    <g v-if="result.block" fill="white">
      <text x="56" y="194">方柱</text>
      <text x="56" y="216">40 cm³</text>
      <path d="M34 229H78" stroke="var(--gold)" stroke-width="3" />
    </g>
    <g v-if="result.tint" fill="white">
      <path
        d="M55 264 Q48 280 40 291 A19 19 0 1 0 70 291 Q62 280 55 264Z"
        :fill="result.tint.color"
        stroke="white"
        stroke-width="2"
      />
      <text x="55" y="345">{{ mix.dye }} · {{ result.tint.name }}</text>
    </g>
    <text
      v-if="!result.wet && !result.block && !result.residue"
      x="268"
      y="228"
      fill="white"
    >
      选水或酸碱样品
    </text>
  </svg>
</template>
<style scoped>
.beaker {
  --water: rgb(49 176 220);
  --ice: rgb(189 236 244);
  --clay: rgb(198 88 42);
  --alloy: rgb(139 165 178);

  display: block;
  width: 100%;
  max-height: min(54vh, 520px);
  font:
    600 16px system-ui,
    sans-serif;
  background: radial-gradient(ellipse at center, rgb(47 87 103), rgb(16 47 60));
  text-anchor: middle;
}

.lcd {
  font:
    700 17px ui-monospace,
    monospace;
  fill: var(--mint);
}

.mass {
  font-size: 18px;
  fill: var(--ink);
}

.ticks {
  stroke: rgb(28 62 82 / 55%);
  stroke-width: 2px;
  paint-order: stroke;
}

.grip,
.pipette {
  cursor: pointer;
  user-select: none;
}

.grip {
  touch-action: none;
  cursor: ns-resize;
}

.grip:hover,
.grip:focus-visible,
.pipette:focus-visible .bulb,
.pipette:hover .bulb {
  stroke: white;
  stroke-width: 3px;
}

.pipette[aria-disabled='true'] {
  cursor: not-allowed;
  opacity: 0.62;
}

.fall,
.ripple {
  opacity: 0;
}

@keyframes drip {
  0% {
    opacity: 1;
    transform: translateY(0);
  }

  100% {
    opacity: 1;
    transform: translateY(var(--fall));
  }
}

@keyframes spread {
  from {
    opacity: 1;
    transform: scale(0.5);
  }

  to {
    opacity: 0;
    transform: scale(2.6, 1.9);
  }
}

@media (prefers-reduced-motion: no-preference) {
  .fall {
    animation: drip 0.32s ease-in;
  }

  .ripple {
    transform-origin: center;
    transform-box: fill-box;
    animation: spread 0.46s 0.32s ease-out;
  }

  .sample {
    transition: transform 0.2s ease-out;
  }

  .rod {
    transition: transform 0.1s linear;
  }
}

@media (prefers-reduced-motion: reduce) {
  .rod {
    transform: translateX(335px);
  }

  .grains {
    display: none;
  }
}
</style>
