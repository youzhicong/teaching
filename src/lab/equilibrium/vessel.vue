<script setup lang="ts">
import type { Setup } from './model';

import { computed, onActivated, onDeactivated, ref, useId, watch } from 'vue';

import { usePreferredReducedMotion, useRafFn } from '@vueuse/core';

import { direction, sample } from './model';
import { momentName } from './record';

const props = defineProps<{
  masked: boolean;
  paused: boolean;
  setup: Setup;
  time: null | number;
}>();
const id = useId();
const paint = (name: string) => `url(#${id}-${name})`;
const moment = computed(() => (props.masked ? 0 : props.time));
const state = computed(() => sample(props.setup, moment.value));
const level = (volume: number) => 210 - 77 * volume;
const surface = computed(() => level(state.value.volume));
const status = computed(() => {
  if (props.masked) {
    return '待揭晓';
  }
  if (
    moment.value === null ||
    moment.value === -1 ||
    direction(props.setup) === 'stay'
  ) {
    return '动态平衡';
  }
  const { q, forward, reverse } = state.value;
  if (
    q.toFixed(3) === props.setup.k.toFixed(3) ||
    forward.toFixed(3) === reverse.toFixed(3)
  ) {
    return '接近平衡';
  }
  return forward > reverse ? '净反应正向' : '净反应逆向';
});
const clock = ref(0);
const swaps = ref(0);
const active = ref(true);
const reduced = usePreferredReducedMotion();
const { resume, pause } = useRafFn(
  ({ delta }) => {
    const dt = Math.min(70, delta) / 1000;
    clock.value += dt;
    const { forward, reverse, volume } = state.value;
    swaps.value += dt * Math.min(forward, reverse) * volume * 8;
  },
  { immediate: false, fpsLimit: 24 },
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
    !props.paused &&
    !props.masked &&
    reduced.value !== 'reduce',
  (running) => {
    if (running) {
      resume();
    } else {
      pause();
    }
  },
  { immediate: true, flush: 'sync' },
);

// 粒子数按物质的量取整，加水只扩大分布范围。成对交换颜色表示双向转化，
// 净变化由当前浓度决定。达到平衡后两种粒子数保持不变，交换仍继续。
const offsets = [1, 6, 3, 8, 0, 5];
const particles = computed(() => {
  const { a, b, volume } = state.value;
  const total = Math.round((a + b) * volume * 12);
  const countA = Math.round(a * volume * 12);
  const t = clock.value;
  const index = Math.floor(swaps.value);
  const pulse = Math.max(0, 1 - 2 * (swaps.value - index));
  return Array.from({ length: total }, (_, i) => {
    const row = i % offsets.length;
    const column =
      ((offsets[row] ?? 0) + 3 * Math.floor(i / offsets.length)) % 10;
    const rank = (i * 59 + index) % total;
    const ripple =
      !props.masked && index > 0 && (rank === 0 || rank === countA);
    return {
      x: 94 + 20 * column + 4 * Math.sin(1.7 * t + i * 17),
      y:
        surface.value +
        16 +
        (row * (188 - surface.value)) / 5 +
        2 * state.value.volume * Math.cos(t * 1.3 + i * 5.2),
      kind: rank < countA ? 'A' : 'B',
      pulse: ripple ? pulse : 0,
    };
  });
});
const bands = computed(() => [
  {
    title: '正反应',
    path: 'A → B',
    rate: state.value.forward,
    color: 'var(--ice)',
    y: 136,
  },
  {
    title: '逆反应',
    path: 'B → A',
    rate: state.value.reverse,
    color: 'var(--honey)',
    y: 178,
  },
]);
</script>

