<script setup lang="ts">
import { computed, ref, useId } from 'vue';

import { speed } from '../acoustics/model';
import { topics } from '../course/catalog';
import { fixed } from '../flask/model';

const props = defineProps<{ a: number; b: number; fraction: number }>();
const lesson = topics.doppler;
if (!lesson) {
  throw new Error('缺少多普勒效应课例');
}
const read = lesson.read;
const scale = speed + lesson.x[3];
const uid = useId();
const compare = ref(false);

// 每格是当前频率下的静止波长。最远移动 4.24 格，接收器始终在车的右侧。
const grid = 45;
const start = 272;
const gap = 7;
const receiver = start + grid * gap;
const cycles = computed(() => 12 * props.fraction);
const travel = computed(() => (grid * props.a) / speed);
const car = computed(() => start + travel.value * cycles.value);

// 第 i 个周期起点的发声位置固定，之后波面相对介质以声速向外传播。
const fronts = computed(() =>
  Array.from({ length: Math.floor(cycles.value) + 1 }, (_, i) => {
    const center = start + travel.value * i;
    const radius = (cycles.value - i) * grid;
    return { center, radius, arrived: center + radius >= receiver - 1e-8 };
  }),
);
const count = computed(() => fronts.value.filter((f) => f.arrived).length);
const meter = computed(() => {
  if (!count.value) {
    return '等首个波峰';
  }
  if (count.value === 1) {
    return '等第二个波峰';
  }
  return fixed(read(props.a, props.b)) + ' Hz';
});
const direction = computed(() => {
  if (!props.a) {
    return '静止';
  }
  return props.a > 0 ? '靠近' : '远离';
});
const intervals = computed(() => [
  { label: '左侧间距', distance: speed + props.a },
  { label: '静止波长', distance: speed },
  { label: '右侧间距', distance: speed - props.a },
]);
</script>

