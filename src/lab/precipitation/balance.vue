<script setup lang="ts">
import type { Dose } from './model';

import { computed } from 'vue';

import { state } from './model';

const props = defineProps<{ span: number; steps: Dose[] }>();
const extent = computed(() => Math.max(4, props.span));
const s = computed(() => state(props.steps));
function colour(j: number, filled: boolean) {
  if (!filled) {
    return 'var(--line)';
  }
  return j ? 'var(--chloride)' : 'var(--silver)';
}
const history = computed(() =>
  props.steps.map((_, i) => state(props.steps.slice(0, i + 1)).solid),
);
const points = computed(() => {
  const n = extent.value;
  return [
    '42,119',
    ...history.value.map((value, i) =>
      [42 + (307 * (i + 1)) / n, 119 - 9 * value].join(','),
    ),
  ].join(' ');
});
</script>
<template>
  <div class="balance">
    <div class="amounts">
      <b>AgCl {{ s.solid }} mmol</b><strong>本次 +{{ s.lastGain }}</strong>
    </div>
    <svg viewBox="0 0 376 144" aria-label="每两格上下配对生成氯化银">
      <g v-for="(n, j) in [s.silver, s.chloride]" :key="j">
        <text
          x="2"
          :y="32 + 54 * j"
          :fill="j ? 'var(--chloride)' : 'var(--silver)'"
        >
          {{ j ? 'Cl⁻' : 'Ag⁺' }}
        </text>
        <rect
          v-for="i in 20"
          :key="i"
          :x="51 + (i - 1) * 16"
          :y="14 + 54 * j"
          rx="3"
          width="12"
          height="22"
          :fill="colour(j, i <= n * 2)"
        />
        <text
          :x="5 + 189 * j"
          y="129"
          :fill="j ? 'var(--chloride)' : 'var(--silver)'"
        >
          {{ j ? `余 Cl⁻ ${s.freeChloride}` : `余 Ag⁺ ${s.freeSilver}` }} mmol
        </text>
      </g>
      <path
        v-for="i in s.solid * 2"
        :key="i"
        :d="`M${57 + (i - 1) * 16} 37v29`"
        stroke="var(--accent)"
        stroke-width="2"
        stroke-dasharray="4 3"
      />
      <circle
        v-for="i in s.solid * 2"
        :key="`solid${i}`"
        :cx="57 + (i - 1) * 16"
        cy="52"
        r="5.3"
        fill="white"
        stroke="var(--accent)"
        stroke-width="1.6"
      />
    </svg>
    <p>每格 0.5 mmol，每对连线表示生成 0.5 mmol AgCl。</p>
    <svg class="curve" viewBox="0 0 376 152" aria-label="逐次加液与沉淀累计量">
      <text x="5" y="17">沉淀总量 / mmol</text>
      <g v-for="n in [0, 5, 10]" :key="n">
        <line
          x1="42"
          x2="351"
          :y1="119 - n * 9"
          :y2="119 - n * 9"
          stroke="var(--line)"
        />
        <text x="33" :y="125 - n * 9" text-anchor="end">{{ n }}</text>
      </g>
      <path d="M42 28V119H355" stroke="currentColor" fill="none" />
      <polyline
        :points="points"
        fill="none"
        stroke="var(--accent)"
        stroke-width="3"
      />
      <circle
        v-for="(y, i) in history"
        :key="i"
        :cx="42 + (307 * (i + 1)) / extent"
        :cy="119 - 9 * y"
        :r="history.length > 25 ? 3 : 4.5"
        :fill="y === (history[i - 1] ?? 0) ? 'var(--warning)' : 'var(--accent)'"
      />
      <text x="42" y="143" text-anchor="middle">0</text>
      <text x="198" y="143" text-anchor="middle">加液次数</text>
      <text x="349" y="143" text-anchor="middle">
        {{ extent }}
      </text>
    </svg>
  </div>
</template>
<style scoped>
.balance {
  display: grid;
  gap: 0.35em;
  color: var(--ink);
}

.amounts {
  display: flex;
  gap: 0.5em;
  align-items: center;
  justify-content: space-between;
  font-size: 1.09em;
  color: var(--accent);
}

svg {
  display: block;
  width: 100%;
  max-height: 16vh;
  margin: auto;
}

text {
  font-size: 18px;
  font-weight: 600;
}

text:not([fill]) {
  fill: var(--ink);
}

p {
  margin: 0;
  font-size: 0.9em;
  line-height: 1.45;
  color: var(--muted);
}
</style>
