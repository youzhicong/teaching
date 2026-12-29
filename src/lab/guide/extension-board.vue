<script setup lang="ts">
import type { Extension } from './extension';

import { computed, ref, useId } from 'vue';

import { natural } from '../spring/model';
import { readExtension } from './extension';

const props = defineProps<{
  moving: boolean;
  offset: number;
  position: number;
  setup: Extension;
}>();
const emit = defineEmits<{ offset: [millimetres: number] }>();
const uid = useId();
const svg = ref<SVGSVGElement>();
const paint = (name: string) => 'url(#' + uid + name + ')';
const has = (part: string) => props.setup.parts.includes(part);
const model = computed(() => readExtension(props.setup));
const mounted = computed(() => has('铁架台') && has('铁夹') && has('弹簧'));
const showPointer = computed(() => mounted.value && has('指针'));
const scale = 1.5;
const top = 85;
const rest = top + natural * 10 * scale;
const bottom = computed(() => rest + props.position * 10 * scale);
const reading = computed(
  () => natural * 10 + props.offset + props.position * 10,
);
const zoom = (n: number) => 260 + 12 * (n - reading.value);
const closeTicks = computed(() =>
  Array.from({ length: 25 }, (_, i) => Math.floor(reading.value) + i - 12),
);
// 相邻线圈交替前后遮挡。两端固定，线圈数不因形变改变。
const coils = computed(() => {
  const step = (bottom.value - top - 35) / 17;
  return Array.from({ length: 17 }, (_, i) => {
    const y = top + 17 + i * step;
    return {
      back: 'M244 ' + y + ' Q275 ' + (y - 4) + ' 306 ' + (y + step / 2),
      front:
        'M306 ' +
        (y + step / 2) +
        ' Q278 ' +
        (y + step + 4) +
        ' 244 ' +
        (y + step),
    };
  });
});
let dragging: undefined | { id: number; offset: number; y: number };
function svgY(e: PointerEvent) {
  const matrix = svg.value?.getScreenCTM?.();
  if (matrix) {
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
      .y;
  }
}
function start(e: PointerEvent) {
  if (e.button !== 0 || dragging) {
    return;
  }
  const y = svgY(e);
  if (y !== undefined) {
    dragging = { id: e.pointerId, y, offset: props.offset };
    svg.value?.setPointerCapture?.(e.pointerId);
  }
}
function move(e: PointerEvent) {
  if (!dragging || dragging.id !== e.pointerId) {
    return;
  }
  const y = svgY(e);
  if (y !== undefined) {
    shift(dragging.offset + (dragging.y - y) / scale);
  }
}
function end(e: PointerEvent) {
  if (dragging?.id === e.pointerId) {
    dragging = undefined;
  }
}
function shift(n: number) {
  emit('offset', Math.min(20, Math.max(0, Math.round(n))));
}
function key(e: KeyboardEvent) {
  const step = e.shiftKey ? 5 : 1;
  const values: Record<string, number> = {
    ArrowUp: props.offset + step,
    ArrowDown: props.offset - step,
    Home: 0,
    End: 20,
  };
  const value = values[e.key];
  if (value !== undefined) {
    e.preventDefault();
    shift(value);
  }
}
</script>
<template>
  <svg
    ref="svg"
    viewBox="0 0 800 560"
    role="group"
    aria-label="竖直弹簧、可拖动刻度尺与读数放大窗"
    @pointermove="move"
    @pointerup="end"
    @pointercancel="end"
    @lostpointercapture="end"
  >
    <defs>
      <linearGradient :id="`${uid}steel`">
        <stop stop-color="var(--steel)" />
        <stop offset=".22" stop-color="var(--ivory)" />
        <stop offset=".47" stop-color="var(--alloy)" />
        <stop offset="1" stop-color="var(--steel)" />
      </linearGradient>
      <linearGradient :id="`${uid}brass`">
        <stop stop-color="var(--ochre)" />
        <stop offset=".3" stop-color="var(--pale)" />
        <stop offset=".58" stop-color="var(--gold)" />
        <stop offset="1" stop-color="var(--ochre)" />
      </linearGradient>
      <linearGradient :id="`${uid}face`">
        <stop stop-color="var(--pale)" />
        <stop offset=".4" stop-color="var(--ivory)" />
        <stop offset="1" stop-color="var(--sand)" />
      </linearGradient>
      <linearGradient :id="`${uid}field`" x2="0" y2="1">
        <stop stop-color="var(--panel)" />
        <stop offset="1" stop-color="var(--shadow)" />
      </linearGradient>
      <clipPath :id="`${uid}lens`">
        <rect x="520" y="127" width="225" height="266" rx="14" />
      </clipPath>
    </defs>
    <rect width="800" height="560" :fill="paint('field')" />
    <path d="M0 484H800V560H0Z" fill="var(--table)" />
    <g v-if="has('铁架台')">
      <ellipse
        cx="245"
        cy="529"
        rx="200"
        ry="14"
        fill="var(--shadow)"
        opacity=".7"
      />
      <rect x="90" y="506" width="310" height="21" rx="6" fill="var(--steel)" />
      <path d="M91 509L113 485H376L400 509Z" fill="var(--alloy)" />
      <rect
        x="124"
        y="31"
        width="17"
        height="462"
        rx="5"
        :fill="paint('steel')"
      />
      <rect
        x="114"
        y="473"
        width="36"
        height="25"
        rx="5"
        :fill="paint('steel')"
      />
      <g v-if="has('铁夹')">
        <rect
          x="102"
          y="53"
          width="193"
          height="11"
          rx="4"
          :fill="paint('steel')"
        />
        <rect
          x="111"
          y="42"
          width="43"
          height="36"
          rx="5"
          fill="var(--steel)"
        />
        <circle cx="132" cy="59" r="12" :fill="paint('steel')" />
        <path d="M127 64L137 54" stroke="var(--shadow)" stroke-width="3" />
        <path
          d="M275 60V77Q275 85 282 78"
          stroke="var(--alloy)"
          stroke-width="5"
          fill="none"
        />
      </g>
    </g>
    <g v-if="mounted" fill="none">
      <path
        :d="`M244 102L275 85Q267 72 279 77M244 ${bottom - 18}L275 ${
          bottom
        }q-6 10 5 9`"
        stroke="var(--alloy)"
        stroke-width="4"
      />
      <path
        v-for="(coil, i) in coils"
        :key="`back${i}`"
        :d="coil.back"
        stroke="var(--steel)"
        stroke-width="4"
      />
      <path
        v-for="(coil, i) in coils"
        :key="`front${i}`"
        :d="coil.front"
        stroke-linecap="round"
        :stroke="paint('steel')"
        stroke-width="4.5"
      />
      <path
        d="M287 85H396"
        stroke="var(--sky)"
        stroke-dasharray="5 4"
        stroke-width="2"
      />
    </g>
    <g
      v-if="mounted && has('钩码组') && setup.grams"
      :transform="`translate(275 ${bottom})`"
    >
      <path
        d="M-4 13Q-4 5 0 5Q6 5 0 19V28"
        stroke="var(--sand)"
        fill="none"
        stroke-width="4"
      />
      <rect
        v-for="n in Math.ceil(setup.grams / 200)"
        :key="n"
        x="-36"
        :y="22 + 10 * (n - 1)"
        width="72"
        height="10"
        rx="3"
        :fill="paint('brass')"
        stroke="var(--ochre)"
      />
      <path d="M-41 27H-69" stroke="var(--sand)" stroke-width="2" />
      <text x="-75" y="33" text-anchor="end" class="gold">
        {{ setup.grams }} g
      </text>
    </g>
    <g
      v-if="has('刻度尺')"
      class="rule"
      role="slider"
      aria-label="刻度尺向上偏移毫米数"
      aria-orientation="vertical"
      aria-valuemin="0"
      aria-valuemax="20"
      :aria-valuenow="offset"
      tabindex="0"
      @keydown="key"
      @pointerdown="start"
      :transform="`translate(360 ${top - offset * scale})`"
    >
      <rect
        class="rim"
        x="0"
        y="-19"
        width="86"
        height="414"
        rx="5"
        :fill="paint('face')"
      />
      <path
        :d="
          Array.from(
            { length: 251 },
            (_, i) => `M0 ${i * scale}h${i % 5 ? 11 : 22}`,
          ).join('')
        "
        stroke="var(--ink)"
        stroke-width=".8"
      />
      <g v-for="i in 26" :key="i">
        <path
          :d="`M0 ${(i - 1) * 15}h31`"
          stroke="var(--ink)"
          stroke-width="1.6"
        />
        <text x="48" :y="(i - 1) * 15 + 5" fill="var(--ink)" font-size="14">
          {{ i - 1 }}
        </text>
      </g>
      <text x="69" y="5" fill="var(--ink)" font-size="13">cm</text>
      <path
        d="M72 155v66m-5-60 5-6 5 6m-10 54 5 6 5-6"
        stroke="var(--accent)"
        stroke-width="3"
        fill="none"
      />
    </g>
    <g v-if="showPointer" pointer-events="none">
      <text x="209" :y="rest - 8" text-anchor="end" class="blue">空载</text>
      <path
        :d="`M164 ${rest}H386`"
        stroke="var(--sky)"
        stroke-width="2"
        stroke-dasharray="7 4"
      />
      <path
        :transform="`translate(275 ${bottom})`"
        d="M-10-3H69V-8L95 0 69 8V3H-10Z"
        fill="var(--coral)"
      />
    </g>
    <text v-if="has('刻度尺')" x="403" y="33" font-size="16">↕ 拖动尺子</text>
    <rect
      x="499"
      y="61"
      width="267"
      height="391"
      rx="22"
      fill="var(--shadow)"
      stroke="var(--steel)"
      stroke-width="2"
    />
    <text x="633" y="102" font-size="22">指针放大窗 · cm</text>
    <g
      v-if="!model.missing.length && !model.overloaded"
      :clip-path="paint('lens')"
    >
      <rect x="520" y="127" width="225" height="266" :fill="paint('face')" />
      <g
        v-for="n in closeTicks"
        :key="n"
        :transform="`translate(564 ${zoom(n)})`"
      >
        <path
          :d="n % 5 ? 'M0 0H32' : 'M0 0H68'"
          stroke="var(--ink)"
          :stroke-width="n % 5 ? 2 : 3"
        />
        <text v-if="!(n % 5)" x="124" y="8" font-size="23" fill="var(--ink)">
          {{ (n / 10).toFixed(1) }}
        </text>
      </g>
      <path d="M564 127V393" stroke="var(--ink)" stroke-width="2" />
      <path d="M520 256H550V250L581 260 550 270V264H520Z" fill="var(--coral)" />
    </g>
    <text v-else x="633" y="263" class="gold">
      {{ model.missing.length ? '等待装配' : '超出弹性范围' }}
    </text>
    <text x="633" y="428" class="blue">
      {{ moving ? '等指针稳定' : '每小格 0.1 cm' }}
    </text>
    <text x="633" y="524">模拟标定范围 · 伸长 0 至 12 cm</text>
  </svg>
</template>
<style scoped>
svg {
  --shadow: rgb(10 30 39);
  --panel: rgb(24 62 78);
  --table: rgb(30 69 80);
  --sky: rgb(116 224 239);
  --alloy: rgb(182 202 214);
  --steel: rgb(90 118 133);
  --coral: rgb(232 67 45);
  --ochre: rgb(152 83 23);
  --pale: rgb(255 242 193);
  --sand: rgb(230 210 143);

  display: block;
  width: 100%;
  font-size: 18px;
  font-weight: 600;
  user-select: none;
  text-anchor: middle;
  fill: var(--ivory);
}

.rule {
  touch-action: none;
  cursor: ns-resize;
}

.rule:focus-visible .rim,
.rule:hover .rim {
  stroke: var(--gold);
  stroke-width: 3;
}

.gold {
  fill: var(--gold);
}

.blue {
  fill: var(--sky);
}
</style>
