<script setup lang="ts">
import { computed, ref, useId } from 'vue';

import { topics } from '../course/catalog';
import { fixed } from '../flask/model';
import { fieldReading } from './field-optics';

const props = defineProps<{ a: number; b: number; fraction: number }>();
const topic = topics.equipotential;
if (!topic) {
  throw new Error('缺少点电荷等势面课例');
}
const { read, x: range } = topic;
const id = useId();
const paint = (name: string) => 'url(#' + id + name + ')';
const same = ref(true);
const reference = ref(20);
const radius = computed(() => (same.value ? props.a : reference.value));
const phi = computed(() => read(props.a, props.b));
const other = computed(() => read(radius.value, props.b));
const difference = computed(() => phi.value - other.value);
const strength = computed(
  () => fieldReading('field-probe', props.a, props.b, phi.value)?.value ?? 0,
);
const degrees = computed(() => 360 * props.fraction);
// 正电荷在圆心，向右为 0°。探针 B 固定在正半轴，环形标记即使重合也能看见。
const scale = 3.85;
const measure = computed(() => props.a * scale);
const marks = Array.from({ length: 9 }, (_, i) => i * 5);
function adjust(e: Event) {
  reference.value = (e.target as HTMLInputElement).valueAsNumber;
  same.value = false;
}
</script>

<template>
  <div class="field-probes">
    <div class="meter">
      <span
        >探针 A · 电势<b>{{ fixed(phi, 3) }} V</b></span
      >
      <span
        >场强大小<b>{{ fixed(strength, 3) }} V/m</b></span
      >
    </div>
    <div class="instruments">
      <svg
        viewBox="0 0 400 430"
        role="img"
        :aria-label="`正点电荷的等势面截面，A 探针在 ${a} cm 处，电场方向向外，方位角 ${fixed(degrees, 1)} 度。B 探针在 ${radius} cm 处。`"
      >
        <defs>
          <radialGradient :id="`${id}space`">
            <stop stop-color="var(--bronze)" />
            <stop offset=".28" stop-color="var(--deep)" />
            <stop offset="1" stop-color="var(--well)" />
          </radialGradient>
          <radialGradient :id="`${id}core`" cx=".32" cy=".26" r=".77">
            <stop stop-color="var(--ice)" />
            <stop offset=".42" stop-color="var(--gold)" />
            <stop offset="1" stop-color="var(--bronze)" />
          </radialGradient>
          <pattern
            :id="`${id}grid`"
            :width="scale * 5"
            :height="scale * 5"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M0 19.25 V0 H19.25"
              fill="none"
              stroke="var(--steel)"
              stroke-width=".7"
            />
          </pattern>
        </defs>
        <g transform="translate(200 195)">
          <circle
            r="190"
            :fill="paint('space')"
            stroke="var(--steel)"
            stroke-width="2"
          />
          <circle r="182" :fill="paint('grid')" opacity=".51" />
          <g stroke="var(--steel)">
            <path
              v-for="i in 72"
              :key="i"
              :transform="`rotate(${i * 5})`"
              :d="i % 6 ? 'M184 0 H189' : 'M179 0 H189'"
              :stroke-width="i % 6 ? 1 : 2.5"
            />
          </g>
          <g
            v-for="i in 12"
            :key="i"
            :transform="`rotate(${i * 30})`"
            stroke="var(--gold)"
            opacity=".48"
            fill="none"
          >
            <path d="M12 0H169" stroke-width="1.2" />
            <path d="M49 -4L55 0L49 4M125 -4L131 0L125 4" stroke-width="2.3" />
          </g>
          <g fill="none" stroke="var(--aqua)">
            <circle
              v-for="m in marks.slice(1)"
              :key="m"
              :r="m * scale"
              opacity=".32"
              :stroke-width="m % 10 ? 1 : 2"
            />
            <circle :r="measure" stroke-width="3" />
            <circle
              v-if="radius !== a"
              :r="radius * scale"
              stroke-dasharray="5 5"
              stroke="var(--ice)"
              stroke-width="2"
            />
          </g>
          <g :transform="`rotate(${-degrees})`">
            <path
              :d="`M0 0 H${measure}`"
              stroke="var(--aqua)"
              stroke-width="2"
              stroke-dasharray="4 3"
            />
            <g :transform="`translate(${measure} 0)`">
              <path
                d="M0 0 H25 M17 -6L25 0L17 6"
                stroke="var(--well)"
                stroke-width="8"
                fill="none"
              />
              <path
                d="M0 0 H25 M17 -6L25 0L17 6"
                stroke="var(--gold)"
                stroke-width="4"
                fill="none"
              />
              <circle r="11" fill="var(--aqua)" opacity=".32" />
              <circle
                r="7"
                fill="var(--aqua)"
                stroke="var(--well)"
                stroke-width="2.5"
              />
            </g>
          </g>
          <circle r="12" :fill="paint('core')" />
          <path d="M-6 0 H6 M0 -6 V6" stroke="var(--well)" stroke-width="3" />
          <g :transform="`translate(${radius * scale} 0)`" fill="none">
            <circle r="10" stroke="var(--well)" stroke-width="5" />
            <circle r="10" stroke="var(--ice)" stroke-width="2" />
          </g>
        </g>
        <g transform="translate(25 396)" fill="var(--ice)" text-anchor="middle">
          <path d="M0 0 H154" stroke="var(--steel)" stroke-width="2" />
          <g
            v-for="m in marks"
            :key="m"
            :transform="`translate(${m * scale} 0)`"
          >
            <path
              :d="m % 10 ? 'M0 -3V3' : 'M0 -5V6'"
              stroke="var(--ice)"
              stroke-width="2"
            />
            <text v-if="m % 10 === 0" y="26">{{ m }}</text>
          </g>
          <text x="207" y="22">cm</text>
          <text x="300" y="21" fill="var(--gold)">+{{ b }} nC</text>
        </g>
      </svg>
      <div class="caption">
        <p><i class="point"></i>A · {{ a }} cm · {{ fixed(degrees, 1) }}°</p>
        <p><i class="ring"></i>B · {{ radius }} cm · 0°</p>
        <p class="vector">
          <strong :style="{ transform: `rotate(${-degrees}deg)` }">→</strong> A
          点电场方向
        </p>
        <small
          >圆周是等势球面的截线。箭头指向电势下降的方向，长度只作示意。</small
        >
        <span
          >B 点电势<b>{{ fixed(other, 3) }} V</b></span
        >
        <span
          >电势差 φ<sub>A</sub> − φ<sub>B</sub
          ><b>{{ fixed(difference, 3) }} V</b></span
        >
      </div>
    </div>
    <div class="control">
      <label>
        <span>移动 B 探针 · {{ radius }} cm</span>
        <input
          aria-label="B 探针半径"
          type="range"
          :min="range[2]"
          :max="range[3]"
          :step="range[5] ?? 1"
          :value="radius"
          @input="adjust"
        />
      </label>
      <button type="button" :aria-pressed="same" @click="same = true">
        {{ same ? '两探针同圆' : '让 B 回到同一圆' }}
      </button>
    </div>
    <small
      >拖动滑块可单独调整 B 的半径。让 B 与 A 同圆，再看 A
      转过半圈时电势差和场强方向。</small
    >
  </div>
