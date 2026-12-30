<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';

import { topics } from '../course/catalog';
import { fixed } from '../flask/model';
import { beamColour } from './fringe';

const props = defineProps<{ a: number; b: number; fraction: number }>();
const lesson = topics.grating;
if (!lesson) {
  throw new Error('缺少光栅课例');
}
const read = lesson.read;
const uid = useId();
const paint = (id: string) => 'url(#' + uid + id + ')';
const colour = computed(() => beamColour(props.a));
const angle = computed(() => read(props.a, props.b));
const radians = Math.PI / 180;
const done = computed(() => props.fraction >= 1);
const light = computed(() => Math.min(1, props.fraction * 8));
const align = ref<number>();
const orders = ref(false);
const cursor = computed(() => {
  if (done.value) {
    return align.value ?? angle.value;
  }
  return angle.value * Math.max(0, (props.fraction - 0.125) / 0.875);
});
watch(
  () => [props.a, props.b, props.fraction],
  () => {
    align.value = undefined;
  },
);
const ticks = Array.from({ length: 101 }, (_, i) => i - 50);
function point(degrees: number, radius: number) {
  const t = degrees * radians;
  return [radius * Math.sin(t), -radius * Math.cos(t)].join(',');
}
function arc(radius: number) {
  return (
    'M' +
    point(-50, radius) +
    'A' +
    radius +
    ' ' +
    radius +
    ' 0 0 1 ' +
    point(50, radius)
  );
}

// 16 条等强理想窄缝，光程差以波长为单位。整级次处的 0/0 用极限 1 代替。
const slitCount = 16;
const ratio = computed(() => (props.b * 1000) / props.a);
function response(degrees: number) {
  const delta = ratio.value * Math.sin(degrees * radians);
  const phase = Math.PI * (delta - Math.round(delta));
  if (Math.abs(phase) < 1e-9) {
    return 1;
  }
  return (Math.sin(slitCount * phase) / (slitCount * Math.sin(phase))) ** 2;
}
const limit = computed(() => Math.floor(ratio.value * Math.sin(50 * radians)));
const rays = computed(() => {
  const max = orders.value ? limit.value : 1;
  return Array.from({ length: 2 * max + 1 }, (_, i) => {
    const order = i - max;
    return { order, theta: Math.asin(order / ratio.value) / radians };
  });
});
const trace = computed(() => {
  const positions = Array.from({ length: 1801 }, (_, i) => i / 18 - 50);
  for (const { theta } of rays.value) {
    positions.push(theta);
  }
  return positions
    .sort((a, b) => a - b)
    .map((value) => {
      const power = response(value);
      return point(value, 177 + power * 40);
    })
    .join(' ');
});
const strength = computed(() => response(cursor.value) * 100);
</script>

