<script setup lang="ts">
import type { State } from './model';

import { computed, ref, useId } from 'vue';

import { scene } from './model';

const props = defineProps<{ readonly?: boolean; s: State }>();
const emit = defineEmits<{ height: [number]; light: []; screen: [] }>();
const uid = useId();
const paint = (name: string) => 'url(#' + uid + '-' + name + ')';
const svg = ref<SVGSVGElement>();
const y = (level: number) => 332 - 2.8 * level;
const beam = computed(() => y(props.s.level));
const v = computed(() => scene(props.s));
// 同一颗粒在倒放、两组对照和截图中始终沿相同路径移动。
function fraction(n: number) {
  const value = Math.sin(n * 7.311) * 4721.31;
  return value - Math.floor(value);
}
const grain = Array.from({ length: 140 }, (_, i) => ({
  x: 302 + fraction(4 * i + 1) * 273,
  level: 1 + fraction(4 * i + 2) * 73,
  r: 1 + fraction(4 * i + 3) * 1.9,
  depth: 1 + fraction(4 * i + 4) * 8,
}));
const motes = computed(() =>
  grain.map((p) => {
    const h = Math.max(
      p.depth * v.value.sediment,
      p.level - (67 + 4 * p.r) * v.value.sediment,
    );
    return { x: p.x, y: y(h), r: p.r };
  }),
);
let drag: undefined | { id: number; offset: number };
function adjust(level: number) {
  const n = Math.min(100, Math.max(20, Math.round(level / 5) * 5));
  if (!props.readonly && n !== props.s.level) {
    emit('height', n);
  }
}
function move(e: PointerEvent) {
  const handle = e.currentTarget as SVGGElement;
  const matrix = svg.value?.getScreenCTM();
  if (props.readonly || !matrix || !e.isPrimary) {
    return;
  }
  const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    matrix.inverse(),
  );
  if (e.type === 'pointerdown') {
    if (e.button !== 0) {
      return;
    }
    handle.focus({ preventScroll: true });
    handle.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, offset: point.y - beam.value };
  }
  if (drag?.id === e.pointerId && handle.hasPointerCapture(e.pointerId)) {
    adjust((332 - point.y + drag.offset) / 2.8);
  }
}
function key(e: KeyboardEvent) {
  if (props.readonly || e.ctrlKey || e.metaKey || e.altKey) {
    return;
  }
  const n = props.s.level;
  const targets: Record<string, number> = {
    Home: 20,
    End: 100,
    ArrowUp: n + 5,
    ArrowDown: n - 5,
    ArrowLeft: n - 5,
    ArrowRight: n + 5,
  };
  const target = targets[e.key];
  if (target !== undefined && Number.isFinite(target)) {
    e.preventDefault();
    e.stopPropagation();
    adjust(target);
  }
}
function switchMode(name: 'light' | 'screen') {
  if (props.readonly) {
    return;
  }
  if (name === 'light') {
    emit('light');
  } else {
    emit('screen');
  }
}
</script>
<template>
  <svg
    class="scatter-rig"
    ref="svg"
    viewBox="0 0 860 408"
    role="group"
    aria-label="光源、样品与接收光屏"
  >
    <defs>
      <radialGradient :id="`${uid}-room`" cx=".5" cy=".95" r=".86">
        <stop stop-color="rgb(28 70 94)" />
        <stop offset=".55" stop-color="rgb(13 35 57)" />
        <stop offset="1" stop-color="rgb(6 15 30)" />
      </radialGradient>
      <linearGradient :id="`${uid}-desk`" x2="0" y2="1">
        <stop stop-color="rgb(35 67 86)" />
        <stop offset="1" stop-color="rgb(11 21 36)" />
      </linearGradient>
      <linearGradient :id="`${uid}-steel`">
        <stop stop-color="rgb(42 69 89)" />
        <stop offset=".25" stop-color="rgb(173 205 222)" />
        <stop offset=".6" stop-color="rgb(76 111 137)" />
        <stop offset="1" stop-color="rgb(35 50 68)" />
      </linearGradient>
      <linearGradient :id="`${uid}-lamp`" x2="0" y2="1">
        <stop stop-color="rgb(48 80 102)" />
        <stop offset=".22" stop-color="rgb(155 185 205)" />
        <stop offset=".42" stop-color="rgb(55 88 112)" />
        <stop offset=".84" stop-color="rgb(15 26 43)" />
        <stop offset="1" stop-color="rgb(93 123 148)" />
      </linearGradient>
      <linearGradient :id="`${uid}-glass`">
        <stop stop-color="white" stop-opacity=".39" />
        <stop offset=".035" stop-color="rgb(143 217 243)" stop-opacity=".12" />
        <stop offset=".096" stop-color="white" stop-opacity=".32" />
        <stop offset=".14" stop-color="white" stop-opacity=".04" />
        <stop offset=".65" stop-color="rgb(42 91 121)" stop-opacity=".08" />
        <stop offset=".89" stop-color="white" stop-opacity=".13" />
        <stop offset=".97" stop-color="white" stop-opacity=".03" />
        <stop offset="1" stop-color="white" stop-opacity=".51" />
      </linearGradient>
      <linearGradient :id="`${uid}-liquid`" x2="0" y2="1">
        <stop stop-color="rgb(116 199 220)" stop-opacity=".23" />
        <stop offset=".83" stop-color="rgb(52 116 144)" stop-opacity=".12" />
        <stop offset="1" stop-color="rgb(127 219 240)" stop-opacity=".25" />
      </linearGradient>
      <linearGradient :id="`${uid}-dust`">
        <stop stop-color="rgb(236 223 179)" />
        <stop offset="1" stop-color="rgb(154 122 82)" />
      </linearGradient>
      <linearGradient :id="`${uid}-scatter`">
        <stop stop-color="rgb(138 255 140)" />
        <stop offset="1" stop-color="rgb(72 227 108)" stop-opacity="0" />
      </linearGradient>
      <radialGradient :id="`${uid}-spot`">
        <stop stop-color="white" />
        <stop offset=".13" stop-color="rgb(194 255 146)" />
        <stop offset=".26" stop-color="rgb(30 244 63)" />
        <stop offset="1" stop-color="rgb(6 186 56)" stop-opacity="0" />
      </radialGradient>
      <filter :id="`${uid}-blur`" x="-25%" y="-150%" width="150%" height="400%">
        <feGaussianBlur stdDeviation="5" />
      </filter>
      <clipPath :id="`${uid}-inside`">
        <path d="M294 122H584V320Q584 351 439 351T294 320Z" />
      </clipPath>
    </defs>
    <rect width="860" height="408" rx="16" :fill="paint('room')" />
    <path
      d="M0 312H860V392Q860 408 844 408H16Q0 408 0 392Z"
      :fill="paint('desk')"
    />
    <path
      d="M0 312H860M44 312L0 360M238 312L167 408M624 312L692 408M806 312L860 365"
      stroke="rgb(116 157 190)"
      opacity=".3"
    />
    <ellipse
      cx="431"
      cy="363"
      rx="218"
      ry="21"
      fill="rgb(3 12 21)"
      opacity=".7"
      :filter="paint('blur')"
    />
    <template v-if="!s.screen">
      <rect
        x="106"
        y="30"
        width="18"
        height="318"
        rx="7"
        :fill="paint('steel')"
      />
      <rect
        x="305"
        y="365"
        width="260"
        height="3"
        rx="1"
        fill="rgb(184 239 252)"
        opacity=".3"
      />
      <path d="M38 339H190L208 354H17Z" :fill="paint('steel')" />
      <rect
        x="17"
        y="354"
        width="191"
        height="10"
        rx="4"
        fill="rgb(20 35 56)"
      />
      <path
        d="M283 57Q280 55 260 46Q246 38 300 42 Q436 10 573 41Q603 47 591 59L591 325Q591 360 438 360T286 325Z"
        :fill="paint('glass')"
        stroke="var(--ice)"
        stroke-width="2.5"
      />
      <path
        d="M260 46Q278 51 289 61C357 85 583 78 592 51M289 322Q291 353 440 353T589 322"
        fill="none"
        stroke="var(--ice)"
        opacity=".58"
        stroke-width="3"
      />
      <g :clip-path="paint('inside')">
        <rect
          x="294"
          y="122"
          width="290"
          height="233"
          :fill="paint('liquid')"
        />
        <g v-if="s.sample === 'mud'" class="coarse">
          <rect
            x="293"
            :y="y(v.surface)"
            width="293"
            height="250"
            :fill="paint('dust')"
            :opacity="0.58 - 0.14 * v.sediment"
          />
          <g v-if="v.sediment > 0" class="deposit">
            <path
              :d="`M294 ${y(10 * v.sediment)}q146 -9 290 0v62H294Z`"
              :fill="paint('dust')"
            />
            <ellipse
              cx="439"
              :cy="y(10 * v.sediment)"
              rx="146"
              ry="9"
              fill="rgb(199 177 132)"
            />
          </g>
          <circle
            v-for="(p, i) in motes"
            :key="i"
            :cx="p.x"
            :cy="p.y"
            :r="p.r"
            :fill="i % 2 ? 'rgb(240 228 182)' : 'rgb(114 84 54)'"
            opacity=".75"
          />
        </g>
      </g>
      <ellipse
        cx="439"
        cy="122"
        rx="145"
        ry="16"
        stroke="rgb(133 212 228)"
        stroke-width="2"
        fill="rgb(122 195 215 / 18%)"
      />
      <path
        d="M301 126Q433 149 576 126"
        stroke="rgb(201 240 255)"
        opacity=".73"
        stroke-width="1.8"
        fill="none"
      />
      <g
        v-for="n in [25, 50, 75, 100]"
        :key="n"
        :transform="`translate(0 ${y(n)})`"
      >
        <path d="M544 0H580" stroke="white" stroke-width="2" opacity=".77" />
        <text x="615" y="6" text-anchor="start" font-size="18">{{ n }}</text>
      </g>
      <text x="682" y="129" class="label">液面</text>
      <g v-if="s.lit" :transform="`translate(0 ${beam})`">
        <ellipse
          v-for="x in [291, 587]"
          :key="x"
          :cx="x"
          rx="10"
          ry="17"
          :fill="paint('spot')"
        />
        <g v-if="v.path" class="clear-path">
          <rect
            x="294"
            y="-11"
            width="290"
            height="22"
            fill="rgb(39 243 107)"
            opacity=".43"
            :filter="paint('blur')"
          />
          <path d="M294 0H584" stroke="rgb(94 255 108)" stroke-width="8" />
          <path d="M294 0H584" stroke="rgb(225 255 188)" stroke-width="3" />
          <circle
            v-for="i in 38"
            :key="i"
            :cx="301 + i * 7.3"
            :cy="((i * 29) % 19) - 9"
            r="1.35"
            fill="rgb(140 255 174)"
            opacity=".78"
          />
        </g>
        <g v-if="v.diffuse" class="haze-path">
          <path
            d="M294 -9L580 -25V25L294 9Z"
            :fill="paint('scatter')"
            :filter="paint('blur')"
          />
          <rect
            x="294"
            y="-4"
            width="230"
            height="8"
            :fill="paint('scatter')"
          />
        </g>
        <path
          v-if="v.edge"
          d="M294 0Q439 29 584 0"
          stroke="rgb(155 255 154)"
          stroke-width="5"
          fill="none"
        />
      </g>
      <path
        d="M306 80V316M570 81V317"
        stroke="white"
        opacity=".16"
        stroke-linecap="round"
        stroke-width="5"
      />
      <g
        class="lamp"
        :transform="`translate(0 ${beam})`"
        :role="readonly ? undefined : 'slider'"
        :tabindex="readonly ? undefined : 0"
        :aria-label="readonly ? undefined : '拖动光源'"
        aria-orientation="vertical"
        aria-valuemin="20"
        aria-valuemax="100"
        :aria-valuenow="s.level"
        @pointerdown.prevent="move"
        @pointermove="move"
        @pointerup="move"
        @lostpointercapture="drag = undefined"
        @keydown="key"
      >
        <rect
          x="33"
          y="-29"
          width="206"
          height="58"
          rx="10"
          :fill="paint('lamp')"
          stroke="rgb(155 185 197)"
          class="handle"
        />
        <rect
          x="226"
          y="-20"
          width="26"
          height="40"
          rx="4"
          :fill="paint('lamp')"
        />
        <rect
          x="251"
          y="-10"
          width="12"
          height="20"
          rx="4"
          :fill="paint('steel')"
        />
        <rect
          x="46"
          y="-20"
          width="116"
          height="40"
          rx="8"
          fill="var(--night)"
        />
        <path
          d="M65 -13V13M59 -7L65 -13L71 -7M59 7L65 13L71 7"
          fill="none"
          stroke="var(--ice)"
          stroke-width="2"
        />
        <text x="118" y="7">光源 {{ s.level }}</text>
        <path
          v-for="n in 6"
          :key="n"
          :d="`M${171 + n * 6} -21v42`"
          stroke="rgb(6 21 36)"
          stroke-width="3"
          opacity=".72"
        />
        <circle v-if="s.lit" cx="263" r="15" :fill="paint('spot')" />
      </g>
      <g
        :role="readonly ? undefined : 'button'"
        :tabindex="readonly ? undefined : 0"
        :aria-label="readonly ? undefined : '光源开关'"
        :aria-pressed="s.lit"
        @click="switchMode('light')"
        @keydown.enter.prevent.stop="switchMode('light')"
        @keydown.space.prevent.stop="switchMode('light')"
      >
        <rect
          x="32"
          y="306"
          width="165"
          height="41"
          rx="11"
          fill="var(--night)"
          class="handle"
          stroke="var(--ice)"
        />
        <circle
          cx="57"
          cy="326"
          r="7"
          :fill="s.lit ? 'rgb(129 249 156)' : 'rgb(129 151 160)'"
        />
        <text x="127" y="334">{{ s.lit ? '光源已开' : '光源已关' }}</text>
      </g>
      <text x="429" y="391" class="label">杯侧观察</text>
    </template>
    <g
      :role="readonly ? undefined : 'button'"
      :tabindex="readonly ? undefined : 0"
      :aria-label="readonly ? undefined : '切换观察位置'"
      :aria-pressed="s.screen"
      @click="switchMode('screen')"
      @keydown.enter.prevent.stop="switchMode('screen')"
      @keydown.space.prevent.stop="switchMode('screen')"
    >
      <rect
        :x="s.screen ? 217 : 735"
        y="15"
        :width="s.screen ? 426 : 69"
        height="341"
        rx="10"
        :fill="paint('steel')"
        class="handle"
      />
      <rect
        :x="s.screen ? 226 : 741"
        y="24"
        :width="s.screen ? 408 : 57"
        height="322"
        rx="6"
        fill="rgb(204 220 227)"
      />
      <g v-if="s.screen">
        <path
          d="M430 24V345M226 185H634"
          stroke="rgb(128 149 157)"
          stroke-dasharray="6 6"
        />
        <text x="110" y="159">接收光屏</text>
        <text x="110" y="197" class="label">只看透射光斑</text>
        <text x="749" y="159">点击光屏</text>
        <text x="749" y="197" class="label">切回侧面</text>
      </g>
      <ellipse
        v-if="s.lit"
        class="scatter-spot"
        :cx="s.screen ? 430 : 769"
        :cy="beam"
        :rx="s.screen ? 62 : 23"
        :ry="s.screen ? 62 : 33"
        :fill="paint('spot')"
        :opacity="v.spot"
      />
      <text :x="s.screen ? 430 : 769" y="391" class="label">
        {{ s.screen ? '光屏画面' : '光屏' }}
      </text>
    </g>
  </svg>
</template>
<style scoped>
.scatter-rig {
  --ice: rgb(191 227 244);
  --night: rgb(14 41 62);

  display: block;
  width: 100%;
  height: auto;
  font-size: 21px;
  font-weight: 600;
  user-select: none;
  text-anchor: middle;
  fill: white;
}

.label {
  font-size: 20px;
  fill: var(--ice);
}

g[role] {
  cursor: pointer;
}

.lamp[role] {
  touch-action: none;
  cursor: ns-resize;
}

g[role]:focus {
  outline: none;
}

g[role]:is(:hover, :focus-visible) .handle {
  stroke: var(--gold);
  stroke-width: 3;
}
</style>