<template>
  <div class="board">
    <div class="screen">
      <div class="meters">
        <span
          >声源频率<b>{{ b }} Hz</b></span
        >
        <span
          >接收频率<b>{{ meter }}</b></span
        >
      </div>
      <svg
        viewBox="0 0 680 268"
        role="img"
        :aria-label="`声源${direction}，右侧接收器已收到 ${count} 个波峰，${meter}`"
      >
        <defs>
          <linearGradient :id="`${uid}metal`" x2="0" y2="1">
            <stop stop-color="var(--ice)" />
            <stop offset=".36" stop-color="var(--steel)" />
            <stop offset=".77" stop-color="var(--well)" />
            <stop offset="1" stop-color="var(--steel)" />
          </linearGradient>
          <radialGradient :id="`${uid}cone`">
            <stop stop-color="var(--well)" />
            <stop offset=".7" stop-color="var(--steel)" />
            <stop offset="1" stop-color="var(--well)" />
          </radialGradient>
          <pattern
            :id="`${uid}grid`"
            :width="grid"
            :height="grid"
            :x="start"
            y="115"
            patternUnits="userSpaceOnUse"
          >
            <path
              :d="`M${grid} 0H0V${grid}`"
              stroke="var(--steel)"
              fill="none"
            />
          </pattern>
        </defs>
        <rect
          width="680"
          height="202"
          :fill="`url(#${uid}grid)`"
          opacity=".5"
        />
        <path
          d="M0 115H680"
          stroke="var(--ice)"
          opacity=".4"
          stroke-dasharray="6 6"
        />
        <g
          v-if="compare"
          fill="none"
          stroke="var(--ice)"
          stroke-width="2"
          stroke-dasharray="6 7"
          opacity=".7"
        >
          <circle
            v-for="(front, i) in fronts"
            :key="i"
            :cx="start"
            cy="115"
            :r="front.radius"
          />
          <path :d="`M${start} 70V202`" />
        </g>
        <g fill="none" stroke="var(--aqua)" stroke-width="2.5">
          <circle
            v-for="(front, i) in fronts"
            :key="i"
            :cx="front.center"
            cy="115"
            :r="front.radius"
            :opacity="front.arrived ? 0.52 : 0.95"
          />
        </g>
        <rect y="202" width="680" height="66" fill="var(--well)" />
        <rect y="202" width="680" height="14" :fill="`url(#${uid}metal)`" />
        <g :transform="`translate(${car} 115)`">
          <ellipse cy="89" rx="49" ry="5" fill="var(--well)" opacity=".6" />
          <g v-for="x in [-25, 25]" :key="x" :transform="`translate(${x} 75)`">
            <circle
              r="12"
              fill="var(--well)"
              stroke="var(--steel)"
              stroke-width="2"
            />
            <circle r="8" :fill="`url(#${uid}metal)`" />
            <path
              :transform="`rotate(${((car - start) * 180) / (12 * Math.PI)})`"
              d="M-7 0H7M0 -7V7"
              stroke="var(--well)"
              stroke-width="2"
            />
          </g>
          <rect x="-8" y="12" width="16" height="44" fill="var(--steel)" />
          <rect
            x="-44"
            y="48"
            width="88"
            height="21"
            rx="6"
            fill="var(--gold)"
          />
          <path
            d="M-36 63H36"
            stroke="var(--well)"
            stroke-width="3"
            opacity=".4"
          />
          <rect
            x="-26"
            y="-26"
            width="52"
            height="58"
            rx="9"
            :fill="`url(#${uid}metal)`"
          />
          <circle
            r="21"
            :fill="`url(#${uid}cone)`"
            stroke="var(--gold)"
            stroke-width="3"
          />
          <circle
            :r="8 + 2 * Math.cos(2 * Math.PI * cycles)"
            fill="var(--gold)"
          />
          <text y="-55" text-anchor="middle" fill="var(--gold)" class="tag">
            {{ direction }}
          </text>
          <path
            v-if="a"
            :transform="a < 0 ? 'scale(-1 1)' : undefined"
            d="M-24 -39H24L16 -46M24 -39L16 -32"
            fill="none"
            stroke="var(--gold)"
            stroke-width="4"
          />
          <text y="134" text-anchor="middle" fill="var(--gold)">声源小车</text>
        </g>
        <g :transform="`translate(${receiver} 115)`">
          <rect x="-6" y="21" width="12" height="62" fill="var(--steel)" />
          <rect
            x="-36"
            y="75"
            width="72"
            height="12"
            rx="5"
            :fill="`url(#${uid}metal)`"
          />
          <path
            d="M-24 -5V11Q-24 34 0 34T24 11V-5"
            fill="none"
            stroke="var(--ice)"
            stroke-width="5"
          />
          <rect
            x="-15"
            y="-30"
            width="30"
            height="53"
            rx="14"
            :fill="`url(#${uid}metal)`"
            stroke="var(--aqua)"
            stroke-width="2"
          />
          <path
            d="M-10 -17H10M-10 -10H10M-10 -3H10"
            stroke="var(--well)"
            stroke-width="3"
          />
          <circle r="5" :fill="count ? 'var(--aqua)' : 'var(--well)'" />
          <text y="-50" class="tag" text-anchor="middle" fill="var(--aqua)">
            已收 {{ count }} 峰
          </text>
          <text y="134" text-anchor="middle" fill="var(--aqua)">
            固定接收器
          </text>
        </g>
      </svg>
    </div>
    <div class="rulers">
      <span v-for="item in intervals" :key="item.label">
        {{ item.label }}
        <b>{{ fixed(item.distance / b, 4) }} m</b>
        <i :style="{ width: `${(item.distance / scale) * 100}%` }"></i>
      </span>
    </div>
    <div class="tools">
      <span
        >每格 {{ fixed(speed / b, 4) }} m ·
        {{ fixed((cycles * 1000) / b) }} ms</span
      >
      <button type="button" :aria-pressed="compare" @click="compare = !compare">
        {{ compare ? '隐藏静止对照' : '叠加静止波面' }}
      </button>
    </div>
    <small v-if="compare">
      白色虚线表示同频声源留在起点时的波面。{{
        a ? '对照右侧相邻波峰的间距。' : '小车静止时，两组波面重合。'
      }}
    </small>
  </div>
</template>

<style scoped>
.board {
  --back: rgb(20 51 62);
  --well: rgb(10 31 38);
  --ice: rgb(236 250 252);
  --steel: rgb(114 155 168);
  --aqua: rgb(71 228 211);

  display: grid;
  gap: 10px;
  min-width: 0;
}

.screen {
  overflow: hidden;
  background: var(--back);
  border-radius: var(--corner);
}

.meters,
.tools {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
}

.meters {
  padding: 12px 16px;
  color: var(--ice);
  background: var(--well);
}

.meters b {
  display: block;
  font-size: clamp(16px, 3vw, 23px);
  color: var(--gold);
}

.meters span:last-child {
  text-align: right;
}

.meters span:last-child b {
  color: var(--aqua);
}

svg {
  display: block;
  width: 100%;
  overflow: hidden;
  font-size: 23px;
  font-weight: 600;
}

.tag {
  stroke: var(--well);
  stroke-width: 7;
  stroke-linejoin: round;
  paint-order: stroke;
}

.rulers {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  padding: 10px;
  font-size: 13px;
  color: var(--muted);
  text-align: center;
  background: var(--mint);
  border-radius: var(--small);
}

.rulers b {
  display: block;
  font-size: clamp(13px, 2.2vw, 17px);
  color: var(--ink);
}

.rulers i {
  display: block;
  height: 7px;
  margin: 6px auto 0;
  background: var(--accent);
  border-radius: var(--small);
}

.rulers span:nth-child(2) i {
  background: var(--muted);
}

button {
  min-height: 42px;
  padding: 8px 12px;
  font: inherit;
  color: var(--accent);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--accent);
  border-radius: var(--small);
}

button[aria-pressed='true'] {
  color: var(--ivory);
  background: var(--accent);
}
</style>
