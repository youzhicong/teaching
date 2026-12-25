<script setup lang="ts">
import type { Setup } from './model';

import { computed, ref, useId } from 'vue';

import { edge, flight, plate, sample, signed } from './model';

const props = defineProps<{
  dots: boolean;
  ghost: boolean;
  mark: null | number;
  readonly?: boolean;
  s: Setup;
  time: null | number;
}>();
const emit = defineEmits<{ height: [number]; mark: [number]; reverse: [] }>();
const id = useId();
const svg = ref<SVGSVGElement>();
const paint = (p: string) => 'url(#' + id + '-' + p + ')';
// 同一比例尺映射水平和竖直位移，轨迹与刻度共用坐标。
const x = (v: number) => 148 + v * 5;
const y = (v: number) => 230 - v * 5;
const result = computed(() => flight(props.s));
const point = computed(() =>
  props.time === null ? null : sample(props.s, props.time),
);
const stamps = computed(() => {
  if (!props.dots || !point.value) {
    return [];
  }
  return Array.from({ length: Math.floor(point.value.t + 1e-10) + 1 }, (_, i) =>
    sample(props.s, i),
  );
});
const trail = computed(() => {
  const p = point.value;
  if (!p) {
    return '';
  }
  const t = Math.min(p.x, plate);
  const lastY = p.x <= plate ? p.y : (result.value.exit ?? p.y);
  const path = `M148 ${y(props.s.height)} Q${x(t / 2)} ${y(props.s.height)} ${x(t)} ${y(lastY)}`;
  return p.x > plate ? path + ` L${x(p.x)} ${y(p.y)}` : path;
});
const impact = computed(() => point.value?.done && result.value.exit === null);
const landed = computed(
  () => point.value?.done && result.value.outcome === 'screen',
);
const sign = computed(() => (props.s.reversed ? -1 : 1));
const plates = computed(() =>
  [1, -1].map((side) => {
    const positive = side === sign.value;
    let color = positive ? 'red' : 'blue';
    if (!props.s.volts) {
      color = 'idle';
    }
    return { top: side > 0 ? 103 : 330, label: positive ? '＋' : '−', color };
  }),
);
const ticks = Array.from({ length: 9 }, (_, i) => 20 - 5 * i);
type Handle = 'gun' | 'mark';
let drag: undefined | { id: number; offset: number };
function set(handle: Handle, v: number) {
  if (handle === 'gun') {
    emit('height', Math.max(-18, Math.min(18, Math.round(v))));
  } else {
    emit('mark', Math.max(-edge, Math.min(edge, Math.round(10 * v) / 10)));
  }
}
function move(e: PointerEvent, handle: Handle) {
  const matrix = svg.value?.getScreenCTM();
  const target = e.currentTarget as SVGGElement;
  if (props.readonly || !matrix || !e.isPrimary) {
    return;
  }
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    matrix.inverse(),
  );
  if (e.type === 'pointerdown') {
    if (e.button !== 0) {
      return;
    }
    target.focus({ preventScroll: true });
    target.setPointerCapture(e.pointerId);
    const offset = handle === 'gun' ? p.y - y(props.s.height) : 0;
    drag = { id: e.pointerId, offset };
  }
  if (drag?.id === e.pointerId && target.hasPointerCapture(e.pointerId)) {
    set(handle, (230 - p.y + drag.offset) / 5);
  }
}
function key(e: KeyboardEvent, handle: Handle) {
  if (props.readonly || e.altKey || e.metaKey || e.ctrlKey) {
    return;
  }
  const v = handle === 'gun' ? props.s.height : (props.mark ?? 0);
  const step = handle === 'mark' && !e.shiftKey ? 0.1 : 1;
  const keys: Record<string, number> = {
    ArrowUp: v + step,
    ArrowRight: v + step,
    ArrowDown: v - step,
    ArrowLeft: v - step,
    Home: -20,
    End: 20,
  };
  const n = keys[e.key];
  if (n !== undefined && Number.isFinite(n)) {
    e.stopPropagation();
    e.preventDefault();
    set(handle, n);
  }
}
function reverse() {
  if (!props.readonly) {
    emit('reverse');
  }
}
</script>
<template>
  <svg
    class="beam-rig"
    ref="svg"
    role="group"
    aria-label="电子枪、平行极板与荧光屏"
    viewBox="0 0 880 460"
  >
    <defs>
      <radialGradient :id="`${id}-night`" cx=".43" cy=".49" r=".77">
        <stop stop-color="rgb(18 65 77)" />
        <stop offset=".72" stop-color="rgb(10 37 55)" />
        <stop offset="1" stop-color="rgb(5 23 37)" />
      </radialGradient>
      <pattern
        :id="`${id}-grid`"
        x="148"
        y="230"
        patternUnits="userSpaceOnUse"
        width="50"
        height="50"
      >
        <path
          d="M50 0H0V50"
          fill="none"
          stroke="rgb(108 185 198)"
          stroke-width="1.2"
          opacity=".46"
        />
        <path
          d="M25 0V50M0 25H50"
          fill="none"
          stroke="rgb(83 156 166)"
          opacity=".15"
        />
      </pattern>
      <linearGradient :id="`${id}-metal`" x2="0" y2="1">
        <stop stop-color="rgb(64 90 106)" />
        <stop offset=".22" stop-color="rgb(217 239 244)" />
        <stop offset=".45" stop-color="rgb(132 169 179)" />
        <stop offset=".9" stop-color="rgb(54 82 99)" />
        <stop offset="1" stop-color="rgb(160 195 209)" />
      </linearGradient>
      <linearGradient :id="`${id}-red`" x2="0" y2="1">
        <stop stop-color="rgb(255 170 147)" />
        <stop offset=".26" stop-color="rgb(219 84 59)" />
        <stop offset="1" stop-color="rgb(143 45 34)" />
      </linearGradient>
      <linearGradient :id="`${id}-blue`" x2="0" y2="1">
        <stop stop-color="rgb(135 202 255)" />
        <stop offset=".29" stop-color="rgb(42 123 209)" />
        <stop offset="1" stop-color="rgb(28 81 150)" />
      </linearGradient>
      <linearGradient :id="`${id}-idle`">
        <stop stop-color="rgb(94 123 134)" />
        <stop offset="1" stop-color="rgb(133 163 177)" />
      </linearGradient>
      <radialGradient :id="`${id}-light`">
        <stop stop-color="white" />
        <stop offset=".13" stop-color="rgb(201 255 216)" stop-opacity=".95" />
        <stop offset=".41" stop-color="rgb(90 255 178)" stop-opacity=".4" />
        <stop offset="1" stop-color="rgb(28 239 163)" stop-opacity="0" />
      </radialGradient>
      <radialGradient :id="`${id}-hit`">
        <stop stop-color="white" />
        <stop offset=".3" stop-color="rgb(255 216 93)" />
        <stop offset="1" stop-color="rgb(255 113 21)" stop-opacity="0" />
      </radialGradient>
    </defs>
    <rect width="880" height="460" rx="21" :fill="paint('night')" />
    <rect x="148" y="20" width="500" height="420" :fill="paint('grid')" />
    <rect
      x="148"
      y="130"
      width="200"
      height="200"
      fill="rgb(22 99 131 / 22%)"
    />
    <path
      d="M148 96V69H348V96M348 69H648V96"
      fill="none"
      stroke="rgb(146 199 218)"
      opacity=".75"
      stroke-width="1.5"
    />
    <text x="248" y="54" class="label">板长 40 mm</text>
    <text x="498" y="54" class="label">无场区 60 mm</text>
    <text x="73" y="95">电子枪</text>
    <text x="750" y="62">荧光屏</text>
    <text x="750" y="93" class="label">高度 y / mm</text>
    <g v-if="s.volts" class="electric" :opacity="0.55 + (0.4 * s.volts) / 200">
      <g
        v-for="i in 5"
        :key="i"
        :transform="`translate(${128 + i * 40} 230) scale(1 ${sign})`"
      >
        <path
          d="M0 -86V85M-7 72L0 85L7 72"
          stroke="rgb(114 204 237)"
          stroke-width="2"
          fill="none"
        />
      </g>
    </g>
    <path
      d="M140 230H678"
      stroke="var(--ice)"
      stroke-dasharray="9 8"
      opacity=".81"
      stroke-width="1.6"
    />
    <path
      d="M348 132V328"
      stroke="var(--ice)"
      stroke-dasharray="5 6"
      opacity=".64"
      stroke-width="1.6"
    />
    <path
      v-if="s.height"
      :d="`M148 ${y(s.height)}H648`"
      stroke="var(--gold)"
      opacity=".86"
      stroke-width="1.6"
      stroke-dasharray="8 6"
    />
    <g
      :role="readonly ? undefined : 'button'"
      :tabindex="readonly ? undefined : 0"
      aria-label="交换极板接线"
      @click="reverse"
      @keydown.enter.prevent.stop="reverse"
      @keydown.space.prevent.stop="reverse"
    >
      <g v-for="p in plates" :key="p.top">
        <rect
          x="148"
          :y="p.top"
          width="200"
          height="27"
          rx="4"
          :fill="paint(p.color)"
          class="handle"
          stroke="rgb(205 227 243)"
          stroke-width="1"
        />
        <g v-if="s.volts">
          <text
            v-for="i in 5"
            :key="i"
            :x="128 + i * 40"
            :y="p.top + 21"
            class="charge"
          >
            {{ p.label }}
          </text>
        </g>
        <text v-else x="248" :y="p.top + 20" class="label">0 V</text>
      </g>
    </g>
    <path
      d="M58 131V329M80 131V329"
      stroke="rgb(83 116 133)"
      stroke-width="9"
      stroke-linecap="round"
    />
    <g
      :role="readonly ? undefined : 'slider'"
      :tabindex="readonly ? undefined : 0"
      aria-label="拖动电子枪"
      aria-orientation="vertical"
      aria-valuemin="-18"
      aria-valuemax="18"
      :aria-valuenow="s.height"
      :transform="`translate(0 ${y(s.height)})`"
      @pointerdown.prevent="move($event, 'gun')"
      @pointermove="move($event, 'gun')"
      @pointerup="move($event, 'gun')"
      @lostpointercapture="drag = undefined"
      @pointercancel="drag = undefined"
      @keydown="key($event, 'gun')"
    >
      <rect
        x="67"
        y="-12"
        width="75"
        height="24"
        rx="5"
        :fill="paint('metal')"
      />
      <rect
        x="123"
        y="-14"
        width="15"
        height="28"
        rx="4"
        fill="rgb(65 103 126)"
        stroke="rgb(178 224 240)"
      />
      <rect
        x="17"
        y="-29"
        width="93"
        height="58"
        rx="12"
        class="handle"
        :fill="paint('metal')"
        stroke="var(--ice)"
        stroke-width="2"
      />
      <rect x="25" y="-22" width="77" height="44" rx="7" fill="rgb(13 48 67)" />
      <path
        d="M35 -6l7 -8 7 8 M35 6l7 8 7 -8"
        fill="none"
        stroke="var(--gold)"
        stroke-width="3"
      />
      <text x="75" y="7" class="gun">e⁻</text>
      <circle cx="145" cy="0" r="5" fill="var(--ray)" />
    </g>
    <text x="72" y="382" class="label">{{ signed(s.height) }}</text>
    <text x="72" y="409" class="label">mm</text>
    <text x="247" y="403" class="label">板距 40 mm</text>
    <rect
      x="648"
      y="130"
      width="17"
      height="200"
      rx="4"
      fill="rgb(46 138 121)"
      stroke="rgb(136 246 206)"
      stroke-width="2"
    />
    <path d="M650 131V329" stroke="rgb(164 255 223)" stroke-width="4" />
    <g v-for="n in ticks" :key="n" :transform="`translate(668 ${y(n)})`">
      <path d="M0 0H14" stroke="var(--ice)" stroke-width="2" />
      <text x="39" y="7" class="tick">{{ n > 0 ? `+${n}` : n }}</text>
    </g>
    <g v-if="point">
      <g
        v-if="ghost && s.volts && point.x > plate && result.exit !== null"
        class="ghost"
      >
        <path
          :d="`M348 ${y(result.exit)}H${x(point.x)}`"
          stroke="rgb(255 135 114)"
          stroke-width="3"
          stroke-dasharray="9 5"
        />
        <path
          :transform="`translate(${x(point.x)} ${y(result.exit)})`"
          d="M-7 -7L7 7M-7 7L7 -7"
          stroke="rgb(255 135 114)"
          stroke-width="3.5"
        />
        <text x="277" y="437" fill="rgb(255 159 135)" class="ghost-label">
          红虚线 · 错设出板后水平飞行
        </text>
      </g>
      <path :d="trail" class="trail" stroke-width="13" opacity=".15" />
      <path :d="trail" class="trail" stroke-width="6" opacity=".36" />
      <path :d="trail" class="trail line-core" stroke-width="3" />
      <circle
        v-for="p in stamps"
        :key="p.t"
        :cx="x(p.x)"
        :cy="y(p.y)"
        r="4.6"
        fill="white"
        stroke="rgb(9 104 91)"
        stroke-width="2"
        class="stamp"
      />
      <circle
        v-if="point.x >= plate && result.exit !== null"
        :cy="y(result.exit)"
        cx="348"
        r="5"
        fill="var(--ray)"
        stroke="white"
        stroke-width="2"
        class="exit-dot"
      />
      <g :transform="`translate(${x(point.x)} ${y(point.y)})`">
        <circle
          :class="{ impact, landed }"
          :r="point.done ? 30 : 18"
          :fill="paint(impact ? 'hit' : 'light')"
        />
        <circle r="5.3" fill="white" />
        <g v-if="impact">
          <path
            d="M-20 0H-10M20 0H10M0 -20V-10M0 20V10"
            stroke="var(--gold)"
            stroke-width="3.5"
          />
        </g>
      </g>
      <text
        v-if="point.done && result.exit !== null && !landed"
        x="753"
        y="30"
        class="miss"
      >
        未击中屏
      </text>
    </g>
    <g
      :role="readonly ? undefined : 'slider'"
      :tabindex="readonly ? undefined : 0"
      aria-orientation="vertical"
      aria-label="拖动预测靶标"
      aria-valuemin="-20"
      aria-valuemax="20"
      :aria-valuenow="mark ?? 0"
      @pointerdown.prevent="move($event, 'mark')"
      @pointermove="move($event, 'mark')"
      @pointerup="move($event, 'mark')"
      @lostpointercapture="drag = undefined"
      @pointercancel="drag = undefined"
      @keydown="key($event, 'mark')"
    >
      <rect x="631" y="113" width="244" height="234" fill="transparent" />
      <g
        v-if="mark !== null"
        :transform="`translate(648 ${y(mark)})`"
        class="target"
      >
        <circle r="12" fill="none" stroke="var(--gold)" stroke-width="3" />
        <path
          d="M-20 0h12M8 0H20M0 -20v12M0 8v12M78 0h13"
          stroke="var(--gold)"
          stroke-width="2.6"
        />
        <rect
          x="91"
          y="-18"
          width="130"
          height="36"
          rx="9"
          class="handle"
          fill="rgb(88 64 25)"
          stroke="var(--gold)"
          stroke-width="2"
        />
        <text x="156" y="7" class="aim">靶 {{ signed(mark) }}</text>
      </g>
      <text v-if="!readonly || mark !== null" x="759" y="382" class="aim">
        {{ readonly ? '预测靶标' : '拖动靶标' }}
      </text>
      <text x="759" y="410" class="label">向上为正</text>
    </g>
  </svg>
</template>
<style scoped>
.beam-rig {
  --ice: rgb(192 226 243);
  --ray: rgb(113 254 193);

  display: block;
  width: 100%;
  height: auto;
  font-size: 22px;
  font-weight: 600;
  user-select: none;
  text-anchor: middle;
  fill: white;
}

.label,
.tick {
  font-size: 20px;
  fill: var(--ice);
}

.charge {
  font-size: 23px;
}

.ghost-label {
  font-size: 19px;
}

.gun {
  font-size: 28px;
  fill: var(--ray);
}

.trail {
  fill: none;
  stroke: var(--ray);
  stroke-linecap: round;
}

.aim,
.miss {
  font-size: 20px;
  fill: var(--gold);
}

g[role] {
  cursor: pointer;
}

g[role='slider'] {
  touch-action: none;
  cursor: ns-resize;
}

g[role]:focus {
  outline: none;
}

g[role]:is(:hover, :focus-visible) .handle {
  stroke: var(--gold);
  stroke-width: 3px;
}
</style>
