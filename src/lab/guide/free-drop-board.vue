<script setup lang="ts">
import type { FreeDropSetup } from './free-drop';

import { computed, useId } from 'vue';

import { numberText } from '../course/topic';
import { fixed } from '../flask/model';
import { freeDropFrames, freeDropRange, freeDropReading } from './free-drop';

const props = defineProps<{
  running: boolean;
  setup: FreeDropSetup;
  strobe: boolean;
  time: number;
}>();
const id = useId();
const paint = (key: string) => 'url(#' + id + key + ')';
const reading = computed(() =>
  freeDropReading(props.time, props.setup.gravity),
);
const range = computed(() => freeDropRange(props.setup.seconds));
const y = (metres: number) => 76 + (300 * metres) / range.value;
const position = computed(() => y(reading.value.distance));
const released = computed(() => props.running || props.time > 0);
const series = computed(() => freeDropFrames(props.setup, props.time));
// 条形的标尺在整次播放中不变，避免新帧出现时先前的条形缩短。
const longest = computed(
  () =>
    freeDropFrames(props.setup, props.setup.seconds).frames.at(-1)?.change || 1,
);
const marks = Array.from({ length: 51 }, (_, i) => ({
  i,
  y: 76 + i * 6,
  size: i % 10 === 0 ? 30 : 10 + Number(i % 5 === 0) * 10,
}));
</script>

