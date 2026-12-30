<script setup lang="ts">
import { computed, useId } from 'vue';

import { state } from '../precipitation/model';
const props = defineProps<{
  chloride: number;
  fraction: number;
  silver: number;
}>();
const uid = useId();
const read = computed(() =>
  state([
    { ion: 'silver', amount: props.silver },
    { ion: 'chloride', amount: props.chloride },
  ]),
);
const pairs = computed(() => Math.round(2 * read.value.solid));
const settle = computed(() =>
  Math.min(1, Math.max(0, (props.fraction - 0.42) / 0.58)),
);
const dots = computed(() => {
  const u = props.fraction;
  const join = Math.min(1, u / 0.42);
  const blend = join * join * (3 - 2 * join);
  return [props.silver, props.chloride].flatMap((amount, side) =>
    Array.from({ length: amount * 2 }, (_, i) => {
      const matched = i < pairs.value;
      const j = matched ? i : i - pairs.value;
      const sign = side ? 1 : -1;
      const x0 = 510 + sign * (32 + (i % 4) * 35);
      const y0 = 108 + Math.floor(i / 4) * 29;
      const x = 510 + ((j % 5) - 2) * 55 + (matched ? sign * 10 : 0);
      const y = 104 + Math.floor(j / 5) * 30;
      const sx = 510 + ((j % 5) - 2) * 52 + (matched ? sign * 10 : 0);
      const sy = 305 - Math.floor(j / 5) * 24;
      const fall = matched ? settle.value ** 1.3 : 0;
      const drift = 7 * Math.sin(u * 12 + i) * Math.sin(Math.PI * join);
      return {
        key: side + '-' + i,
        side,
        x: x0 + (x - x0) * blend + (sx - x) * fall + drift,
        y: y0 + (y - y0) * blend + (sy - y) * fall + drift,
        paired: matched && join === 1,
      };
    }),
  );
});
</script>
<template>
  <div class="board">
    <svg
      viewBox="0 0 700 352"
      role="img"
      :aria-label="`银离子 ${silver} mmol，氯离子 ${chloride} mmol，已配对 ${
        fraction >= 0.42 ? pairs : 0
      } 对`"
    >
      <defs>
        <linearGradient :id="`${uid}glass`">
          <stop stop-color="var(--shine)" stop-opacity=".8" />
          <stop offset=".18" stop-color="var(--glow)" stop-opacity=".18" />
          <stop offset=".7" stop-color="var(--deep)" stop-opacity=".32" />
          <stop offset="1" stop-color="var(--shine)" stop-opacity=".7" />
        </linearGradient>
        <linearGradient :id="`${uid}bed`" x2="0" y2="1">
          <stop stop-color="var(--shine)" />
          <stop offset="1" stop-color="var(--glow)" />
        </linearGradient>
      </defs>
      <rect width="700" height="352" rx="18" fill="var(--deep)" />
      <g fill="var(--shine)" font-size="18">
        <text x="22" y="35">试管架 · 宏观观察</text>
        <text x="355" y="35">粒子配对 · 每个图标 0.5 mmol</text>
      </g>
      <path
        d="M24 70H292V300H24ZM24 124H292M24 247H292"
        stroke="var(--glow)"
        fill="none"
        stroke-width="6"
        opacity=".5"
      />
      <g
        v-for="(name, i) in ['Ag⁺', 'Cl⁻', '混合管']"
        :key="name"
        :transform="`translate(${76 + i * 82} 0)`"
      >
        <path
          d="M-25 85V254a25 25 0 0 0 50 0V85"
          :fill="`url(#${uid}glass)`"
          stroke="var(--glow)"
          stroke-width="2"
        />
        <ellipse
          cy="85"
          rx="29"
          ry="6"
          fill="var(--deep)"
          stroke="var(--shine)"
          stroke-width="2"
        />
        <g
          :opacity="
            i === 2 ? Math.min(1, fraction * 5) : 1 - Math.min(1, fraction * 5)
          "
        >
          <path
            d="M-22 152V253a22 22 0 0 0 44 0V152"
            fill="var(--glow)"
            opacity=".43"
          />
          <ellipse cy="152" rx="22" ry="5" fill="var(--glow)" />
        </g>
        <g v-if="i === 2 && pairs">
          <path
            d="M-22 154V253a22 22 0 0 0 44 0V154"
            fill="var(--shine)"
            :opacity="
              Math.min(0.76, pairs / 17) *
              Math.min(1, fraction * 4) *
              (1 - settle)
            "
          />
          <circle
            v-for="n in pairs * 6"
            :key="n"
            :cx="((n * 29) % 37) - 18"
            :cy="
              (159 + ((n * 37) % 81)) * (1 - settle) +
              (260 - ((n % 7) * pairs) / 4) * settle
            "
            r="2"
            fill="var(--shine)"
            :opacity="Math.min(1, fraction * 4)"
          />
          <path
            v-if="settle > 0"
            :d="`M-21 ${253 - pairs * 1.4}V253a21 21 0 0 0 42 0V${
              253 - pairs * 1.4
            }Z`"
            :fill="`url(#${uid}bed)`"
            :opacity="settle"
          />
        </g>
        <path
          d="M-17 98V236"
          stroke="var(--shine)"
          stroke-width="4"
          stroke-linecap="round"
          opacity=".65"
        />
        <text y="323" text-anchor="middle" fill="var(--shine)" font-size="18">
          {{ name }}
        </text>
      </g>
      <rect
        x="335"
        y="61"
        width="345"
        height="271"
        rx="16"
        fill="var(--well)"
        stroke="var(--glow)"
      />
      <path
        v-if="fraction === 0"
        d="M510 72V319"
        stroke="var(--glow)"
        stroke-dasharray="6 6"
      />
      <g
        v-for="dot in dots"
        :key="dot.key"
        :transform="`translate(${dot.x} ${dot.y})`"
      >
        <circle
          r="10"
          :fill="dot.side ? 'var(--glow)' : 'var(--gold)'"
          :stroke="dot.paired ? 'var(--shine)' : 'var(--deep)'"
          stroke-width="2"
        />
        <path
          :d="dot.side ? 'M-5 0H5' : 'M-5 0H5M0 -5V5'"
          stroke="var(--deep)"
          stroke-width="2"
        />
      </g>
    </svg>
    <div class="counts">
      <span
        >Ag⁺ <b>{{ silver }} mmol</b></span
      ><span
        >Cl⁻ <b>{{ chloride }} mmol</b></span
      >
      <span
        >已配对 <b>{{ fraction >= 0.42 ? pairs : 0 }} 对</b></span
      >
    </div>
    <small>Ag⁺ + Cl⁻ → AgCl↓ 按完全沉淀近似，图中只显示参与反应的离子。</small>
  </div>
</template>
<style scoped>
.board {
  --deep: rgb(22 49 64);
  --shine: rgb(248 253 255);
  --glow: rgb(126 222 215);
  --well: rgb(13 37 49);

  display: grid;
  gap: 10px;
}

svg {
  display: block;
  width: 100%;
  height: auto;
}

.counts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: space-around;
  padding: 10px;
  background: var(--mint);
  border-radius: var(--small);
}

.counts b {
  color: var(--accent);
}

small {
  color: var(--muted);
}
</style>
