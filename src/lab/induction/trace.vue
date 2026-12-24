<script setup lang="ts">
import type { Setup } from './model';

import { computed, useId } from 'vue';

import { peak, sample } from './model';

const props = defineProps<{
  elapsed: number;
  limit?: number;
  setup: Setup;
  span?: number;
}>();
const id = useId();
const extent = computed(() => props.span ?? props.setup.duration);
const limit = computed(() => props.limit ?? peak(props.setup));
const x = (ms: number) => 112 + (718 * ms) / extent.value;
const fluxY = (phi: number) => 40 - phi * 5.6;
const emfY = (e: number) => 114 - (e * 31) / (limit.value || 1);
const at = computed(() =>
  sample(props.setup, props.elapsed / props.setup.duration),
);
const cursor = computed(() => x(props.elapsed));
const paths = computed(() => {
  const { setup: s } = props;
  const flux = [];
  const emf = [];
  for (let i = 0; i <= 240; i++) {
    const t = i / 240;
    const p = sample(s, t);
    const left = x(t * s.duration).toFixed(2);
    flux.push(left + ',' + fluxY(p.flux).toFixed(2));
    emf.push(left + ',' + emfY(p.emf).toFixed(2));
  }
  if (s.duration < extent.value) {
    flux.push('830,' + fluxY(sample(s, 1).flux));
    emf.push('830,114');
  }
  return { flux: flux.join(' '), emf: emf.join(' ') };
});
</script>
<template>
  <svg
    class="induction-trace"
    viewBox="0 0 860 173"
    aria-label="同时观察每匝磁通量和瞬时电动势"
  >
    <defs>
      <clipPath :id="id">
        <rect x="110" y="0" :width="cursor - 109" height="150" />
      </clipPath>
    </defs>
    <rect width="860" height="173" fill="var(--wash)" rx="12" />
    <g stroke="var(--line)">
      <path d="M112 8V147M112 40H830M112 114H830" stroke-width="2" />
      <path
        d="M112 12H830M112 68H830M112 83H830M112 145H830"
        stroke-dasharray="5 5"
      />
      <line
        v-for="i in 4"
        :key="i"
        :x1="112 + 179.5 * i"
        :x2="112 + 179.5 * i"
        y1="8"
        y2="147"
        stroke-dasharray="4 4"
      />
    </g>
    <g fill="var(--accent)">
      <text x="12" y="25">Φ / mWb</text>
      <text x="12" y="59">±5</text>
    </g>
    <g fill="var(--copper)">
      <text x="12" y="105">E / V</text>
      <text x="12" y="135">±{{ (limit || 1).toFixed(2) }}</text>
    </g>
    <g fill="var(--muted)">
      <text x="102" y="46" text-anchor="end">0</text>
      <text x="102" y="120" text-anchor="end">0</text>
      <text
        v-for="i in [0, 1, 2, 3, 4]"
        :key="i"
        :x="112 + 179.5 * i"
        y="166"
        text-anchor="middle"
      >
        {{ (extent * i) / 4 }}
      </text>
      <text x="12" y="166">t / ms</text>
    </g>
    <g :clip-path="`url(#${id})`">
      <polygon :points="paths.emf" fill="var(--copper)" opacity=".13" />
      <polyline
        :points="paths.flux"
        stroke="var(--accent)"
        stroke-width="3.5"
        fill="none"
      />
      <polyline
        :points="paths.emf"
        stroke="var(--copper)"
        stroke-width="3.5"
        fill="none"
      />
    </g>
    <line
      :x1="cursor"
      :x2="cursor"
      y1="9"
      y2="148"
      stroke="var(--muted)"
      stroke-width="1.7"
      stroke-dasharray="5 4"
    />
    <circle :cx="cursor" :cy="fluxY(at.flux)" r="5" fill="var(--accent)" />
    <circle :cx="cursor" :cy="emfY(at.emf)" r="5" fill="var(--copper)" />
  </svg>
</template>
<style scoped>
.induction-trace {
  display: block;
  width: 100%;
  user-select: none;
}

text {
  font-size: 18px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
</style>