<template>
  <svg
    class="board"
    viewBox="0 0 580 446"
    role="img"
    :aria-label="`自由落体模拟，经过 ${fixed(time)} s，下落 ${fixed(
      reading.distance,
      3,
    )} m，速度 ${fixed(reading.speed, 3)} m/s，刻度尺量程 ${range} m`"
  >
    <defs>
      <linearGradient :id="`${id}steel`">
        <stop stop-color="var(--muted)" />
        <stop offset=".28" stop-color="var(--line)" />
        <stop offset=".46" stop-color="var(--ivory)" />
        <stop offset=".72" stop-color="var(--muted)" />
        <stop offset="1" stop-color="var(--ink)" />
      </linearGradient>
      <linearGradient :id="`${id}brass`" x2="0" y2="1">
        <stop stop-color="var(--ivory)" />
        <stop offset=".38" stop-color="var(--gold)" />
        <stop offset="1" stop-color="var(--bronze)" />
      </linearGradient>
      <radialGradient :id="`${id}sphere`" cx=".32" cy=".24" r=".84">
        <stop stop-color="var(--ivory)" />
        <stop offset=".18" stop-color="var(--line)" />
        <stop offset=".44" stop-color="var(--muted)" />
        <stop offset=".64" stop-color="var(--ink)" />
        <stop offset=".86" stop-color="var(--muted)" />
        <stop offset="1" stop-color="var(--line)" />
      </radialGradient>
      <pattern
        :id="`${id}grid`"
        width="20"
        height="20"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M0 20V0H20"
          fill="none"
          stroke="var(--line)"
          stroke-width="1.25"
        />
      </pattern>
    </defs>
    <rect width="580" height="446" fill="var(--wash)" />
    <rect
      width="301"
      height="426"
      x="9"
      y="10"
      rx="12"
      :fill="paint('grid')"
      stroke="var(--line)"
    />
    <!-- 立杆、底座和缓冲垫 -->
    <ellipse
      cx="152"
      cy="422"
      rx="133"
      ry="10"
      fill="var(--ink)"
      opacity=".14"
    />
    <path
      d="M29 415L40 401H250L264 415V422H29Z"
      fill="var(--muted)"
      stroke="var(--ink)"
    />
    <rect x="30" y="413" width="234" height="9" rx="4" fill="var(--ink)" />
    <rect
      x="48"
      y="19"
      width="16"
      height="385"
      rx="6"
      :fill="paint('steel')"
      stroke="var(--muted)"
    />
    <rect
      x="37"
      y="389"
      width="38"
      height="20"
      rx="4"
      :fill="paint('steel')"
      stroke="var(--ink)"
    />
    <rect x="101" y="395" width="114" height="14" rx="6" fill="var(--ink)" />
    <rect x="101" y="392" width="114" height="12" rx="5" fill="var(--accent)" />
    <path
      d="M106 401H210"
      stroke="var(--mint)"
      stroke-dasharray="3 5"
      opacity=".65"
    />
    <ellipse
      cx="158"
      cy="394"
      :rx="20 - (position - 76) / 50"
      ry="3"
      fill="var(--ink)"
      :opacity="(position - 76) / 370"
    />
    <!-- 铁夹与释放器 -->
    <rect
      x="24"
      y="32"
      width="153"
      height="10"
      rx="4"
      :fill="paint('brass')"
      stroke="var(--bronze)"
    />
    <rect
      x="38"
      y="24"
      width="36"
      height="28"
      rx="6"
      fill="var(--muted)"
      stroke="var(--ink)"
    />
    <circle cx="56" cy="38" r="9" :fill="paint('steel')" stroke="var(--ink)" />
    <path d="M52 42L60 34" stroke="var(--ink)" stroke-width="3" />
    <rect x="124" y="20" width="68" height="31" rx="7" fill="var(--ink)" />
    <circle
      cx="136"
      cy="36"
      r="4"
      :fill="released ? 'var(--gold)' : 'var(--mint)'"
    />
    <text x="145" y="41" fill="var(--ivory)" font-size="14">
      {{ released ? '释放' : '夹紧' }}
    </text>
    <g
      v-for="sign in [-1, 1]"
      :key="sign"
      :transform="`translate(158 0) scale(${sign} 1)`"
    >
      <g :transform="released ? 'rotate(35 -22 51)' : undefined">
        <path
          d="M-26 49H-18L-17 67L-12 78H-20L-25 68Z"
          :fill="paint('brass')"
          stroke="var(--bronze)"
        />
        <circle
          cx="-22"
          cy="51"
          r="4"
          :fill="paint('steel')"
          stroke="var(--ink)"
        />
      </g>
    </g>
    <!-- 刻度零点对齐释放时的球心 -->
    <text x="259" y="37" text-anchor="middle">距离 / m</text>
    <rect
      x="215"
      y="59"
      width="88"
      height="334"
      rx="5"
      fill="var(--ivory)"
      stroke="var(--line)"
    />
    <g v-for="m in marks" :key="m.i">
      <line
        x1="215"
        :x2="215 + m.size"
        :y1="m.y"
        :y2="m.y"
        stroke="var(--ink)"
        :stroke-width="m.i % 10 ? 1 : 2"
      />
      <text
        v-if="m.i % 10 === 0"
        x="297"
        :y="m.y + 6"
        text-anchor="end"
        font-size="17"
      >
        {{ numberText((range * m.i) / 50) }}
      </text>
    </g>
    <path
      d="M158 76V376M158 76H215"
      stroke="var(--muted)"
      stroke-dasharray="4 5"
      fill="none"
    />
    <g v-if="strobe">
      <g v-for="(frame, index) in series.frames" :key="frame.end">
        <circle
          cx="158"
          :cy="y(frame.position)"
          r="12"
          fill="var(--accent)"
          fill-opacity=".11"
          stroke="var(--accent)"
          stroke-opacity=".52"
        />
        <path
          :d="`M112 ${y(frame.position)}h46`"
          stroke="var(--accent)"
          stroke-dasharray="3 3"
        />
        <circle cx="112" :cy="y(frame.position)" r="3" fill="var(--accent)" />
        <text
          v-if="y(frame.change) - 76 >= 22"
          x="103"
          :y="y(frame.position) + 5"
          text-anchor="end"
          font-size="15"
          fill="var(--muted)"
        >
          {{ index + 1 }}
        </text>
      </g>
    </g>
    <g :transform="`translate(158 ${position})`">
      <path d="M0 0H57" stroke="var(--bronze)" stroke-width="2" />
      <path d="M57 -6L68 0L57 6Z" fill="var(--bronze)" />
      <circle r="13" :fill="paint('sphere')" stroke="var(--ink)" />
      <ellipse
        cx="-5"
        cy="-6"
        rx="4"
        ry="2.5"
        fill="var(--ivory)"
        opacity=".83"
        transform="rotate(-24)"
      />
    </g>
    <!-- 与尺子同步的读数屏和等时段位移图 -->
    <rect x="319" y="10" width="251" height="157" rx="13" fill="var(--ink)" />
    <g fill="var(--mint)">
      <text x="335" y="42">计时</text>
      <text x="553" y="42" text-anchor="end" font-size="24">
        {{ fixed(time) }} s
      </text>
      <path d="M335 54H554" stroke="var(--muted)" />
      <g fill="var(--gold)">
        <text x="335" y="95">距离</text>
        <text x="553" y="97" text-anchor="end" font-size="30" font-weight="700">
          {{ fixed(reading.distance, 3) }} m
        </text>
      </g>
      <path d="M335 112H554" stroke="var(--muted)" />
      <text x="335" y="146">速度</text>
      <text x="553" y="146" text-anchor="end" font-size="21">
        {{ fixed(reading.speed, 3) }} m/s
      </text>
    </g>
    <rect
      x="319"
      y="176"
      width="251"
      height="260"
      rx="13"
      fill="var(--ivory)"
      stroke="var(--line)"
    />
    <text x="334" y="204" font-weight="700">
      每 {{ fixed(series.interval) }} s 的位移 / m
    </text>
    <g v-if="series.frames.length">
      <g
        v-for="(frame, i) in series.frames"
        :key="frame.end"
        :transform="`translate(0 ${227 + i * 24})`"
      >
        <text x="334" y="6" font-size="17">{{ i + 1 }}</text>
        <rect
          x="355"
          y="-6"
          width="119"
          height="12"
          rx="4"
          fill="var(--wash)"
        />
        <rect
          x="355"
          y="-6"
          :width="(119 * frame.change) / longest"
          height="12"
          rx="4"
          fill="var(--accent)"
        />
        <text x="553" y="6" text-anchor="end" font-size="17">
          {{ fixed(frame.change, 3) }}
        </text>
      </g>
    </g>
    <g v-else fill="var(--muted)" text-anchor="middle" font-size="17">
      <text x="444" y="294">每经过一个完整时段</text>
      <text x="444" y="322">这里会多一条位移记录</text>
    </g>
  </svg>
</template>

<style scoped>
svg {
  --bronze: color-mix(in srgb, var(--gold) 53%, var(--ink));

  display: block;
  width: 100%;
  max-height: 510px;
  margin: auto;
  font-size: 19px;
  font-variant-numeric: tabular-nums;
  background: var(--wash);
  fill: var(--ink);
}
</style>
