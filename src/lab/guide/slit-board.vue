<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';

import { topics } from '../course/catalog';
import { fixed } from '../flask/model';
import { fresh, intensity, source } from '../fringes/model';
import { beamColour } from './fringe';

const props = defineProps<{ a: number; b: number; fraction: number }>();
const lesson = topics.slit;
if (!lesson) {
  throw new Error('缺少单缝衍射课例');
}
const read = lesson.read;
const uid = useId();
const paint = (part: string) => 'url(#' + uid + part + ')';
const enhance = ref(false);
const manual = ref<number>();
const done = computed(() => props.fraction >= 1);
const open = computed(() => Math.min(1, props.fraction * 10));
const scanned = computed(() =>
  Math.min(1, Math.max(0, (props.fraction - 0.1) / 0.7)),
);
const colour = computed(() => beamColour(props.b));
const width = computed(() => read(props.a, props.b));
const half = computed(() => width.value / 2);
// 常用三组都取 ±12 mm，宽亮纹换大量程，光屏和曲线一起切换。
const bound = computed(() => Math.ceil((width.value - 1e-10) / 12) * 12);
const ticks = computed(() =>
  Array.from({ length: 49 }, (_, i) => ((i - 24) * bound.value) / 24),
);
const position = (mm: number) => 324 + (mm * 288) / bound.value;
const gap = computed(() => 2 + props.a * 24);
const spread = computed(() => (64 * half.value) / bound.value);
const cursor = computed(() => {
  if (done.value) {
    return manual.value ?? half.value;
  }
  if (props.fraction > 0.8) {
    // 扫描结束，测量头从右端返回第一条暗纹。
    const t = (props.fraction - 0.8) / 0.2;
    return bound.value + (half.value - bound.value) * t * t * (3 - 2 * t);
  }
  return (scanned.value * 2 - 1) * bound.value;
});
watch(
  () => [props.a, props.b, props.fraction],
  () => {
    manual.value = undefined;
  },
);

