<script setup lang="ts">
import { computed, ref, useId } from 'vue';

import { edge, plate, sample } from '../beam/model';
import { topics } from '../course/catalog';
import { fixed } from '../flask/model';

const props = defineProps<{ a: number; b: number; fraction: number }>();
const lesson = topics.electron;
if (!lesson) {
  throw new Error('缺少电子束偏转课例');
}
const read = lesson.read;
const slowest = lesson.y[2];
const id = useId();
const paint = (name: string) => 'url(#' + id + name + ')';
const dots = ref(false);
const vectors = ref(true);
const settings = computed(() => ({
  volts: props.a,
  speed: props.b,
  height: 0,
  reversed: false,
}));
const elapsed = computed(() => (plate * props.fraction) / props.b);
const point = computed(() => sample(settings.value, elapsed.value));

// 主视图横纵同尺。入口在两板的正中，电子由静止的竖直分量开始做匀加速运动。
const start = 108;
const center = 182;
const scale = 7;
const end = start + scale * plate;
const x = computed(() => start + point.value.x * scale);
const y = computed(() => center - point.value.y * scale);
const path = computed(
  () =>
    'M' +
    start +
    ' ' +
    center +
    ' Q' +
    (start + x.value) / 2 +
    ' ' +
    center +
    ' ' +
    x.value +
    ' ' +
    y.value,
);
const marks = computed(() => {
  const count = Math.floor(props.fraction * 4 + 1e-9);
  return Array.from({ length: count + 1 }, (_, i) => {
    const p = sample(settings.value, (plate * i) / (4 * props.b));
    return { x: start + p.x * scale, y: center - p.y * scale };
  });
});
const angle = computed(() => (-Math.atan(point.value.slope) * 180) / Math.PI);
// 放大尺按同一电压下最慢的电子选量程，换入射速度时刻度不变。
const range = computed(() => {
  const shift = read(props.a, slowest);
  return [0.25, 0.5, 1, 2, 4, 8].find((n) => shift <= n) ?? 8;
});
const needle = computed(() => 303 - (220 * point.value.y) / range.value);
</script>
<template>
  <div class="beam">
    <div class="display">
      <div class="meters">
        <span
          >板内时间<b>{{ fixed(elapsed, 4) }} ns</b></span
        >
        <span
          >水平行程<b>{{ fixed(point.x, 1) }} mm</b></span
        >
        <span
          >{{ fraction >= 1 ? '离开时偏移' : '当前偏移'
          }}<b>{{ fixed(point.y, 3) }} mm</b></span
        >
      </div>
      <svg
        viewBox="0 0 630 380"
        role="img"
        :aria-label="`电子向右运动，${
          a ? '电场向下，电场力向上' : '电场关闭，电子沿中线运动'
        }。已前进 ${fixed(point.x, 1)} 毫米，偏移 ${fixed(point.y, 3)} 毫米。`"
      >
        <defs>
          <linearGradient :id="`${id}metal`" x2="0" y2="1">
            <stop stop-color="var(--steel)" />
            <stop offset=".23" stop-color="var(--ice)" />
            <stop offset=".48" stop-color="var(--steel)" />
            <stop offset=".85" stop-color="var(--deep)" />
            <stop offset="1" stop-color="var(--steel)" />
          </linearGradient>
          <linearGradient :id="`${id}glass`" x2="0" y2="1">
            <stop stop-color="var(--steel)" stop-opacity=".7" />
            <stop offset=".08" stop-color="var(--ice)" stop-opacity=".2" />
            <stop offset=".32" stop-color="var(--deep)" stop-opacity=".25" />
            <stop offset=".78" stop-color="var(--deep)" stop-opacity=".3" />
            <stop offset="1" stop-color="var(--steel)" stop-opacity=".5" />
          </linearGradient>
          <radialGradient :id="`${id}glow`">
            <stop stop-color="var(--ice)" />
            <stop offset=".2" stop-color="var(--aqua)" stop-opacity=".85" />
            <stop offset="1" stop-color="var(--aqua)" stop-opacity="0" />
          </radialGradient>
          <pattern
            :id="`${id}grid`"
            :x="start"
            :y="center"
            width="35"
            height="35"
            patternUnits="userSpaceOnUse"
          >
            <path d="M35 0H0V35" fill="none" stroke="var(--steel)" />
          </pattern>
        </defs>
        <rect
          x="69"
          y="12"
          width="361"
          height="340"
          rx="28"
          :fill="paint('glass')"
          stroke="var(--steel)"
          stroke-width="2"
        />
        <rect
          :x="start"
          :y="center - edge * scale"
          :width="plate * scale"
          :height="2 * edge * scale"
          :fill="paint('grid')"
        />
        <g
          v-for="side in [-1, 1]"
          :key="side"
          :transform="`translate(${start} ${center + side * edge * scale})`"
        >
          <rect
            :y="side < 0 ? -24 : 0"
            :width="plate * scale"
            height="24"
            rx="4"
            :fill="paint('metal')"
          />
          <path
            :d="`M0 0H${plate * scale}`"
            :stroke="side < 0 ? 'var(--warm)' : 'var(--cool)'"
            stroke-width="3"
            v-if="a"
          />
          <g
            v-if="a"
            :transform="`translate(0 ${side * 12})`"
            stroke="var(--deep)"
            stroke-width="2.8"
          >
            <path
              v-for="n in 7"
              :key="n"
              :transform="`translate(${n * 40 - 20} 0)`"
              :d="side < 0 ? 'M-7 0H7M0 -7V7' : 'M-7 0H7'"
            />
          </g>
        </g>
        <g
          v-if="a"
          fill="none"
          stroke="var(--warm)"
          stroke-width="2"
          opacity=".65"
        >
          <path
            v-for="n in 4"
            :key="n"
            :transform="`translate(${start + 70 * n - 35} 0)`"
            d="M0 60V301M-7 290L0 301L7 290"
          />
        </g>
        <path
          d="M108 182H427"
          stroke="var(--ice)"
          opacity=".78"
          stroke-width="2"
          stroke-dasharray="8 6"
        />
        <path
          :d="`M${end} 42V322`"
          stroke="var(--ice)"
          opacity=".58"
          stroke-width="2"
          stroke-dasharray="4 5"
        />
        <path
          d="M84 44V320M78 44H90M78 320H90"
          stroke="var(--ice)"
          opacity=".68"
          stroke-width="2"
        />
        <text x="39" y="89">板距</text>
        <text x="39" y="113">40 mm</text>
        <g transform="translate(8 182)">
          <rect
            y="-33"
            width="80"
            height="66"
            rx="14"
            :fill="paint('glass')"
            stroke="var(--steel)"
            stroke-width="2"
          />
          <rect
            x="58"
            y="-23"
            width="25"
            height="46"
            rx="4"
            :fill="paint('metal')"
          />
          <rect x="42" y="-10" width="56" height="20" :fill="paint('metal')" />
          <path
            d="M6 -16L24 -10L8 0L24 10L6 16"
            fill="none"
            stroke="var(--gold)"
            stroke-width="4"
          />
          <path d="M24 0H98" stroke="var(--aqua)" stroke-width="3" />
          <ellipse
            cx="98"
            rx="5"
            ry="10"
            fill="var(--deep)"
            stroke="var(--steel)"
            stroke-width="2"
          />
          <circle cx="98" r="3" fill="var(--aqua)" />
        </g>
        <text x="39" y="249">电子枪</text>
        <text x="248" y="367">极板长 40 mm</text>
        <path
          v-if="a"
          :d="`M${x} ${y}H428`"
          stroke="var(--aqua)"
          stroke-dasharray="4 5"
          stroke-width="2"
        />
        <g fill="none" stroke="var(--aqua)" stroke-linecap="round">
          <path :d="path" opacity=".12" stroke-width="15" />
          <path :d="path" opacity=".42" stroke-width="7" />
          <path :d="path" stroke-width="3" />
        </g>
        <g
          v-if="dots"
          fill="var(--deep)"
          stroke="var(--ice)"
          stroke-width="2.5"
        >
          <circle v-for="(p, i) in marks" :key="i" :cx="p.x" :cy="p.y" r="5" />
        </g>
        <g :transform="`translate(${x} ${y})`">
          <circle r="21" :fill="paint('glow')" />
          <g v-if="vectors" stroke-width="4">
            <path
              v-if="a"
              d="M0 -9V-52M-8 -41L0 -52L8 -41"
              fill="none"
              stroke="var(--gold)"
            />
            <path
              :transform="`rotate(${angle})`"
              d="M10 0H39M29 -7L39 0L29 7"
              fill="none"
              stroke="var(--ice)"
            />
          </g>
          <circle
            r="8"
            fill="var(--aqua)"
            stroke="var(--ice)"
            stroke-width="1.8"
          />
          <path d="M-5 0H5" stroke="var(--deep)" stroke-width="2.8" />
        </g>
        <rect
          x="444"
          y="12"
          width="178"
          height="340"
          rx="16"
          fill="var(--deep)"
          stroke="var(--steel)"
          stroke-width="2"
        />
        <text x="533" y="44">偏移放大尺</text>
        <text x="533" y="337">单位 mm</text>
        <path d="M535 83V303" stroke="var(--ice)" stroke-width="2" />
        <g
          v-for="n in 21"
          :key="n"
          :transform="`translate(535 ${303 - (n - 1) * 11})`"
        >
          <path
            :d="(n - 1) % 5 ? 'M0 0H9' : 'M0 0H18'"
            stroke="var(--ice)"
            stroke-width="2"
          />
          <text v-if="!((n - 1) % 5)" x="-42" y="6">
            {{ ((n - 1) * range) / 20 }}
          </text>
        </g>
        <rect
          x="575"
          :y="needle"
          width="19"
          :height="303 - needle"
          fill="var(--aqua)"
          opacity=".42"
        />
        <path
          :transform="`translate(535 ${needle})`"
          d="M0 0L21 -8V-2H64V2H21V8Z"
          fill="var(--aqua)"
        />
      </svg>
    </div>
    <div class="controls">
      <button type="button" :aria-pressed="vectors" @click="vectors = !vectors">
        速度与受力
      </button>
      <button type="button" :aria-pressed="dots" @click="dots = !dots">
        等时打点
      </button>
      <span v-if="dots">每 {{ fixed(plate / b / 4, 3) }} ns 一点</span>
    </div>
    <small
      >左图横纵同尺，每格 5 mm。白色虚线标出中线和出口。{{
        a ? '红箭头表示电场向下。' : '两板等电势。'
      }}<template v-if="vectors"
        >白箭头表示速度方向。{{ a ? '金箭头表示电场力方向。' : '' }}</template
      ></small
    >
  </div>
</template>
<style scoped>
.beam {
  --back: rgb(20 51 62);
  --deep: rgb(8 27 36);
  --steel: rgb(120 163 175);
  --ice: rgb(233 250 253);
  --aqua: rgb(69 242 210);
  --warm: rgb(255 124 113);
  --cool: rgb(87 181 255);

  display: grid;
  gap: 10px;
  min-width: 0;
  font-variant-numeric: tabular-nums;
}

.display {
  overflow: hidden;
  background: var(--back);
  border-radius: var(--corner);
}

.meters,
.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  font-size: 14px;
}

.meters {
  justify-content: space-between;
  padding: 10px 12px;
  color: var(--ice);
  background: var(--deep);
}

.meters b {
  display: block;
  font-size: clamp(15px, 2.2vw, 21px);
}

.meters span:last-child b {
  color: var(--aqua);
}

svg {
  display: block;
  width: 100%;
  font-size: 20px;
  font-weight: 600;
  text-anchor: middle;
  fill: var(--ice);
}

small,
.controls {
  color: var(--muted);
}

button {
  min-height: 42px;
  padding: 7px 11px;
  font: inherit;
  color: var(--accent);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--accent);
  border-radius: var(--small);
}

button[aria-pressed='true'] {
  color: var(--ivory);
  background: var(--accent);
}
</style>