<template>
  <div class="grating-board" :style="{ '--beam': colour }">
    <div class="optics">
      <div class="meters">
        <span
          >一级衍射角<b>{{ done ? `${fixed(angle, 3)}°` : '待读取' }}</b></span
        >
        <span
          >测角臂<b>{{ fixed(cursor, 3) }}°</b></span
        >
        <span
          >相对光强<b>{{ light ? `${fixed(strength, 1)}%` : '遮光' }}</b></span
        >
      </div>
      <svg
        viewBox="0 -12 620 394"
        role="img"
        :aria-label="`垂直入射光栅，测角臂位于 ${fixed(cursor, 3)} 度，正负一级亮纹关于中央轴对称`"
      >
        <defs>
          <linearGradient :id="`${uid}alloy`">
            <stop stop-color="var(--dark)" />
            <stop offset=".19" stop-color="var(--steel)" />
            <stop offset=".36" stop-color="var(--ice)" />
            <stop offset=".6" stop-color="var(--steel)" />
            <stop offset=".86" stop-color="var(--dark)" />
            <stop offset="1" stop-color="var(--steel)" />
          </linearGradient>
          <radialGradient :id="`${uid}shine`">
            <stop stop-color="var(--ice)" />
            <stop offset=".22" stop-color="var(--beam)" />
            <stop offset="1" stop-color="var(--beam)" stop-opacity="0" />
          </radialGradient>
        </defs>
        <g transform="translate(310 290)">
          <path
            :d="`${arc(270)}L0 0Z`"
            fill="var(--well)"
            stroke="var(--steel)"
            stroke-width="1.5"
          />
          <path
            :d="arc(230)"
            fill="none"
            stroke="var(--night)"
            stroke-width="29"
          />
          <path
            v-for="r in [90, 177, 244]"
            :key="r"
            :d="arc(r)"
            fill="none"
            stroke="var(--steel)"
            stroke-width="1.5"
            opacity=".7"
          />
          <g v-for="mark in ticks" :key="mark" :transform="`rotate(${mark})`">
            <path
              v-if="mark % 10 === 0"
              d="M0 -18V-176"
              stroke="var(--steel)"
              stroke-dasharray="4 6"
              opacity=".48"
            />
            <path
              :d="mark % 5 === 0 ? 'M0 -244V-259' : 'M0 -244V-251'"
              stroke="var(--ice)"
              :stroke-width="mark % 5 === 0 ? 2.2 : 1.1"
            />
            <text
              v-if="mark % 10 === 0"
              y="-271"
              text-anchor="middle"
              fill="var(--ice)"
            >
              {{ mark }}°
            </text>
          </g>
          <g :opacity="light">
            <polyline
              :points="trace"
              fill="none"
              stroke="var(--beam)"
              stroke-width="2.5"
              stroke-linejoin="round"
            />
            <g
              v-for="ray in rays"
              :key="ray.order"
              :transform="`rotate(${ray.theta})`"
            >
              <path
                d="M0 0V-229"
                stroke="var(--beam)"
                stroke-width="9"
                opacity=".19"
              />
              <path d="M0 0V-229" stroke="var(--beam)" stroke-width="2.6" />
              <ellipse cy="-230" rx="12" ry="19" :fill="paint('shine')" />
              <path d="M0 -219V-241" stroke="var(--ice)" stroke-width="2.2" />
            </g>
          </g>
          <g :transform="`rotate(${cursor})`" fill="none" stroke="var(--gold)">
            <path d="M0 0V-217" stroke-width="2.5" stroke-dasharray="7 5" />
            <rect
              x="-9"
              y="-243"
              width="18"
              height="26"
              rx="4"
              stroke-width="3"
            />
            <path d="M0 -244L-5 -255H5Z" fill="var(--gold)" />
          </g>
          <rect
            x="-61"
            y="-7"
            width="122"
            height="14"
            rx="4"
            :fill="paint('alloy')"
          />
          <rect x="-48" y="-6" width="96" height="12" fill="var(--night)" />
          <path
            v-for="i in slitCount"
            :key="i"
            :d="`M${6 * i - 51} -6v12`"
            stroke="var(--ice)"
            stroke-width="3"
          />
          <g :opacity="light" fill="var(--beam)">
            <path d="M-48 31V7H48V31Z" opacity=".44" />
            <path d="M-10 45L-48 31H48L10 45Z" opacity=".8" />
            <path
              d="M-48 14H48M-48 23H48"
              stroke="var(--beam)"
              stroke-width="2"
            />
          </g>
          <rect
            x="-29"
            y="43"
            width="58"
            height="40"
            rx="7"
            :fill="paint('alloy')"
          />
          <rect
            x="-53"
            y="29"
            width="106"
            height="6"
            rx="3"
            :fill="paint('alloy')"
          />
          <path
            v-for="i in 4"
            :key="i"
            :d="`M-27 ${43 + i * 7}h54`"
            stroke="var(--night)"
            stroke-width="3"
            opacity=".72"
          />
          <g text-anchor="middle" fill="var(--ice)">
            <text x="-206" y="-27">光栅片</text>
            <text x="-206" y="5">{{ b }} μm</text>
            <text x="206" y="-27">弧形光屏</text>
            <text x="206" y="5">±50°</text>
            <text x="-149" y="60">{{ a }} nm</text>
            <text x="149" y="60">垂直入射</text>
          </g>
          <path
            d="M-155 -4H-71M149 -16H117L176 -148"
            fill="none"
            stroke="var(--steel)"
            stroke-width="2"
            opacity=".8"
          />
        </g>
      </svg>
    </div>
    <div class="tools">
      <button
        v-for="i in [-1, 0, 1]"
        :key="i"
        type="button"
        :disabled="!done"
        :aria-pressed="done && cursor === i * angle"
        @click="align = i * angle"
      >
        {{ ['负一级', '中央', '正一级'][i + 1] }}
      </button>
      <button type="button" :aria-pressed="orders" @click="orders = !orders">
        {{ orders ? '只标中央和一级' : '标出全部主光线' }}
      </button>
    </div>
    <label
      >移动测角臂
      <input
        type="range"
        aria-label="移动测角臂"
        min="-50"
        max="50"
        step="0.01"
        :value="cursor"
        :disabled="!done"
        @input="align = ($event.target as HTMLInputElement).valueAsNumber"
      />
    </label>
    <small
      >光栅按 16
      条理想窄缝示意，屏上曲线表示相对光强。扫到正一级后，试着切换到负一级。两处读数的绝对值相同吗？</small
    >
  </div>
</template>

<style scoped>
.grating-board {
  --night: rgb(3 13 21);
  --well: rgb(11 33 44);
  --dark: rgb(22 50 64);
  --steel: rgb(120 154 174);
  --ice: rgb(237 248 252);

  display: grid;
  gap: 10px;
  min-width: 0;
}

.optics {
  overflow: hidden;
  color: var(--ice);
  background: var(--dark);
  border-radius: var(--corner);
}

.meters {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  padding: 10px 4px;
  font-size: clamp(12px, 2vw, 15px);
  text-align: center;
  background: var(--night);
}

b {
  display: block;
  font-size: clamp(14px, 2.4vw, 22px);
  font-variant-numeric: tabular-nums;
  color: var(--gold);
}

svg {
  display: block;
  width: 100%;
  font-size: 23px;
  font-variant-numeric: tabular-nums;
}

.tools,
label {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  font-size: 14px;
}

button {
  flex: 1 0 auto;
  min-height: 42px;
  padding: 7px 10px;
  font: inherit;
  color: var(--accent);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--accent);
  border-radius: var(--small);
}

button:disabled {
  cursor: default;
  opacity: 0.52;
}

button[aria-pressed='true'] {
  color: var(--ivory);
  background: var(--accent);
}

input {
  flex: 1 1 120px;
  min-width: 0;
  min-height: 32px;
  accent-color: var(--accent);
}

small {
  color: var(--muted);
}
</style>