// 复用课例的单缝远场强度，将待测波长换算成参考波长下的等效屏上坐标。
const profile = computed(() => {
  const model = { ...fresh(true), slit: props.a };
  const scale = source(model).nm / props.b;
  return (mm: number) => intensity(model, mm * scale);
});
const measured = computed(() => profile.value(cursor.value));
const curveY = (power: number) => 441 - 80 * power;
const scan = computed(() => {
  const levels = Array.from({ length: 721 }, (_, i) => {
    const mm = (i / 360 - 1) * bound.value;
    return { at: i / 720, power: profile.value(mm) };
  });
  const curve = levels
    .map(({ at, power }) => [36 + 576 * at, curveY(power)].join(','))
    .join(' ');
  return { levels, curve };
});
</script>
<template>
  <div class="slit-board" :style="{ '--beam': colour }">
    <div class="optics">
      <div class="meters">
        <span
          >中央亮纹宽度<b>{{
            done ? `${fixed(width, 3)} mm` : '待扫描'
          }}</b></span
        >
        <span
          >测量头位置<b>{{ open ? `${fixed(cursor, 3)} mm` : '—' }}</b></span
        >
        <span
          >相对光强<b>{{
            open ? `${fixed(measured * 100, 2)}%` : '遮光'
          }}</b></span
        >
      </div>
      <svg
        viewBox="0 0 648 460"
        role="img"
        :aria-label="`单缝衍射光路与强度分布，毫米标尺正负 ${bound} 毫米，测量头位于 ${fixed(cursor, 3)} 毫米`"
      >
        <defs>
          <linearGradient :id="`${uid}rail`" x2="0" y2="1">
            <stop stop-color="var(--steel)" />
            <stop offset=".16" stop-color="var(--ice)" />
            <stop offset=".4" stop-color="var(--steel)" />
            <stop offset=".51" stop-color="var(--dark)" />
            <stop offset=".85" stop-color="var(--steel)" />
            <stop offset="1" stop-color="var(--night)" />
          </linearGradient>
          <linearGradient v-memo="[scan, enhance]" :id="`${uid}bands`">
            <stop
              v-for="(cell, i) in scan.levels"
              :key="i"
              :offset="cell.at"
              stop-color="var(--beam)"
              :stop-opacity="cell.power ** (enhance ? 0.3 : 0.5)"
            />
          </linearGradient>
          <linearGradient :id="`${uid}edge`" x2="0" y2="1">
            <stop stop-color="var(--night)" stop-opacity=".75" />
            <stop offset=".36" stop-color="var(--night)" stop-opacity="0" />
            <stop offset=".64" stop-color="var(--night)" stop-opacity="0" />
            <stop offset="1" stop-color="var(--night)" stop-opacity=".75" />
          </linearGradient>
          <clipPath :id="`${uid}progress`">
            <rect x="36" y="352" :width="576 * scanned" height="94" />
          </clipPath>
        </defs>
        <g fill="var(--ice)" text-anchor="middle">
          <text x="80" y="34">光源</text>
          <text x="221" y="34">单缝片</text>
          <text x="403" y="34">屏距 1 m</text>
        </g>
        <rect
          x="20"
          y="98"
          width="604"
          height="26"
          rx="6"
          :fill="paint('rail')"
        />
        <path d="M25 111H618" stroke="var(--night)" stroke-width="5" />
        <g v-for="x in [221, 571]" :key="x" :transform="`translate(${x} 111)`">
          <rect
            x="-30"
            y="-21"
            width="60"
            height="42"
            rx="6"
            :fill="paint('rail')"
            stroke="var(--steel)"
          />
          <circle
            v-for="i in [-1, 1]"
            :key="i"
            :cx="20 * i"
            cy="13"
            r="3"
            fill="var(--night)"
          />
        </g>
        <rect
          x="32"
          y="80"
          width="83"
          height="62"
          rx="12"
          :fill="paint('rail')"
          stroke="var(--steel)"
        />
        <path
          v-for="i in 5"
          :key="i"
          :d="`M${40 + i * 8} 82v58`"
          stroke="var(--night)"
          stroke-width="4"
          opacity=".48"
        />
        <rect
          x="110"
          y="92"
          width="25"
          height="38"
          rx="3"
          :fill="paint('rail')"
        />
        <g fill="var(--beam)" :opacity="open">
          <rect x="135" y="96" width="85" height="30" opacity=".54" />
          <path d="M135 111H221L571 49V173L221 111" opacity=".14" />
          <path
            :d="`M221 111L571 ${111 - spread}v${spread * 2}Z`"
            opacity=".49"
          />
          <path d="M135 111H570" stroke="var(--beam)" stroke-width="3" />
        </g>
        <g
          v-for="i in [-1, 1]"
          :key="i"
          :transform="`translate(221 ${111 + i * gap}) scale(1 ${i})`"
        >
          <path d="M-9 0H9V38H-9Z" :fill="paint('rail')" stroke="var(--ice)" />
          <path d="M-9 0h18l-9 7z" fill="var(--night)" />
        </g>
        <rect x="566" y="41" width="14" height="140" rx="5" fill="var(--ice)" />
        <rect
          x="0"
          y="0"
          width="128"
          height="14"
          :fill="paint('bands')"
          transform="translate(578 47) rotate(90)"
          :opacity="open"
        />
        <text x="38" y="178" fill="var(--ice)">
          光路俯视 · 开口和偏角已放大
        </text>
        <rect
          x="12"
          y="195"
          width="624"
          height="259"
          rx="11"
          fill="var(--night)"
          stroke="var(--steel)"
        />
        <text x="36" y="224" fill="var(--ice)">光屏 · {{ b }} nm</text>
        <text x="610" y="224" text-anchor="end" fill="var(--ice)">
          位置 / mm
        </text>
        <rect
          x="36"
          y="240"
          width="576"
          height="65"
          :fill="paint('bands')"
          :opacity="open"
        />
        <rect x="36" y="240" width="576" height="65" :fill="paint('edge')" />
        <g
          v-for="(mark, i) in ticks"
          :key="i"
          :transform="`translate(${position(mark)} 305)`"
        >
          <path
            :d="i % 4 === 0 ? 'M0 0v12' : 'M0 0v6'"
            stroke="var(--steel)"
            stroke-width="2"
          />
          <text
            v-if="i % 8 === 0"
            y="37"
            text-anchor="middle"
            fill="var(--ice)"
          >
            {{ mark }}
          </text>
        </g>
        <path
          d="M36 362H612M36 402H612M36 441H612"
          stroke="var(--steel)"
          opacity=".5"
          stroke-dasharray="5 6"
        />
        <text x="37" y="389" fill="var(--ice)">相对光强</text>
        <polyline
          :clip-path="paint('progress')"
          fill="none"
          :points="scan.curve"
          stroke="var(--beam)"
          stroke-width="3.2"
          stroke-linejoin="round"
        />
        <g v-if="scanned === 1" stroke="var(--aqua)" stroke-width="2.3">
          <path :d="`M${position(-half)} 241H${position(half)}`" />
          <path
            v-for="i in [-1, 1]"
            :key="i"
            :d="`M${position(i * half)} 232v72m0 50v87`"
            stroke-dasharray="5 4"
          />
        </g>
        <g :transform="`translate(${position(cursor)} 0)`">
          <path d="M-10 245h20L0 258Z" fill="var(--gold)" />
          <path
            d="M0 255V304M0 352V441"
            stroke="var(--gold)"
            stroke-width="2"
          />
          <circle
            v-if="open"
            :cy="curveY(measured)"
            r="6"
            fill="var(--gold)"
            stroke="var(--night)"
            stroke-width="2"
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
        :aria-pressed="done && cursor === i * half"
        @click="manual = i * half"
      >
        {{ ['左第一暗纹', '中央', '右第一暗纹'][i + 1] }}
      </button>
      <button type="button" :aria-pressed="enhance" @click="enhance = !enhance">
        {{ enhance ? '恢复亮度' : '增强次亮纹' }}
      </button>
    </div>
    <label
      >移动测量头
      <input
        type="range"
        aria-label="移动测量头"
        :min="-bound"
        :max="bound"
        step="0.001"
        :value="cursor"
        :disabled="!done"
        @input="manual = ($event.target as HTMLInputElement).valueAsNumber"
      />
    </label>
    <small
      >从左向右扫描，结束时测量头回到右侧第一暗纹。两条青色虚线之间是中央亮纹全宽。增强显示只改变光屏亮度，曲线按中央峰值归一化。</small
    >
  </div>
</template>

<style scoped>
.slit-board {
  --night: rgb(3 13 21);
  --dark: rgb(22 50 64);
  --steel: rgb(120 154 174);
  --ice: rgb(237 248 252);
  --aqua: rgb(109 237 219);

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
  grid-template-columns: 1.2fr 1.2fr 1fr;
  padding: 10px 3px;
  font-size: clamp(12px, 2vw, 15px);
  text-align: center;
  background: var(--night);
}

b {
  display: block;
  font-size: clamp(13px, 2.4vw, 21px);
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
