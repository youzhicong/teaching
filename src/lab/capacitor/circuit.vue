<script setup lang="ts">
import type { Mode, Setup } from './model';

import { computed, onActivated, onDeactivated, ref, useId, watch } from 'vue';

import { usePreferredReducedMotion, useRafFn } from '@vueuse/core';

import { modes, sample } from './model';
import { showCurrent } from './record';

const props = defineProps<{
  masked: boolean;
  paused: boolean;
  readonly?: boolean;
  setup: Setup;
  time: number;
}>();
const emit = defineEmits<{ switch: [mode: Mode] }>();
const id = useId();
const paint = (name: string) => `url(#${id}-${name})`;
const reading = computed(() => sample(props.setup, props.time));
const contacts = {
  charge: { x: 174, y: 32, label: 221 },
  open: { x: 153, y: 92, label: 105 },
  drain: { x: 174, y: 152, label: 221 },
};
const lever = computed(() => contacts[reading.value.mode]);
function turn(mode: Mode) {
  if (!props.readonly) {
    emit('switch', mode);
  }
}
// 电表量程覆盖本次设定下最大的充放电电流，指针中点为零。
const range = computed(() => 6 / props.setup.resistance);
const signedDeflection = computed(() => reading.value.current / range.value);
const active = ref(true);
const reduced = usePreferredReducedMotion();
const offset = ref(0);
const { pause, resume } = useRafFn(
  ({ delta }) => {
    const speed = 26 + 90 * Math.sqrt(Math.abs(signedDeflection.value));
    offset.value = (offset.value + (Math.min(60, delta) * speed) / 1000) % 52;
  },
  { immediate: false, fpsLimit: 25 },
);
onActivated(() => {
  active.value = true;
});
onDeactivated(() => {
  active.value = false;
});
watch(
  () =>
    active.value &&
    !props.masked &&
    !props.paused &&
    reduced.value !== 'reduce' &&
    !!reading.value.current,
  (run) => {
    if (run) {
      resume();
    } else {
      pause();
    }
  },
  { immediate: true, flush: 'sync' },
);
// 标示约定电流方向。上支路指向正极板时，下支路指向电源，极板间不绘制电流。
const flow = computed(() => {
  if (props.masked || !reading.value.current) {
    return [];
  }
  const sign = Math.sign(reading.value.current);
  const lower = Array.from({ length: 5 }, (_, i) => {
    const d = 52 * i + offset.value;
    const x = 197 + (sign > 0 ? 260 - d : d);
    return `translate(${x} 230) scale(${-sign} 1)`;
  });
  return [
    `translate(272 92) scale(${sign} 1)`,
    `translate(${470 + (offset.value - 26) * 0.4 * sign} 92) scale(${sign} 1)`,
    ...lower,
  ];
});
// 以最大可存储电荷 12 mC 为满格。左右对称地增加成对的正负号。
const charges = computed(() => {
  const q = reading.value.charge;
  if (props.masked || q <= 0) {
    return [];
  }
  const count = Math.ceil(q / 2);
  return Array.from({ length: count }, (_, i) => ({
    x: 498 + 18 * (i - (count - 1) / 2),
    opacity: Math.min(1, 0.4 + q * 0.2),
  }));
});
function show(value: number) {
  if (value > 0 && value < 0.001) {
    return value.toExponential(1);
  }
  return value.toFixed(3);
}
</script>
<template>
  <svg
    class="rc-circuit"
    viewBox="0 0 800 265"
    role="group"
    aria-label="电阻和电容串联，拨动开关选择充电、断开或放电"
  >
    <defs>
      <linearGradient :id="`${id}-board`" x2="1" y2="1">
        <stop stop-color="rgb(32 63 72)" />
        <stop offset="1" stop-color="rgb(9 25 38)" />
      </linearGradient>
      <linearGradient :id="`${id}-metal`">
        <stop stop-color="rgb(111 147 164)" />
        <stop offset=".3" stop-color="white" />
        <stop offset="1" stop-color="rgb(130 167 175)" />
      </linearGradient>
      <linearGradient :id="`${id}-copper`" x2="0" y2="1">
        <stop stop-color="rgb(141 82 43)" />
        <stop offset=".25" stop-color="rgb(255 225 161)" />
        <stop offset=".68" stop-color="rgb(213 140 71)" />
        <stop offset="1" stop-color="rgb(132 79 49)" />
      </linearGradient>
      <pattern
        :id="`${id}-grid`"
        width="20"
        height="20"
        patternUnits="userSpaceOnUse"
      >
        <path d="M0 20V0H20" stroke="white" stroke-opacity=".1" fill="none" />
      </pattern>
    </defs>
    <rect width="800" height="265" rx="14" :fill="paint('board')" />
    <rect width="800" height="265" rx="14" :fill="paint('grid')" />
    <g stroke-width="6" fill="none" stroke-linejoin="round">
      <path d="M44 75V42Q44 32 54 32H174" stroke="var(--hot)" />
      <path
        d="M44 184V220Q44 230 54 230H488Q498 230 498 220V181M174 152V230"
        stroke="var(--cold)"
      />
      <path d="M250 92H488Q498 92 498 102V133" stroke="var(--wire)" />
    </g>
    <circle cx="174" cy="230" r="6" fill="var(--cold)" stroke="white" />
    <!-- 电源和转换开关。中间的空挡没有引出线。 -->
    <g>
      <rect
        x="34"
        y="65"
        width="20"
        height="14"
        rx="3"
        :fill="paint('metal')"
      />
      <rect
        x="18"
        y="74"
        width="52"
        height="120"
        rx="9"
        fill="var(--dark)"
        stroke="var(--wire)"
        stroke-width="2"
      />
      <path d="M19 104V83Q19 75 27 75H61Q69 75 69 83V104Z" fill="var(--hot)" />
      <path
        d="M19 164V185Q19 193 27 193H61Q69 193 69 185V164Z"
        fill="var(--cold)"
      />
      <text x="44" y="141" font-size="20">6 V</text>
      <g font-size="25" fill="var(--dark)">
        <text x="44" y="99">+</text>
        <text x="44" y="186">−</text>
      </g>
    </g>
    <path
      d="M174 32Q132 92 174 152"
      fill="none"
      stroke="var(--wire)"
      stroke-opacity=".5"
      stroke-dasharray="5 6"
    />
    <line
      x1="250"
      y1="92"
      :x2="lever.x"
      :y2="lever.y"
      stroke="var(--gold)"
      stroke-width="9"
      stroke-linecap="round"
    />
    <line
      x1="250"
      y1="90"
      :x2="lever.x"
      :y2="lever.y - 2"
      stroke="white"
      stroke-opacity=".65"
      stroke-width="2"
    />
    <circle
      cx="250"
      cy="92"
      r="11"
      :fill="paint('metal')"
      stroke="var(--dark)"
      stroke-width="2"
    />
    <circle cx="250" cy="92" r="4" fill="var(--dark)" />
    <g
      v-for="(point, mode) in contacts"
      :key="mode"
      class="contact"
      :data-switch="mode"
      :role="readonly ? undefined : 'button'"
      :aria-label="readonly ? undefined : `切到${modes[mode]}`"
      :aria-pressed="readonly ? undefined : reading.mode === mode"
      :tabindex="readonly ? undefined : 0"
      @keydown.enter.prevent.stop="turn(mode)"
      @keydown.space.prevent.stop="turn(mode)"
      @click="turn(mode)"
    >
      <rect
        :x="Math.min(point.x - 16, point.label - 29)"
        :y="point.y - 22"
        width="95"
        height="44"
        fill="transparent"
      />
      <circle :cx="point.x" :cy="point.y" r="10" :fill="paint('metal')" />
      <circle
        :cx="point.x"
        :cy="point.y"
        r="6"
        :fill="reading.mode === mode ? 'var(--gold)' : 'var(--dark)'"
      />
      <rect
        class="key"
        :x="point.label - 29"
        :y="point.y - 17"
        width="58"
        height="34"
        rx="7"
        :stroke="reading.mode === mode ? 'var(--gold)' : 'var(--wire)'"
        :fill="reading.mode === mode ? 'var(--gold)' : 'var(--dark)'"
      />
      <text
        :x="point.label"
        :y="point.y + 6"
        :fill="reading.mode === mode ? 'var(--dark)' : 'white'"
      >
        {{ modes[mode] }}
      </text>
    </g>
    <!-- 约定电流的箭头止于导线，电流计正接线柱在左侧。 -->
    <g
      v-if="flow.length"
      class="rc-flow"
      :fill="reading.current > 0 ? 'var(--gold)' : 'var(--mint-light)'"
      stroke="var(--dark)"
    >
      <path
        v-for="(transform, i) in flow"
        :key="i"
        :transform="transform"
        d="M-9 -9L9 0L-9 9L-5 0Z"
      />
    </g>
    <text x="328" y="47">R {{ setup.resistance }} kΩ</text>
    <rect
      x="284"
      y="76"
      width="88"
      height="32"
      rx="9"
      :fill="paint('copper')"
      stroke="var(--dark)"
    />
    <path
      v-for="x in [296, 306, 316, 326, 336, 346, 356, 366]"
      :key="x"
      :d="`M${x - 6} 77l6 30`"
      stroke="rgb(100 49 26)"
      stroke-width="3"
    />
    <g transform="translate(426 92)">
      <circle r="23" :fill="paint('metal')" />
      <circle r="19" fill="var(--dark)" />
      <text y="6">A</text>
      <text x="-28" y="-11" fill="var(--hot)">+</text>
      <text x="28" y="-11" fill="var(--cold)">−</text>
    </g>
    <text x="490" y="47">C {{ setup.capacitance }} μF</text>
    <rect
      x="441"
      y="128"
      width="114"
      height="9"
      rx="3"
      :fill="paint('metal')"
    />
    <rect
      x="441"
      y="178"
      width="114"
      height="9"
      rx="3"
      :fill="paint('metal')"
    />
    <rect
      x="441"
      y="137"
      width="114"
      height="41"
      fill="var(--dark)"
      fill-opacity=".55"
    />
    <g
      v-if="charges.length"
      class="rc-signs"
      stroke-width="3"
      stroke-linecap="round"
    >
      <g v-for="mark in charges" :key="mark.x" :opacity="mark.opacity">
        <path :d="`M${mark.x - 5} 148h10m-5 -5v10`" stroke="var(--hot)" />
        <path :d="`M${mark.x - 5} 167h10`" stroke="var(--cold)" />
      </g>
    </g>
    <text x="344" y="164" fill="var(--wire)">t = {{ time.toFixed(1) }} s</text>
    <text x="324" y="202" fill="var(--mint-light)">
      {{ masked ? '电荷量待揭晓' : `Q = ${show(reading.charge)} mC` }}
    </text>
    <!-- 机械指针与数字读数同步；遮挡时保留刻度，不把表针留在零点。 -->
    <g transform="translate(680 133)">
      <rect
        x="-108"
        y="-122"
        width="216"
        height="242"
        rx="15"
        fill="var(--dark)"
        stroke="var(--wire)"
        stroke-width="2"
      />
      <rect
        x="-98"
        y="-112"
        width="196"
        height="128"
        rx="8"
        fill="rgb(255 251 232)"
      />
      <g fill="var(--dark)" font-size="16">
        <text y="-89">0</text>
        <text x="-75" y="-70">−{{ range }}</text>
        <text x="75" y="-70">+{{ range }}</text>
        <text x="68" y="2">mA</text>
      </g>
      <g fill="none" stroke="var(--dark)" stroke-width="2">
        <path d="M-68.3 -47.6 A83.2 83.2 0 0 1 68.3 -47.6" />
        <path
          v-for="i in 21"
          :key="i"
          :transform="`rotate(${(i - 11) * 5.5})`"
          :d="(i - 1) % 5 === 0 ? 'M0 -83v14' : 'M0 -83v7'"
        />
      </g>
      <path
        v-if="!masked"
        class="rc-needle"
        d="M0 0V-80"
        :transform="`rotate(${55 * signedDeflection})`"
        stroke="rgb(193 52 24)"
        stroke-width="3"
        stroke-linecap="round"
      />
      <circle r="7" fill="var(--dark)" />
      <text x="-88" y="47" text-anchor="start" fill="var(--gold)">I</text>
      <text x="88" y="47" text-anchor="end" font-size="21" fill="var(--gold)">
        <tspan v-if="!masked" class="rc-current">
          {{ showCurrent(reading.current) }} mA
        </tspan>
        <tspan v-else>待揭晓</tspan>
      </text>
      <rect
        x="-98"
        y="61"
        width="196"
        height="48"
        rx="7"
        fill="var(--mint-light)"
        fill-opacity=".1"
      />
      <g fill="var(--mint-light)">
        <text x="-88" y="92" text-anchor="start">
          U
          <tspan font-size="14" dy="4">C</tspan>
        </text>
        <text x="88" y="93" text-anchor="end" font-size="23">
          <tspan v-if="!masked" class="rc-voltage">
            {{ show(reading.voltage) }} V
          </tspan>
          <tspan v-else>待揭晓</tspan>
        </text>
      </g>
    </g>
  </svg>
</template>
<style scoped>
.rc-circuit {
  --dark: rgb(8 31 41);
  --wire: rgb(189 215 222);
  --hot: rgb(255 141 107);
  --cold: rgb(109 204 249);
  --mint-light: rgb(116 241 213);
  --gold: rgb(255 206 105);

  display: block;
  width: 100%;
  height: auto;
  font-size: 18px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  text-anchor: middle;
  fill: white;
}

.contact[role='button'] {
  cursor: pointer;
}

.contact[role='button']:hover .key,
.contact:focus-visible .key {
  stroke: white;
  stroke-width: 3;
}
</style>
