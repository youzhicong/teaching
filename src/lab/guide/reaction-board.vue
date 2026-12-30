<script setup lang="ts">
import { computed, ref, useId } from 'vue';

import { balanceReading } from './equilibrium';
import { rateReading, rateText } from './rate-cell';
const props = defineProps<{
  a: number;
  b: number;
  done: boolean;
  fraction: number;
  rate: boolean;
}>();
const uid = useId();
const velocity = ref(false);
const end = computed(() => (props.rate ? Math.max(5, props.a) : 6));
const total = computed(() => (props.rate ? 1 : props.b));
const t = computed(() => (props.rate ? props.a : 6) * props.fraction);
function sample(time: number, limit = false) {
  if (props.rate) {
    const r = rateReading(time, props.b);
    return { ...r, forward: r.speed, reverse: 0 };
  }
  return balanceReading(props.a, props.b, limit ? null : time);
}
const now = computed(() => sample(t.value, props.done));
// 拿一对分属 A、B 的示意粒子交换颜色，平衡时两类总数均不变。
const exchanged = computed(() => props.done && !props.rate);
const particles = computed(() => Math.round((48 * now.value.b) / total.value));
const max = computed(() => (velocity.value ? sample(0).forward : total.value));
const x = (time: number) => 281 + (356 * time) / end.value;
const y = (n: number) => 260 - (181 * n) / max.value;
const curves = computed(() => {
  const n = Math.ceil((t.value / end.value) * 128);
  const readings = Array.from({ length: n + 1 }, (_, i) => {
    const time = (t.value * i) / Math.max(1, n);
    return { time, ...sample(time) };
  });
  const keys = velocity.value
    ? (['forward', 'reverse'] as const)
    : (['a', 'b'] as const);
  return keys.map((key) =>
    readings.map((r) => x(r.time) + ',' + y(r[key])).join(' '),
  );
});
const labels = computed(() =>
  velocity.value ? ['正反应', '逆反应'] : ['反应物 A', '产物 B'],
);
const reading = (v: number) => (props.rate ? rateText(v) : v.toFixed(4));
</script>
<template>
  <div class="board">
    <svg
      viewBox="0 0 680 344"
      role="img"
      :aria-label="`反应容器中 A 浓度 ${reading(now.a)}，B 浓度 ${reading(
        now.b,
      )} mol/L`"
    >
      <defs>
        <linearGradient :id="`${uid}glass`">
          <stop stop-color="var(--ice)" stop-opacity=".74" />
          <stop offset=".13" stop-color="var(--ice)" stop-opacity=".14" />
          <stop offset=".8" stop-color="var(--ice)" stop-opacity=".04" />
          <stop offset="1" stop-color="var(--ice)" stop-opacity=".62" />
        </linearGradient>
        <linearGradient :id="`${uid}metal`" x2="0" y2="1">
          <stop stop-color="var(--ice)" />
          <stop offset=".7" stop-color="var(--steel)" />
          <stop offset="1" stop-color="var(--well)" />
        </linearGradient>
        <radialGradient
          v-for="(tone, i) in ['var(--gold)', 'var(--aqua)']"
          :key="tone"
          :id="uid + i"
          cx="33%"
          cy="26%"
          r="75%"
        >
          <stop stop-color="var(--ice)" />
          <stop offset=".5" :stop-color="tone" />
          <stop offset="1" :stop-color="tone" stop-opacity=".6" />
        </radialGradient>
      </defs>
      <rect width="680" height="344" rx="18" fill="var(--back)" />
      <path
        d="M63 72V47Q63 23 86 23H183Q222 23 222 64V82H247"
        stroke="var(--steel)"
        stroke-width="6"
        fill="none"
      />
      <path
        d="M34 69V256Q34 281 58 281H179Q201 281 201 256V69Z"
        :fill="`url(#${uid}glass)`"
        stroke="var(--ice)"
        stroke-width="2"
      />
      <path
        d="M39 110V253Q39 274 58 274H179Q196 274 196 253V110"
        fill="var(--gold)"
        :opacity="(0.22 * now.a) / total"
      />
      <path
        d="M39 110V253Q39 274 58 274H179Q196 274 196 253V110"
        fill="var(--aqua)"
        :opacity="(0.22 * now.b) / total"
      />
      <ellipse
        cx="118"
        cy="110"
        rx="79"
        ry="9"
        fill="var(--ice)"
        opacity=".4"
      />
      <rect
        x="26"
        y="59"
        width="183"
        height="21"
        rx="6"
        :fill="`url(#${uid}metal)`"
      />
      <rect
        x="56"
        y="42"
        width="15"
        height="93"
        rx="6"
        fill="var(--steel)"
        stroke="var(--ice)"
      />
      <g v-for="i in 48" :key="i">
        <circle
          :class="{
            forward: exchanged && i === 31,
            backward: exchanged && i === 48,
          }"
          :cx="55 + ((i - 1) % 6) * 25 + 4 * Math.sin(2 * t + i)"
          :cy="127 + Math.floor((i - 1) / 6) * 19 + 3 * Math.cos(3 * t + i)"
          r="7"
          :fill="`url(#${uid}${(i * 17) % 48 < particles ? 1 : 0})`"
        />
      </g>
      <path
        d="M44 90V246"
        stroke="var(--ice)"
        stroke-width="4"
        stroke-linecap="round"
        opacity=".5"
      />
      <rect
        x="20"
        y="281"
        width="197"
        height="12"
        rx="6"
        :fill="`url(#${uid}metal)`"
      />
      <rect
        x="237"
        y="19"
        width="425"
        height="299"
        rx="15"
        fill="var(--well)"
        stroke="var(--steel)"
      />
      <g font-size="16" fill="var(--ice)">
        <text x="118" y="322" text-anchor="middle">
          {{ rate ? 'A → B' : 'A ⇌ B' }} · 粒子示意
        </text>
        <text x="269" y="49" fill="var(--gold)">━ {{ labels[0] }}</text>
        <text x="441" y="49" fill="var(--aqua)">┄ {{ labels[1] }}</text>
        <path
          v-for="i in 5"
          :key="`v${i}`"
          :d="`M${281 + (i - 1) * 89} 79V260`"
          stroke="var(--steel)"
          opacity=".35"
        />
        <path
          v-for="i in 5"
          :key="`h${i}`"
          :d="`M281 ${79 + (i - 1) * 45.25}H637`"
          stroke="var(--steel)"
          opacity=".35"
        />
        <path d="M281 79V260H637" fill="none" stroke="var(--ice)" />
        <text x="257" y="77">{{ Number(max.toFixed(2)) }}</text>
        <text x="263" y="267">0</text>
        <text x="281" y="292">0</text>
        <text x="450" y="292" text-anchor="middle">
          {{ rate ? '时间 / s' : '相对时间' }}
        </text>
        <text x="636" y="292" text-anchor="end">{{ end }}</text>
      </g>
      <path :d="`M${x(t)} 79V260`" stroke="var(--ice)" stroke-dasharray="3 4" />
      <polyline
        v-for="(points, i) in curves"
        :key="i"
        :points="points"
        fill="none"
        :stroke="i ? 'var(--aqua)' : 'var(--gold)'"
        :stroke-dasharray="i ? '6 4' : undefined"
        stroke-width="3.5"
      />
    </svg>
    <div class="metrics">
      <span
        >c(A) · mol/L<b>{{ reading(now.a) }}</b></span
      >
      <span
        >c(B) · mol/L<b>{{ reading(now.b) }}</b></span
      >
      <span v-if="rate"
        >瞬时速率 · mol/(L·s)<b>{{ reading(now.forward) }}</b></span
      >
      <span v-else
        >正 / 逆相对速率<b
          >{{ reading(now.forward) }} / {{ reading(now.reverse) }}</b
        ></span
      >
    </div>
    <div class="status">
      <b v-if="rate">采集时间 {{ t.toFixed(2) }} s</b>
      <template v-else>
        <b>{{
          done ? '平衡极限 · 双向反应仍在进行' : `相对时间 ${t.toFixed(2)}`
        }}</b>
        <button :aria-pressed="velocity" @click="velocity = !velocity">
          {{ velocity ? '查看浓度曲线' : '对照正逆速率' }}
        </button>
      </template>
    </div>
    <small v-if="!rate && done"
      >曲线显示前 6
      个相对时间单位，数字窗单独给出长期极限。两颗描边粒子成对换色，示意平衡时仍有双向反应。</small
    >
  </div>
</template>
<style scoped>
.board {
  --back: rgb(20 51 62);
  --well: rgb(10 31 38);
  --ice: rgb(236 250 252);
  --steel: rgb(114 155 168);
  --aqua: rgb(71 228 211);

  display: grid;
  gap: 10px;
}

svg {
  display: block;
  width: 100%;
}

.metrics,
.status {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
}

.metrics {
  padding: 10px 15px;
  background: var(--mint);
  border-radius: var(--small);
}

.metrics span {
  font-size: 14px;
  color: var(--muted);
}

.metrics b {
  display: block;
  font-size: 17px;
  color: var(--ink);
}

button {
  padding: 8px;
  font: inherit;
  color: var(--accent);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--accent);
  border-radius: var(--small);
}

.forward,
.backward {
  stroke: var(--ice);
  stroke-width: 1.5;
}

@keyframes exchange {
  0%,
  100% {
    fill: var(--gold);
  }

  50% {
    fill: var(--aqua);
  }
}

@media (prefers-reduced-motion: no-preference) {
  .forward,
  .backward {
    animation: exchange 2.4s steps(1, end) infinite;
  }

  .backward {
    animation-delay: -1.2s;
  }
}
</style>
