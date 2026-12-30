<script setup lang="ts">
import type { Mode } from '../capacitor/model';
import type { RcSetup } from './rc-circuit';

import { computed, useId } from 'vue';

import { modes, sample } from '../capacitor/model';

const props = defineProps<{
  previous?: RcSetup;
  running: boolean;
  setup: RcSetup;
  time: number;
}>();
const emit = defineEmits<{ turn: [mode: Mode] }>();
const id = useId();
const paint = (key: string) => 'url(#' + id + key + ')';
const contacts = {
  charge: { x: 154, y: 56 },
  open: { x: 126, y: 126 },
  drain: { x: 154, y: 196 },
};
const reading = computed(() => sample(props.setup, props.time));
const contact = computed(() => contacts[reading.value.mode]);
const marks = computed(() =>
  Array.from({ length: Math.ceil(reading.value.charge / 1.5) }, (_, i) => ({
    x: 379 + 13 * (i - (Math.ceil(reading.value.charge / 1.5) - 1) / 2),
    opacity: Math.min(1, reading.value.charge / 1.5 - i),
  })),
);
const span = computed(() =>
  Math.max(1, props.setup.seconds, props.previous?.seconds ?? 0),
);
const px = (time: number) => 40 + (585 * time) / span.value;
const py = (v: number) => 142 - 18 * v;
function series(setup: RcSetup, time: number) {
  // 每个 0.1 s 刻度内补采样，确保曲线经过每个实际拨挡时刻。
  return Array.from({ length: Math.round(time * 40) + 1 }, (_, i) => {
    const t = i / 40;
    return px(t).toFixed(2) + ',' + py(sample(setup, t).voltage).toFixed(2);
  }).join(' ');
}
const trace = computed(() => series(props.setup, props.time));
const reference = computed(
  () => props.previous && series(props.previous, props.previous.seconds),
);
const switchEvents = computed(() =>
  props.setup.switches.slice(1).filter((s) => s.time <= props.time),
);
const axis = computed(() =>
  Array.from({ length: 6 }, (_, i) => (i * span.value) / 5),
);
const voltage = computed(() => reading.value.voltage.toFixed(2));
const route = computed(() => {
  if (!reading.value.current) {
    return '';
  }
  if (reading.value.current > 0) {
    return 'M44 109V56H154L222 126H379V163 M379 207V254H44V196';
  }
  return 'M379 163V126H222L154 196V254H379V207';
});
</script>
<template>
  <div class="board">
    <svg
      viewBox="0 0 660 278"
      role="group"
      :aria-label="`开关处于${modes[reading.mode]}挡，端电压 ${voltage} V`"
    >
      <defs>
        <linearGradient :id="`${id}base`" x2="1" y2="1">
          <stop stop-color="var(--back)" />
          <stop offset="1" stop-color="var(--deep)" />
        </linearGradient>
        <linearGradient :id="`${id}plate`" x2=".2" y2="1">
          <stop stop-color="var(--shine)" />
          <stop offset=".42" stop-color="var(--steel)" />
          <stop offset="1" stop-color="var(--face)" />
        </linearGradient>
        <linearGradient :id="`${id}coil`" x2="0" y2="1">
          <stop stop-color="var(--copper)" />
          <stop offset=".45" stop-color="var(--face)" />
          <stop offset="1" stop-color="var(--copper)" />
        </linearGradient>
        <pattern
          :id="`${id}grid`"
          width="16"
          height="16"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="4" cy="4" r="1.1" fill="var(--wire)" opacity=".22" />
        </pattern>
      </defs>
      <rect width="660" height="278" :fill="paint('base')" />
      <rect width="660" height="278" :fill="paint('grid')" />
      <g stroke-width="6" stroke-linejoin="round" fill="none">
        <path d="M44 109V56H154 M222 126H379V163" stroke="var(--hot)" />
        <path d="M379 207V254H44V196 M154 196V254" stroke="var(--cold)" />
        <path d="M379 126H433V87H463" stroke="var(--hot)" />
        <path d="M379 254H433V227H463" stroke="var(--cold)" />
        <path
          :d="`M222 126L${contact.x} ${contact.y}`"
          stroke="var(--gold)"
          stroke-width="10"
        />
        <path
          :d="`M222 124L${contact.x} ${contact.y - 2}`"
          stroke="var(--shine)"
          stroke-width="2"
        />
        <path
          v-if="route"
          :d="route"
          :class="{ running }"
          stroke="var(--shine)"
          stroke-width="3"
          stroke-dasharray="6 18"
        />
      </g>
      <g :fill="paint('plate')" stroke="var(--deep)" stroke-width="2">
        <circle v-for="x in [154, 379]" :key="x" :cx="x" cy="254" r="6" />
        <circle cx="379" cy="126" r="6" />
        <circle cx="222" cy="126" r="11" />
        <circle cx="222" cy="126" r="4" fill="var(--deep)" />
        <rect x="34" y="95" width="20" height="14" rx="3" />
        <rect
          x="20"
          y="103"
          width="48"
          height="98"
          rx="9"
          fill="var(--deep)"
          stroke="var(--steel)"
        />
        <path
          d="M20 132V112Q20 103 29 103H59Q68 103 68 112V132Z"
          fill="var(--hot)"
        />
        <path
          d="M20 171V192Q20 201 29 201H59Q68 201 68 192V171Z"
          fill="var(--cold)"
        />
      </g>
      <g fill="var(--deep)" font-size="26">
        <text x="44" y="126">+</text>
        <text x="44" y="194">−</text>
      </g>
      <text x="44" y="159">6 V</text>
      <g
        v-for="(p, mode) in contacts"
        :key="mode"
        tabindex="0"
        role="button"
        class="contact"
        :aria-label="`切到${modes[mode]}`"
        :aria-pressed="reading.mode === mode"
        @keydown.enter.prevent="emit('turn', mode)"
        @keydown.space.prevent="emit('turn', mode)"
        @click="emit('turn', mode)"
      >
        <rect
          :x="p.x - 54"
          :y="p.y - 24"
          width="102"
          height="48"
          rx="10"
          fill="transparent"
        />
        <rect
          :x="p.x - 53"
          :y="p.y - 17"
          width="42"
          height="34"
          rx="6"
          class="pad"
        />
        <text :x="p.x - 32" :y="p.y + 6">{{ modes[mode] }}</text>
        <circle :cx="p.x" :cy="p.y" r="10" :fill="paint('plate')" />
        <circle
          :cx="p.x"
          :cy="p.y"
          r="5.5"
          :fill="reading.mode === mode ? 'var(--gold)' : 'var(--deep)'"
        />
      </g>
      <text x="280" y="90">R {{ setup.resistance }} kΩ</text>
      <rect
        x="246"
        y="111"
        width="68"
        height="30"
        rx="8"
        :fill="paint('coil')"
      />
      <path
        v-for="x in [253, 263, 273, 283, 293, 303]"
        :key="x"
        :d="`M${x} 112l6 28`"
        stroke="var(--bronze)"
        stroke-width="4"
      />
      <g :fill="paint('plate')">
        <rect x="324" y="159" width="110" height="8" rx="3" />
        <rect x="324" y="203" width="110" height="8" rx="3" />
      </g>
      <g
        v-for="mark in marks"
        :key="mark.x"
        stroke-width="2.5"
        stroke-linecap="round"
        :opacity="mark.opacity"
      >
        <path :d="`M${mark.x - 4} 176h8m-4 -4v8`" stroke="var(--hot)" />
        <path :d="`M${mark.x - 4} 194h8`" stroke="var(--cold)" />
      </g>
      <text x="315" y="235">C {{ setup.capacitance }} μF</text>
      <rect
        x="204"
        y="14"
        width="220"
        height="38"
        rx="8"
        fill="var(--deep)"
        stroke="var(--steel)"
      />
      <text x="314" y="40" fill="var(--mint-light)" font-size="21">
        t = {{ time.toFixed(1) }} s
      </text>
      <g transform="translate(549 163)">
        <rect
          x="-99"
          y="-146"
          width="198"
          height="244"
          rx="16"
          fill="var(--deep)"
          stroke="var(--wire)"
          stroke-width="2"
        />
        <rect
          x="-90"
          y="-133"
          width="180"
          height="148"
          rx="8"
          fill="var(--face)"
        />
        <g v-for="i in 61" :key="i" :transform="`rotate(${(i - 31) * 1.8})`">
          <path
            :d="(i - 1) % 5 === 0 ? 'M0 -94v12' : 'M0 -94v6'"
            stroke="var(--deep)"
            :stroke-width="(i - 1) % 5 === 0 ? 2 : 1"
          />
        </g>
        <g fill="var(--deep)" font-size="16">
          <text
            v-for="i in 7"
            :key="i"
            :x="105 * Math.sin(((i - 4) * Math.PI) / 10)"
            :y="5 - 105 * Math.cos(((i - 4) * Math.PI) / 10)"
          >
            {{ i - 1 }}
          </text>
          <text y="-36" font-size="22">V</text>
        </g>
        <path
          class="needle"
          :transform="`rotate(${reading.voltage * 18 - 54})`"
          d="M-2 4L0 -94L2 4Z"
          fill="var(--needle)"
        />
        <circle r="8" :fill="paint('plate')" stroke="var(--deep)" />
        <rect
          x="-82"
          y="28"
          width="164"
          height="52"
          rx="8"
          fill="var(--back)"
        />
        <text y="63" font-size="29" fill="var(--mint-light)" class="digital">
          {{ voltage }} V
        </text>
        <g v-for="y in [-76, 64]" :key="y">
          <circle
            cx="-99"
            :cy="y"
            r="10"
            :fill="y < 0 ? 'var(--hot)' : 'var(--cold)'"
            stroke="var(--deep)"
            stroke-width="2"
          />
          <circle cx="-99" :cy="y" r="4" fill="var(--deep)" />
        </g>
      </g>
    </svg>
    <svg
      class="graph"
      viewBox="0 0 660 174"
      role="img"
      :aria-label="`电压时间图，当前 ${time.toFixed(1)} 秒，${voltage} 伏`"
    >
      <text x="40" y="21" text-anchor="start">端电压 / V</text>
      <text x="620" y="21" text-anchor="end">时间 / s</text>
      <g stroke="var(--steel)" stroke-opacity=".45">
        <path v-for="v in [0, 2, 4, 6]" :key="v" :d="`M40 ${py(v)}H625`" />
        <path v-for="t in axis" :key="t" :d="`M${px(t)} 34V142`" />
      </g>
      <text v-for="v in [0, 2, 4, 6]" :key="v" x="19" :y="py(v) + 6">
        {{ v }}
      </text>
      <text v-for="t in axis" :key="t" :x="px(t)" y="165">
        {{ Number(t.toFixed(2)) }}
      </text>
      <path
        v-for="step in switchEvents"
        :key="step.time"
        :d="`M${px(step.time)} 34V142`"
        stroke="var(--cold)"
        stroke-dasharray="4 4"
      />
      <polyline
        v-if="reference"
        fill="none"
        stroke-width="3"
        stroke="var(--gold)"
        stroke-dasharray="7 4"
        :points="reference"
      />
      <polyline
        fill="none"
        stroke-width="3"
        stroke="var(--mint-light)"
        :points="trace"
      />
      <circle
        :cx="px(time)"
        :cy="py(reading.voltage)"
        r="5"
        fill="var(--mint-light)"
        stroke="var(--shine)"
        stroke-width="2"
      />
    </svg>
  </div>
