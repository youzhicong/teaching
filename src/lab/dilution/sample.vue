<script setup lang="ts">
import type { Setup } from './model';

import { computed } from 'vue';

import { dissociationDegree } from '../course/reactionTopics';
import Glass from './glass.vue';
import { original, show, snapshot, summary, targetVolume } from './model';

const props = defineProps<{ locked: boolean; masked: boolean; setup: Setup }>();
defineEmits<{ move: [volume: number] }>();
const current = computed(() => snapshot(props.setup));
const initial = computed(() => snapshot(original(props.setup)));
const operation = computed(() => {
  const step = props.setup.steps.at(-1);
  return step ? summary(step) : '取原液 10 mL';
});
const axis = (factor: number) => 19 + ((factor - 1) * 320) / 19;
const lines = computed(() => {
  const samples = Array.from({ length: 153 }, (_, i) => {
    const factor = 1 + i / 8;
    const degree = dissociationDegree(props.setup.stock, factor);
    return {
      factor,
      degree,
      hydrogen: (degree * props.setup.stock) / (factor * 100),
    };
  });
  return (['degree', 'hydrogen'] as const).map((key) => {
    const maximum = Math.max(...samples.map((s) => s[key]));
    const y = (n: number) => 53 - (n * 45) / maximum;
    const path = samples
      .map((s) => axis(s.factor).toFixed(2) + ',' + y(s[key]).toFixed(2))
      .join(' ');
    return {
      key,
      path,
      top: y(current.value[key]),
      name: key === 'degree' ? '电离度 α' : 'c(H⁺)',
      unit: key === 'degree' ? '%' : 'mmol/L',
      start: initial.value[key],
      value: current.value[key],
    };
  });
});
</script>
<template>
  <div class="sample">
    <Glass
      :volume="current.volume"
      :goal="targetVolume(setup)"
      :limit="current.limit"
      :locked="locked"
      @move="$emit('move', $event)"
    />
    <div class="analysis">
      <div class="operation">
        <b>{{ operation }}</b><strong>{{ current.volume }} mL</strong>
      </div>
      <div v-if="masked" class="blind">
        <b>先预测，再看数据</b>
        <p>电离的弱酸占比怎样变？每升溶液中的 H⁺ 呢？</p>
        <p>取出的是水，还是已经混匀的溶液？</p>
      </div>
      <template v-else>
        <div class="values">
          <div>
            <span>实际稀释</span
            ><b data-reading="factor">{{ show(current.factor) }} 倍</b>
          </div>
          <div>
            <span>剩余弱酸总量</span
            ><b data-reading="amount">{{ show(current.amount) }} μmol</b>
          </div>
          <div>
            <span>弱酸总浓度</span
            ><b data-reading="concentration"
              >{{ show(current.concentration) }} mmol/L</b
            >
          </div>
        </div>
        <div
          v-for="line in lines"
          :key="line.key"
          class="trend"
          :class="line.key"
        >
          <div>
            <b>{{ line.name }}</b><span
              >{{ show(line.start) }} →
              <strong :data-reading="line.key">{{ show(line.value) }}</strong>
              {{ line.unit }}</span
            >
          </div>
          <svg
            class="trace"
            viewBox="0 0 360 74"
            role="img"
            :aria-label="`${line.name}随实际稀释倍数的变化`"
          >
            <g v-for="n in [1, 5, 10, 15, 20]" :key="n">
              <line
                :x1="axis(n)"
                :x2="axis(n)"
                y1="5"
                y2="53"
                stroke="var(--line)"
              />
              <text
                :x="axis(n)"
                y="70"
                text-anchor="middle"
                fill="var(--muted)"
                font-size="14"
              >
                {{ n }}倍
              </text>
            </g>
            <path
              d="M19 5 V53 H339"
              stroke="var(--muted)"
              opacity=".48"
              fill="none"
            />
            <polygon
              :points="`19,53 ${line.path} 339,53`"
              fill="currentColor"
              opacity=".09"
            />
            <polyline
              :points="line.path"
              stroke="currentColor"
              stroke-width="2.6"
              fill="none"
            />
            <line
              :x1="axis(current.factor)"
              :x2="axis(current.factor)"
              y1="3"
              y2="53"
              stroke="currentColor"
              stroke-dasharray="4 3"
            />
            <circle
              :cx="axis(current.factor)"
              :cy="line.top"
              r="5.2"
              fill="currentColor"
              stroke="var(--ivory)"
              stroke-width="2"
            />
          </svg>
        </div>
      </template>
    </div>
  </div>
</template>
<style scoped>
.sample {
  display: grid;
  grid-template-columns: minmax(0, 1.07fr) minmax(0, 1fr);
  gap: 1em;
  align-items: center;
  min-width: 0;
}

.dilution-glass {
  width: 100%;
  max-height: 43vh;
}

.analysis {
  display: grid;
  gap: 0.45em;
  min-width: 0;
}

.operation,
.values,
.trend div {
  display: flex;
  gap: 0.35em;
  align-items: baseline;
  justify-content: space-between;
}

.operation {
  color: var(--ink);
}

.operation strong {
  font-size: 1.25em;
  color: var(--accent);
}

.values {
  padding: 0.5em 0.62em;
  font-size: 0.92em;
  background: var(--wash);
  border-radius: var(--small);
}

.values span,
.values b {
  display: block;
}

.values span {
  margin-bottom: 0.24em;
  font-size: 0.92em;
  color: var(--muted);
}

.values b {
  white-space: nowrap;
}

.degree {
  color: var(--accent);
}

.hydrogen {
  color: var(--amber);
}

.trend span {
  color: var(--muted);
}

.trend strong {
  font-size: 1.16em;
  color: var(--ink);
}

.trace {
  display: block;
  width: 100%;
  max-height: 10.5vh;
}

.blind {
  padding: 1.3em;
  line-height: 1.65;
  background: var(--wash);
  border-radius: var(--round);
}

.blind b {
  font-size: 1.16em;
  color: var(--accent);
}

.blind p {
  margin: 0.8em 0 0;
}

@media (max-width: 1160px) {
  .sample {
    grid-template-columns: minmax(0, 0.87fr) minmax(0, 1fr);
    gap: 0.55em;
    font-size: 0.94em;
  }

  .values {
    padding-inline: 0.34em;
  }
}
</style>
