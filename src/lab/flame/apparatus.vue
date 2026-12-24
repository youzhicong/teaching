<script setup lang="ts">
import { computed, onActivated, onDeactivated, ref, useId, watch } from 'vue';

import { usePreferredReducedMotion, useRafFn } from '@vueuse/core';

const props = defineProps<{
  direct: 'blue' | 'green' | 'violet' | 'yellow';
  filtered: 'dim' | 'other' | 'violet';
  glass: number;
  inserted: boolean;
  paused: boolean;
  readonly?: boolean;
}>();
const emit = defineEmits<{ glass: [number]; insert: [] }>();
const id = useId();
const paint = (name: string) => 'url(#' + id + '-' + name + ')';
const canvas = ref<SVGSVGElement>();
const left = computed(() => 40 + 2.4 * props.glass);
const active = ref(true);
const motion = usePreferredReducedMotion();
const time = ref(0);
const { pause, resume } = useRafFn(
  ({ delta }) => {
    time.value += Math.min(66, delta) / 1000;
  },
  { immediate: false, fpsLimit: 24 },
);
onDeactivated(() => {
  active.value = false;
});
onActivated(() => {
  active.value = true;
});
watch(
  () => active.value && !props.paused && motion.value !== 'reduce',
  (play) => {
    if (play) {
      resume();
    } else {
      pause();
    }
  },
  { immediate: true, flush: 'sync' },
);

// 同一束火焰在玻璃内外共用轮廓，只改变屏幕示意色及亮度。
const tones = {
  blue: { rim: 'rgb(39 91 250)', core: 'rgb(65 216 255)', power: 0.46 },
  yellow: { rim: 'rgb(255 124 7)', core: 'rgb(255 227 45)', power: 1 },
  violet: { rim: 'rgb(138 73 255)', core: 'rgb(227 150 255)', power: 0.95 },
  green: { rim: 'rgb(0 174 127)', core: 'rgb(35 255 181)', power: 1 },
  dim: { rim: 'rgb(23 65 180)', core: 'rgb(64 143 255)', power: 0.22 },
  other: { rim: 'rgb(20 90 158)', core: 'rgb(73 185 203)', power: 0.32 },
};
const views = computed(() => [
  { key: 'bare', ...tones[props.direct] },
  { key: 'pane', ...tones[props.filtered] },
]);
// 热羽流沿高度起伏，焰尖摆幅最大，灯口处保持不动。用路径记录当前帧，截图时也可保留。
const flames = computed(() => {
  const t = time.value;
  return [0, 1, 2].map((i) => {
    const wave = (rate: number) => Math.sin(rate * t + 2.5 * i);
    const tip = 400 + 14 * wave(4.5) + 7 * wave(9);
    const top = 38 + 18 * i + 9 * wave(5.6) + 5 * wave(13);
    const bend = 400 + 9 * wave(7.2) + 4 * wave(12);
    const width = 52 - i * 14 + 3 * wave(9.5);
    const sway = 9 * wave(10.8);
    return `M400 211 C${400 - width} 207 ${392 - width} 153 ${bend - width * 0.77} 118
    C${bend - 11} 87 ${tip + sway} ${top + 43} ${tip} ${top}
    C${tip + 4} ${top + 23} ${bend + width * 0.86} 90 ${bend + width * 0.78} 114
    S${403 + width * 1.57} 180 400 211Z`;
  });
});

