<script setup lang="ts">
import { computed, ref, toRef, useId, watch } from 'vue';

import { usePreferredReducedMotion, useTransition } from '@vueuse/core';

import { originalVolume, summary } from './model';

const props = defineProps<{
  goal: number;
  limit: number;
  locked?: boolean;
  volume: number;
}>();
const emit = defineEmits<{ move: [volume: number] }>();
const id = useId();
const paint = (name: string) => `url(#${id}-${name})`;
const vessel = ref<SVGSVGElement>();
const drag = ref<{ offset: number; pointer: number; volume: number }>();
const reduced = usePreferredReducedMotion();
const liquid = useTransition(toRef(props, 'volume'), {
  duration: 440,
  disabled: computed(() => reduced.value === 'reduce' || !!drag.value),
});

const y = (ml: number) => 298 - 1.25 * ml;
const surface = computed(() => y(liquid.value));
const reading = computed(() => drag.value?.volume ?? props.volume);
const dial = computed(() => drag.value?.volume ?? Math.round(liquid.value));
const change = computed(() => reading.value - props.volume);
const ticks = Array.from({ length: 41 }, (_, i) => i * 5);
const caption = computed(() => {
  if (change.value) {
    const ml = Math.abs(change.value);
    const step = summary({ kind: change.value > 0 ? 'water' : 'remove', ml });
    return step + ' · 松开确认';
  }
  if (props.limit < 200) {
    return '当前可加至 ' + props.limit + ' mL';
  }
  return '上拖加水 · 下拖取出混合液';
});
function constrain(ml: number) {
  return Math.max(originalVolume, Math.min(props.limit, Math.round(ml)));
}
function submit(ml: number) {
  const next = constrain(ml);
  if (!props.locked && next !== props.volume) {
    emit('move', next);
  }
}
function point(e: PointerEvent) {
  const matrix = vessel.value?.getScreenCTM();
  return (
    matrix &&
    new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
  );
}
function begin(e: PointerEvent) {
  const p = point(e);
  if (props.locked || drag.value || e.button !== 0 || !p) {
    return;
  }
  vessel.value?.focus({ preventScroll: true });
  vessel.value?.setPointerCapture(e.pointerId);
  // 拖读数牌时保留按下处相对液面的偏移，点击刻度时则直接按刻度定位。
  const offset = p.x > 282 ? p.y - y(props.volume) : 0;
  drag.value = { pointer: e.pointerId, offset, volume: props.volume };
  preview(e);
}
function preview(e: PointerEvent) {
  const state = drag.value;
  if (!state || e.pointerId !== state.pointer) {
    return;
  }
  const p = point(e);
  if (p) {
    state.volume = constrain((298 - p.y + state.offset) / 1.25);
  }
}
function cancel() {
  const pointer = drag.value?.pointer;
  drag.value = undefined;
  if (pointer !== undefined && vessel.value?.hasPointerCapture(pointer)) {
    vessel.value.releasePointerCapture(pointer);
  }
}
function finish(e: PointerEvent) {
  if (e.pointerId !== drag.value?.pointer) {
    return;
  }
  if (e.type === 'pointerup') {
    preview(e);
    submit(reading.value);
  }
  cancel();
}
function keydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    cancel();
  }
  if (props.locked || drag.value) {
    return;
  }
  const ml = props.volume;
  const values: Record<string, number> = {
    ArrowLeft: ml - 1,
    ArrowRight: ml + 1,
    ArrowDown: ml - 1,
    ArrowUp: ml + 1,
    Home: originalVolume,
    End: props.limit,
    PageDown: ml - 10,
    PageUp: ml + 10,
  };
  const next = values[e.key];
  if (next !== undefined) {
    e.preventDefault();
    submit(next);
  }
}
watch(() => [props.volume, props.goal, props.limit, props.locked], cancel);
</script>
<template>
  <svg
    ref="vessel"
    class="dilution-glass"
    viewBox="0 0 440 350"
    :role="locked ? 'img' : 'slider'"
    :tabindex="locked ? -1 : 0"
    :aria-label="locked ? `量筒体积 ${volume} mL，目标 ${goal} mL` : '量筒体积'"
    :aria-orientation="locked ? undefined : 'vertical'"
    :aria-valuemin="locked ? undefined : originalVolume"
    :aria-valuemax="locked ? undefined : limit"
    :aria-valuenow="locked ? undefined : reading"
    :aria-valuetext="locked ? undefined : `${reading} mL，目标 ${goal} mL`"
    @pointermove="preview"
    @pointerup="finish"
    @pointercancel="finish"
    @lostpointercapture="finish"
    @keydown="keydown"
    @blur="cancel"
  >
    <title>
      {{
        locked ? '量筒读数' : '拖动液面或刻度，方向键微调 1 mL，Esc 取消拖动'
      }}
    </title>
    <defs>
      <radialGradient :id="`${id}-wall`" cx=".43" cy=".36" r=".72">
        <stop stop-color="var(--shelf)" />
        <stop offset="1" stop-color="var(--back)" />
      </radialGradient>
      <linearGradient :id="`${id}-table`" x2="0" y2="1">
        <stop stop-color="var(--shelf)" />
        <stop offset=".73" stop-color="var(--back)" />
      </linearGradient>
      <linearGradient :id="`${id}-glass`">
        <stop stop-color="white" stop-opacity=".62" />
        <stop offset=".04" stop-color="white" stop-opacity=".09" />
        <stop offset=".10" stop-color="white" stop-opacity=".42" />
        <stop offset=".16" stop-color="white" stop-opacity=".03" />
        <stop offset=".61" stop-color="white" stop-opacity=".01" />
        <stop offset=".79" stop-color="white" stop-opacity=".15" />
        <stop offset=".92" stop-color="white" stop-opacity=".02" />
        <stop offset="1" stop-color="white" stop-opacity=".56" />
      </linearGradient>
      <linearGradient :id="`${id}-water`" x2="0" y2="1">
        <stop stop-color="var(--edge-glass)" stop-opacity=".36" />
        <stop offset=".52" stop-color="white" stop-opacity=".06" />
        <stop offset="1" stop-color="var(--edge-glass)" stop-opacity=".26" />
      </linearGradient>
    </defs>
    <rect width="440" height="350" :fill="paint('wall')" />
    <rect y="288" width="440" height="62" :fill="paint('table')" />
    <ellipse cx="223" cy="313" rx="114" ry="12" fill="black" opacity=".27" />
    <g stroke="var(--edge-glass)" stroke-width="1.6">
      <path
        d="M135 307L160 298H280L305 307V314L280 321H160L135 314Z"
        fill="var(--back)"
      />
      <path
        d="M135 307L160 298H280L305 307V314L280 321H160L135 314Z"
        :fill="paint('glass')"
      />
      <path
        d="M135 307L160 314H280L305 307M160 314V321M280 314V321"
        fill="none"
      />
      <path
        d="M164 25V293Q164 305 174 306Q220 313 266 306Q276 305 276 293V25Z"
        :fill="paint('glass')"
      />
      <path
        d="M164 27L148 18L175 18C203 12 278 15 278 23C278 32 180 34 164 27Z"
        :fill="paint('glass')"
      />
    </g>
    <g v-if="liquid < volume" data-flow="water">
      <path
        :d="`M246 0V${surface}`"
        stroke="var(--edge-glass)"
        stroke-width="5"
        opacity=".74"
      />
      <path
        :d="`M247 0V${surface}`"
        class="stream"
        stroke="white"
        stroke-width="2"
      />
    </g>
    <g v-if="liquid > volume" data-flow="remove">
      <path
        :d="`M246 0V${surface + 6}`"
        stroke="var(--edge-glass)"
        stroke-width="9"
      />
      <path
        :d="`M246 0V${surface + 6}`"
        stroke="var(--shelf)"
        stroke-width="6"
      />
      <path
        :d="`M246 0V${surface + 6}`"
        class="stream suction"
        stroke="white"
        stroke-width="3"
      />
    </g>
    <path
      :d="`M169 ${surface - 4}Q173 ${surface} 189 ${surface}H251Q267 ${surface} 271 ${surface - 4}V295Q271 306 220 306Q169 306 169 295Z`"
      :fill="paint('water')"
      stroke="var(--edge-glass)"
      stroke-opacity=".65"
    />
    <ellipse
      cx="220"
      :cy="surface - 3"
      rx="51"
      ry="3"
      fill="white"
      opacity=".44"
    />
    <path
      d="M173 34V287M268 67V264"
      stroke="white"
      stroke-width="3"
      opacity=".43"
      stroke-linecap="round"
    />
    <g v-if="change" :fill="change > 0 ? 'var(--current)' : 'var(--target)'">
      <rect
        x="169"
        :y="Math.min(y(reading), surface)"
        width="102"
        :height="Math.abs(y(reading) - surface)"
        opacity=".26"
      />
    </g>
    <g fill="white" font-size="16">
      <g v-for="n in ticks" :key="n" :transform="`translate(0 ${y(n)})`">
        <path
          :d="n % 20 ? 'M247 0H258' : 'M226 0H258'"
          stroke="white"
          :stroke-opacity="n % 20 ? 0.65 : 1"
          :stroke-width="n % 10 ? 1 : 1.6"
        />
        <text
          v-if="n % 20 === 0"
          x="218"
          y="5"
          text-anchor="end"
          stroke="var(--back)"
          stroke-width="2"
          paint-order="stroke"
        >
          {{ n }}
        </text>
      </g>
    </g>
    <g :transform="`translate(0 ${y(goal)})`" fill="var(--target)">
      <rect
        x="10"
        y="-32"
        width="120"
        height="64"
        rx="12"
        fill="var(--back)"
        stroke="var(--target)"
        stroke-width="2"
      />
      <text x="70" y="-8">目标体积</text>
      <text x="70" y="19" font-size="26">
        {{ goal }}
        <tspan font-size="18">mL</tspan>
      </text>
      <path d="M131 -7L143 0L131 7Z" />
      <path
        d="M143 0H187"
        stroke="var(--target)"
        stroke-width="3"
        stroke-dasharray="6 3"
      />
    </g>
    <g :transform="`translate(0 ${y(dial)})`" fill="var(--current)">
      <rect
        class="tag"
        x="310"
        y="-32"
        width="120"
        height="64"
        rx="12"
        fill="var(--back)"
        stroke="var(--current)"
        stroke-width="2"
      />
      <text x="370" y="-8">{{ drag ? '预览体积' : '当前体积' }}</text>
      <text x="370" y="19" font-size="26">
        {{ dial }}
        <tspan font-size="18">mL</tspan>
      </text>
      <path d="M309 -7L297 0L309 7Z" />
      <path d="M225 0H297" stroke="var(--current)" stroke-width="3" />
    </g>
    <g v-if="!locked">
      <text x="220" y="343" fill="white" font-size="17">{{ caption }}</text>
      <g class="grip" fill="transparent" @pointerdown.prevent="begin">
        <rect x="155" y="34" width="127" height="267" />
        <rect x="283" :y="y(dial) - 34" width="150" height="68" />
      </g>
    </g>
  </svg>
</template>
<style scoped>
.dilution-glass {
  --back: rgb(11 40 49);
  --shelf: rgb(43 94 101);
  --edge-glass: rgb(197 236 244);
  --target: rgb(255 205 110);
  --current: rgb(115 255 220);

  display: block;
  width: 100%;
  height: auto;
  font-size: 18px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  touch-action: none;
  user-select: none;
  text-anchor: middle;
}

.grip {
  cursor: ns-resize;
}

.dilution-glass:focus-visible .tag,
.dilution-glass[role='slider']:hover .tag {
  stroke: white;
  stroke-width: 3;
}

.stream {
  stroke-dasharray: 7 13;
  animation: flow 0.12s linear infinite;
}

.suction {
  animation-direction: reverse;
}

@keyframes flow {
  to {
    stroke-dashoffset: -20;
  }
}
</style>
