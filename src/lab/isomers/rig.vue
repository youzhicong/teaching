<script setup lang="ts">
import type { Atom, Dot, Sketch } from './model';

import { computed, ref, useId } from 'vue';

import { atomLabel, atoms, code, layout, links, neighbors } from './model';
const props = defineProps<{
  hydrogen: boolean;
  overlay?: { map: Record<Atom, Atom>; portion: number; second: Sketch };
  picked?: Atom;
  readonly?: boolean;
  s: Sketch;
  trace: Atom[];
}>();
const emit = defineEmits<{ atom: [Atom]; bond: [number]; move: [Atom, Dot] }>();
const uid = useId();
const fill = (name: string) => 'url(#' + uid + '-' + name + ')';
const svg = ref<SVGSVGElement>();
let drag:
  undefined | { atom: Atom; dx: number; dy: number; id: number; start: Dot };
const moving = ref<{ atom: Atom; p: Dot }>();
const dots = computed(() =>
  layout((k) => (moving.value?.atom === k ? moving.value.p : props.s.dots[k])),
);
const bonds = computed(() => links(props.s.bonds));
const highlighted = computed(
  () =>
    new Set(
      props.trace.flatMap((i, k) => {
        const prev = props.trace[k - 1];
        return prev ? [code(prev, i)] : [];
      }),
    ),
);
const matchDots = computed(() => {
  const extra = props.overlay;
  if (!extra) {
    return;
  }
  if (extra.portion >= 1) {
    return dots.value;
  }
  return layout((k) => {
    const a = extra.second.dots[extra.map[k]];
    const b = dots.value[k];
    // 交换位置时沿相反方向绕开，避免所有编号在正中挤成一点。
    const bend = Math.sin(Math.PI * extra.portion) * 0.27;
    return {
      x: Math.min(
        760,
        Math.max(60, a.x + (b.x - a.x) * extra.portion - (b.y - a.y) * bend),
      ),
      y: Math.min(
        346,
        Math.max(65, a.y + (b.y - a.y) * extra.portion + (b.x - a.x) * bend),
      ),
    };
  });
});
function rod(a: Atom, b: Atom) {
  const p = dots.value[a];
  const q = dots.value[b];
  return 'M' + p.x + ' ' + p.y + ' L' + q.x + ' ' + q.y;
}
function stop() {
  drag = undefined;
  moving.value = undefined;
}
function pointer(e: PointerEvent, atom: Atom) {
  const m = svg.value?.getScreenCTM();
  const target = e.currentTarget as SVGGElement;
  if (!m || props.readonly || !e.isPrimary) {
    return;
  }
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  if (e.type === 'pointerdown') {
    if (e.button !== 0) {
      return;
    }
    target.focus({ preventScroll: true });
    target.setPointerCapture(e.pointerId);
    const dot = props.s.dots[atom];
    drag = {
      id: e.pointerId,
      atom,
      dx: dot.x - pt.x,
      dy: dot.y - pt.y,
      start: pt,
    };
  }
  if (!drag || drag.atom !== atom || drag.id !== e.pointerId) {
    return;
  }
  const moved = Math.hypot(pt.x - drag.start.x, pt.y - drag.start.y) > 5;
  if (moved || moving.value) {
    const p = {
      x: Math.max(60, Math.min(760, pt.x + drag.dx)),
      y: Math.max(65, Math.min(346, pt.y + drag.dy)),
    };
    if (
      atoms.every(
        (k) =>
          k === atom ||
          Math.hypot(props.s.dots[k].x - p.x, props.s.dots[k].y - p.y) >= 98,
      )
    ) {
      moving.value = { atom, p };
    }
  }
  if (e.type === 'pointerup') {
    if (moving.value) {
      emit('move', atom, moving.value.p);
    } else if (!moved) {
      emit('atom', atom);
    }
    stop();
  }
}
function keyboard(e: KeyboardEvent, type: 'atom' | 'bond', key: number) {
  if (props.readonly || ![' ', 'Enter'].includes(e.key)) {
    return;
  }
  e.stopPropagation();
  e.preventDefault();
  if (type === 'atom') {
    emit('atom', key as Atom);
  } else {
    emit('bond', key);
  }
}
</script>
<template>
  <svg
    ref="svg"
    class="iso-rig"
    viewBox="0 0 820 414"
    role="group"
    aria-label="五碳拼搭板"
    :class="{ edit: !readonly }"
  >
    <defs>
      <linearGradient :id="`${uid}-case`" x2="0.2" y2="1">
        <stop stop-color="rgb(23 72 90)" />
        <stop offset="1" stop-color="rgb(7 29 46)" />
      </linearGradient>
      <pattern
        :id="`${uid}-paper`"
        width="25"
        height="25"
        patternUnits="userSpaceOnUse"
      >
        <circle
          cx="10"
          cy="10"
          r="1.45"
          fill="rgb(170 228 232)"
          opacity=".21"
        />
      </pattern>
      <radialGradient :id="`${uid}-atom`" fx=".3" fy=".14" r=".78">
        <stop stop-color="rgb(109 221 213)" />
        <stop offset=".33" stop-color="rgb(19 136 143)" />
        <stop offset=".68" stop-color="rgb(11 76 98)" />
        <stop offset="1" stop-color="rgb(7 39 66)" />
      </radialGradient>
      <mask
        v-if="matchDots"
        :id="`${uid}-align`"
        maskUnits="userSpaceOnUse"
        x="0"
        y="0"
        width="820"
        height="414"
      >
        <rect width="820" height="414" fill="white" />
        <circle
          v-for="i in atoms"
          :key="i"
          :cx="matchDots[i].x"
          :cy="matchDots[i].y"
          r="42"
          fill="black"
        />
      </mask>
    </defs>
    <rect width="820" height="414" rx="19" :fill="fill('case')" />
    <rect width="820" height="414" rx="19" :fill="fill('paper')" />
    <text x="22" y="31" class="hint" text-anchor="start">
      {{ overlay ? '青色 · 第一组' : `碳碳单键 × ${bonds.length}` }}
    </text>
    <text x="798" y="31" class="hint" text-anchor="end">
      {{ overlay ? '紫色 · 第二组' : `氢原子 × ${20 - bonds.length * 2}` }}
    </text>
    <g
      v-for="{ a, b, id } in bonds"
      :key="id"
      :role="readonly ? undefined : 'button'"
      :tabindex="readonly ? undefined : 0"
      class="bond"
      :aria-label="`切换键 ${a}-${b}`"
      @click="!readonly && emit('bond', id)"
      @keydown="keyboard($event, 'bond', id)"
    >
      <path :d="rod(a, b)" stroke="transparent" stroke-width="35" />
      <path :d="rod(a, b)" stroke="rgb(7 34 50)" stroke-width="18" />
      <path
        :d="rod(a, b)"
        class="rod"
        :stroke="highlighted.has(id) ? 'var(--gold)' : 'rgb(144 199 218)'"
        stroke-width="11"
      />
      <path
        :d="rod(a, b)"
        transform="translate(0 -3)"
        stroke="white"
        opacity=".66"
        stroke-width="2.7"
      />
    </g>
    <g
      v-for="i in atoms"
      :key="i"
      :role="readonly ? undefined : 'button'"
      :tabindex="readonly ? undefined : 0"
      :aria-label="`碳原子 ${i}`"
      :transform="`translate(${dots[i].x} ${dots[i].y})`"
      class="atom"
      @pointerdown.prevent="pointer($event, i)"
      @pointermove="pointer($event, i)"
      @pointerup="pointer($event, i)"
      @pointercancel="stop"
      @lostpointercapture="stop"
      @keydown="keyboard($event, 'atom', i)"
    >
      <circle cy="5" r="42" fill="rgb(3 20 30)" opacity=".5" />
      <circle
        class="ball"
        r="40"
        :fill="fill('atom')"
        :stroke="
          trace.includes(i) || picked === i ? 'var(--gold)' : 'rgb(99 217 209)'
        "
        :stroke-width="trace.includes(i) || picked === i ? 5 : 2.5"
      />
      <circle
        v-if="picked === i"
        class="selected"
        r="48"
        stroke="var(--gold)"
        stroke-dasharray="6 5"
        stroke-width="3"
        fill="none"
      />
      <text y="7" class="symbol">
        {{ hydrogen ? atomLabel(4 - neighbors(s.bonds, i).length) : 'C' }}
      </text>
      <circle
        cx="30"
        cy="27"
        r="15"
        :fill="trace.includes(i) ? 'var(--gold)' : 'rgb(203 247 245)'"
      />
      <text x="30" y="34" class="index">{{ i }}</text>
    </g>
    <g v-if="matchDots && overlay" class="match">
      <line
        v-for="{ a, b, id } in bonds"
        :key="id"
        :x1="matchDots[a].x"
        :y1="matchDots[a].y"
        :x2="matchDots[b].x"
        :y2="matchDots[b].y"
        stroke="rgb(235 159 255)"
        :mask="fill('align')"
        stroke-width="6"
        stroke-dasharray="9 7"
      />
      <g
        v-for="i in atoms"
        :key="i"
        :transform="`translate(${matchDots[i].x} ${matchDots[i].y})`"
      >
        <circle
          r="46"
          fill="rgb(79 40 117)"
          :fill-opacity="(1 - overlay.portion) * 0.65"
          stroke="rgb(236 168 255)"
          stroke-width="3.5"
        />
        <circle cx="-33" cy="-31" r="15" fill="rgb(236 168 255)" />
        <text x="-33" y="-24" class="index">{{ overlay.map[i] }}</text>
      </g>
    </g>
    <text x="410" y="397" class="hint">
      {{
        overlay
          ? '逐一核对两组编号和碳碳键'
          : '数字为碳编号 · 交叉处没有碳就不相连'
      }}
    </text>
  </svg>
</template>
<style scoped>
.iso-rig {
  display: block;
  width: 100%;
  font: 600 21px sans-serif;
  user-select: none;
  text-anchor: middle;
  fill: white;
}

.hint {
  font-size: 18px;
  fill: rgb(188 225 235);
}

.index {
  font-size: 20px;
  fill: rgb(8 44 55);
}

.symbol {
  font-size: 25px;
  font-weight: 700;
  stroke: rgb(14 84 98);
  stroke-width: 2px;
  paint-order: stroke;
}

.edit .atom,
.edit .bond {
  touch-action: none;
  cursor: pointer;
  outline: none;
}

.edit .atom:is(:focus-visible, :hover) .ball {
  stroke: var(--gold);
  stroke-width: 5;
}

.edit .bond:is(:focus-visible, :hover) .rod {
  stroke: rgb(250 148 102);
}
</style>