<template>
  <svg
    class="eq-vessel"
    viewBox="0 0 800 255"
    role="img"
    :aria-label="`${momentName(moment)}的粒子、浓度与反应速率，${status}`"
  >
    <defs>
      <radialGradient :id="`${id}-studio`" cx=".22" cy=".38" r=".73">
        <stop stop-color="rgb(34 83 94)" />
        <stop offset="1" stop-color="rgb(11 35 46)" />
      </radialGradient>
      <linearGradient :id="`${id}-glass`">
        <stop stop-color="white" stop-opacity=".48" />
        <stop offset=".03" stop-color="white" stop-opacity=".1" />
        <stop offset=".08" stop-color="white" stop-opacity=".22" />
        <stop offset=".16" stop-color="white" stop-opacity=".04" />
        <stop offset=".77" stop-color="white" stop-opacity=".02" />
        <stop offset=".93" stop-color="white" stop-opacity=".14" />
        <stop offset="1" stop-color="white" stop-opacity=".39" />
      </linearGradient>
      <linearGradient :id="`${id}-liquid`" x2="0" y2="1">
        <stop stop-color="rgb(70 183 196)" stop-opacity=".45" />
        <stop offset=".72" stop-color="rgb(12 105 143)" stop-opacity=".45" />
        <stop offset="1" stop-color="rgb(59 162 184)" stop-opacity=".55" />
      </linearGradient>
      <radialGradient :id="`${id}-A`" cx=".33" cy=".24" r=".78">
        <stop stop-color="white" />
        <stop offset=".38" stop-color="var(--ice)" />
        <stop offset=".79" stop-color="rgb(0 187 224)" />
        <stop offset="1" stop-color="rgb(10 124 164)" />
      </radialGradient>
      <radialGradient :id="`${id}-B`" cx=".33" cy=".24" r=".78">
        <stop stop-color="white" />
        <stop offset=".38" stop-color="var(--honey)" />
        <stop offset=".79" stop-color="rgb(255 153 13)" />
        <stop offset="1" stop-color="rgb(191 88 6)" />
      </radialGradient>
    </defs>
    <rect width="800" height="255" rx="16" :fill="paint('studio')" />
    <path d="M0 200H316V255H16Q0 255 0 239Z" fill="white" opacity=".07" />
    <ellipse cx="185" cy="219" rx="126" ry="16" fill="black" opacity=".32" />
    <path
      d="M73 26V207Q73 228 185 228T297 207V26"
      :fill="paint('glass')"
      stroke="var(--rim)"
      stroke-width="2"
    />
    <ellipse
      cx="185"
      cy="26"
      rx="115"
      ry="12"
      fill="none"
      stroke="var(--rim)"
      stroke-width="2"
    />
    <ellipse
      cx="185"
      cy="24"
      rx="111"
      ry="9"
      fill="none"
      stroke="white"
      stroke-opacity=".36"
    />
    <path
      :d="`M77 ${surface}a108 9 0 0 0 216 0V205Q293 222 185 222T77 205Z`"
      :fill="paint('liquid')"
    />
    <ellipse
      cx="185"
      :cy="surface"
      rx="108"
      ry="9"
      fill="var(--ice)"
      fill-opacity=".28"
      stroke="var(--rim)"
      stroke-width="1.4"
    />
    <path
      d="M83 41V198M287 54V161"
      stroke="white"
      stroke-width="5"
      stroke-linecap="round"
      opacity=".22"
    />
    <g v-for="n in 20" :key="n" :transform="`translate(0 ${level(n / 10)})`">
      <path
        :d="n % 5 ? 'M66 0H74' : 'M54 0H80'"
        stroke="var(--rim)"
        :stroke-width="n % 5 ? 1 : 2"
      />
      <text v-if="!(n % 5)" x="48" y="6" text-anchor="end" font-size="17">
        {{ (n / 10).toFixed(1) }}
      </text>
    </g>
    <text x="32" y="33" text-anchor="middle">L</text>
    <g
      v-for="(p, i) in particles"
      :key="i"
      :transform="`translate(${p.x} ${p.y})`"
      :data-kind="p.kind"
    >
      <circle
        v-if="p.pulse"
        :r="11 - 5 * p.pulse"
        :opacity="p.pulse"
        stroke="white"
        fill="none"
      />
      <circle
        r="5.3"
        :fill="paint(p.kind)"
        :stroke="p.kind === 'A' ? 'var(--ice)' : 'var(--honey)'"
        stroke-width=".8"
      />
    </g>
    <text x="184" y="247" text-anchor="middle" font-size="17">
      微粒示意 · {{ state.volume.toFixed(1) }} L
    </text>

    <rect
      x="316"
      y="10"
      width="474"
      height="235"
      rx="11"
      fill="rgb(6 23 33)"
      fill-opacity=".64"
    />
    <text x="333" y="41" font-weight="700" font-size="22">
      {{ momentName(moment) }}
    </text>
    <text x="517" y="41" text-anchor="middle" fill="var(--rim)">
      K = {{ setup.k }}
    </text>
    <text x="771" y="41" text-anchor="end" fill="var(--honey)">
      {{ moment !== -1 && setup.catalyst ? '催化剂已加入' : '未加催化剂' }}
    </text>
    <path
      d="M333 54H771M333 99H771M333 203H771"
      stroke="white"
      stroke-opacity=".18"
    />
    <circle cx="342" cy="77" r="8" :fill="paint('A')" />
    <text x="358" y="84" fill="var(--ice)">A</text>
    <text x="390" y="84" font-weight="700">{{ state.a.toFixed(3) }} mol/L</text>
    <circle cx="564" cy="77" r="8" :fill="paint('B')" />
    <text x="580" y="84" fill="var(--honey)">B</text>
    <text x="612" y="84" font-weight="700">{{ state.b.toFixed(3) }} mol/L</text>
    <g v-if="!masked" class="eq-rates">
      <g
        v-for="band in bands"
        :key="band.title"
        :transform="`translate(0 ${band.y})`"
      >
        <text x="333" y="5" :fill="band.color">{{ band.title }}</text>
        <text x="405" y="5" :fill="band.color">{{ band.path }}</text>
        <rect
          x="469"
          y="-12"
          width="222"
          height="18"
          rx="5"
          fill="rgb(46 72 78)"
        />
        <rect
          x="469"
          y="-12"
          :width="Math.min(222, band.rate * 74)"
          height="18"
          rx="4"
          :fill="band.color"
        />
        <path
          d="M543 -12V6M617 -12V6"
          stroke="var(--rim)"
          stroke-opacity=".4"
        />
        <text x="772" y="5" text-anchor="end" font-weight="700">
          {{ band.rate.toFixed(3) }}
        </text>
      </g>
      <text x="333" y="232">Q = {{ state.q.toFixed(3) }}</text>
      <text
        x="547"
        y="232"
        text-anchor="middle"
        fill="var(--rim)"
        font-size="16"
      >
        速率为相对值
      </text>
      <text
        x="772"
        y="232"
        text-anchor="end"
        font-weight="700"
        fill="var(--honey)"
      >
        {{ status }}
      </text>
    </g>
    <g v-else text-anchor="middle">
      <text x="553" y="146" font-weight="700" font-size="21">
        先算反应商，再判断移动方向
      </text>
      <text x="553" y="182" fill="var(--rim)">Q = c(B) / c(A)</text>
      <text x="553" y="232" fill="var(--honey)">正逆速率与反应结果待揭晓</text>
    </g>
  </svg>
</template>
<style scoped>
.eq-vessel {
  --rim: rgb(194 231 237);
  --ice: rgb(117 238 255);
  --honey: rgb(255 201 95);

  display: block;
  width: 100%;
  height: auto;
  font-size: 19px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  fill: var(--ivory, white);
}
</style>
