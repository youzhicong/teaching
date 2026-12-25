<script setup lang="ts">
import type { State } from './model';

import { computed, ref, useId } from 'vue';

import { observation, position } from './model';

const props = defineProps<{ micro: boolean; readonly?: boolean; s: State }>();
const emit = defineEmits<{ depth: [number]; power: [] }>();
const id = useId();
const paint = (part: string) => 'url(#' + id + '-' + part + ')';
const svg = ref<SVGSVGElement>();
const solid = computed(() => props.s.sample === 'solid');
const tip = computed(() => 226 + 40 * props.s.depth);
const poles = computed(() => [
  259 - 20 * props.s.gap - 10,
  259 + 20 * props.s.gap + 10,
]);
const wires = computed(() =>
  poles.value.map((x, i) => {
    const top = 26 + i * 25;
    const right = 512 - i * 22;
    return `M${x} ${tip.value - 135} V${top + 13} Q${x} ${top} ${x + 17} ${top} H${right - 18} Q${right} ${top} ${right} ${top + 18} V${78 + i * 60} H555`;
  }),
);
const obs = computed(() => observation(props.s));
const bright = computed(() => obs.value.lamp === '明亮');
const glowing = computed(() => obs.value.lamp !== '不亮');
const free = computed(() => obs.value.conducting && props.micro);
const particles = computed(() => {
  const n = solid.value ? 18 : 6;
  if (!solid.value && !obs.value.c) {
    return [];
  }
  return Array.from({ length: n }, (_, i) => {
    const sign = solid.value ? (i + Math.floor(i / 6)) % 2 : i % 2;
    return {
      sign,
      x: solid.value ? 572 + (i % 6) * 41 : 587 + (i % 3) * 86,
      y: solid.value
        ? 268 + Math.floor(i / 6) * 43
        : 275 + Math.floor(i / 3) * 72,
    };
  });
});
const captions = computed(() => {
  if (solid.value) {
    return '晶格中的离子';
  }
  if (!obs.value.c) {
    return props.s.sample === 'sugar'
      ? '蔗糖分子 · 水分子略去'
      : '水分子 · 微量离子略去';
  }
  if (!free.value) {
    return '无外加电场驱动';
  }
  return '交流电场 · 反向往复运动';
});
let drag: undefined | { dy: number; id: number };
function move(e: PointerEvent) {
  const handle = e.currentTarget as SVGGElement;
  const matrix = svg.value?.getScreenCTM();
  if (props.readonly || !matrix || !e.isPrimary) {
    return;
  }
  const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    matrix.inverse(),
  );
  if (e.type === 'pointerdown') {
    if (e.button !== 0) {
      return;
    }
    handle.focus({ preventScroll: true });
    handle.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, dy: point.y - tip.value };
  }
  if (drag?.id === e.pointerId && handle.hasPointerCapture(e.pointerId)) {
    const d = (point.y - drag.dy - 226) / 40;
    emit('depth', d);
  }
}
function key(e: KeyboardEvent) {
  if (props.readonly || e.ctrlKey || e.metaKey || e.altKey) {
    return;
  }
  const d = props.s.depth;
  const keys: Record<string, number> = {
    ArrowUp: d - 0.5,
    ArrowDown: d + 0.5,
    ArrowLeft: d - 0.5,
    ArrowRight: d + 0.5,
    Home: -1,
    End: 3,
  };
  const value = keys[e.key];
  if (value !== undefined && Number.isFinite(value)) {
    e.preventDefault();
    e.stopPropagation();
    emit('depth', value);
  }
}
function toggle() {
  if (!props.readonly) {
    emit('power');
  }
}
</script>
<template>
  <svg
    class="conduct-rig"
    ref="svg"
    viewBox="0 0 852 427"
    role="group"
    aria-label="交流导电测试台"
  >
    <defs>
      <linearGradient :id="`${id}-panel`" x2=".18" y2="1">
        <stop stop-color="rgb(29 70 86)" />
        <stop offset="1" stop-color="rgb(6 31 47)" />
      </linearGradient>
      <linearGradient :id="`${id}-metal`">
        <stop stop-color="rgb(49 73 80)" />
        <stop offset=".31" stop-color="rgb(209 233 235)" />
        <stop offset=".53" stop-color="rgb(160 183 195)" />
        <stop offset=".91" stop-color="rgb(55 86 103)" />
        <stop offset="1" stop-color="rgb(178 203 217)" />
      </linearGradient>
      <linearGradient :id="`${id}-water`" x2="0" y2="1">
        <stop stop-color="rgb(98 224 236)" stop-opacity=".50" />
        <stop offset=".6" stop-color="rgb(39 160 191)" stop-opacity=".60" />
        <stop offset="1" stop-color="rgb(43 126 168)" stop-opacity=".72" />
      </linearGradient>
      <linearGradient :id="`${id}-glass`">
        <stop stop-color="white" stop-opacity=".4" />
        <stop offset=".08" stop-color="white" stop-opacity=".05" />
        <stop offset=".83" stop-color="white" stop-opacity=".03" />
        <stop offset="1" stop-color="white" stop-opacity=".32" />
      </linearGradient>
      <radialGradient :id="`${id}-halo`">
        <stop stop-color="rgb(255 253 182)" stop-opacity=".98" />
        <stop offset=".44" stop-color="rgb(255 203 66)" stop-opacity=".67" />
        <stop offset="1" stop-color="rgb(255 151 35)" stop-opacity="0" />
      </radialGradient>
      <pattern
        :id="`${id}-salt`"
        width="36"
        height="22"
        patternUnits="userSpaceOnUse"
      >
        <rect width="36" height="22" fill="rgb(185 209 215)" />
        <path
          d="M3 1L17 4L14 18L0 14Z M22 6L31 4L34 16L21 19Z"
          fill="rgb(228 244 247)"
          stroke="white"
          stroke-width="2"
        />
      </pattern>
      <pattern
        :id="`${id}-marks`"
        width="40"
        height="40"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M40 0H0V40"
          fill="none"
          stroke="rgb(99 156 165)"
          stroke-width=".85"
        />
      </pattern>
    </defs>
    <rect width="852" height="427" rx="22" :fill="paint('panel')" />
    <rect
      x="14"
      y="14"
      width="490"
      height="398"
      rx="14"
      :fill="paint('marks')"
      opacity=".54"
    />
    <ellipse
      cx="262"
      cy="391"
      rx="218"
      ry="17"
      fill="rgb(4 23 31)"
      opacity=".65"
    />
    <path
      d="M56 167Q76 176 76 197V359Q76 389 106 389H412Q442 389 442 359V191Q442 175 459 167Z"
      :fill="paint('glass')"
      stroke="rgb(167 221 237)"
      stroke-width="3"
    />
    <path
      d="M81 226H437V358Q437 384 410 384H108Q81 384 81 358Z"
      :fill="paint(solid ? 'salt' : 'water')"
    />
    <path d="M81 226H437" stroke="rgb(190 245 250)" stroke-width="3" />
    <path
      d="M90 186V347M99 181V248M426 192V351"
      stroke="white"
      opacity=".40"
      stroke-width="4"
      stroke-linecap="round"
    />
    <g v-for="n in 9" :key="n" :transform="`translate(75 ${166 + n * 20})`">
      <path
        :d="n % 2 ? 'M0 0h-19' : 'M0 0h-9'"
        stroke="var(--ice)"
        stroke-width="2"
      />
      <text v-if="n % 2" x="-36" y="7">{{ (n - 3) / 2 }}</text>
    </g>
    <text x="39" y="152" class="sub">cm</text>
    <g v-for="(wire, i) in wires" :key="i">
      <path
        :d="wire"
        fill="none"
        stroke="rgb(5 23 31)"
        stroke-width="12"
        stroke-linejoin="round"
      />
      <path
        :d="wire"
        fill="none"
        :stroke="i ? 'rgb(105 218 228)' : 'rgb(247 133 96)'"
        stroke-width="6"
        stroke-linejoin="round"
      />
    </g>
    <g
      :transform="`translate(259 ${tip})`"
      :role="readonly ? undefined : 'slider'"
      :tabindex="readonly ? undefined : 0"
      aria-label="拖动导电探头"
      aria-valuemin="-1"
      aria-valuemax="3"
      :aria-valuenow="s.depth"
      :aria-valuetext="position(s)"
      aria-orientation="vertical"
      @pointerdown.prevent="move"
      @pointermove="move"
      @pointerup="move"
      @pointercancel="drag = undefined"
      @lostpointercapture="drag = undefined"
      @keydown="key"
    >
      <rect x="-94" y="-161" width="188" height="161" fill="transparent" />
      <g
        v-for="(x, i) in poles"
        :key="i"
        :transform="`translate(${x - 259} 0)`"
      >
        <rect
          x="-10"
          y="-136"
          width="20"
          height="136"
          rx="3"
          :fill="paint('metal')"
          stroke="rgb(42 80 90)"
          stroke-width="2"
        />
        <rect
          x="-14"
          y="-142"
          width="28"
          height="29"
          rx="3"
          fill="rgb(21 44 54)"
        />
        <path
          v-if="s.tip !== null"
          class="residue"
          d="M0 0Q-17 22 0 23Q17 22 0 0Z"
          fill="rgb(109 223 251)"
          stroke="white"
          stroke-width="1.4"
        />
      </g>
      <rect
        class="handle"
        x="-111"
        y="-168"
        width="222"
        height="43"
        rx="12"
        fill="rgb(10 42 55)"
        stroke="rgb(153 213 221)"
        stroke-width="2"
      />
      <path
        d="M-91 -150l7 -8 7 8m-14 6 7 8 7 -8M77 -150l7 -8 7 8m-14 6 7 8 7 -8"
        stroke="var(--gold)"
        stroke-width="3"
        fill="none"
      />
      <text y="-139">{{ position(s) }}</text>
    </g>
    <g v-if="s.carry !== null">
      <rect
        x="287"
        y="336"
        width="142"
        height="36"
        rx="18"
        fill="rgb(111 53 19)"
      />
      <text x="358" y="361" class="warm">已混入残液</text>
    </g>
    <rect
      x="529"
      y="17"
      width="306"
      height="177"
      rx="17"
      fill="rgb(198 219 222)"
      stroke="rgb(230 252 255)"
      stroke-width="2"
    />
    <rect
      x="544"
      y="33"
      width="276"
      height="78"
      rx="9"
      fill="rgb(5 36 38)"
      stroke="rgb(115 144 147)"
      stroke-width="4"
    />
    <text x="636" y="89" class="digits">{{ obs.display }}</text>
    <text x="775" y="84" class="unit">mA</text>
    <g
      :role="readonly ? undefined : 'button'"
      :tabindex="readonly ? undefined : 0"
      aria-label="切换电路开关"
      :aria-pressed="s.closed"
      @click="toggle"
      @keydown.enter.stop.prevent="toggle"
      @keydown.space.stop.prevent="toggle"
    >
      <rect
        class="handle"
        x="545"
        y="125"
        width="135"
        height="54"
        rx="10"
        fill="rgb(16 52 66)"
      />
      <path
        :d="s.closed ? 'M558 158H599' : 'M558 158L596 137'"
        stroke="var(--gold)"
        stroke-width="5"
        stroke-linecap="round"
      />
      <circle cx="558" cy="158" r="5" fill="white" />
      <circle cx="599" cy="158" r="5" fill="white" />
      <text x="640" y="160">{{ s.closed ? '闭合' : '断开' }}</text>
    </g>
    <circle
      cx="720"
      cy="152"
      r="20"
      fill="rgb(41 62 68)"
      stroke="rgb(100 128 131)"
      stroke-width="5"
    />
    <g v-if="glowing" class="lit" :opacity="bright ? 1 : 0.66">
      <circle cx="720" cy="152" :r="bright ? 48 : 26" :fill="paint('halo')" />
      <circle
        cx="720"
        cy="152"
        r="15"
        :fill="bright ? 'rgb(255 252 193)' : 'rgb(255 177 72)'"
      />
    </g>
    <text x="785" y="159" class="ink">{{ obs.lamp }}</text>
    <rect
      x="529"
      y="209"
      width="306"
      height="201"
      rx="17"
      fill="rgb(6 34 50)"
      stroke="rgb(78 135 149)"
      stroke-width="2"
    />
    <g v-if="micro">
      <text class="sub" x="682" y="236">微观示意 · 数量不按比例</text>
      <g v-if="['sugar', 'water'].includes(s.sample)">
        <g
          v-for="i in 3"
          :key="i"
          :transform="`translate(${506 + 88 * i} 310)`"
        >
          <g v-if="s.sample === 'sugar'">
            <circle cx="-13" r="13" fill="rgb(77 181 157)" />
            <circle cx="10" r="16" fill="rgb(123 214 181)" />
            <circle cx="15" cy="-8" r="4" fill="white" opacity=".68" />
          </g>
          <g v-else>
            <circle r="16" fill="rgb(214 100 82)" />
            <circle cx="16" cy="9" r="9" fill="white" />
            <circle cx="-16" cy="9" r="9" fill="white" />
          </g>
        </g>
      </g>
      <g
        v-for="(p, i) in particles"
        :key="i"
        :transform="`translate(${p.x} ${p.y})`"
      >
        <g class="ion" :class="{ drift: free, minus: p.sign }">
          <circle
            :r="p.sign ? 19 : 17"
            :fill="p.sign ? 'rgb(29 135 152)' : 'rgb(158 79 38)'"
            :stroke="p.sign ? 'rgb(102 222 233)' : 'rgb(255 184 117)'"
            stroke-width="2"
          />
          <text y="6">{{ p.sign ? 'Cl⁻' : 'Na⁺' }}</text>
        </g>
      </g>
      <text x="682" y="398" class="sub">{{ captions }}</text>
    </g>
    <g v-else>
      <text x="682" y="246" class="warm">交流 2 V · 指示灯阈值</text>
      <path d="M562 263H802" stroke="rgb(77 133 146)" stroke-width="2" />
      <text x="682" y="298">微亮 ≥ 0.030 mA</text>
      <text x="682" y="337">明亮 ≥ 0.500 mA</text>
      <text x="682" y="386" class="sub">分辨率 0.001 mA</text>
    </g>
  </svg>
