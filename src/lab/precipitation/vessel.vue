<script setup lang="ts">
import type { Ion } from './model';

import { computed, useId } from 'vue';

import { labels } from './model';

const props = defineProps<{
  chloride: number;
  drop: Ion | null;
  locked: boolean;
  phase: number;
  silver: number;
  solid: number;
  suspended: number;
}>();
const emit = defineEmits<{ dose: [ion: Ion] }>();
const id = useId();
const paint = (name: string) => `url(#${id}-${name})`;
const pipettes = [
  { ion: 'silver', x: 181, tag: 79, name: '银离子' },
  { ion: 'chloride', x: 319, tag: 421, name: '氯离子' },
] as const;
const surface = computed(() => 259 - (props.silver + props.chloride) * 4.6);
const depth = computed(() => 333 - surface.value);
const bottom = computed(() => Math.max(0, props.solid - props.suspended));
const thickness = computed(() => 5.2 * bottom.value);
const source = computed(() => (props.drop === 'silver' ? 181 : 319));
// 进度到 40% 时液滴触液，与反应记录的切换帧一致。
const falling = computed(() => Math.min(1, props.phase / 0.4));
const dropY = computed(() => 106 + (surface.value - 106) * falling.value ** 2);
const progress = computed(() => Math.max(0, (props.phase - 0.4) / 0.6));
const haze = computed(() => Math.min(1, Math.sqrt(props.suspended / 3)));
const plume = computed(() => {
  const t = progress.value;
  const x = source.value + (250 - source.value) * Math.min(1, t * 2);
  const y = surface.value + (depth.value - thickness.value) * (0.17 + 0.79 * t);
  return `translate(${x} ${y}) scale(${0.3 + t} ${0.55 + t})`;
});
// 使用固定分布，暂停与回放时每颗絮粒仍处在同一位置。
const flakes = Array.from({ length: 90 }, (_, i) => ({
  x: ((i * 73) % 89) / 89,
  y: ((i * 23) % 59) / 59,
  radius: 1.15 + (i % 5) * 0.47,
}));
function flocX(x: number) {
  const width = Math.min(1, 0.16 + progress.value * 2.1);
  return source.value + (126 + 248 * x - source.value) * width;
}
function flocY(y: number) {
  const t = progress.value;
  return (
    surface.value +
    (depth.value - thickness.value) *
      (t + (1 - t) * y * Math.min(1, 0.35 + t * 2))
  );
}
function dose(ion: Ion) {
  if (!props.locked) {
    emit('dose', ion);
  }
}
</script>

