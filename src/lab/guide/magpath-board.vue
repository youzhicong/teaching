<script setup lang="ts">
import { computed, ref, useId } from 'vue';

import { topics } from '../course/catalog';
import { fixed } from '../flask/model';
import { orbitPeriod } from './field-optics';

const props = defineProps<{ a: number; b: number; fraction: number }>();
const lesson = topics.magpath;
if (!lesson) {
  throw new Error('缺少质子圆轨道课例');
}
const read = lesson.read;
const id = useId();
const paint = (name: string) => 'url(#' + id + name + ')';
const radius = computed(() => read(props.a, props.b));
const period = computed(() => orbitPeriod(radius.value, props.a));
const diameter = ref(false);
const vectors = ref(true);
const strobe = ref(false);
// 预设 2、4、8 mT 共用 25 cm 半径尺。小圆和超出内圈的大圆切换量程，右侧同步标尺。
const range = computed(() => {
  if (radius.value < 4) {
    return 5;
  }
  return radius.value <= 23 ? 25 : 50;
});
const r = computed(() => (150 * radius.value) / range.value);
const trail = computed(() => 2 * Math.PI * r.value);
const pulses = computed(() =>
  Math.min(8, Math.floor(8 * props.fraction + 1e-9) + 1),
);
// 质子从最右端向上射入，磁场垂直向里。屏幕 y 轴朝下，负角度为逆时针。
const rotation = computed(() => -360 * props.fraction);
const force = computed(() => Math.min(56, r.value - 3));
</script>
<template>
  <div class="orbit">
    <div class="screen">
      <div class="meters">
        <span
          >轨迹半径<b>{{ fixed(radius, 3) }} cm</b></span
        >
        <span
          >直径<b>{{ fixed(radius * 2, 3) }} cm</b></span
        >
        <span
          >回旋周期<b>{{ fixed(period, 4) }} μs</b></span
        >
      </div>
      <svg
        viewBox="0 0 620 390"
        role="img"
        :aria-label="`磁场垂直纸面向里，质子逆时针转过 ${fixed(
          360 * fraction,
          1,
        )} 度，轨迹半径 ${fixed(radius, 3)} 厘米。`"
      >
        <defs>
          <radialGradient :id="`${id}glass`" cx=".4" cy=".35" r=".7">
            <stop stop-color="var(--back)" />
            <stop offset=".8" stop-color="var(--deep)" />
            <stop offset="1" stop-color="var(--steel)" />
          </radialGradient>
          <linearGradient :id="`${id}bronze`" x2=".8" y2="1">
            <stop stop-color="var(--copper)" />
            <stop offset=".18" stop-color="var(--gold)" />
            <stop offset=".42" stop-color="var(--copper)" />
            <stop offset=".66" stop-color="var(--deep)" />
            <stop offset=".79" stop-color="var(--gold)" />
            <stop offset="1" stop-color="var(--copper)" />
          </linearGradient>
          <radialGradient :id="`${id}glow`">
            <stop stop-color="var(--ice)" />
            <stop offset=".28" stop-color="var(--aqua)" stop-opacity=".88" />
            <stop offset="1" stop-color="var(--aqua)" stop-opacity="0" />
          </radialGradient>
          <pattern
            :id="`${id}field`"
            width="30"
            height="30"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M0 30V0H30"
              stroke="var(--steel)"
              stroke-width="1"
              opacity=".5"
              fill="none"
            />
            <path
              d="M11 11L19 19M11 19L19 11"
              stroke="var(--steel)"
              stroke-width="1.8"
            />
          </pattern>
        </defs>
        <g transform="translate(194 195)">
          <circle
            r="188"
            fill="var(--deep)"
            stroke="var(--steel)"
            stroke-width="2"
          />
          <circle
            r="174"
            :stroke="paint('bronze')"
            stroke-width="18"
            :fill="paint('glass')"
          />
          <circle
            r="174"
            stroke="var(--deep)"
            stroke-width="16"
            stroke-dasharray="2 5"
            fill="none"
            opacity=".55"
          />
          <circle
            r="162"
            :fill="paint('field')"
            stroke="var(--steel)"
            stroke-width="2"
          />
          <path
            d="M-132 -78A154 154 0 0 1 -38 -149"
            fill="none"
            stroke="var(--ice)"
            stroke-width="7"
            opacity=".15"
            stroke-linecap="round"
          />
          <g stroke="var(--ice)" fill="none">
            <path d="M-150 0H150M0 -150V150" opacity=".5" />
            <path
              v-for="n in 11"
              :key="n"
              :d="`M${(n - 6) * 30} -5v10M-5 ${(n - 6) * 30}h10`"
              stroke-width="1.8"
              opacity=".72"
            />
          </g>
          <g
            fill="none"
            transform="scale(1 -1)"
            stroke="var(--aqua)"
            :stroke-dasharray="`${trail * fraction} ${trail + 1}`"
          >
            <circle :r="r" stroke-width="16" opacity=".10" />
            <circle :r="r" stroke-width="8" opacity=".29" />
            <circle :r="r" stroke-width="3.5" />
          </g>
          <g
            v-if="strobe"
            fill="var(--deep)"
            stroke="var(--ice)"
            stroke-width="2.5"
          >
            <circle
              v-for="n in pulses"
              :key="n"
              :cx="r"
              r="5"
              :transform="`rotate(${(1 - n) * 45})`"
            />
          </g>
          <g :transform="`rotate(${rotation})`">
            <path
              :d="`M${diameter ? -r : 0} 0H${r}`"
              stroke="var(--ice)"
              stroke-dasharray="5 4"
              stroke-width="2.6"
            />
            <path
              v-if="diameter"
              :d="`M${-r} -9v18`"
              stroke="var(--ice)"
              stroke-width="3"
            />
            <circle r="4" fill="var(--ice)" />
            <g :transform="`translate(${r} 0)`">
              <circle r="22" :fill="paint('glow')" />
              <g
                v-if="vectors"
                fill="none"
                stroke-width="4"
                stroke-linejoin="round"
              >
                <path d="M0 -9V-56M-8 -45L0 -56L8 -45" stroke="var(--aqua)" />
                <path
                  :d="`M-8 0H${-force}m8 -6l-8 6l8 6`"
                  stroke="var(--gold)"
                />
              </g>
              <circle
                r="8"
                fill="var(--aqua)"
                stroke="var(--ice)"
                stroke-width="1.8"
              />
              <path
                d="M-5 0H5M0 -5V5"
                stroke="var(--deep)"
                stroke-width="2.8"
              />
            </g>
          </g>
        </g>
        <rect
          x="397"
          y="12"
          width="213"
          height="366"
          rx="18"
          fill="var(--deep)"
          stroke="var(--steel)"
          stroke-width="2"
        />
        <g transform="translate(429 48)">
          <circle r="14" fill="none" stroke="var(--ice)" stroke-width="2" />
          <path
            d="M-8 -8L8 8M-8 8L8 -8"
            stroke="var(--ice)"
            stroke-width="2.8"
          />
          <text x="91" y="7">磁场向里</text>
        </g>
        <text x="504" y="97">{{ b }} mT</text>
        <path d="M416 116H591M416 258H591" stroke="var(--steel)" opacity=".6" />
        <text x="504" y="150">半径尺 · cm</text>
        <g transform="translate(429 185)">
          <path d="M0 0H150" stroke="var(--ice)" stroke-width="2" />
          <g
            v-for="n in 6"
            :key="n"
            :transform="`translate(${(n - 1) * 30} 0)`"
          >
            <path d="M0 0V-10" stroke="var(--ice)" stroke-width="2" />
            <text y="29">{{ ((n - 1) * range) / 5 }}</text>
          </g>
          <rect y="43" :width="r" height="8" fill="var(--aqua)" rx="4" />
          <path
            :transform="`translate(${r} 0)`"
            d="M0 -1L-8 -14H8Z"
            fill="var(--aqua)"
          />
        </g>
        <g v-if="vectors" transform="translate(466 318)">
          <g
            :transform="`rotate(${rotation})`"
            stroke-width="3.5"
            fill="none"
            stroke-linejoin="round"
          >
            <path d="M0 0V-40M-7 -31L0 -40L7 -31" stroke="var(--aqua)" />
            <path d="M0 0H-40M-31 -7L-40 0L-31 7" stroke="var(--gold)" />
            <path d="M-12 0V-12H0" stroke="var(--ice)" stroke-width="1.8" />
          </g>
          <text x="93" y="-10" fill="var(--aqua)">速度</text>
          <text x="93" y="24" fill="var(--gold)">磁力</text>
        </g>
        <g v-else>
          <text x="504" y="304">转过 {{ fixed(fraction * 360, 1) }}°</text>
          <text x="504" y="342">{{ fixed(fraction * period, 3) }} μs</text>
        </g>
      </svg>
    </div>
    <div class="controls">
      <button type="button" :aria-pressed="vectors" @click="vectors = !vectors">
        速度与受力
      </button>
      <button
        type="button"
        :aria-pressed="diameter"
        @click="diameter = !diameter"
      >
        {{ diameter ? '改看半径' : '标出直径' }}
      </button>
      <button type="button" :aria-pressed="strobe" @click="strobe = !strobe">
        等时留迹
      </button>
    </div>
    <small
      >每格 {{ range / 5 }} cm，量程随轨道大小切换。白线段指示{{
        diameter ? '直径' : '半径'
      }}。<template v-if="vectors"
        >箭头仅示方向，速度沿切线，洛伦兹力指向圆心。</template
      ><template v-if="strobe"
        >每 {{ fixed(period / 8, 4) }} μs
        记录一点，观察相邻弧长是否相等。</template
      ></small
    >
  </div>
</template>
<style scoped>
.orbit {
  --back: rgb(20 51 62);
  --deep: rgb(8 27 36);
  --steel: rgb(120 163 175);
  --ice: rgb(233 250 253);
  --aqua: rgb(69 242 210);
  --copper: rgb(168 87 49);

  display: grid;
  gap: 10px;
  min-width: 0;
  font-variant-numeric: tabular-nums;
}

.screen {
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

.meters span:first-child b {
  color: var(--aqua);
}

svg {
  display: block;
  width: 100%;
  font-size: 21px;
  font-weight: 600;
  text-anchor: middle;
  fill: var(--ice);
}

.controls,
small {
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