</template>

<style scoped>
.field-probes {
  --well: rgb(11 30 42);
  --deep: rgb(17 49 61);
  --ice: rgb(233 250 252);
  --steel: rgb(120 162 175);
  --aqua: rgb(80 241 210);
  --bronze: rgb(158 81 37);

  display: grid;
  gap: 10px;
  min-width: 0;
  font-size: 14px;
  color: var(--muted);
}

.meter,
.control {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.meter {
  padding: 12px 16px;
  color: var(--ice);
  background: var(--well);
  border-radius: var(--corner) var(--corner) 0 0;
}

.meter span:last-child {
  text-align: right;
}

b {
  display: block;
  font-size: clamp(16px, 2.6vw, 22px);
  color: var(--aqua);
}

.meter span:last-child b {
  color: var(--gold);
}

.instruments {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 244px), 1fr));
  align-items: center;
  margin-top: -10px;
  color: var(--ice);
  background: var(--deep);
  border-radius: 0 0 var(--corner) var(--corner);
}

svg {
  display: block;
  width: 100%;
  max-width: 440px;
  margin: auto;
  font-size: 19px;
  font-weight: 600;
}

.caption {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  padding: 12px;
}

.caption p {
  margin: 0;
}

.caption span {
  flex: 1 1 144px;
  padding: 9px;
  background: var(--well);
  border-radius: var(--small);
}

.caption i {
  display: inline-block;
  width: 12px;
  height: 12px;
  margin-right: 6px;
  border-radius: 50%;
}

.point {
  background: var(--aqua);
}

.ring {
  border: 2px solid var(--ice);
}

.vector {
  color: var(--gold);
}

.vector strong {
  display: inline-block;
  font-size: 20px;
  line-height: 1;
  vertical-align: middle;
}

small {
  font-size: 14px;
}

label {
  display: grid;
  flex: 1 1 144px;
  min-width: 0;
}

input {
  width: 100%;
  height: 30px;
  accent-color: var(--accent);
  cursor: pointer;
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
