<script setup lang="ts">
import type { Setup } from './model';

import { computed, ref } from 'vue';

import { clearMark, limit, offset, samples, size, views, width } from './model';

const s = defineModel<Setup>({ required: true });
const svg = ref<SVGSVGElement>();
const drag = ref<{ anchor: number; id: number; initial: number }>();
const edges = computed(() => [
  { key: 'left' as const, label: '起点', pos: s.value.start },
  { key: 'right' as const, label: '终点', pos: s.value.start + width(s.value) },
]);
const ticks = Array.from({ length: size / 10 + 1 }, (_, i) => i * 10);
function tickLength(mark: number) {
  if (mark % 100 === 0) {
    return 38;
  }
  return mark % 50 === 0 ? 27 : 16;
}
function move(value: number) {
  s.value.start = limit(s.value, value);
}
function startDrag(e: PointerEvent) {
  const el = svg.value;
  if (!el || e.button !== 0) {
    return;
  }
  el.focus();
  el.setPointerCapture(e.pointerId);
  drag.value = { id: e.pointerId, anchor: e.clientX, initial: s.value.start };
}
function dragging(e: PointerEvent) {
  const d = drag.value;
  const factor = svg.value?.getScreenCTM()?.a;
  if (d?.id === e.pointerId && factor) {
    move(d.initial + (e.clientX - d.anchor) / factor / 0.7);
  }
}
function keydown(e: KeyboardEvent) {
  const step = e.shiftKey ? 10 : 1;
  const keys: Record<string, number> = {
    ArrowRight: s.value.start + step,
    ArrowLeft: s.value.start - step,
    Home: 0,
    End: size - width(s.value),
  };
  const position = keys[e.key];
  if (position !== undefined) {
    e.preventDefault();
    move(position);
  }
}
function nearby(pos: number) {
  return ticks.filter((v) => Math.abs(v - pos) <= 66 && clearMark(s.value, v));
}
</script>
<template>
  <section class="physical-scale">
    <svg
      ref="svg"
      class="ruler"
      viewBox="0 0 960 205"
      tabindex="0"
      role="group"
      aria-label="拖动样条，方向键微调，按住 Shift 每次移动一毫米"
      @keydown="keydown"
      @pointermove="dragging"
      @lostpointercapture="drag = undefined"
    >
      <defs>
        <linearGradient id="gx-wood" x2="0" y2="1">
          <stop stop-color="rgb(255 236 179)" />
          <stop offset=".23" stop-color="rgb(249 211 137)" />
          <stop offset=".89" stop-color="rgb(235 186 107)" />
          <stop offset="1" stop-color="rgb(187 134 65)" />
        </linearGradient>
        <linearGradient id="gx-rod" x2="0" y2="1">
          <stop stop-color="rgb(55 166 149)" />
          <stop offset=".15" stop-color="var(--accent)" />
          <stop offset="1" stop-color="var(--ink)" />
        </linearGradient>
        <pattern
          id="gx-worn"
          width="10"
          height="5"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-25)"
        >
          <path d="M0 2.5H10" stroke="rgb(133 91 41 / 34%)" stroke-width="3" />
        </pattern>
      </defs>
      <rect x="26" y="89" width="908" height="105" rx="9" fill="var(--line)" />
      <rect
        x="26"
        y="83"
        width="908"
        height="105"
        rx="8"
        fill="url(#gx-wood)"
      />
      <g v-for="i in 9" :key="i">
        <path
          :d="`M31 ${92 + i * 9} q220 -6 450 0t447 0`"
          stroke="rgb(151 92 26 / 12%)"
          fill="none"
        />
      </g>
      <rect
        v-if="s.worn"
        x="28"
        y="84"
        width="98"
        height="91"
        fill="url(#gx-worn)"
      />
      <g
        v-for="v in ticks"
        :key="v"
        :transform="`translate(${60 + v * 0.7},83)`"
      >
        <template v-if="clearMark(s, v)">
          <line
            :y2="tickLength(v)"
            stroke="currentColor"
            :stroke-width="v % 50 === 0 ? 2.5 : 1.4"
          />
          <text v-if="v % 100 === 0" y="67" font-size="23">{{ v / 100 }}</text>
        </template>
      </g>
      <text x="61" y="175" font-size="17">cm</text>
      <g
        v-for="e in edges"
        :key="e.key"
        :transform="`translate(${60 + e.pos * 0.7},0)`"
      >
        <text y="23" font-size="19" fill="var(--accent)">{{ e.label }}</text>
        <line
          y1="28"
          y2="130"
          stroke="var(--accent)"
          stroke-width="2"
          stroke-dasharray="4 4"
        />
      </g>
      <g
        class="rod"
        :transform="`translate(${60 + s.start * 0.7},0)`"
        @pointerdown.prevent="startDrag"
      >
        <rect
          y="33"
          height="50"
          :width="width(s) * 0.7"
          rx="2"
          fill="url(#gx-rod)"
        />
        <path
          :d="`M2 38H${width(s) * 0.7 - 2}`"
          stroke="rgb(255 255 255 / 42%)"
          stroke-width="2"
        />
        <text :x="width(s) * 0.35" y="65" font-size="21" fill="white">
          ↔ 样条{{ samples[s.sample] }} ↔
        </text>
      </g>
    </svg>
    <div class="tools">
      <button @click="move(0)">对齐零点</button>
      <button @click="move(100)">移到 1 cm</button>
      <button @click="move(200)">移到 2 cm</button>
      <button @click="move(s.start - 1)" :disabled="s.start === 0">
        左移一格的 1/10
      </button>
      <button
        @click="move(s.start + 1)"
        :disabled="s.start === size - width(s)"
      >
        右移一格的 1/10
      </button>
    </div>
    <div class="scopes">
      <div v-for="e in edges" :key="e.key" class="scope">
        <div class="eyes">
          <b>{{ e.label }}放大</b>
          <button
            v-for="(name, i) in views"
            :key="name"
            :aria-label="e.label + name"
            :aria-pressed="s[e.key] === i - 1"
            @click="s[e.key] = i - 1"
          >
            {{ name }}
          </button>
        </div>
        <svg viewBox="0 0 440 205" :aria-label="`${e.label}视线投影`">
          <rect y="105" width="440" height="98" fill="url(#gx-wood)" />
          <rect
            v-if="s.worn && e.pos < 170"
            y="105"
            height="92"
            :width="Math.max(0, 216 + (100 - e.pos) * 3.2)"
            fill="url(#gx-worn)"
          />
          <g
            v-for="v in nearby(e.pos)"
            :key="v"
            :transform="`translate(${220 + (v - e.pos) * 3.2},105)`"
          >
            <line
              :y2="tickLength(v) + 7"
              stroke="currentColor"
              stroke-width="2"
            />
            <text
              v-if="v % 50 === 0 && Math.abs(v - e.pos) < 59"
              y="75"
              font-size="23"
            >
              {{ v / 100 }}
            </text>
          </g>
          <rect
            :x="e.key === 'left' ? 220 : 0"
            y="41"
            width="220"
            height="21"
            fill="url(#gx-rod)"
          />
          <line
            x1="220"
            y1="41"
            x2="220"
            y2="156"
            stroke="var(--accent)"
            stroke-width="2"
            stroke-dasharray="5 4"
          />
          <g :transform="`translate(${220 - offset(s[e.key]) * 1.45},12)`">
            <path
              d="M-20 0Q0 -19 20 0Q0 19 -20 0"
              fill="white"
              stroke="currentColor"
              stroke-width="2.4"
            />
            <circle r="6" />
          </g>
          <path
            :d="`M${220 - offset(s[e.key]) * 1.6} 9L220 41L${
              220 + offset(s[e.key]) * 3.2
            } 105`"
            fill="none"
            stroke="var(--sight)"
            stroke-width="3"
          />
          <circle cx="220" cy="41" r="4" fill="var(--sight)" />
          <g
            :transform="`translate(${220 + offset(s[e.key]) * 3.2},105)`"
            fill="var(--sight)"
          >
            <path d="M-8 -13L0 0L8 -13Z" />
            <line y2="53" stroke="var(--sight)" stroke-width="3" />
          </g>
        </svg>
      </div>
    </div>
  </section>
</template>
<style scoped>
.physical-scale {
  --sight: rgb(179 61 24);

  display: grid;
  gap: clamp(8px, 1.5vh, 24px);
}

svg {
  display: block;
  width: 100%;
  overflow: hidden;
  user-select: none;
  fill: currentcolor;
}

text {
  font-weight: 700;
  text-anchor: middle;
}

.ruler {
  touch-action: none;
}

.rod {
  cursor: grab;
}

.rod:active {
  cursor: grabbing;
}

.tools,
.eyes {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  justify-content: center;
}

.scopes {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.scope {
  overflow: hidden;
  background: linear-gradient(180deg, var(--mint), var(--ivory) 60%);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.eyes {
  padding: 10px 4px;
  font-size: 0.93em;
}

.eyes b {
  margin-right: 5px;
}

.eyes button {
  padding: 5px 7px;
}

@media (max-width: 1150px) {
  .tools,
  .eyes {
    gap: 4px;
    font-size: 14px;
  }

  .eyes button {
    padding: 5px;
  }

  .eyes b {
    margin: 0;
  }
}
</style>
