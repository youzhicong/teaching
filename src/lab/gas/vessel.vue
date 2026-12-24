<script setup lang="ts">
import type { Setup } from './model';

import { computed, onActivated, onDeactivated, ref, useId, watch } from 'vue';

import { usePreferredReducedMotion, useRafFn } from '@vueuse/core';

import { sample } from './model';
import { instant } from './record';

const props = defineProps<{
  masked: boolean;
  paused: boolean;
  readonly?: boolean;
  setup: Setup;
  time: null | number;
}>();
const emit = defineEmits<{ lock: []; volume: [value: number] }>();
const id = useId();
const paint = (name: string) => `url(#${id}-${name})`;
const state = computed(() => sample(props.setup, props.time));
const chemistry = computed(() => props.setup.scene === 'idealvolume');
const moving = computed(() => props.setup.scene === 'boyle' && !props.readonly);
const locking = computed(
  () => props.setup.scene === 'charles' && !props.readonly,
);
const showPressure = computed(() => !props.masked || chemistry.value);
const top = computed(() => (props.setup.scene === 'boyle' ? 500 : 250));
const piston = computed(() => 42 + 4 * state.value.v);
const scale = Array.from({ length: 21 }, (_, i) => i * 5);
const dial = Array.from({ length: 26 }, (_, i) => {
  const deg = (i / 25) * 144 - 72;
  const angle = (deg * Math.PI) / 180;
  return { deg, x: 91 * Math.sin(angle), y: -91 * Math.cos(angle) };
});
const pressure = computed(() => {
  const digits = chemistry.value && props.setup.pressure === 101.325 ? 3 : 2;
  return state.value.p.toFixed(digits) + ' kPa';
});
const volume = computed(() =>
  chemistry.value
    ? state.value.v.toFixed(3) + ' L'
    : state.value.v.toFixed(2) + ' mL',
);
const caption = computed(() => {
  const s = props.setup;
  if (chemistry.value) {
    return '恒压 · ' + s.amount + ' mol';
  }
  if (s.scene === 'charles') {
    return s.locked ? '定容 · 已锁定' : '恒压 · 已松开';
  }
  return s.fast ? '快速调节' : '缓慢调节';
});
const pistonLabel = computed(() => {
  if (props.setup.volume === 50) {
    return '保持原体积';
  }
  return props.setup.volume < 50 ? '气体压缩' : '气体膨胀';
});

