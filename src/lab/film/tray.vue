<script setup lang="ts">
import type { Point, Sheet } from './model';

import { computed, ref, useId } from 'vue';

import { height, pathOf, width } from './model';

const props = defineProps<{
  expansion?: number;
  marked: number[];
  probe?: Point;
  readonly?: boolean;
  reveal: boolean;
  sheet: Sheet;
}>();
const emit = defineEmits<{ paint: [number[]]; probe: [point?: Point] }>();
const uid = useId();
const paint = (name: string) => 'url(#' + uid + '-' + name + ')';
const svg = ref<SVGSVGElement>();
const focus = ref<number>();
const preview = ref<number[]>();
const selected = computed(() => new Set(preview.value ?? props.marked));
const size = computed(() => width / props.sheet.columns);
const film = computed(() => pathOf(props.sheet.points));
const ticks = computed(() =>
  Array.from({ length: props.sheet.columns }, (_, i) => (i + 0.5) * size.value),
);
const active = computed(() => {
  const i = props.probe ? index(props.probe) : focus.value;
  return props.sheet.cells[i ?? -1];
});
const title = computed(() => {
  const cell = active.value;
  if (!cell) {
    if (props.readonly) {
      return props.expansion === undefined
        ? '移动鼠标 · 对照同一位置'
        : '俯视 · 56 cm × 32 cm';
    }
    return '点击或拖动数格 · 方向键定位，空格标记';
  }
  const name =
    String.fromCodePoint(65 + cell.y / size.value) + (cell.x / size.value + 1);
  const text = selected.value.has(cell.i) ? '已计' : '未计';
  const detail = props.reveal
    ? ' · 覆盖 ' + (cell.ratio * 100).toFixed(1) + '%'
    : '';
  return name + ' · ' + text + detail;
});
let stroke:
  undefined | { add: boolean; cells: Set<number>; id: number; last: Point };
