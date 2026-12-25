<script setup lang="ts">
import type { Setup } from './model';

import { computed, ref, useId } from 'vue';

import { readings, sample } from './model';

const props = defineProps<{
  masked: boolean;
  readonly?: boolean;
  s: Setup;
  time: number;
}>();
const emit = defineEmits<{ change: [patch: Partial<Setup>] }>();
const uid = useId();
const fill = (name: string) => 'url(#' + uid + '-' + name + ')';
const canvas = ref<SVGSVGElement>();
const values = computed(() => readings(props.s));
const instant = computed(() => sample(props.s, props.time));
const coils = [
  { key: 'primary', name: '原边', x: 213, side: -1, min: 50, wire: 'copper' },
  { key: 'secondary', name: '副边', x: 399, side: 1, min: 10, wire: 'teal' },
] as const;
type Coil = (typeof coils)[number];
function turnY(n: number, i: number) {
  return (
    144 + (i - (n / 10 + 1) / 2) * Math.min(14, 140 / Math.max(1, n / 10 - 1))
  );
}
let drag: undefined | { id: number; n: number; y: number };
function move(e: PointerEvent, coil: Coil) {
  const matrix = canvas.value?.getScreenCTM();
  if (!matrix || !e.isPrimary || props.readonly) {
    return;
  }
  const handle = e.currentTarget as SVGGElement;
  const { y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    matrix.inverse(),
  );
  if (e.type === 'pointerdown') {
    if (e.button !== 0) {
      return;
    }
    handle.focus({ preventScroll: true });
    handle.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, y, n: props.s[coil.key] };
  }
  if (drag?.id === e.pointerId && handle.hasPointerCapture(e.pointerId)) {
    adjust(coil, drag.n + 10 * Math.round((drag.y - y) / 9));
  }
}
function adjust(coil: Coil, n: number) {
  const value = Math.min(200, Math.max(coil.min, n));
  if (!props.readonly && value !== props.s[coil.key]) {
    emit('change', { [coil.key]: value });
  }
}
function key(e: KeyboardEvent, coil: Coil) {
  if (e.ctrlKey || e.altKey || e.metaKey || props.readonly) {
    return;
  }
  const n = props.s[coil.key];
  const keys: Record<string, number> = {
    Home: coil.min,
    End: 200,
    ArrowUp: n + 10,
    ArrowRight: n + 10,
    ArrowLeft: n - 10,
    ArrowDown: n - 10,
  };
  const next = keys[e.key];
  if (next !== undefined && Number.isFinite(next)) {
    e.preventDefault();
    e.stopPropagation();
    adjust(coil, next);
  }
}
function flip(name: 'ac' | 'closed' | 'reversed') {
  if (!props.readonly) {
    emit('change', { [name]: !props.s[name] });
  }
}
</script>
<template>
  <svg
    ref="canvas"
    class="tx-rig"
    viewBox="0 0 860 300"
    role="group"
    aria-label="理想变压器、并联电压表与电阻负载"
  >
    <defs>
      <linearGradient :id="`${uid}-room`" x1="0" x2="0.8" y2="1">
        <stop stop-color="rgb(25 57 76)" />
        <stop offset="1" stop-color="rgb(6 22 36)" />
      </linearGradient>
      <linearGradient :id="`${uid}-metal`">
        <stop stop-color="rgb(76 102 120)" />
        <stop offset=".25" stop-color="rgb(154 176 190)" />
        <stop offset=".55" stop-color="rgb(91 121 139)" />
        <stop offset="1" stop-color="rgb(45 67 86)" />
      </linearGradient>
      <linearGradient
        :id="`${uid}-copper`"
        gradientUnits="userSpaceOnUse"
        x1="-42"
        x2="42"
        y1="0"
        y2="0"
      >
        <stop stop-color="rgb(139 62 14)" />
        <stop offset=".21" stop-color="rgb(236 126 30)" />
        <stop offset=".43" stop-color="rgb(255 216 144)" />
        <stop offset=".63" stop-color="rgb(255 161 63)" />
        <stop offset="1" stop-color="rgb(175 62 10)" />
      </linearGradient>
      <linearGradient
        :id="`${uid}-teal`"
        gradientUnits="userSpaceOnUse"
        x1="-42"
        x2="42"
        y1="0"
        y2="0"
      >
        <stop stop-color="rgb(12 105 126)" />
        <stop offset=".24" stop-color="rgb(15 183 175)" />
        <stop offset=".45" stop-color="rgb(179 255 237)" />
        <stop offset=".75" stop-color="rgb(53 221 191)" />
        <stop offset="1" stop-color="rgb(10 100 115)" />
      </linearGradient>
    </defs>
    <rect width="860" height="300" rx="16" :fill="fill('room')" />
    <g stroke-linecap="round" fill="none">
      <rect
        x="213"
        y="50"
        width="186"
        height="191"
        rx="9"
        stroke="rgb(5 20 30)"
        stroke-width="48"
      />
      <rect
        x="213"
        y="46"
        width="186"
        height="191"
        rx="9"
        :stroke="fill('metal')"
        stroke-width="42"
      />
      <rect
        v-for="i in 7"
        :key="i"
        :x="190 + 6 * i"
        :y="23 + 6 * i"
        :width="232 - 12 * i"
        :height="237 - 12 * i"
        :rx="Math.max(2, 22 - 3 * i)"
        stroke="rgb(9 24 41 / 38%)"
        stroke-width="1.5"
      />
      <path d="M75 96V66H161M75 192V222H161" class="wire" />
      <path d="M530 66H721M793 66V111M793 177V222H530" class="wire" />
      <path d="M620 66V222" class="wire" />
    </g>
    <g
      v-for="coil in coils"
      :key="coil.key"
      :transform="`translate(${coil.x} 0)`"
      class="winding"
      :role="readonly ? undefined : 'slider'"
      :tabindex="readonly ? undefined : 0"
      :aria-label="readonly ? undefined : `调节${coil.name}匝数`"
      :aria-valuemin="coil.min"
      aria-valuemax="200"
      :aria-valuenow="s[coil.key]"
      aria-orientation="vertical"
      @pointerdown.prevent="move($event, coil)"
      @pointermove="move($event, coil)"
      @pointerup="move($event, coil)"
      @lostpointercapture="drag = undefined"
      @keydown="key($event, coil)"
    >
      <rect
        x="-46"
        y="60"
        width="92"
        height="168"
        rx="8"
        fill="transparent"
        class="hit"
      />
      <rect
        x="-31"
        y="65"
        width="62"
        height="158"
        rx="8"
        :fill="fill('metal')"
      />
      <g fill="none" stroke-linecap="round">
        <path
          :d="`M${52 * coil.side} 66H${42 * coil.side}V${
            turnY(s[coil.key], 1) + (coil.side === 1 ? 1 : -4)
          }M${52 * coil.side} 222H${42 * coil.side}V${
            turnY(s[coil.key], s[coil.key] / 10) +
            (coil.side === 1 ? 1 : -4) +
            (s[coil.key] === 10 ? 13 : 0)
          }`"
          class="wire"
        />
        <path
          v-if="s[coil.key] === 10"
          d="M-41 140Q-45 157 41 158"
          fill="none"
          :stroke="fill(coil.wire)"
          stroke-width="5"
        />
        <g
          v-for="i in s[coil.key] / 10"
          :key="i"
          :transform="`translate(0 ${turnY(s[coil.key], i)})`"
        >
          <path d="M-41 -3Q0 6 41 2" stroke="rgb(4 13 22)" stroke-width="9" />
          <path
            d="M-41 -4Q0 5 41 1"
            :stroke="fill(coil.wire)"
            stroke-width="6"
          />
        </g>
      </g>
      <circle :cx="52 * coil.side" cy="66" r="5" fill="var(--gold)" />
      <circle :cx="52 * coil.side" cy="222" r="5" />
      <text
        :x="coil.side === 1 ? -22 : 4"
        y="286"
        :fill="coil.side === 1 ? 'var(--aqua)' : 'var(--gold)'"
      >
        {{ coil.name }} {{ s[coil.key] }} 匝
      </text>
    </g>
    <text x="306" y="126" class="sub">理想铁芯</text>
    <text x="306" y="157" fill="var(--gold)">N₁ : N₂</text>
    <text x="306" y="185" font-size="19">
      {{ s.primary }} : {{ s.secondary }}
    </text>
    <circle
      cx="75"
      cy="144"
      r="48"
      fill="rgb(11 32 46)"
      stroke="var(--gold)"
      stroke-width="3"
    />
    <path
      d="M42 144C54 86 95 202 108 144"
      stroke="var(--gold)"
      stroke-width="5"
      fill="none"
    />
    <text x="75" y="41">交流电源</text>
    <text x="75" y="254" fill="var(--gold)">6 V</text>
    <text x="75" y="284" class="sub">50 Hz</text>

    <g
      :role="readonly ? undefined : 'button'"
      :tabindex="readonly ? undefined : 0"
      :aria-label="readonly ? undefined : '对调副边引线'"
      :aria-pressed="s.reversed"
      @click="flip('reversed')"
      @keydown.enter.prevent.stop="flip('reversed')"
      @keydown.space.prevent.stop="flip('reversed')"
    >
      <rect
        x="451"
        y="34"
        width="83"
        height="236"
        rx="9"
        fill="transparent"
        class="hit"
      />
      <path
        :d="s.reversed ? 'M451 66L530 222' : 'M451 66H530'"
        stroke="var(--aqua)"
        stroke-width="5"
      />
      <path
        v-if="s.reversed"
        d="M451 222L530 66"
        stroke="rgb(16 36 51)"
        stroke-width="12"
      />
      <path
        :d="s.reversed ? 'M451 222L530 66' : 'M451 222H530'"
        stroke="var(--lead)"
        stroke-width="5"
      />
      <rect x="451" y="242" width="80" height="35" rx="8" class="tab" />
      <text x="491" y="266">{{ s.reversed ? '反接' : '正接' }}</text>
    </g>
    <circle cx="620" cy="66" r="6" fill="var(--aqua)" />
    <circle cx="620" cy="222" r="6" fill="var(--aqua)" />
    <text x="620" y="41">电压表</text>
    <g
      :role="readonly ? undefined : 'button'"
      :tabindex="readonly ? undefined : 0"
      :aria-label="readonly ? undefined : '切换电表挡位'"
      :aria-pressed="s.ac"
      @click="flip('ac')"
      @keydown.enter.prevent.stop="flip('ac')"
      @keydown.space.prevent.stop="flip('ac')"
    >
      <rect
        x="544"
        y="85"
        width="152"
        height="119"
        rx="13"
        fill="rgb(226 235 223)"
        stroke="rgb(140 156 158)"
        stroke-width="3"
      />
      <rect x="553" y="94" width="134" height="53" rx="6" fill="rgb(7 40 47)" />
      <text x="620" y="129" font-size="27" fill="var(--aqua)">
        <tspan v-if="!masked" class="tx-meter">
          {{ values.meter.toFixed(2) }} V
        </tspan>
        <tspan v-else>待揭晓</tspan>
      </text>
      <rect x="553" y="154" width="134" height="41" rx="7" class="tab" />
      <text x="620" y="182" :fill="s.ac ? 'var(--aqua)' : 'var(--gold)'">
        {{ s.ac ? '交流挡 ∼' : '直流挡 ⎓' }}
      </text>
    </g>
    <g
      :role="readonly ? undefined : 'button'"
      :tabindex="readonly ? undefined : 0"
      :aria-label="readonly ? undefined : '负载开关'"
      :aria-pressed="s.closed"
      @click="flip('closed')"
      @keydown.enter.prevent.stop="flip('closed')"
      @keydown.space.prevent.stop="flip('closed')"
    >
      <rect
        x="710"
        y="9"
        width="138"
        height="90"
        rx="9"
        class="hit"
        fill="transparent"
      />
      <text x="780" y="35" class="sub">
        {{ s.closed ? '负载接通' : '负载断开' }}
      </text>
      <path
        :d="s.closed ? 'M721 66H793' : 'M721 66L781 45'"
        stroke="var(--gold)"
        stroke-width="7"
        stroke-linecap="round"
      />
      <circle
        v-for="x in [721, 793]"
        :key="x"
        :cx="x"
        cy="66"
        r="7"
        fill="var(--gold)"
      />
    </g>
    <rect
      x="773"
      y="111"
      width="40"
      height="66"
      rx="6"
      fill="rgb(241 226 185)"
      stroke="var(--gold)"
      stroke-width="2"
    />
    <path
      v-for="y in [121, 128, 160, 167]"
      :key="y"
      :d="`M774 ${y}H812`"
      stroke="rgb(137 74 47)"
      stroke-width="4"
    />
    <text x="739" y="202">60 Ω</text>
    <path
      v-if="!masked && instant.load !== 0"
      class="tx-arrow"
      :transform="`translate(741 142) scale(1 ${Math.sign(instant.load)})`"
      d="M-4 -24H4V9H12L0 27L-12 9H-4Z"
      fill="var(--aqua)"
    />
    <text x="700" y="256" fill="var(--aqua)">
      负载 I₂
      <tspan v-if="!masked" class="tx-amps">
        {{ values.current.toFixed(2) }} mA
      </tspan>
      <tspan v-else>待揭晓</tspan>
    </text>
    <text x="700" y="285" class="sub">
      {{ masked ? '先独立预测' : `负载功率 ${values.watts.toFixed(3)} W` }}
    </text>
  </svg>
</template>
<style scoped>
.tx-rig {
  --lead: rgb(192 210 222);
  --aqua: rgb(102 247 216);

  display: block;
  width: 100%;
  height: auto;
  font-size: 21px;
  font-weight: 650;
  user-select: none;
  text-anchor: middle;
  fill: white;
}

.sub {
  font-size: 19px;
  fill: var(--lead);
}

.wire {
  fill: none;
  stroke: var(--lead);
  stroke-width: 5;
  stroke-linejoin: round;
}

.tab {
  fill: rgb(27 61 81);
  stroke: var(--lead);
  stroke-width: 1.5;
}

g[role='button'] {
  cursor: pointer;
}

.winding[role] {
  touch-action: none;
  cursor: ns-resize;
}

g[role]:focus {
  outline: none;
}

g[role]:is(:hover, :focus-visible) :is(.hit, .tab) {
  stroke: var(--gold);
  stroke-width: 3;
}
</style>