<template>
  <svg
    class="precipitation-vessel"
    viewBox="0 0 500 375"
    role="group"
    aria-label="可点击两支滴管的沉淀实验烧杯"
  >
    <defs>
      <radialGradient :id="`${id}-room`" cx=".46" cy=".42" r=".73">
        <stop stop-color="var(--teal)" />
        <stop offset="1" stop-color="var(--deep)" />
      </radialGradient>
      <linearGradient :id="`${id}-table`" x2="0" y2="1">
        <stop stop-color="var(--teal)" />
        <stop offset="1" stop-color="var(--deep)" />
      </linearGradient>
      <linearGradient :id="`${id}-glass`">
        <stop stop-color="white" stop-opacity=".5" />
        <stop offset=".06" stop-color="white" stop-opacity=".06" />
        <stop offset=".12" stop-color="white" stop-opacity=".26" />
        <stop offset=".22" stop-color="white" stop-opacity=".04" />
        <stop offset=".77" stop-color="white" stop-opacity=".015" />
        <stop offset=".93" stop-color="white" stop-opacity=".16" />
        <stop offset="1" stop-color="white" stop-opacity=".48" />
      </linearGradient>
      <linearGradient :id="`${id}-rubber`">
        <stop stop-color="black" stop-opacity=".3" />
        <stop offset=".33" stop-color="white" stop-opacity=".42" />
        <stop offset=".52" stop-color="white" stop-opacity=".08" />
        <stop offset="1" stop-color="black" stop-opacity=".43" />
      </linearGradient>
      <linearGradient :id="`${id}-liquid`" x2="0" y2="1">
        <stop stop-color="white" stop-opacity=".15" />
        <stop offset=".82" stop-color="white" stop-opacity=".03" />
        <stop offset="1" stop-color="white" stop-opacity=".19" />
      </linearGradient>
      <linearGradient :id="`${id}-salt`" x2="0" y2="1">
        <stop stop-color="white" />
        <stop offset=".75" stop-color="var(--crystal)" />
        <stop offset="1" stop-color="var(--milk)" />
      </linearGradient>
      <radialGradient :id="`${id}-cloud`">
        <stop stop-color="white" />
        <stop offset=".6" stop-color="white" stop-opacity=".54" />
        <stop offset="1" stop-color="white" stop-opacity="0" />
      </radialGradient>
      <clipPath :id="`${id}-inside`">
        <path d="M114 130H386V327Q386 349 250 349T114 327Z" />
      </clipPath>
      <clipPath :id="`${id}-water`">
        <path :d="`M114 ${surface}a136 14 0 0 1 272 0V350H114Z`" />
      </clipPath>
    </defs>
    <rect width="500" height="375" rx="16" :fill="paint('room')" />
    <path
      d="M0 311H500V359Q500 375 484 375H16Q0 375 0 359Z"
      :fill="paint('table')"
    />
    <path d="M0 311H500" stroke="white" stroke-opacity=".18" />
    <ellipse cx="252" cy="346" rx="170" ry="20" fill="black" opacity=".28" />
    <ellipse cx="249" cy="350" rx="137" ry="11" :fill="paint('glass')" />
    <path
      d="M108 131V330Q108 355 250 355T392 330V131"
      :fill="paint('glass')"
      stroke="var(--rim)"
      stroke-width="2"
    />
    <ellipse
      cx="250"
      cy="131"
      rx="143"
      ry="16"
      fill="var(--deep)"
      fill-opacity=".14"
      stroke="var(--rim)"
      stroke-width="2"
    />
    <g :clip-path="paint('inside')">
      <path
        :d="`M114 ${surface}a136 14 0 0 0 272 0V352H114Z`"
        :fill="paint('liquid')"
      />
      <ellipse
        cx="250"
        :cy="surface"
        rx="136"
        ry="14"
        fill="white"
        fill-opacity=".16"
        stroke="var(--rim)"
        stroke-width="1.8"
      />
      <ellipse
        cx="250"
        cy="332"
        rx="137"
        ry="15"
        fill="var(--deep)"
        fill-opacity=".24"
        stroke="white"
        stroke-opacity=".5"
      />
      <g
        v-if="suspended > 0"
        :clip-path="paint('water')"
        :opacity="haze"
        data-state="suspension"
      >
        <rect
          x="114"
          :y="surface - 14"
          width="272"
          :height="depth + 32"
          fill="white"
          :opacity="0.48 * Math.min(1, progress * 4)"
        />
        <g :transform="plume" :fill="paint('cloud')">
          <ellipse rx="116" ry="63" />
          <ellipse cx="-46" cy="21" rx="83" ry="36" />
          <ellipse cx="57" cy="-17" rx="69" ry="49" />
        </g>
        <circle
          v-for="(flake, i) in flakes"
          :key="i"
          :cx="flocX(flake.x)"
          :cy="flocY(flake.y)"
          :r="flake.radius"
          fill="white"
          opacity=".84"
        />
      </g>
      <g
        v-if="bottom > 0"
        data-state="sediment"
        :opacity="Math.min(1, thickness / 4)"
      >
        <path
          :d="`M114 ${333 - thickness}a136 14 0 0 0 272 0V350H114Z`"
          :fill="paint('salt')"
        />
        <ellipse
          cx="250"
          :cy="333 - thickness"
          rx="136"
          ry="14"
          fill="var(--milk)"
        />
        <g :transform="`translate(0 ${333 - thickness})`">
          <circle
            v-for="(flake, i) in flakes"
            :key="i"
            :cx="126 + flake.x * 248"
            :cy="(flake.y - 0.5) * 11"
            :r="flake.radius"
            fill="white"
            opacity=".83"
          />
        </g>
      </g>
      <ellipse
        v-if="drop && phase >= 0.4 && phase < 0.64"
        :cx="source"
        :cy="surface"
        :rx="9 + progress * 133"
        :ry="1 + progress * 23"
        stroke="white"
        stroke-width="2"
        fill="none"
        :opacity="1 - progress * 2.5"
      />
    </g>
    <g stroke-linecap="round" fill="none">
      <path
        d="M108 132L85 117Q88 135 108 141Q157 151 250 150Q389 150 396 131"
        stroke="var(--rim)"
        stroke-width="3"
      />
      <path d="M85 117L137 122" stroke="var(--rim)" stroke-width="2" />
      <path
        d="M120 146V320M382 149V328"
        stroke="white"
        stroke-width="3"
        opacity=".57"
      />
      <path
        d="M139 159V301"
        stroke="white"
        stroke-opacity=".18"
        stroke-width="13"
      />
      <path d="M352 161V237" stroke="white" stroke-width="7" opacity=".16" />
      <path
        d="M131 340Q228 365 365 342"
        stroke="white"
        stroke-width="2"
        opacity=".74"
      />
      <line
        v-for="i in 15"
        :key="i"
        x1="381"
        :x2="i % 2 ? 355 : 368"
        :y1="159 + i * 10"
        :y2="159 + i * 10"
        stroke="var(--milk)"
        stroke-width="2"
      />
    </g>
    <g v-if="drop && phase < 0.4" :transform="`translate(${source} ${dropY})`">
      <path
        d="M0 -10Q-12 7 0 8Q12 7 0 -10Z"
        stroke="white"
        :fill="paint('glass')"
        stroke-width="1.8"
      />
      <ellipse cx="-2" cy="2" rx="1.4" ry="2.7" fill="white" />
    </g>
    <g
      v-for="p in pipettes"
      :key="p.ion"
      class="pipette"
      :class="[p.ion, { active: drop === p.ion }]"
      :data-dose="p.ion"
      role="button"
      :aria-label="`滴加${p.name}溶液`"
      :tabindex="locked ? -1 : 0"
      :aria-disabled="locked"
      @click="dose(p.ion)"
      @keydown.enter.prevent="dose(p.ion)"
      @keydown.space.prevent="dose(p.ion)"
    >
      <title>点击滴加{{ p.name }}溶液</title>
      <rect
        :x="Math.min(p.tag - 68, p.x - 22)"
        y="4"
        width="193"
        height="96"
        fill="transparent"
      />
      <g :transform="`translate(${p.x} 0)`">
        <path
          d="M-9 37V70L-3 83V98H3V83L9 70V37Z"
          :fill="paint('glass')"
          stroke="var(--rim)"
          stroke-width="2"
        />
        <path
          d="M-8 52Q0 55 8 52L8 69L2 82V96H-2V82L-8 69Z"
          fill="white"
          opacity=".33"
        />
        <path
          d="M-5 42V65"
          stroke="white"
          stroke-opacity=".85"
          stroke-width="2"
        />
        <rect
          x="-14"
          y="7"
          width="28"
          height="34"
          rx="13"
          fill="var(--reagent)"
        />
        <rect
          x="-14"
          y="7"
          width="28"
          height="34"
          rx="13"
          :fill="paint('rubber')"
        />
        <rect
          x="-15"
          y="32"
          width="30"
          height="8"
          rx="3"
          fill="var(--reagent)"
        />
      </g>
      <g :transform="`translate(${p.tag} 14)`" text-anchor="middle">
        <rect
          class="tag"
          x="-66"
          width="132"
          height="76"
          rx="12"
          fill="var(--deep)"
          stroke="var(--reagent)"
          stroke-width="2"
        />
        <text
          x="-25"
          y="31"
          font-size="23"
          font-weight="700"
          fill="var(--reagent)"
        >
          {{ labels[p.ion] }}
        </text>
        <text x="29" y="29" font-size="16" fill="white">滴加</text>
        <text y="59" font-size="17" fill="white">
          已加 {{ props[p.ion] }} mmol
        </text>
      </g>
    </g>
  </svg>
</template>
<style scoped>
.precipitation-vessel {
  --teal: rgb(49 103 106);
  --deep: rgb(12 48 56);
  --rim: rgb(192 228 229);
  --milk: rgb(245 250 252);
  --crystal: rgb(202 222 233);

  display: block;
  width: 100%;
  height: auto;
  font-variant-numeric: tabular-nums;
  user-select: none;
}

.silver {
  --reagent: rgb(120 221 241);
}

.chloride {
  --reagent: rgb(255 203 107);
}

.pipette[aria-disabled='false'] {
  cursor: pointer;
}

.pipette:focus-visible .tag,
.pipette[aria-disabled='false']:hover .tag,
.pipette.active .tag {
  fill: var(--teal);
  stroke: white;
  stroke-width: 3;
}
</style>
