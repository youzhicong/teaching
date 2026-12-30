<script setup lang="ts">
import { computed, ref, useId } from 'vue';

import { topics } from '../course/catalog';
import { phaseLag } from './oscillation';

const props = defineProps<{ a: number; b: number; fraction: number }>();
const topic = topics.resonance;
if (!topic) {
  throw new Error('缺少受迫振动课例');
}
const gain = topic.read;
const uid = useId();
const paint = (part: string) => `url(#${uid}${part})`;
const zoom = ref(false);
const amplitude = computed(() => gain(props.a, props.b));
const lag = computed(() => phaseLag(props.a, props.b));
// 以重力平衡点为零，向下为正。恒力时停在静态偏移处。
const angle = computed(() => (props.a ? props.fraction * 8 * Math.PI : 0));
const force = computed(() => Math.cos(angle.value));
const displacement = computed(
  () => amplitude.value * Math.cos(angle.value - lag.value),
);
const position = computed(() => 166 + 13 * displacement.value);
const spring = computed(() => {
  const pitch = (position.value - 24 - 46) / 8;
  const coils = Array.from({ length: 8 }, (_, i) => {
    const y = 46 + pitch * i;
    return {
      rear: `M119 ${y}q22 -3 44 ${pitch / 2}`,
      front: `M163 ${y + pitch / 2}q-22 ${pitch / 2 + 3} -44 ${pitch / 2}`,
    };
  });
  return {
    rear: coils.map((c) => c.rear).join(''),
    front: coils.map((c) => c.front).join(''),
  };
});

// 线性阻尼比 0.1。连续响应曲线的峰未必落在旋钮的 0.1 Hz 档位上。
const peak = computed(() => props.b * Math.sqrt(1 - 2 * 0.1 ** 2));
const domain = computed(() => {
  if (zoom.value) {
    return {
      low: 0.97 * props.b,
      width: 0.04 * props.b,
      base: 4.85,
      height: 0.2,
      columns: 4,
      rows: 4,
    };
  }
  return { low: 0, width: 10, base: 0, height: 6, columns: 5, rows: 6 };
});
const x = (f: number) =>
  50 + (264 * (f - domain.value.low)) / domain.value.width;
const y = (r: number) =>
  226 - (172 * (r - domain.value.base)) / domain.value.height;