</template>
<style scoped>
.conduct-rig {
  --ice: rgb(185 226 239);

  display: block;
  width: 100%;
  height: auto;
  font-size: 21px;
  font-weight: 600;
  user-select: none;
  text-anchor: middle;
  fill: white;
}

.sub {
  font-size: 19px;
  fill: var(--ice);
}

.warm {
  fill: var(--gold);
}

.ink {
  fill: rgb(14 43 51);
}

.digits,
.unit {
  fill: rgb(150 255 198);
}

.digits {
  font-family: Consolas, monospace;
  font-size: 52px;
}

.unit {
  font-size: 27px;
}

.ion {
  font-size: 16px;
}

g[role] {
  cursor: pointer;
}

g[role='slider'] {
  touch-action: none;
  cursor: ns-resize;
}

g[role]:focus {
  outline: none;
}

g[role]:is(:hover, :focus-visible) .handle {
  stroke: var(--gold);
  stroke-width: 3px;
}

@keyframes drift {
  from {
    transform: translateX(-12px);
  }

  to {
    transform: translateX(12px);
  }
}

.drift {
  animation: drift 1.25s ease-in-out infinite alternate;
}

.drift.minus {
  animation-direction: alternate-reverse;
}

@media (prefers-reduced-motion: reduce) {
  .drift {
    animation: none;
  }
}
</style>
