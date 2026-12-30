<script setup lang="ts">
import type { Analyzer } from './analyzer';

import { computed, useId } from 'vue';

import { levels } from '../polarization/model';
import Rail from '../polarization/rail.vue';
import { meterText, sourceAxis } from './analyzer';

const props = defineProps<{ on: boolean; setup: Analyzer }>();
const emit = defineEmits<{ angle: [value: number]; middle: [value: number] }>();
const id = useId();
const power = computed(() => levels(props.setup));
const live = computed(() => (props.on ? power.value : [0, 0, 0, 0]));
const ticks = Array.from({ length: 51 }, (_, i) => ({
  angle: i * 2.4 - 60,
  long: i % 5 === 0,
  value: i / 5,
}));
const needle = computed(() =>
  props.on ? (120 * power.value[3]) / sourceAxis[3] - 60 : -60,
);
</script>
<template>
  <div class="optical-rail">
    <Rail
      :setup="setup"
      :levels="live"
      :masked="false"
      :locked="false"
      @angle="emit('angle', $event)"
      @middle="emit('middle', $event)"
    />
    <div class="meter">
      <svg viewBox="0 0 320 148" aria-hidden="true">
        <defs>
          <linearGradient :id="`${id}-face`" x2="0" y2="1">
            <stop stop-color="var(--rim)" />
            <stop offset=".14" stop-color="var(--face)" />
            <stop offset="1" stop-color="var(--shade)" />
          </linearGradient>
          <linearGradient :id="`${id}-hub`" x2="0" y2="1">
            <stop stop-color="var(--face)" />
            <stop offset=".5" stop-color="var(--rim)" />
            <stop offset="1" stop-color="var(--case)" />
          </linearGradient>
        </defs>
        <rect
          x="3"
          y="3"
          width="314"
          height="142"
          rx="10"
          :fill="`url(#${id}-face)`"
          stroke="var(--rim)"
          stroke-width="4"
        />
        <g transform="translate(160 130)" stroke="var(--ink)" fill="none">
          <path
            d="M-90.93 -52.5 A105 105 0 0 1 90.93 -52.5"
            stroke-width="1.5"
          />
          <g
            v-for="mark in ticks"
            :key="mark.value"
            :transform="`rotate(${mark.angle})`"
          >
            <line
              y1="-105"
              :y2="mark.long ? -91 : -99"
              :stroke-width="mark.long ? 2 : 1"
            />
            <text
              v-if="mark.long"
              y="-71"
              font-size="15"
              font-weight="600"
              text-anchor="middle"
              stroke="none"
              fill="var(--ink)"
            >
              {{ mark.value }}
            </text>
          </g>
          <text
            y="-44"
            text-anchor="middle"
            stroke="none"
            fill="var(--ink)"
            font-size="13"
          >
            相对光强
          </text>
          <g class="pointer" :style="{ transform: `rotate(${needle}deg)` }">
            <path
              d="M-2 4 L-1 -107 L1 -107 L2 4Z"
              fill="var(--pointer)"
              stroke="none"
            />
          </g>
          <circle r="10" :fill="`url(#${id}-hub)`" />
          <circle r="4" fill="var(--case)" />
        </g>
        <path d="M12 12H205L137 61H12Z" fill="var(--ivory)" opacity=".17" />
      </svg>
      <div class="panel">
        <span>光强计 · 接收屏</span>
        <output aria-label="光强计示数">{{
          on ? meterText(power[3]) : '—'
        }}</output>
        <small v-if="!on">光源未接通</small>
        <small v-else-if="!power[3]">理想消光</small>
        <small v-else>量程 0 – 10</small>
      </div>
      <div class="readings">
        <span
          >起偏片后 <b>{{ on ? meterText(power[1]) : '—' }}</b></span
        >
        <span v-if="setup.placement !== 'out'"
          >第二片后 <b>{{ on ? meterText(power[2]) : '—' }}</b></span
        >
        <span
          >检偏器 <b>{{ setup.angle }}°</b></span
        >
      </div>
    </div>
  </div>
</template>
<style scoped>
.optical-rail {
  --case: rgb(19 41 52);
  --face: rgb(250 246 220);
  --shade: rgb(219 220 198);
  --rim: rgb(105 134 143);
  --pointer: rgb(185 53 26);
  --lcd: rgb(162 255 213);
  --dark: rgb(5 22 30);

  overflow: hidden;
  background: var(--case);
  border-radius: var(--corner);
}

.meter {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) minmax(128px, 0.78fr);
  gap: 14px;
  align-items: center;
  padding: 14px;
  color: var(--ivory);
  background: linear-gradient(var(--case), var(--dark));
  border-top: 1px solid var(--rim);
}

svg {
  display: block;
  width: 100%;
  height: auto;
}

.panel {
  padding: 10px;
  text-align: right;
  background: var(--dark);
  border: 2px solid var(--rim);
  border-radius: var(--small);
}

output {
  display: block;
  font:
    600 clamp(16px, 1.85vw, 27px)/1.45 Consolas,
    monospace;
  font-variant-numeric: tabular-nums;
  color: var(--lcd);
  overflow-wrap: anywhere;
  text-shadow: 0 0 10px rgb(120 244 190 / 32%);
}

.readings {
  display: grid;
  gap: 6px;
}

.readings span {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  justify-content: space-between;
}

.readings b {
  color: var(--lcd);
}

@media (prefers-reduced-motion: no-preference) {
  .pointer {
    transition: transform 0.16s ease-out;
  }
}

@media (max-width: 650px) {
  .meter {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 7px;
    padding: 8px;
    font-size: 13px;
  }

  .panel {
    padding: 5px;
  }

  .readings {
    display: flex;
    flex-wrap: wrap;
    grid-column: 1/-1;
    justify-content: space-around;
  }
}
</style>
