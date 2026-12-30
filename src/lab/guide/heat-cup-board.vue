<script setup lang="ts">
import type { HeatCup } from './heat-cup';

import { computed, useId } from 'vue';

import { fixed } from '../flask/model';
import { room } from '../thermometer/model';
import { heatTrace, lastReading, releaseEnd } from './heat-cup';

const props = defineProps<{
  mixed: boolean;
  running: boolean;
  setup: HeatCup;
  tick: number;
}>();
const id = useId();
const paint = (name: string) => 'url(#' + id + name + ')';
const curve = computed(() => heatTrace(props.setup));
const reading = computed(() => curve.value[props.tick]?.temp ?? room);
const yWater = computed(
  () => 308 - (props.setup.mass / 250) * (props.mixed ? 134 : 67),
);
const spread = computed(() => Math.max(2, 2 * Math.ceil(props.setup.rise / 2)));
const x = (seconds: number) => 51 + (seconds * 302) / lastReading;
const y = (temp: number) => 244 - ((temp - room) * 173) / spread.value;
const line = computed(() =>
  curve.value
    .slice(0, props.tick + 1)
    .map((v) => x(v.time) + ',' + y(v.temp))
    .join(' '),
);
</script>
<template>
  <div class="instruments" :class="{ running }">
    <svg
      viewBox="0 0 380 360"
      role="img"
      :aria-label="`量热杯与温度探头，示数 ${fixed(reading)} ℃`"
    >
      <defs>
        <linearGradient :id="`${id}wall`">
          <stop stop-color="var(--steel)" />
          <stop offset=".14" stop-color="var(--ice)" />
          <stop offset=".33" stop-color="var(--steel)" />
          <stop offset=".72" stop-color="var(--shadow)" />
          <stop offset="1" stop-color="var(--steel)" />
        </linearGradient>
        <linearGradient :id="`${id}bath`" x1="0" y1="0" x2="0" y2="1">
          <stop stop-color="var(--blue)" />
          <stop offset="1" stop-color="var(--pool)" />
        </linearGradient>
        <clipPath :id="`${id}inner`">
          <path d="M81 155 H293 V287 Q293 315 187 315 T81 287 Z" />
        </clipPath>
      </defs>
      <ellipse
        cx="187"
        cy="323"
        rx="164"
        ry="20"
        fill="var(--shadow)"
        opacity=".6"
      />
      <path
        d="M53 154V300C53 353 321 353 321 300V154"
        :fill="paint('wall')"
        stroke="var(--ice)"
      />
      <ellipse cx="187" cy="154" rx="134" ry="22" :fill="paint('wall')" />
      <ellipse cx="187" cy="154" rx="119" ry="15" fill="var(--shadow)" />
      <path
        d="M75 158 H299 V294 Q299 322 187 322 T75 294Z"
        fill="var(--shadow)"
        stroke="var(--ice)"
        stroke-width="4"
      />
      <g :clip-path="paint('inner')">
        <rect
          x="81"
          :y="yWater"
          width="212"
          height="180"
          :fill="paint('bath')"
        />
        <ellipse
          cx="187"
          :cy="yWater"
          rx="106"
          ry="8"
          fill="var(--aqua)"
          opacity=".7"
        />
        <g
          v-if="mixed && tick < releaseEnd / 2"
          class="flow"
          stroke="var(--ice)"
          fill="none"
          stroke-width="2"
          stroke-dasharray="12 6"
          opacity=".6"
        >
          <ellipse
            v-for="n in 2"
            :key="n"
            cx="186"
            :cy="yWater + (n * (310 - yWater)) / 3"
            rx="87"
            ry="5"
          />
        </g>
      </g>
      <g v-if="setup.open">
        <text x="73" y="45">敞口</text>
        <path
          v-for="n in 3"
          :key="n"
          :d="`M${51 + n * 23} 136q-12 -15 0 -28t0 -25l-7 9m7 -9l7 9`"
          stroke="var(--gold)"
          stroke-width="2.5"
          fill="none"
          :opacity="Math.min(1, (reading - room) / 2)"
        />
      </g>
      <text v-else x="74" y="45">隔热盖</text>
      <path
        v-if="!setup.open"
        d="M47 146V160C47 187 327 187 327 160V146Z"
        fill="var(--accent)"
        stroke="var(--aqua)"
      />
      <ellipse
        v-if="!setup.open"
        cx="187"
        cy="145"
        rx="140"
        ry="17"
        fill="var(--ice)"
        stroke="var(--steel)"
      />
      <g class="rod" stroke-linecap="round" fill="none">
        <path
          d="M153 65V296Q205 305 205 296V289"
          stroke="var(--steel)"
          stroke-width="9"
        />
        <path
          d="M151 63V295Q184 300 202 296"
          stroke="var(--ice)"
          stroke-width="3"
        />
        <path d="M153 64V96" stroke="var(--accent)" stroke-width="14" />
      </g>
      <path
        d="M233 96V303"
        stroke="var(--steel)"
        stroke-width="9"
        stroke-linecap="round"
      />
      <rect
        x="195"
        y="24"
        width="165"
        height="75"
        rx="12"
        :fill="paint('wall')"
      />
      <rect
        x="202"
        y="31"
        width="151"
        height="61"
        rx="8"
        fill="var(--shadow)"
      />
      <text x="278" y="70" class="digital">{{ fixed(reading) }} ℃</text>
      <g stroke="var(--ice)" opacity=".8">
        <path
          v-for="n in 5"
          :key="n"
          :d="`M86 ${311 - n * 27.6}h${n % 2 ? 13 : 23}`"
          stroke-width="2"
        />
      </g>
      <path
        d="M85 169V292Q85 298 95 300"
        stroke="var(--ivory)"
        opacity=".26"
        stroke-width="7"
        fill="none"
      />
      <rect
        x="105"
        y="223"
        width="160"
        height="36"
        rx="8"
        fill="var(--shadow)"
        opacity=".86"
      />
      <text x="185" y="247">
        {{ mixed ? '混合液' : '甲液' }} {{ setup.mass / (mixed ? 1 : 2) }} g
      </text>
    </svg>
    <svg
      viewBox="0 0 380 360"
      role="img"
      :aria-label="`温度随时间变化图，当前 ${tick * 2} 秒，读数 ${fixed(
        reading,
      )} ℃`"
    >
      <text x="50" y="38" text-anchor="start">温度 / ℃</text>
      <text x="353" y="38" class="clock" text-anchor="end">
        {{ tick * 2 }} s
      </text>
      <rect
        x="51"
        y="71"
        width="302"
        height="173"
        rx="4"
        fill="var(--shadow)"
      />
      <path
        v-for="n in [0, 1, 2, 3, 4]"
        :key="n"
        :d="`M51 ${y(room + (n * spread) / 4)}h302`"
        stroke="var(--steel)"
        opacity=".4"
      />
      <text
        v-for="n in [0, 1, 2, 3, 4]"
        :key="n"
        x="44"
        :y="y(room + (n * spread) / 4) + 6"
        text-anchor="end"
        class="scale"
      >
        {{ room + (n * spread) / 4 }}
      </text>
      <g v-for="n in [0, 20, 40, 60, 80, 100, 120]" :key="n">
        <path :d="`M${x(n)} 71v173`" stroke="var(--steel)" opacity=".25" />
        <text :x="x(n)" y="269" class="scale">{{ n }}</text>
      </g>
      <path
        :d="`M${x(releaseEnd)} 71v173`"
        stroke="var(--gold)"
        stroke-dasharray="5 6"
        stroke-width="2"
      />
      <path
        v-if="setup.seconds !== releaseEnd"
        :d="`M${x(setup.seconds)} 71v173`"
        stroke="var(--ivory)"
        stroke-dasharray="2 7"
      />
      <polyline
        :points="line"
        fill="none"
        stroke="var(--aqua)"
        stroke-width="4"
        stroke-linejoin="round"
      />
      <circle
        v-if="tick * 2 > releaseEnd"
        :cx="x(releaseEnd)"
        :cy="y(curve[releaseEnd / 2]?.temp ?? room)"
        r="5"
        fill="var(--gold)"
      />
      <circle
        :cx="x(tick * 2)"
        :cy="y(reading)"
        r="6"
        fill="var(--aqua)"
        stroke="var(--shadow)"
        stroke-width="2"
      />
      <text x="202" y="302">时间 / s</text>
      <text x="201" y="337" class="key">
        虚线 · {{ releaseEnd }} s 放热结束
      </text>
    </svg>
  </div>
</template>
<style scoped>
.instruments {
  --steel: rgb(134 174 183);
  --ice: rgb(225 244 245);
  --blue: rgb(46 183 204);
  --pool: rgb(13 93 145);
  --shadow: rgb(8 32 43);
  --aqua: rgb(113 247 224);
  --dark: rgb(18 52 64);

  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  background: linear-gradient(160deg, var(--dark), var(--shadow));
}

svg {
  display: block;
  width: 100%;
  font-size: 18px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  text-anchor: middle;
  fill: var(--ice);
}

.digital,
.clock {
  font-size: 25px;
  fill: var(--aqua);
}

.scale {
  font-size: 16px;
}

.key {
  fill: var(--gold);
}

@media (prefers-reduced-motion: no-preference) {
  .running .rod {
    transform-origin: 153px 144px;
    animation: stir 0.75s ease-in-out infinite alternate;
  }

  .running .flow {
    animation: swirl 0.6s linear infinite;
  }
}

@keyframes stir {
  from {
    transform: rotate(-5deg);
  }

  to {
    transform: rotate(5deg);
  }
}

@keyframes swirl {
  to {
    stroke-dashoffset: -36;
  }
}
</style>