const current = computed(() => x(props.a));
const inView = computed(
  () => current.value >= 50 - 1e-8 && current.value <= 314 + 1e-8,
);
const points = computed(() => {
  const { low, width } = domain.value;
  const frequencies = Array.from(
    { length: 401 },
    (_, i) => low + (i * width) / 400,
  );
  frequencies.push(peak.value, props.b);
  return frequencies
    .sort((a, b) => a - b)
    .map((f) => `${x(f)},${y(gain(f, props.b))}`)
    .join(' ');
});
const columns = computed(() => {
  const { low, width, columns: count } = domain.value;
  return Array.from({ length: count + 1 }, (_, i) => {
    const f = low + (i * width) / count;
    return { x: x(f), label: f.toFixed(zoom.value ? 3 : 0) };
  });
});
const rows = computed(() => {
  const { base, height, rows: count } = domain.value;
  return Array.from({ length: count + 1 }, (_, i) => {
    const r = base + (i * height) / count;
    return { y: y(r), label: r.toFixed(zoom.value ? 2 : 0) };
  });
});
</script>
<template>
  <div class="resonator">
    <div class="panels">
      <svg
        viewBox="0 0 340 292"
        role="img"
        aria-label="弹簧振子。金色箭头代表驱动力，青色指针指示相对位移，向下为正。"
      >
        <defs>
          <linearGradient :id="`${uid}steel`">
            <stop stop-color="var(--steel)" />
            <stop offset=".27" stop-color="var(--ice)" />
            <stop offset=".75" stop-color="var(--steel)" />
            <stop offset="1" stop-color="var(--well)" />
          </linearGradient>
          <linearGradient :id="`${uid}weight`">
            <stop stop-color="var(--steel)" />
            <stop offset=".18" stop-color="var(--ice)" />
            <stop offset=".5" stop-color="var(--aqua)" />
            <stop offset="1" stop-color="var(--steel)" />
          </linearGradient>
        </defs>
        <ellipse cx="135" cy="276" rx="120" ry="9" fill="var(--well)" />
        <path d="M32 256H222L239 273H17Z" fill="var(--steel)" />
        <rect x="17" y="271" width="222" height="7" rx="3" fill="var(--well)" />
        <rect
          x="36"
          y="15"
          width="13"
          height="250"
          rx="4"
          :fill="paint('steel')"
        />
        <rect
          x="30"
          y="24"
          width="130"
          height="10"
          rx="4"
          fill="var(--steel)"
        />
        <rect x="27" y="16" width="31" height="26" rx="4" fill="var(--well)" />
        <circle cx="42" cy="29" r="8" :fill="paint('steel')" />
        <path d="M38 33L46 25" stroke="var(--well)" stroke-width="2" />
        <g fill="none" stroke-linecap="round" stroke-width="3">
          <path
            :d="`M141 32V39L119 46M119 ${position - 24}L141 ${position - 16}v5`"
            stroke="var(--ice)"
          />
          <path :d="spring.rear" stroke="var(--steel)" />
          <path :d="spring.front" :stroke="paint('steel')" />
        </g>
        <path
          d="M53 166H271"
          stroke="var(--ice)"
          stroke-dasharray="4 4"
          opacity=".6"
        />
        <rect x="225" y="88" width="46" height="156" rx="4" fill="var(--ice)" />
        <g
          v-for="n in 11"
          :key="n"
          :transform="`translate(225 ${88 + 13 * n})`"
        >
          <path d="M0 0H12" stroke="var(--ink)" stroke-width="1.5" />
          <text v-if="[1, 6, 11].includes(n)" x="28" y="5" fill="var(--ink)">
            {{ n === 11 ? '+5' : n - 6 }}
          </text>
        </g>
        <path
          v-if="a"
          :d="`M279 ${166 - 13 * amplitude}h9v${26 * amplitude}h-9`"
          fill="none"
          stroke="var(--aqua)"
          stroke-width="2"
        />
        <g :transform="`translate(141 ${position})`">
          <path d="M25 -2H72V-6L89 0 72 6V2H25Z" fill="var(--aqua)" />
          <rect
            v-for="i in 3"
            :key="i"
            x="-32"
            :y="-15 + (i - 1) * 10"
            width="64"
            height="10"
            rx="3"
            :fill="paint('weight')"
            stroke="var(--well)"
          />
          <path d="M-32 0H-59" stroke="var(--gold)" stroke-dasharray="3 3" />
          <circle cx="-59" cy="0" r="3" fill="var(--gold)" />
          <g
            v-if="Math.abs(force) > 0.04"
            :transform="`translate(-59 0) scale(1 ${Math.sign(force)})`"
          >
            <path
              :d="`M0 0V${Math.abs(force) * 36}`"
              stroke="var(--gold)"
              stroke-width="4"
            />
            <path
              :transform="`translate(0 ${Math.abs(force) * 36})`"
              d="M-7 -4L0 7 7 -4Z"
              fill="var(--gold)"
            />
          </g>
        </g>
        <text x="257" y="32" fill="var(--gold)">↕ 驱动力</text>
        <text x="257" y="58" fill="var(--aqua)">相对位移</text>
        <text x="285" y="274">向下为正</text>
      </svg>
      <svg
        viewBox="0 0 340 292"
        role="img"
        :aria-label="`频率响应曲线，峰值频率 ${peak.toFixed(3)} 赫兹，固有频率 ${b} 赫兹`"
      >
        <text x="18" y="28" text-anchor="start">相对振幅</text>
        <text x="321" y="28" text-anchor="end" fill="var(--gold)">
          {{ inView ? `● 当前 ${a.toFixed(1)} Hz` : '当前频率在图外' }}
        </text>
        <rect x="50" y="54" width="264" height="172" fill="var(--well)" />
        <g v-for="row in rows" :key="row.label">
          <path :d="`M50 ${row.y}h264`" stroke="var(--steel)" opacity=".4" />
          <text x="41" :y="row.y + 5" text-anchor="end">{{ row.label }}</text>
        </g>
        <g v-for="col in columns" :key="col.label">
          <path :d="`M${col.x} 54V226`" stroke="var(--steel)" opacity=".4" />
          <text :x="col.x" y="248">{{ col.label }}</text>
        </g>
        <path d="M50 54V226H314" stroke="var(--ice)" fill="none" />
        <path
          :d="`M${x(b)} 54V226`"
          stroke="var(--ice)"
          stroke-width="2"
          stroke-dasharray="6 5"
        />
        <polyline
          :points="points"
          stroke="var(--aqua)"
          stroke-width="3"
          fill="none"
        />
        <path
          :transform="`translate(${x(peak)} ${y(gain(peak, b))})`"
          d="M0 -8L8 0 0 8 -8 0Z"
          fill="var(--aqua)"
        />
        <g v-if="inView" :transform="`translate(${current} ${y(amplitude)})`">
          <path
            :d="`M0 0V${226 - y(amplitude)}`"
            stroke="var(--gold)"
            stroke-width="2"
          />
          <circle
            r="5"
            fill="var(--gold)"
            stroke="var(--well)"
            stroke-width="1.5"
          />
        </g>
        <text x="183" y="276">驱动频率 / Hz</text>
      </svg>
    </div>
    <div class="metrics">
      <span
        >{{ a ? '相对振幅' : '静态响应比'
        }}<b>{{ amplitude.toFixed(3) }}</b></span
      >
      <span
        >相对位移<b>{{ Number(displacement.toFixed(3)).toFixed(3) }}</b></span
      >
      <span
        >位移滞后驱动力<b>{{
          a ? `${((lag * 180) / Math.PI).toFixed(2)}°` : '无周期'
        }}</b></span
      >
    </div>
    <div class="legend">
      <span>◆ 振幅峰 {{ peak.toFixed(3) }} Hz · 虚线为固有频率 {{ b }} Hz</span>
      <button type="button" :aria-pressed="zoom" @click="zoom = !zoom">
        {{ zoom ? '查看全频段' : '放大峰顶' }}
      </button>
    </div>
    <small v-if="!a"
      >0 Hz
      时驱动力恒定，钩码保持静止。用此时的偏移量作为标尺的一个单位。</small
    >
    <small v-else
      >标尺以等于驱动力峰值的恒力所产生的静态偏移为单位。阻尼比为
      0.1，振幅达到峰值时的驱动频率略低于固有频率。</small
    >
  </div>
</template>
<style scoped>
.resonator {
  --back: rgb(20 51 62);
  --well: rgb(10 31 38);
  --steel: rgb(114 155 168);
  --ice: rgb(236 250 252);
  --aqua: rgb(71 228 211);

  display: grid;
  gap: 10px;
}

.panels {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 270px), 1fr));
  gap: 8px;
}

svg {
  display: block;
  width: 100%;
  font-size: 16px;
  background: var(--back);
  border-radius: var(--corner);
  text-anchor: middle;
  fill: var(--ice);
}

.metrics,
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  color: var(--muted);
}

.metrics {
  padding: 10px 14px;
  background: var(--mint);
  border-radius: var(--small);
}

b {
  display: block;
  font-size: 18px;
  color: var(--ink);
}

button {
  padding: 9px 12px;
  font: inherit;
  color: var(--accent);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--accent);
  border-radius: var(--small);
}
</style>