let drag: undefined | { id: number; offset: number };
function adjust(position: number) {
  const next = Math.min(100, Math.max(0, Math.round(position)));
  if (!props.readonly && props.glass !== next) {
    emit('glass', next);
  }
}
function move(event: PointerEvent) {
  const handle = event.currentTarget as SVGGElement;
  if (
    props.readonly ||
    !event.isPrimary ||
    (event.type !== 'pointerdown' && !drag)
  ) {
    return;
  }
  const matrix = canvas.value?.getScreenCTM();
  if (!matrix) {
    return;
  }
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
    matrix.inverse(),
  );
  if (event.type === 'pointerdown') {
    if (event.button !== 0) {
      return;
    }
    handle.focus({ preventScroll: true });
    handle.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, offset: point.x - left.value };
  }
  if (
    drag?.id === event.pointerId &&
    handle.hasPointerCapture(event.pointerId)
  ) {
    adjust((point.x - drag.offset - 40) / 2.4);
  }
}
function key(event: KeyboardEvent) {
  if (props.readonly || event.ctrlKey || event.altKey || event.metaKey) {
    return;
  }
  const step = event.shiftKey ? 10 : 1;
  const positions: Record<string, number> = {
    Home: 0,
    End: 100,
    ArrowLeft: props.glass - step,
    ArrowRight: props.glass + step,
    ArrowUp: props.glass + step,
    ArrowDown: props.glass - step,
  };
  const value = positions[event.key];
  if (value !== undefined && Number.isFinite(value)) {
    event.preventDefault();
    event.stopPropagation();
    adjust(value);
  }
}
function insert() {
  if (!props.readonly) {
    emit('insert');
  }
}
</script>
<template>
  <svg
    class="flame-apparatus"
    ref="canvas"
    viewBox="0 0 800 390"
    role="group"
    aria-label="燃烧器、铂丝环和钴玻璃"
  >
    <defs>
      <radialGradient :id="`${id}-room`" cx=".5" cy=".82" r=".81">
        <stop stop-color="rgb(31 55 96)" />
        <stop offset=".54" stop-color="rgb(12 25 50)" />
        <stop offset="1" stop-color="rgb(5 10 24)" />
      </radialGradient>
      <linearGradient :id="`${id}-bench`" x2="0" y2="1">
        <stop stop-color="rgb(35 56 85)" />
        <stop offset="1" stop-color="rgb(11 20 37)" />
      </linearGradient>
      <linearGradient :id="`${id}-metal`">
        <stop stop-color="rgb(54 69 86)" />
        <stop offset=".09" stop-color="rgb(160 181 202)" />
        <stop offset=".29" stop-color="rgb(229 245 255)" />
        <stop offset=".54" stop-color="rgb(122 149 168)" />
        <stop offset=".8" stop-color="rgb(46 60 81)" />
        <stop offset="1" stop-color="rgb(166 183 199)" />
      </linearGradient>
      <linearGradient :id="`${id}-rod`" x2="0" y2="1">
        <stop stop-color="rgb(115 137 158)" />
        <stop offset=".21" stop-color="rgb(245 252 255)" />
        <stop offset=".42" stop-color="rgb(103 151 185)" />
        <stop offset=".82" stop-color="rgb(38 65 83)" />
        <stop offset="1" stop-color="rgb(171 215 236)" />
      </linearGradient>
      <linearGradient :id="`${id}-brass`">
        <stop stop-color="rgb(120 80 53)" />
        <stop offset=".24" stop-color="rgb(255 220 145)" />
        <stop offset=".48" stop-color="rgb(183 132 79)" />
        <stop offset=".84" stop-color="rgb(77 45 33)" />
        <stop offset="1" stop-color="rgb(198 147 92)" />
      </linearGradient>
      <linearGradient :id="`${id}-cobalt`" x2=".78" y2="1">
        <stop stop-color="rgb(75 127 254)" stop-opacity=".7" />
        <stop offset=".21" stop-color="rgb(24 60 195)" stop-opacity=".65" />
        <stop offset=".6" stop-color="rgb(11 24 114)" stop-opacity=".74" />
        <stop offset="1" stop-color="rgb(45 87 239)" stop-opacity=".57" />
      </linearGradient>
      <linearGradient :id="`${id}-base`" x2="0" y2="1">
        <stop stop-color="rgb(31 85 255)" stop-opacity="0" />
        <stop offset=".52" stop-color="rgb(16 89 255)" stop-opacity=".5" />
        <stop offset=".9" stop-color="rgb(65 210 255)" />
        <stop offset="1" stop-color="rgb(181 255 255)" />
      </linearGradient>
      <clipPath :id="`${id}-bare`">
        <rect :x="left + 240" y="18" width="280" height="230" />
      </clipPath>
      <clipPath :id="`${id}-pane`">
        <rect :x="left" y="18" width="240" height="230" rx="6" />
      </clipPath>
      <clipPath :id="`${id}-stage`">
        <rect width="800" height="390" rx="14" />
      </clipPath>
      <filter :id="`${id}-soft`" x="-30%" y="-20%" width="160%" height="140%">
        <feGaussianBlur stdDeviation="4" />
      </filter>
      <template v-for="v in views" :key="v.key">
        <radialGradient :id="`${id}-aura-${v.key}`">
          <stop :stop-color="v.core" stop-opacity=".77" />
          <stop offset=".56" :stop-color="v.rim" stop-opacity=".27" />
          <stop offset="1" :stop-color="v.rim" stop-opacity="0" />
        </radialGradient>
        <linearGradient :id="`${id}-light-${v.key}`" x2="0" y2="1">
          <stop :stop-color="v.rim" stop-opacity=".15" />
          <stop offset=".24" :stop-color="v.rim" stop-opacity=".65" />
          <stop offset=".66" :stop-color="v.core" />
          <stop offset=".81" :stop-color="v.core" stop-opacity=".7" />
          <stop offset="1" :stop-color="v.rim" stop-opacity="0" />
        </linearGradient>
      </template>
    </defs>
    <rect width="800" height="390" rx="14" :fill="paint('room')" />
    <path
      d="M0 306H800V376Q800 390 786 390H14Q0 390 0 376Z"
      :fill="paint('bench')"
    />
    <path
      d="M0 307H800M20 306L0 317M780 306L800 317M275 306L203 390M525 306L597 390"
      stroke="var(--ice)"
      stroke-opacity=".14"
      fill="none"
    />

    <!-- 燃烧器、进气孔与调节环 -->
    <ellipse
      cx="402"
      cy="354"
      rx="148"
      ry="17"
      fill="rgb(4 11 23)"
      opacity=".7"
      :filter="paint('soft')"
    />
    <path
      d="M450 335C642 354 688 314 800 332"
      stroke="rgb(5 10 19)"
      stroke-width="18"
      fill="none"
    />
    <path
      d="M450 330C642 349 688 309 800 327"
      stroke="rgb(68 83 99)"
      stroke-width="3"
      fill="none"
    />
    <rect x="421" y="322" width="71" height="24" rx="4" :fill="paint('rod')" />
    <path
      d="M311 345Q400 315 489 345V356C463 374 338 374 311 356Z"
      :fill="paint('metal')"
    />
    <ellipse
      cx="400"
      cy="345"
      rx="89"
      ry="14"
      fill="rgb(55 73 91)"
      stroke="var(--ice)"
    />
    <path d="M366 318H434L460 345Q400 363 340 345Z" :fill="paint('metal')" />
    <rect
      x="372"
      y="219"
      width="56"
      height="112"
      rx="5"
      :fill="paint('metal')"
    />
    <rect
      x="366"
      y="302"
      width="68"
      height="29"
      rx="6"
      :fill="paint('brass')"
    />
    <rect
      v-for="x in [373, 408]"
      :key="x"
      :x="x"
      y="309"
      width="18"
      height="15"
      rx="6"
      fill="rgb(17 22 34)"
      stroke="rgb(251 214 155)"
    />
    <rect
      x="365"
      y="218"
      width="70"
      height="13"
      rx="3"
      :fill="paint('metal')"
    />
    <ellipse
      cx="400"
      cy="218"
      rx="34"
      ry="5.5"
      fill="rgb(8 19 38)"
      stroke="var(--ice)"
      stroke-width="2"
    />

    <g
      class="flame-wire"
      :clip-path="paint('stage')"
      :role="readonly ? undefined : 'button'"
      :tabindex="readonly ? undefined : 0"
      :aria-label="readonly ? undefined : '铂丝入焰'"
      :aria-pressed="readonly ? undefined : inserted"
      @click="insert"
      @keydown.space.prevent.stop="insert"
      @keydown.enter.prevent.stop="insert"
    >
      <g
        :transform="
          inserted
            ? 'translate(400 146) rotate(-8)'
            : 'translate(567 123) rotate(-8)'
        "
      >
        <rect x="-22" y="-27" width="430" height="54" fill="transparent" />
        <path
          d="M160 0H10A13 11 0 1 1 10 -1L37 0"
          stroke="var(--ice)"
          fill="none"
          stroke-width="3.5"
          stroke-linecap="round"
        />
        <rect
          x="132"
          y="-13"
          width="303"
          height="26"
          rx="10"
          :fill="paint('rod')"
        />
        <rect
          x="133"
          y="-14"
          width="28"
          height="28"
          rx="5"
          :fill="paint('brass')"
        />
        <path
          d="M176 -8H426"
          stroke="white"
          stroke-opacity=".8"
          stroke-width="2"
        />
      </g>
      <template v-if="!readonly">
        <rect
          x="609"
          y="26"
          width="154"
          height="43"
          rx="12"
          fill="var(--night)"
          stroke="var(--ice)"
          class="grip"
        />
        <text x="686" y="55">{{ inserted ? '铂丝已入焰' : '铂丝已移出' }}</text>
        <path d="M686 69V84" stroke="var(--ice)" stroke-width="2" />
        <rect x="528" y="26" width="262" height="134" fill="transparent" />
      </template>
    </g>

    <rect
      :x="left"
      y="18"
      width="240"
      height="230"
      rx="6"
      :fill="paint('cobalt')"
    />
    <g
      v-for="v in views"
      :key="v.key"
      :clip-path="paint(v.key)"
      pointer-events="none"
    >
      <g :opacity="v.key === 'bare' ? 1 : 0.52">
        <path
          d="M400 72C381 117 329 221 400 222C471 221 420 117 400 72Z"
          :fill="paint('base')"
          :filter="paint('soft')"
        />
        <path
          d="M370 218Q367 194 400 127Q433 194 430 218Q400 226 370 218"
          :fill="paint('base')"
        />
        <path
          d="M380 218Q385 184 400 158Q415 184 420 218Q400 225 380 218"
          fill="rgb(18 70 218)"
          stroke="rgb(104 239 255)"
          stroke-width="2.5"
        />
      </g>
      <g :opacity="v.power">
        <ellipse
          cx="400"
          cy="134"
          rx="117"
          ry="116"
          :fill="paint(`aura-${v.key}`)"
        />
        <g :fill="paint(`light-${v.key}`)" :filter="paint('soft')">
          <path v-for="(path, index) in flames" :key="index" :d="path" />
        </g>
        <path :d="flames[1]" :fill="paint(`light-${v.key}`)" opacity=".8" />
        <path
          :d="flames[2]"
          fill="white"
          opacity=".38"
          :filter="paint('soft')"
        />
        <path
          v-if="inserted"
          d="M62 0H10A13 11 0 1 1 10 -1L37 0"
          transform="translate(400 146) rotate(-8)"
          stroke="var(--night)"
          stroke-opacity=".44"
          stroke-width="3.5"
          fill="none"
        />
      </g>
    </g>

    <g
      class="flame-glass"
      :transform="`translate(${left} 0)`"
      :role="readonly ? undefined : 'slider'"
      :tabindex="readonly ? undefined : 0"
      :aria-label="readonly ? undefined : '钴玻璃位置'"
      :aria-valuemin="readonly ? undefined : 0"
      :aria-valuemax="readonly ? undefined : 100"
      :aria-valuenow="readonly ? undefined : glass"
      :aria-valuetext="readonly ? undefined : `${glass}%`"
      @pointerdown.prevent="move"
      @pointermove="move"
      @pointerup="move"
      @lostpointercapture="drag = undefined"
      @keydown="key"
    >
      <rect
        y="18"
        width="240"
        height="230"
        rx="6"
        fill="transparent"
        stroke="rgb(124 174 255)"
        stroke-width="3"
      />
      <path
        d="M6 140V24H134ZM6 178V152L145 24H166Z"
        fill="white"
        opacity=".07"
      />
      <path
        d="M235 24H7V241"
        stroke="white"
        opacity=".58"
        stroke-width="2"
        fill="none"
      />
      <path
        d="M2 234H238V245Q238 251 232 251H8Q2 251 2 245Z"
        :fill="paint('metal')"
      />
      <template v-if="!readonly">
        <rect
          x="31"
          y="252"
          width="178"
          height="44"
          rx="11"
          class="grip"
          fill="var(--night)"
          stroke="var(--ice)"
          stroke-width="2"
        />
        <text x="120" y="282">钴玻璃</text>
        <path
          d="M72 274H46L54 266M46 274L54 282M168 274H194L186 266M194 274L186 282"
          stroke="var(--ice)"
          stroke-width="3"
          stroke-linejoin="round"
          fill="none"
        />
      </template>
    </g>
  </svg>
</template>
<style scoped>
.flame-apparatus {
  --ice: rgb(204 232 255);
  --night: rgb(14 34 74);

  display: block;
  width: 100%;
  height: auto;
  font-size: 22px;
  font-weight: 600;
  user-select: none;
  text-anchor: middle;
  fill: white;
}

.flame-glass[role] {
  touch-action: none;
  cursor: ew-resize;
}

.flame-wire[role] {
  cursor: pointer;
}

g[role]:focus {
  outline: none;
}

g[role]:hover .grip,
g[role]:focus-visible .grip {
  fill: rgb(32 75 146);
  stroke: white;
  stroke-width: 3;
}
</style>