function index(p: Point) {
  const col = Math.floor(p.x / size.value);
  const row = Math.floor(p.y / size.value);
  if (
    col < 0 ||
    col >= props.sheet.columns ||
    row < 0 ||
    row >= props.sheet.rows
  ) {
    return;
  }
  return row * props.sheet.columns + col;
}
function at(e: PointerEvent) {
  const m = svg.value?.getScreenCTM();
  if (!m) {
    return;
  }
  return new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
}
function leave() {
  focus.value = undefined;
  if (props.readonly) {
    emit('probe');
  }
}
function pointer(e: PointerEvent) {
  if (props.expansion !== undefined || !e.isPrimary) {
    return;
  }
  const p = at(e);
  const el = svg.value;
  if (!p || !el) {
    return;
  }
  const i = index(p);
  if (props.readonly) {
    emit('probe', i === undefined ? undefined : { x: p.x, y: p.y });
    return;
  }
  focus.value = i;
  if (e.type === 'pointerdown') {
    if (i === undefined || e.button !== 0) {
      return;
    }
    el.focus({ preventScroll: true });
    el.setPointerCapture(e.pointerId);
    stroke = {
      id: e.pointerId,
      last: p,
      add: !selected.value.has(i),
      cells: new Set(props.marked),
    };
  }
  if (!stroke || stroke.id !== e.pointerId) {
    return;
  }
  const a = stroke.last;
  // 快速拖过多格时沿轨迹插值，避免鼠标事件稀疏造成跳格。
  const steps = Math.max(
    1,
    Math.ceil((Math.hypot(p.x - a.x, p.y - a.y) * 4) / size.value),
  );
  for (let k = 1; k <= steps; k++) {
    const id = index({
      x: a.x + ((p.x - a.x) * k) / steps,
      y: a.y + ((p.y - a.y) * k) / steps,
    });
    if (id === undefined) {
      continue;
    }
    if (stroke.add) {
      stroke.cells.add(id);
    } else {
      stroke.cells.delete(id);
    }
  }
  stroke.last = p;
  preview.value = [...stroke.cells];
  if (e.type === 'pointerup') {
    const list = preview.value;
    cancel();
    emit('paint', list);
  }
}
function cancel() {
  stroke = undefined;
  preview.value = undefined;
}
function key(e: KeyboardEvent) {
  if (props.readonly || e.altKey || e.ctrlKey || e.metaKey || stroke) {
    return;
  }
  const i = focus.value ?? 0;
  const cols = props.sheet.columns;
  const last = props.sheet.cells.length - 1;
  const keys: Record<string, number> = {
    Home: 0,
    End: last,
    ArrowRight: i % cols === cols - 1 ? i : i + 1,
    ArrowLeft: i % cols === 0 ? i : i - 1,
    ArrowUp: i < cols ? i : i - cols,
    ArrowDown: i + cols > last ? i : i + cols,
  };
  const next = keys[e.key];
  if ([' ', 'Enter'].includes(e.key)) {
    if (!e.repeat) {
      emit(
        'paint',
        selected.value.has(i)
          ? props.marked.filter((n) => n !== i)
          : [...props.marked, i],
      );
    }
  } else if (next !== undefined && Number.isFinite(next)) {
    focus.value = next;
  } else {
    return;
  }
  e.stopPropagation();
  e.preventDefault();
}
</script>
<template>
  <svg
    class="oil-tray"
    ref="svg"
    role="group"
    aria-label="油膜方格纸"
    :aria-description="readonly ? undefined : title"
    :tabindex="readonly ? undefined : 0"
    viewBox="-3 -2.7 62 38.2"
    @pointerdown.prevent="pointer"
    @pointermove="pointer"
    @pointerup="pointer"
    @lostpointercapture="cancel"
    @pointercancel="cancel"
    @pointerleave="leave"
    @focus="focus ??= 0"
    @blur="focus = undefined"
    @keydown="key"
  >
    <defs>
      <linearGradient :id="`${uid}-rim`" x2=".2" y2="1">
        <stop stop-color="rgb(109 156 167)" />
        <stop offset=".19" stop-color="rgb(38 73 92)" />
        <stop offset=".81" stop-color="rgb(32 59 79)" />
        <stop offset="1" stop-color="rgb(79 117 129)" />
      </linearGradient>
      <radialGradient :id="`${uid}-water`" cx=".45" cy=".36" r=".86">
        <stop stop-color="rgb(29 108 125)" />
        <stop offset=".72" stop-color="rgb(12 61 86)" />
        <stop offset="1" stop-color="rgb(7 32 47)" />
      </radialGradient>
      <radialGradient
        :id="`${uid}-oil`"
        cx=".38"
        cy=".45"
        r=".72"
        gradientTransform="rotate(18 .5 .5)"
      >
        <stop stop-color="rgb(255 239 173)" />
        <stop offset=".4" stop-color="rgb(253 205 111)" />
        <stop offset=".67" stop-color="rgb(255 175 82)" />
        <stop offset=".93" stop-color="rgb(254 209 123)" />
        <stop offset="1" stop-color="rgb(255 238 167)" />
      </radialGradient>
      <pattern
        :id="`${uid}-grid`"
        :width="size"
        :height="size"
        patternUnits="userSpaceOnUse"
      >
        <path
          :d="`M${size} 0H0V${size}`"
          fill="none"
          stroke="rgb(185 226 233)"
          stroke-width=".095"
        />
      </pattern>
      <pattern
        :id="`${uid}-inner`"
        :width="size"
        :height="size"
        patternUnits="userSpaceOnUse"
      >
        <path
          :d="`M${size} 0H0V${size}`"
          fill="none"
          stroke="rgb(121 80 39)"
          stroke-width=".096"
        />
      </pattern>
    </defs>
    <rect
      x="-3"
      y="-2.7"
      width="62"
      height="38.2"
      rx="1.3"
      :fill="paint('rim')"
    />
    <rect
      x="-2.65"
      y="-2.35"
      width="61.3"
      height="37.5"
      rx="1.1"
      stroke="rgb(168 205 213)"
      stroke-width=".06"
      fill="rgb(15 42 56)"
    />
    <rect :width="width" :height="height" :fill="paint('water')" />
    <g v-for="(t, i) in ticks" :key="i">
      <text :x="t" y="-.57">{{ i + 1 }}</text>
      <text v-if="i < sheet.rows" x="-1.35" :y="t + 0.45">
        {{ String.fromCodePoint(65 + i) }}
      </text>
    </g>
    <rect
      :width="width"
      :height="height"
      :fill="paint('grid')"
      stroke="rgb(194 228 230)"
      stroke-width=".075"
    />
    <g
      :transform="`translate(28 16) scale(${expansion ?? 1}) translate(-28 -16)`"
    >
      <path
        class="oil-shape"
        :d="film"
        :fill="paint('oil')"
        stroke="rgb(255 251 213)"
        stroke-width=".16"
      />
      <path
        :d="film"
        fill="none"
        transform="translate(.56 .32) scale(.98)"
        stroke-width=".09"
        stroke="rgb(255 248 207)"
        opacity=".86"
      />
    </g>
    <path v-if="expansion === undefined" :d="film" :fill="paint('inner')" />
    <g
      v-for="c in sheet.cells"
      :key="c.i"
      :opacity="active?.i === c.i && reveal ? 0.18 : 1"
      :transform="`translate(${c.x} ${c.y}) scale(${size})`"
    >
      <g v-if="reveal && !c.include && selected.has(c.i)" class="extra">
        <rect
          x=".04"
          y=".04"
          width=".92"
          height=".92"
          rx=".09"
          fill="rgb(179 33 34)"
          opacity=".9"
        />
        <path
          d="M.28 .28L.72 .72M.72 .28L.28 .72"
          stroke="white"
          stroke-width=".085"
        />
      </g>
      <g v-else-if="reveal && c.include && !selected.has(c.i)" class="missing">
        <rect
          x=".04"
          y=".04"
          width=".92"
          height=".92"
          rx=".09"
          fill="rgb(19 81 180)"
          opacity=".88"
        />
        <path d="M.5 .24V.76M.24 .5H.76" stroke="white" stroke-width=".085" />
      </g>
      <g v-else-if="selected.has(c.i)" class="checked">
        <rect
          x=".06"
          y=".06"
          width=".88"
          height=".88"
          rx=".1"
          fill="rgb(4 92 80 / 32%)"
        />
        <circle cx=".5" cy=".5" r=".28" fill="rgb(0 76 70)" />
        <path
          d="M.345 .49L.46 .61L.68 .37"
          stroke="white"
          stroke-width=".072"
          fill="none"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </g>
    </g>
    <rect
      v-if="active"
      class="probe"
      :x="active.x"
      :y="active.y"
      :width="size"
      :height="size"
      fill="none"
      stroke="white"
      stroke-width=".17"
    />
    <text x="0" y="34.1" text-anchor="start" fill="var(--gold)">
      1 格 = {{ size * size }} cm²
    </text>
    <text x="55.95" y="34.1" text-anchor="end">
      {{ title }}
    </text>
  </svg>
</template>
<style scoped>
.oil-tray {
  display: block;
  width: 100%;
  height: auto;
  font-size: 1.27px;
  font-weight: 600;
  user-select: none;
  text-anchor: middle;
  fill: rgb(226 245 251);
}

.oil-tray[tabindex] {
  touch-action: none;
  cursor: crosshair;
}

.oil-tray:focus-visible {
  outline: 2px solid var(--accent);
  border-radius: var(--small);
}
</style>
