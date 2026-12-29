<script setup lang="ts">
import type { Gas } from './gas';

import { computed, useId } from 'vue';

import { sample } from '../gas/model';
import Vessel from '../gas/vessel.vue';
import { readGas } from './gas';
import ItemIcon from './item-icon.vue';
import { kit } from './kits';

const props = defineProps<{ masked: boolean; paused: boolean; setup: Gas }>();
const emit = defineEmits<{
  lock: [];
  time: [value: number];
  volume: [value: number];
}>();
const uid = useId();
const state = computed(() => readGas(props.setup));
const exchange = computed(() => {
  const delta = props.setup.target - state.value.temp;
  if (Math.abs(delta) < 1e-8) {
    return '热平衡';
  }
  return delta > 0 ? '气体吸热' : '气体放热';
});
const x = (seconds: number) => 248 + seconds * 51;
const y = (temp: number) => 118 - (temp - 200) * 0.3;
const trace = computed(() => {
  const last = Math.round((props.setup.time ?? 10) * 10);
  return Array.from({ length: last + 1 }, (_, i) => {
    const t = i / 10;
    return x(t) + ',' + y(sample(props.setup, t).temp);
  }).join(' ');
});
const marker = computed(() => x(props.setup.time ?? 10));
const temperature = computed(
  () => sample(props.setup, props.setup.time ?? 10).temp,
);
function seek(e: MouseEvent) {
  const chart = e.currentTarget as SVGSVGElement;
  const matrix = chart.getScreenCTM();
  if (matrix) {
    const loc = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      matrix.inverse(),
    );
    if (loc.x >= 238 && loc.x <= 768) {
      emit(
        'time',
        Math.min(10, Math.max(0, Math.round(((loc.x - 248) * 10) / 51) / 10)),
      );
    }
  }
}
</script>
<template>
  <div v-if="!state.ready" class="unpacked">
    <b>请先装好气路和测量器材</b>
    <div class="slots">
      <div
        v-for="name in kit(setup.scene)"
        :key="name"
        :class="{ missing: state.missing.includes(name) }"
      >
        <ItemIcon :name="name" />
        {{ name
        }}<small>{{
          state.missing.includes(name) ? '待安装' : '已就位'
        }}</small>
      </div>
    </div>
  </div>
  <div
    v-else
    class="apparatus"
    :class="{ masked: masked && setup.scene !== 'idealvolume' }"
  >
    <Vessel
      :setup="setup"
      :time="setup.time"
      :paused="paused"
      :masked="masked && setup.scene === 'idealvolume'"
      @volume="emit('volume', $event)"
      @lock="emit('lock')"
    />
    <svg
      viewBox="0 0 800 152"
      class="plot"
      role="img"
      aria-label="气温随时间的变化。虚线为环境温度，点击图线区域取样。"
      @click="seek"
    >
      <defs>
        <linearGradient :id="`${uid}glass`" x2="1" y2="0">
          <stop stop-color="white" stop-opacity=".36" />
          <stop offset=".23" stop-color="white" stop-opacity=".04" />
          <stop offset=".75" stop-color="white" stop-opacity=".07" />
          <stop offset="1" stop-color="white" stop-opacity=".3" />
        </linearGradient>
      </defs>
      <g>
        <rect
          x="15"
          y="12"
          width="153"
          height="128"
          rx="12"
          fill="var(--shadow)"
        />
        <text x="91" y="37" class="pale">环境温度</text>
        <path
          d="M32 47 V95 Q32 104 41 104 H141 Q150 104 150 95 V47"
          stroke="var(--pale)"
          stroke-width="2"
          fill="none"
        />
        <path
          d="M34 61 Q44 57 54 61 T74 61 T94 61 T114 61 T134 61 L148 61 V95 Q148 102 141 102 H41 Q34 102 34 95Z"
          :fill="setup.target > 300 ? 'var(--warm)' : 'var(--cold)'"
          opacity=".38"
        />
        <rect
          x="33"
          y="46"
          width="116"
          height="57"
          :fill="`url(#${uid}glass)`"
        />
        <text x="91" y="87" font-size="22">{{ setup.target }} K</text>
        <text x="91" y="128" class="warm">{{ exchange }}</text>
      </g>
      <text x="184" y="19" text-anchor="start" class="pale">气温 / K</text>
      <text x="756" y="18" text-anchor="end" class="pale">
        换热前 10 秒 · 点图取样
      </text>
      <g v-for="t in [200, 300, 400, 500]" :key="t">
        <text x="236" :y="y(t) + 6" text-anchor="end">{{ t }}</text>
        <path
          :d="`M248 ${y(t)} H758`"
          stroke="currentColor"
          stroke-opacity=".22"
        />
      </g>
      <g v-for="t in [0, 2, 4, 6, 8, 10]" :key="t">
        <text :x="x(t)" y="141">{{ t }} s</text>
        <path
          :d="`M${x(t)} 28 V118`"
          stroke="currentColor"
          stroke-opacity=".16"
        />
      </g>
      <path
        :d="`M248 ${y(setup.target)} H758`"
        stroke="var(--warm)"
        stroke-width="2"
        stroke-dasharray="6 5"
      />
      <polyline
        :points="trace"
        fill="none"
        stroke="var(--cold)"
        stroke-width="3.5"
      />
      <path
        :d="`M${marker} 28 V118`"
        stroke="var(--pale)"
        stroke-dasharray="3 4"
      />
      <circle
        :cx="marker"
        :cy="y(temperature)"
        r="5"
        fill="var(--cold)"
        stroke="white"
        stroke-width="2"
      />
    </svg>
  </div>
</template>
<style scoped>
.apparatus {
  --shadow: rgb(8 29 40);
  --warm: rgb(255 207 103);
  --cold: rgb(112 237 239);
  --pale: rgb(186 224 233);

  overflow: hidden;
  color: white;
  background: rgb(15 44 57);
  border-radius: var(--corner);
}

.plot {
  display: block;
  width: 100%;
  height: auto;
  font-size: 16px;
  font-weight: 600;
  cursor: crosshair;
  user-select: none;
  text-anchor: middle;
  fill: currentcolor;
}

.pale {
  fill: var(--pale);
}

.warm {
  fill: var(--warm);
}

.masked :deep(.gas-pressure) {
  display: none;
}

@media (max-width: 700px) {
  .apparatus {
    min-width: 0;
    overflow-x: auto;
  }

  .apparatus :deep(.gas-vessel),
  .plot {
    min-width: 610px;
  }
}

.unpacked {
  display: grid;
  gap: 18px;
  justify-items: center;
  padding: 36px 10px;
  background: var(--wash);
  border-radius: var(--corner);
}

.slots {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: center;
}

.slots div {
  display: grid;
  gap: 6px;
  justify-items: center;
  padding: 10px;
  background: var(--mint);
  border: 1px solid var(--accent);
  border-radius: var(--small);
}

.slots .missing {
  color: var(--muted);
  background: var(--ivory);
  border: 1px dashed var(--muted);
}
</style>