// 反射边界内按真实位移累计粒子相位。活塞改变空间大小时，热运动速率只随根号 T 变化。
const particles = computed(() => {
  // 两节物理课的初温和初体积固定，装入的气体量正比于初压。
  const count = chemistry.value
    ? props.setup.amount * 24
    : Math.round((props.setup.pressure / 100) * 24);
  return Array.from({ length: count }, (_, i) => {
    const angle = 2.39996 * i + 0.57;
    const speed = 0.73 + ((i * 17) % 23) / 40;
    return {
      x0: (i * 0.75487766 + 0.22) % 1,
      y0: (i * 0.56984029 + 0.61) % 1,
      dx: Math.sin(angle) * speed,
      dy: Math.cos(angle) * speed,
    };
  });
});
function bounce(x: number) {
  return Math.abs(x - 2 * Math.floor((x + 1) / 2));
}
const phaseX = ref(0);
const phaseY = ref(0);
const travel = computed(() => piston.value - 56);
const cloud = computed(() =>
  particles.value.map((p) => ({
    x: 49 + travel.value * bounce(p.x0 + p.dx * phaseX.value),
    y: 97 + 83 * bounce(p.y0 + p.dy * phaseY.value),
  })),
);
const active = ref(true);
const reduced = usePreferredReducedMotion();
const { pause, resume } = useRafFn(
  ({ delta }) => {
    const d = Math.min(64, delta) * 0.078 * Math.sqrt(state.value.temp / 300);
    phaseX.value += d / travel.value;
    phaseY.value += d / 83;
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
  () => active.value && !props.paused && reduced.value !== 'reduce',
  (run) => {
    if (run) {
      resume();
    } else {
      pause();
    }
  },
  { immediate: true, flush: 'sync' },
);

const canvas = ref<SVGSVGElement>();
const drag = ref<{ id: number; offset: number }>();
function adjust(value: number) {
  const next = Math.round(Math.min(100, Math.max(20, value)));
  if (moving.value && next !== props.setup.volume) {
    emit('volume', next);
  }
}
function move(event: PointerEvent) {
  const matrix = canvas.value?.getScreenCTM();
  const handle = event.currentTarget as SVGGElement;
  if (!moving.value || !matrix || !event.isPrimary) {
    return;
  }
  const { x } = new DOMPoint(event.clientX, event.clientY).matrixTransform(
    matrix.inverse(),
  );
  if (event.type === 'pointerdown') {
    if (event.button !== 0) {
      return;
    }
    handle.focus({ preventScroll: true });
    handle.setPointerCapture(event.pointerId);
    drag.value = { id: event.pointerId, offset: x - piston.value };
  }
  if (
    drag.value?.id === event.pointerId &&
    handle.hasPointerCapture(event.pointerId)
  ) {
    adjust((x - 42 - drag.value.offset) / 4);
  }
}
function key(event: KeyboardEvent) {
  if (!moving.value || event.ctrlKey || event.altKey || event.metaKey) {
    return;
  }
  const step = event.shiftKey ? 5 : 1;
  const v = props.setup.volume;
  const targets: Record<string, number> = {
    Home: 20,
    End: 100,
    ArrowLeft: v - step,
    ArrowRight: v + step,
    ArrowDown: v - step,
    ArrowUp: v + step,
  };
  const n = targets[event.key];
  if (n !== undefined && Number.isFinite(n)) {
    event.preventDefault();
    event.stopPropagation();
    adjust(n);
  }
}
function lock() {
  if (locking.value) {
    emit('lock');
  }
}
</script>
<template>
  <svg
    ref="canvas"
    class="gas-vessel"
    viewBox="0 0 800 260"
    role="group"
    aria-label="气体活塞与压强温度仪表"
  >
    <defs>
      <radialGradient :id="`${id}-bg`" cx=".25" cy=".35" r=".81">
        <stop stop-color="rgb(39 82 95)" />
        <stop offset="1" stop-color="rgb(9 31 43)" />
      </radialGradient>
      <linearGradient :id="`${id}-glass`" x2="0" y2="1">
        <stop stop-color="white" stop-opacity=".36" />
        <stop offset=".15" stop-color="white" stop-opacity=".08" />
        <stop offset=".28" stop-color="white" stop-opacity=".22" />
        <stop offset=".39" stop-color="white" stop-opacity=".04" />
        <stop offset=".74" stop-color="white" stop-opacity="0" />
        <stop offset="1" stop-color="white" stop-opacity=".25" />
      </linearGradient>
      <linearGradient :id="`${id}-steel`" x2="0" y2="1">
        <stop stop-color="rgb(136 167 179)" />
        <stop offset=".32" stop-color="white" />
        <stop offset=".81" stop-color="rgb(103 137 154)" />
        <stop offset="1" stop-color="rgb(180 207 221)" />
      </linearGradient>
      <radialGradient :id="`${id}-particle`" cx=".32" cy=".26" r=".76">
        <stop stop-color="white" />
        <stop offset=".38" stop-color="var(--aqua)" />
        <stop offset="1" stop-color="rgb(25 151 196)" />
      </radialGradient>
      <linearGradient :id="`${id}-heat`">
        <stop stop-color="rgb(93 185 249)" />
        <stop offset=".35" stop-color="var(--aqua)" />
        <stop offset=".7" stop-color="var(--amber)" />
        <stop offset="1" stop-color="rgb(255 112 87)" />
      </linearGradient>
    </defs>
    <rect width="800" height="260" rx="14" :fill="paint('bg')" />
    <text x="21" y="33" text-anchor="start">{{ caption }}</text>
    <text
      x="475"
      y="34"
      text-anchor="end"
      font-size="24"
      font-weight="700"
      fill="var(--aqua)"
      class="gas-volume"
    >
      V = {{ volume }}
    </text>
    <g v-for="v in scale" :key="v" :transform="`translate(${42 + 4 * v} 0)`">
      <path
        :d="v % 10 ? 'M0 78V84' : 'M0 70V84'"
        stroke="var(--line-light)"
        stroke-width="1.6"
      />
      <text v-if="v % 20 === 0" y="65" font-size="17">{{ v }}</text>
    </g>
    <text x="477" y="65" font-size="16" fill="var(--line-light)">
      {{ chemistry ? 'L' : 'mL' }}
    </text>
    <rect x="35" y="86" width="432" height="105" rx="6" fill="rgb(6 30 42)" />
    <rect
      x="42"
      y="87"
      :width="piston - 42"
      height="103"
      fill="rgb(31 136 159)"
      fill-opacity=".42"
    />
    <rect x="23" y="80" width="19" height="117" rx="5" :fill="paint('steel')" />
    <rect
      x="459"
      y="80"
      width="12"
      height="117"
      rx="4"
      :fill="paint('steel')"
    />
    <rect
      :x="piston"
      y="131"
      :width="485 - piston"
      height="16"
      rx="4"
      :fill="paint('steel')"
    />
    <rect
      x="478"
      y="114"
      width="11"
      height="50"
      rx="4"
      :fill="paint('steel')"
    />
    <g :fill="paint('particle')" class="gas-particles">
      <circle
        v-for="(point, i) in cloud"
        :key="i"
        :cx="point.x"
        :cy="point.y"
        r="4.8"
      />
    </g>
    <rect
      x="41"
      y="86"
      width="423"
      height="105"
      :fill="paint('glass')"
      stroke="var(--line-light)"
      stroke-width="2.5"
    />
    <g
      class="gas-piston"
      :role="moving ? 'slider' : undefined"
      :tabindex="moving ? 0 : undefined"
      :aria-label="moving ? '拖动活塞' : undefined"
      :aria-valuemin="moving ? 20 : undefined"
      :aria-valuemax="moving ? 100 : undefined"
      :aria-valuenow="moving ? setup.volume : undefined"
      :aria-valuetext="moving ? volume : undefined"
      :transform="`translate(${piston} 0)`"
      @pointerdown.prevent="move"
      @pointermove="move"
      @pointerup="move"
      @lostpointercapture="drag = undefined"
      @keydown="key"
    >
      <rect
        x="0"
        y="88"
        width="19"
        height="101"
        rx="3"
        :fill="paint('steel')"
        stroke="var(--dark)"
      />
      <path d="M0 88V189" stroke="var(--amber)" stroke-width="4" />
      <path d="M14 89V188" stroke="var(--dark)" stroke-width="3" />
      <path d="M-7 69H7L0 82Z" fill="var(--amber)" />
      <g v-if="moving">
        <rect
          x="-9"
          y="120"
          width="36"
          height="36"
          rx="8"
          fill="var(--amber)"
          class="grip"
        />
        <path
          d="M-2 138H20M4 132L-2 138L4 144M14 132L20 138L14 144"
          fill="none"
          stroke="var(--dark)"
          stroke-width="2.7"
          stroke-linejoin="round"
        />
        <rect x="-16" y="73" width="51" height="121" fill="transparent" />
      </g>
    </g>
    <text x="21" y="232" text-anchor="start" fill="var(--line-light)">
      {{ instant(time) }}
    </text>
    <text
      v-if="chemistry"
      x="475"
      y="232"
      text-anchor="end"
      font-size="21"
      fill="var(--amber)"
    >
      <tspan v-if="masked">摩尔体积待揭晓</tspan>
      <tspan v-else class="gas-molar">
        摩尔体积 {{ state.vm.toFixed(3) }} L/mol
      </tspan>
    </text>
    <g
      v-else-if="setup.scene === 'charles'"
      class="gas-lock"
      :role="locking ? 'button' : undefined"
      :tabindex="locking ? 0 : undefined"
      :aria-label="locking ? '锁定活塞' : undefined"
      :aria-pressed="locking ? setup.locked : undefined"
      @click="lock"
      @keydown.enter.prevent.stop="lock"
      @keydown.space.prevent.stop="lock"
    >
      <rect
        x="275"
        y="206"
        width="201"
        height="39"
        rx="8"
        class="grip"
        :fill="setup.locked ? 'var(--amber)' : 'var(--aqua)'"
      />
      <g stroke="var(--dark)" stroke-width="3" fill="none">
        <path
          :d="
            setup.locked
              ? 'M296 224V221a6 6 0 0 1 12 0V224'
              : 'M296 224V220a6 6 0 0 1 12 0'
          "
        />
        <rect x="293" y="224" width="18" height="12" rx="2" />
      </g>
      <text x="394" y="232" fill="var(--dark)">
        {{ setup.locked ? '活塞已锁定' : '活塞已松开' }}
      </text>
    </g>
    <text v-else x="475" y="232" text-anchor="end" fill="var(--amber)">
      {{ moving ? '左右拖动活塞 · 方向键微调' : pistonLabel }}
    </text>
    <rect
      x="504"
      y="10"
      width="285"
      height="240"
      rx="11"
      fill="var(--dark)"
      stroke="var(--line-light)"
      stroke-opacity=".4"
    />
    <text x="520" y="37" text-anchor="start" fill="var(--line-light)">
      {{ chemistry ? '外压' : '压强' }}
    </text>
    <text x="774" y="38" text-anchor="end" fill="var(--amber)" font-size="23">
      <tspan v-if="showPressure" class="gas-pressure">{{ pressure }}</tspan>
      <tspan v-else>待揭晓</tspan>
    </text>
    <rect
      x="515"
      y="47"
      width="263"
      height="117"
      rx="9"
      fill="rgb(255 252 231)"
    />
    <g transform="translate(646 152)" fill="var(--dark)">
      <path
        d="M-69.427 -22.558A73 73 0 0 1 69.427 -22.558"
        stroke="var(--dark)"
        fill="none"
        stroke-width="2"
      />
      <g v-for="(tick, i) in dial" :key="i">
        <path
          :transform="`rotate(${tick.deg})`"
          :d="i % 5 ? 'M0 -73V-66' : 'M0 -73V-60'"
          stroke="var(--dark)"
          :stroke-width="i % 5 ? 1.3 : 2.4"
        />
        <text v-if="i % 5 === 0" :x="tick.x" :y="tick.y + 6" font-size="16">
          {{ (top * i) / 25 }}
        </text>
      </g>
      <path
        v-if="showPressure"
        class="gas-needle"
        :transform="`rotate(${(state.p / top - 0.5) * 144})`"
        d="M-2.5 0L0 -70L2.5 0Z"
        fill="rgb(196 48 24)"
      />
      <circle r="7" />
    </g>
    <text x="520" y="192" text-anchor="start" fill="var(--line-light)">
      气体温度
    </text>
    <text
      x="774"
      y="193"
      text-anchor="end"
      fill="var(--aqua)"
      class="gas-temperature"
      font-size="23"
    >
      {{ state.temp.toFixed(2) }} K
    </text>
    <rect
      x="537"
      y="204"
      width="219"
      height="11"
      rx="5"
      :fill="paint('heat')"
    />
    <g
      v-for="n in [200, 300, 400, 500]"
      :key="n"
      :transform="`translate(${537 + (n - 200) * 0.73} 0)`"
    >
      <path d="M0 216V220" stroke="white" />
      <text y="238" font-size="16">{{ n }}</text>
    </g>
    <rect
      :x="533 + (state.temp - 200) * 0.73"
      y="200"
      width="8"
      height="19"
      rx="3"
      fill="var(--dark)"
      stroke="white"
      stroke-width="2"
    />
  </svg>
</template>
<style scoped>
.gas-vessel {
  --dark: rgb(8 29 40);
  --line-light: rgb(186 224 233);
  --amber: rgb(255 207 103);
  --aqua: rgb(112 237 239);

  display: block;
  width: 100%;
  height: auto;
  font-size: 19px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  user-select: none;
  text-anchor: middle;
  fill: white;
}

.gas-piston[role='slider'] {
  touch-action: none;
  cursor: ew-resize;
}

.gas-lock[role='button'] {
  cursor: pointer;
}

.gas-piston[role]:hover .grip,
.gas-lock[role]:hover .grip,
.grip:focus-visible,
g:focus-visible .grip {
  stroke: white;
  stroke-width: 3;
}
</style>