</template>
<style scoped>
.board {
  --deep: rgb(12 33 43);
  --back: rgb(32 63 72);
  --shine: rgb(255 255 255);
  --hot: rgb(255 148 104);
  --cold: rgb(102 201 248);
  --wire: rgb(194 214 221);
  --steel: rgb(135 158 171);
  --face: rgb(255 249 226);
  --mint-light: rgb(126 243 210);
  --bronze: rgb(96 46 32);
  --copper: rgb(209 122 67);
  --needle: rgb(183 31 21);

  background: var(--deep);
}

svg {
  display: block;
  width: 100%;
  font-size: 18px;
  font-weight: 600;
  text-anchor: middle;
  fill: var(--shine);
}

.graph {
  padding: 6px 0;
}

.pad {
  fill: var(--deep);
  stroke: var(--steel);
}

.contact {
  cursor: pointer;
}

.contact[aria-pressed='true'] .pad {
  fill: var(--gold);
}

.contact[aria-pressed='true'] text {
  fill: var(--deep);
}

.contact:focus-visible .pad,
.contact:hover .pad {
  stroke: var(--shine);
  stroke-width: 3px;
}

@media (prefers-reduced-motion: no-preference) {
  .running {
    animation: drift 0.8s linear infinite;
  }
}

@keyframes drift {
  to {
    stroke-dashoffset: -24;
  }
}
</style>
