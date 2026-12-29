<script setup lang="ts">
import type { Slope, SlopePart } from './slope';

import { computed, ref, useId } from 'vue';

import { slopeModel, trackCm } from './slope';

const props = defineProps<{
  forces: boolean;
  running: boolean;
  setup: Slope;
  time: number;
}>();
const emit = defineEmits<{ adjust: [state: Partial<Slope>] }>();
const id = useId();
const board = ref<SVGSVGElement>();
const model = computed(() => slopeModel(props.setup));
const pos = computed(() => model.value.at(props.time));
// 先以斜面为坐标系，在接触面绘制摩擦力，重力随画板旋转反向补偿。
const vectors = computed(() => {
  const { weight, normal, tension, friction } = model.value;
  const scale = 17 / Math.max(weight, tension);
  return [
    {
      label: '重力',
      color: 'gravity',
      y: -7,
      angle: 90 + props.setup.angle,
      value: weight,
    },
    { label: '支持力', color: 'normal', y: -7, angle: -90, value: normal },
    { label: '拉力', color: 'pull', y: -7, angle: 0, value: tension },
    {
      label: '摩擦力',
      color: 'friction',
      y: -1.7,
      angle: friction > 0 ? 0 : 180,
      value: Math.abs(friction),
    },
  ]
    .filter((v) => v.value > 1e-10)
    .map((v) => ({ ...v, size: v.value * scale }));
});
const radians = computed(() => (props.setup.angle * Math.PI) / 180);
const unit = computed(() =>
  Math.min(4.05, 350 / (Math.sin(radians.value) * 144)),
);
const length = computed(() => 144 * unit.value);
const support = computed(() => ({
  x: Math.cos(radians.value) * (length.value - 12),
  y: Math.sin(radians.value) * (length.value - 12),
}));
function has(name: SlopePart) {
  return props.setup.parts.includes(name);
}
function paint(name: string) {
  return 'url(#' + id + name + ')';
}
const baseX = 102;
const baseY = 418;
let drag: undefined | { id: number; kind: 'angle' | 'start' };
function start(e: PointerEvent, kind: 'angle' | 'start') {
  if (e.button !== 0 || props.running || drag) {
    return;
  }
  board.value?.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, kind };
}
function move(e: PointerEvent) {
  const matrix = board.value?.getScreenCTM();
  if (!matrix || drag?.id !== e.pointerId || props.running) {
    return;
  }
  const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    matrix.inverse(),
  );
  const x = point.x - baseX;
  const y = baseY - point.y;
  if (drag.kind === 'angle') {
    const angle = Math.round((Math.atan2(y, x) * 180) / Math.PI);
    emit('adjust', { angle: Math.max(0, Math.min(85, angle)) });
  } else {
    const cm =
      (x * Math.cos(radians.value) + y * Math.sin(radians.value)) / unit.value -
      12;
    emit('adjust', {
      start: Math.max(10, Math.min(trackCm - 10, Math.round(cm / 5) * 5)),
    });
  }
}
function release(e: PointerEvent) {
  if (drag?.id === e.pointerId) {
    drag = undefined;
  }
}
</script>
<template>
  <svg
    ref="board"
    class="slope-art"
    viewBox="0 0 920 500"
    role="img"
    :aria-label="
      model.ready
        ? `斜面滑块，倾角 ${setup.angle} 度，${model.face.name}`
        : '待安装的斜面实验装置'
    "
    @pointermove="move"
    @pointerup="release"
    @pointercancel="release"
    @lostpointercapture="release"
  >
    <defs>
      <linearGradient :id="`${id}wall`" x2="0" y2="1">
        <stop stop-color="rgb(216 228 226)" />
        <stop offset=".83" stop-color="rgb(250 249 238)" />
        <stop offset="1" stop-color="rgb(189 208 201)" />
      </linearGradient>
      <linearGradient :id="`${id}steel`" x2="0" y2="1">
        <stop stop-color="rgb(250 251 251)" />
        <stop offset=".16" stop-color="rgb(163 186 188)" />
        <stop offset=".5" stop-color="rgb(210 224 221)" />
        <stop offset=".76" stop-color="rgb(104 130 135)" />
        <stop offset="1" stop-color="rgb(51 76 86)" />
      </linearGradient>
      <linearGradient :id="`${id}wood`" x2=".2" y2="1">
        <stop stop-color="rgb(244 188 111)" />
        <stop offset=".65" stop-color="rgb(201 130 64)" />
        <stop offset="1" stop-color="rgb(160 85 32)" />
      </linearGradient>
      <linearGradient :id="`${id}case`" x2=".7" y2="1">
        <stop stop-color="rgb(63 102 108)" />
        <stop offset="1" stop-color="rgb(18 47 53)" />
      </linearGradient>
      <pattern
        :id="`${id}grid`"
        patternUnits="userSpaceOnUse"
        width="32"
        height="32"
      >
        <path d="M32 0H0V32" stroke="var(--ink)" opacity=".14" fill="none" />
      </pattern>
      <pattern
        :id="`${id}cloth`"
        patternUnits="userSpaceOnUse"
        width="2"
        height="2"
      >
        <path
          d="M0 0l2 2M0 2l2 -2"
          stroke="white"
          stroke-width=".22"
          opacity=".6"
        />
      </pattern>
    </defs>
    <rect width="920" height="500" :fill="paint('wall')" />
    <rect width="920" height="420" :fill="paint('grid')" />
    <path d="M0 421H920V500H0Z" :fill="paint('wood')" />
    <path
      d="M0 435L860 430M70 457L917 449M0 471L737 466M160 493L920 480"
      stroke="var(--ink)"
      opacity=".18"
    />
    <ellipse cx="449" cy="462" rx="397" ry="18" opacity=".15" />
    <rect x="55" y="434" width="667" height="26" rx="6" :fill="paint('case')" />
    <path d="M60 437H716" stroke="white" stroke-opacity=".6" />
    <g v-if="has('斜面')" :transform="`translate(${baseX} ${baseY})`">
      <g :transform="`translate(${support.x} 0)`">
        <rect
          x="-9"
          :y="-support.y"
          width="18"
          :height="support.y + 20"
          rx="3"
          fill="rgb(79 112 118)"
        />
        <rect
          x="-5"
          :y="-support.y"
          width="6"
          :height="support.y + 20"
          fill="rgb(205 224 222)"
        />
        <rect
          x="-22"
          y="5"
          width="44"
          height="13"
          rx="4"
          :fill="paint('case')"
        />
      </g>
      <g v-if="has('量角器')">
        <path
          d="M0 -156A156 156 0 0 1 156 0H0Z"
          fill="white"
          fill-opacity=".55"
          stroke="var(--muted)"
        />
        <g v-for="n in 19" :key="n" :transform="`rotate(${(1 - n) * 5})`">
          <path
            :d="n % 2 ? 'M140 0H156' : 'M149 0H156'"
            stroke="var(--ink)"
            stroke-width="1.4"
          />
          <text
            v-if="(n - 1) % 6 === 0"
            x="120"
            y="5"
            :transform="`rotate(${(n - 1) * 5} 120 0)`"
          >
            {{ (n - 1) * 5 }}°
          </text>
        </g>
        <g transform="translate(-49 -40)">
          <rect
            x="-34"
            y="-21"
            width="68"
            height="38"
            rx="8"
            :fill="paint('case')"
          />
          <text y="6" class="screen-value">{{ setup.angle }}°</text>
        </g>
      </g>
      <g :transform="`rotate(${-setup.angle}) scale(${unit})`">
        <rect
          y="0"
          :width="144"
          height="4.5"
          rx=".65"
          :fill="paint('steel')"
          stroke="var(--ink)"
          stroke-width=".25"
        />
        <rect
          y="-1.7"
          width="144"
          height="1.8"
          :fill="
            [
              paint('steel'),
              paint('wood'),
              'rgb(64 122 144)',
              'rgb(134 86 103)',
            ][setup.surface]
          "
        />
        <rect
          v-if="setup.surface > 1"
          y="-1.7"
          width="144"
          height="1.8"
          :fill="paint('cloth')"
        />
        <g v-if="has('刻度尺')" transform="translate(12 0)">
          <rect y=".1" width="120" height="4" fill="rgb(255 230 164)" />
          <g
            v-for="n in trackCm + 1"
            :key="n"
            :transform="`translate(${n - 1} 0)`"
          >
            <path
              :d="(n - 1) % 5 ? 'M0 0v1' : 'M0 0v1.7'"
              stroke="var(--ink)"
              stroke-width=".16"
            />
            <text v-if="(n - 1) % 10 === 0" y="3.85" class="ruler-mark">
              {{ n - 1 }}
            </text>
          </g>
        </g>
        <path d="M2 -2v-8h2v8M140 -2v-8h2v8" fill="var(--ink)" />
        <g v-if="model.connected && model.tension">
          <path
            :d="`M${pos.position + 20} -7H141`"
            stroke="var(--ink)"
            stroke-width=".55"
          />
          <circle
            cx="141"
            cy="-7"
            r="3.25"
            :fill="paint('steel')"
            stroke="var(--ink)"
            stroke-width=".4"
          />
        </g>
        <g v-if="time > 0" :transform="`translate(${setup.start + 12} 0)`">
          <rect
            x="-8"
            y="-12.7"
            width="16"
            height="11"
            rx="1"
            fill="none"
            stroke="var(--muted)"
            stroke-dasharray="1"
            stroke-width=".35"
          />
        </g>
        <g
          v-if="has('滑块')"
          class="drag"
          :transform="`translate(${pos.position + 12} -1.7)`"
          @pointerdown="start($event, 'start')"
        >
          <title>拖动滑块设置释放位置</title>
          <ellipse cy=".2" rx="9" ry=".7" opacity=".24" />
          <path d="M-8 -11L-6 -13H9L8 -11Z" fill="rgb(255 215 156)" />
          <path d="M8 -11L9 -13V-2L8 0Z" fill="rgb(118 69 31)" />
          <rect
            x="-8"
            y="-11"
            width="16"
            height="11"
            rx=".5"
            :fill="paint('wood')"
            stroke="rgb(131 78 33)"
            stroke-width=".3"
          />
          <path
            d="M-7 -10Q-3 -9 7 -10M-7 -2Q1 -3 7 -2"
            fill="none"
            stroke="rgb(156 83 42)"
            stroke-width=".25"
          />
          <rect
            x="-6.6"
            y="-8.7"
            width="13.2"
            height="6"
            rx=".9"
            :fill="paint('case')"
          />
          <text y="-4.45" class="block-mark">{{ setup.mass }} kg</text>
          <path d="M-1.5 -1.3H1.5L0 1.7Z" fill="rgb(181 48 31)" />
          <rect x="-10" y="-17" width="20" height="20" fill="transparent" />
        </g>
        <g
          class="drag"
          transform="translate(143 2)"
          @pointerdown="start($event, 'angle')"
        >
          <title>拖动金色旋钮调节倾角</title>
          <circle r="4.4" :fill="paint('case')" />
          <circle r="3.3" fill="var(--gold)" />
          <path d="M-2 0H2" stroke="var(--ink)" stroke-width=".7" />
          <circle r="7" fill="transparent" />
        </g>
        <g
          v-if="forces && model.ready"
          pointer-events="none"
          :transform="`translate(${pos.position + 12} 0)`"
        >
          <g
            v-for="v in vectors"
            :key="v.color"
            class="force-vector"
            :transform="`translate(0 ${v.y}) rotate(${v.angle})`"
            :color="`var(--force-${v.color})`"
          >
            <title>{{ v.label }} {{ v.value.toFixed(2) }} N</title>
            <path
              :d="`M0 0H${v.size * 0.83}`"
              stroke="white"
              stroke-width="1.5"
            />
            <path
              :d="`M0 0H${v.size * 0.84}`"
              stroke="currentColor"
              stroke-width=".95"
            />
            <path
              d="M0 0L-3 -1.35V1.35Z"
              fill="currentColor"
              stroke="white"
              stroke-width=".2"
              :transform="`translate(${v.size} 0) scale(${Math.min(1, v.size / 4)})`"
            />
          </g>
        </g>
      </g>
      <circle r="17" :fill="paint('case')" />
      <circle r="10" :fill="paint('steel')" />
      <path d="M-5 0H5" stroke="var(--ink)" stroke-width="3" />
    </g>
    <text v-else x="360" y="241" class="missing">从器材栏装上斜面</text>
    <g transform="translate(812 132)" v-if="has('测力计')">
      <circle r="92" :fill="paint('case')" />
      <circle r="83" :fill="paint('steel')" />
      <circle r="78" fill="var(--ivory)" />
      <g v-for="n in 41" :key="n" :transform="`rotate(${(n - 21) * 6})`">
        <path
          :d="(n - 1) % 2 ? 'M0 -74v5' : 'M0 -74v10'"
          stroke="var(--ink)"
          stroke-width="1.6"
        />
        <text
          v-if="(n - 1) % 10 === 0"
          y="-45"
          :transform="`rotate(${(21 - n) * 6} 0 -51)`"
        >
          {{ (n - 1) / 2 }}
        </text>
      </g>
      <text y="-19">N</text>
      <path
        d="M-3 14L0 -68L3 14Z"
        fill="rgb(189 59 36)"
        :transform="`rotate(${model.tension * 12 - 120})`"
      />
      <circle r="7" fill="var(--ink)" />
      <text y="44">
        {{ model.connected ? `${model.tension.toFixed(1)} N` : '未接线' }}
      </text>
    </g>
    <g v-if="has('秒表')" transform="translate(812 289)">
      <rect
        x="-79"
        y="-35"
        width="158"
        height="77"
        rx="16"
        :fill="paint('case')"
      />
      <rect
        x="-66"
        y="-22"
        width="132"
        height="50"
        rx="6"
        fill="rgb(196 220 193)"
      />
      <text y="12" class="timer">{{ pos.time.toFixed(3) }} s</text>
    </g>
    <g v-if="has('刻度尺') && model.ready" transform="translate(812 388)">
      <text y="-13">滑块中心</text>
      <text y="17" class="timer">{{ pos.position.toFixed(1) }} cm</text>
    </g>
  </svg>
</template>
<style scoped>
.slope-art {
  display: block;
  width: 100%;
  user-select: none;
}

.drag {
  touch-action: none;
  cursor: grab;
}

.drag:active {
  cursor: grabbing;
}

text {
  font:
    600 17px system-ui,
    sans-serif;
  font-variant-numeric: tabular-nums;
  text-anchor: middle;
  fill: var(--ink);
}

.screen-value,
.block-mark {
  fill: var(--ivory);
}

.ruler-mark {
  font-size: 2.1px;
}

.block-mark {
  font-size: 3.1px;
}

.timer,
.missing {
  font-size: 24px;
}
</style>
