<script setup lang="ts">
import type { Inquiry } from './inquiry';

import { computed, onBeforeUnmount, ref, watch } from 'vue';

import { Vector3 } from 'three';

import { period } from '../lessons';
import { baseAt, bases, matchingBase } from './inquiry';

defineProps<{ revealed: boolean }>();
const s = defineModel<Inquiry>({ required: true });
const running = defineModel<boolean>('running', { required: true });
const svg = ref<SVGSVGElement>();
const scene = s.value.scene;
const water = scene === 'water';
const molecular = water || scene === 'methane';
const stopTime = computed(() => period(s.value.value) * 5);
const lengthPx = computed(() => s.value.value * 186);
const theta = computed(
  () =>
    s.value.angle *
    Math.cos((2 * Math.PI * s.value.elapsed) / period(s.value.value)),
);
const count = computed(() =>
  Math.min(5, Math.floor(s.value.elapsed / period(s.value.value) + 1e-7)),
);
let animation = 0;
function stop() {
  cancelAnimationFrame(animation);
}
watch(running, (active) => {
  stop();
  if (!active) {
    return;
  }
  let last = performance.now();
  function tick(now: number) {
    if (!document.hidden) {
      s.value.elapsed = Math.min(
        stopTime.value,
        s.value.elapsed + Math.max(0, now - last) / 1000,
      );
    }
    last = now;
    if (s.value.elapsed >= stopTime.value) {
      running.value = false;
      return;
    }
    animation = requestAnimationFrame(tick);
  }
  animation = requestAnimationFrame(tick);
});
onBeforeUnmount(stop);
const atoms = computed(() => {
  const angle = (104.5 * Math.PI) / 360;
  const distance = 198 + s.value.value * 0.55;
  const points = water
    ? [-1, 1].map(
        (k) =>
          new Vector3(
            k * Math.sin(angle) * distance,
            -Math.cos(angle) * distance,
            0,
          ),
      )
    : [
        [1, 1, 1],
        [-1, -1, 1],
        [-1, 1, -1],
        [1, -1, -1],
      ].map((coords) =>
        new Vector3().fromArray(coords).normalize().multiplyScalar(189),
      );
  points.unshift(new Vector3());
  return points.map((v, i) => {
    v.applyAxisAngle(new Vector3(0, 1, 0), s.value.yaw).applyAxisAngle(
      new Vector3(1, 0, 0),
      s.value.pitch,
    );
    const radius = i ? 43 : 79;
    return {
      x: 480 + v.x,
      y: (water ? 180 : 230) - v.y,
      z: v.z,
      id: i,
      r: radius * (1 + v.z / 1500),
      filled: !i || Boolean(s.value.second & (1 << (i - 1))),
    };
  });
});
const hydrogens = computed(() => atoms.value.slice(1));
const layers = computed(() => [...atoms.value].sort((a, b) => a.z - b.z));
const originY = water ? 180 : 230;
let drag:
  undefined | { id: number; pitch: number; x: number; y: number; yaw: number };
function local(e: PointerEvent) {
  const m = svg.value!.getScreenCTM()!.inverse();
  return new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
}
function begin(e: PointerEvent) {
  if (e.button !== 0 || !svg.value) {
    return;
  }
  const p = local(e);
  const atom = [...layers.value]
    .reverse()
    .find((a) => Math.hypot(p.x - a.x, p.y - a.y) <= a.r + 4);
  if (scene === 'pendulum' && Math.abs(p.x - 465) > 170) {
    return;
  }
  if (!molecular && !['dna', 'pendulum'].includes(scene)) {
    return;
  }
  drag = {
    x: p.x,
    y: p.y,
    yaw: s.value.yaw,
    pitch: s.value.pitch,
    id: atom?.id ?? 0,
  };
  if (scene === 'pendulum') {
    running.value = false;
    s.value.elapsed = 0;
    move(e);
  }
  if (scene !== 'dna') {
    svg.value.setPointerCapture(e.pointerId);
  }
}
function move(e: PointerEvent) {
  if (!drag) {
    return;
  }
  const p = local(e);
  if (scene === 'pendulum') {
    const raw = Math.round((Math.atan2(p.x - 465, p.y - 78) * 180) / Math.PI);
    s.value.angle = Math.min(10, Math.max(-10, raw || 1));
  } else {
    s.value.yaw = drag.yaw + (p.x - drag.x) / 150;
    s.value.pitch = Math.min(
      1.2,
      Math.max(-1.2, drag.pitch + (p.y - drag.y) / 160),
    );
  }
}
function end(e: PointerEvent) {
  if (!drag) {
    return;
  }
  const p = local(e);
  if (scene === 'pendulum') {
    running.value = true;
  }
  if (molecular && drag.id && Math.hypot(p.x - drag.x, p.y - drag.y) < 6) {
    s.value.second ^= 1 << (drag.id - 1);
  }
  drag = undefined;
}
const dna = computed(() => {
  const n = s.value.value;
  const step = Math.min(49, 352 / (n - 1));
  return Array.from({ length: n }, (_, i) => {
    const a = (-i * Math.PI) / 5 + s.value.yaw + 0.35;
    return {
      y: 230 + (i - (n - 1) / 2) * step,
      x: 142 * Math.cos(a),
      z: Math.sin(a),
      id: i,
    };
  });
});
const sites = computed(() => {
  const distance = s.value.value * 0.55;
  return [
    [444 - distance / 2, 236],
    [612 + distance, 302],
    [326 - distance, 143],
    [175 - distance, 216],
    [755 + distance, 162],
  ];
});
const radius = computed(() => s.value.second * 46);
const height = computed(() => s.value.value * 56);
const filled = ref(s.value.pick);
const level = computed(() => 362 - (height.value * filled.value) / 3);
const pouring = ref(false);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
let progressFrame = 0;
function animate(ms: number, update: (t: number) => void) {
  cancelAnimationFrame(progressFrame);
  const start = performance.now();
  function frame(time: number) {
    const t = reduced.matches
      ? 1
      : Math.min(1, Math.max(0, (time - start) / ms));
    update(t * t * (3 - 2 * t));
    if (t < 1) {
      progressFrame = requestAnimationFrame(frame);
    }
  }
  frame(start);
}
const transfer = ref(1);
watch(
  () => s.value.pick,
  (n, prev) => {
    if (scene === 'cone') {
      const from = filled.value;
      if (n > prev) {
        animate(730, (t) => {
          filled.value = from + (n - from) * t;
          pouring.value = t < 1;
        });
      } else {
        cancelAnimationFrame(progressFrame);
        filled.value = n;
        pouring.value = false;
      }
    }
    if (scene === 'square') {
      if (n === 2) {
        animate(1550, (t) => {
          transfer.value = t;
        });
      } else {
        cancelAnimationFrame(progressFrame);
        transfer.value = 1;
      }
    }
  },
);
onBeforeUnmount(() => cancelAnimationFrame(progressFrame));
const unitGrid = computed(() => 324 / (s.value.value + s.value.second || 1));
const a = computed(
  () => (324 * s.value.value) / (s.value.value + s.value.second),
);
const b = computed(() => 324 - a.value);
function choose(i: number) {
  s.value.pick = i;
  s.value.answer = -1;
}
</script>
<template>
  <svg
    ref="svg"
    class="bench"
    viewBox="0 0 960 460"
    role="img"
    aria-label="可操作的课堂模型"
    @pointerdown="begin"
    @pointermove="move"
    @pointerup="end"
    @pointercancel="drag = undefined"
    @pointerleave="scene === 'dna' && (drag = undefined)"
  >
    <defs>
      <linearGradient id="steel">
        <stop stop-color="rgb(39 68 76)" />
        <stop offset=".26" stop-color="rgb(153 184 196)" />
        <stop offset=".5" stop-color="white" />
        <stop offset=".75" stop-color="rgb(83 120 133)" />
        <stop offset="1" stop-color="rgb(22 59 67)" />
      </linearGradient>
      <linearGradient id="gold">
        <stop stop-color="rgb(116 64 33)" />
        <stop offset=".25" stop-color="rgb(220 167 85)" />
        <stop offset=".5" stop-color="rgb(255 243 188)" />
        <stop offset=".82" stop-color="rgb(206 133 54)" />
        <stop offset="1" stop-color="rgb(102 56 19)" />
      </linearGradient>
      <radialGradient
        v-for="[id, c, d] in [
          ['oxygen', 'rgb(255 98 75)', 'rgb(157 24 22)'],
          ['hydrogen', 'rgb(255 255 255)', 'rgb(151 175 195)'],
          ['carbon', 'rgb(98 121 148)', 'rgb(16 43 64)'],
          ['bob', 'rgb(255 195 80)', 'rgb(153 71 15)'],
          ['nucleus', 'rgb(196 147 241)', 'rgb(101 58 154)'],
          ['sap', 'rgb(158 234 255)', 'rgb(44 170 199)'],
        ]"
        :id="id"
        :key="id"
        cx=".32"
        cy=".25"
        r=".8"
      >
        <stop stop-color="white" />
        <stop offset=".24" :stop-color="c" />
        <stop offset="1" :stop-color="d" />
      </radialGradient>
      <radialGradient id="shade">
        <stop stop-color="rgb(87 56 32)" stop-opacity=".34" />
        <stop offset="1" stop-color="rgb(87 56 32)" stop-opacity="0" />
      </radialGradient>
      <linearGradient id="glass">
        <stop stop-color="rgb(81 148 184)" stop-opacity=".32" />
        <stop offset=".23" stop-color="white" stop-opacity=".48" />
        <stop offset=".85" stop-color="rgb(139 199 211)" stop-opacity=".22" />
        <stop offset="1" stop-color="rgb(55 105 135)" stop-opacity=".45" />
      </linearGradient>
      <linearGradient id="liquid">
        <stop stop-color="rgb(13 113 158)" />
        <stop offset=".46" stop-color="rgb(67 215 238)" />
        <stop offset="1" stop-color="rgb(4 137 185)" />
      </linearGradient>
      <pattern
        id="paperGrid"
        :width="unitGrid"
        :height="unitGrid"
        patternUnits="userSpaceOnUse"
      >
        <path
          :d="`M0 ${unitGrid}V0H${unitGrid}`"
          stroke="rgb(22 73 84)"
          stroke-width="2"
          fill="none"
        />
      </pattern>
    </defs>
    <g v-if="molecular" class="drag">
      <ellipse cx="480" cy="415" rx="260" ry="25" fill="url(#shade)" />
      <g
        v-if="!water"
        :opacity="s.value / 100"
        stroke="rgb(64 119 120)"
        stroke-width="3"
        stroke-dasharray="9 5"
      >
        <g v-for="(from, i) in hydrogens" :key="i">
          <line
            v-for="to in hydrogens.slice(i + 1)"
            :key="to.id"
            :x1="from.x"
            :y1="from.y"
            :x2="to.x"
            :y2="to.y"
          />
        </g>
      </g>
      <g v-for="h in hydrogens" :key="h.id">
        <line
          x1="480"
          :y1="originY"
          :x2="h.x"
          :y2="h.y"
          stroke="rgb(83 114 130)"
          :stroke-width="h.filled ? 20 : 3"
          :stroke-dasharray="h.filled ? undefined : '8 6'"
        />
        <line
          v-if="h.filled"
          x1="480"
          :y1="originY - 4"
          :x2="h.x"
          :y2="h.y - 4"
          stroke="rgb(193 219 229)"
          stroke-width="8"
        />
      </g>
      <g
        v-for="p in layers"
        :key="p.id"
        :transform="`translate(${p.x} ${p.y})`"
      >
        <circle
          v-if="!p.filled"
          :r="p.r"
          fill="rgb(255 255 255 / 0.800)"
          stroke="rgb(7 107 96)"
          stroke-width="3"
          stroke-dasharray="7 6"
        />
        <circle
          v-else
          :r="p.r"
          :fill="
            p.id ? 'url(#hydrogen)' : `url(#${water ? 'oxygen' : 'carbon'})`
          "
          stroke="rgb(22 52 74 / 0.267)"
          stroke-width="2"
        />
        <text
          class="atom"
          :style="{ fill: p.id ? 'var(--ink)' : 'white' }"
          y="10"
        >
          {{ p.id ? (p.filled ? 'H' : '+') : water ? 'O' : 'C' }}
        </text>
      </g>
      <g v-if="revealed">
        <rect
          x="28"
          y="164"
          width="152"
          height="100"
          rx="15"
          fill="rgb(255 255 255 / 0.941)"
        />
        <text x="104" y="202">{{ water ? 'H₂O' : 'CH₄' }}</text>
        <text x="104" y="238">{{ water ? '104.5°' : '≈ 109.5°' }}</text>
      </g>
    </g>
    <g v-else-if="scene === 'pendulum'">
      <ellipse cx="385" cy="427" rx="301" ry="27" fill="url(#shade)" />
      <rect
        x="115"
        y="396"
        width="525"
        height="28"
        rx="7"
        fill="rgb(6 65 63)"
      />
      <rect
        x="115"
        y="392"
        width="525"
        height="19"
        rx="6"
        fill="rgb(18 135 129)"
      />
      <rect x="185" y="32" width="24" height="369" rx="6" fill="url(#steel)" />
      <rect x="163" y="52" width="363" height="18" rx="9" fill="url(#gold)" />
      <rect x="174" y="41" width="46" height="40" rx="7" fill="rgb(7 107 96)" />
      <circle cx="196" cy="60" r="10" fill="url(#steel)" />
      <rect
        x="451"
        y="43"
        width="28"
        height="43"
        fill="rgb(17 107 102)"
        rx="7"
      />
      <path
        d="M465 78V391"
        stroke="rgb(36 95 97)"
        stroke-width="2"
        stroke-dasharray="7 6"
      />
      <path d="M320 78V357" stroke="rgb(153 116 66)" stroke-width="6" />
      <g v-for="n in 16" :key="n">
        <path
          :d="`M320 ${78 + (n - 1) * 18.6} h${(n - 1) % 5 ? 10 : 22}`"
          stroke="rgb(102 72 44)"
          stroke-width="3"
        />
        <text v-if="(n - 1) % 5 === 0" x="275" :y="84 + (n - 1) * 18.6">
          {{ (n - 1) / 10 }} m
        </text>
      </g>
      <g :transform="`rotate(${-theta} 465 78)`" class="drag">
        <line
          x1="465"
          y1="78"
          x2="465"
          :y2="78 + lengthPx"
          stroke="rgb(70 54 41)"
          stroke-width="3"
        />
        <circle
          cx="465"
          :cy="78 + lengthPx"
          :r="13 + Math.cbrt(s.second) * 1.35"
          fill="url(#bob)"
          stroke="rgb(112 79 44)"
          stroke-width="2"
        />
      </g>
      <circle cx="465" cy="78" r="8" fill="url(#gold)" />
      <rect
        x="647"
        y="111"
        width="245"
        height="211"
        rx="20"
        fill="rgb(20 62 60)"
        stroke="rgb(218 174 109)"
        stroke-width="5"
      />
      <g class="clock">
        <text x="770" y="155">全振动计时</text>
        <text x="770" y="216" style="font-size: 42px; fill: var(--gold)">
          {{ s.elapsed.toFixed(2) }} s
        </text>
        <text x="770" y="260">{{ count }} / 5 次</text>
        <rect
          v-for="n in 5"
          :key="n"
          :x="674 + (n - 1) * 39"
          y="280"
          width="33"
          height="10"
          rx="4"
          :fill="n <= count ? 'rgb(255 206 114)' : 'rgb(80 128 123)'"
        />
      </g>
      <text x="767" y="366">{{ s.second }} g · {{ Math.abs(s.angle) }}°</text>
    </g>
    <g v-else-if="scene === 'cone'">
      <ellipse
        v-for="x in [245, 705]"
        :key="x"
        :cx="x"
        cy="369"
        :rx="radius + 44"
        ry="27"
        fill="url(#shade)"
      />
      <g class="hit" @click="s.pick = Math.min(3, s.pick + 1)">
        <path
          :d="`M${245 - radius} ${362 - height} L245 362 L${245 + radius} ${
            362 - height
          } Z`"
          fill="url(#liquid)"
          opacity=".78"
          stroke="rgb(19 69 96)"
          stroke-width="3"
        />
        <ellipse
          cx="245"
          :cy="362 - height"
          :rx="radius"
          ry="20"
          fill="rgb(106 216 233)"
          stroke="rgb(41 105 128)"
          stroke-width="4"
        />
        <path
          :d="`M245 362 V${362 - height} h${radius}`"
          fill="none"
          stroke="white"
          stroke-width="3"
          stroke-dasharray="7 5"
        />
        <text x="245" y="418">圆锥量杯</text>
      </g>
      <path
        v-if="pouring"
        :d="`M${245 + radius} ${362 - height} Q540 ${-20} 705 ${level}`"
        fill="none"
        stroke="rgb(24 142 185)"
        stroke-width="12"
        stroke-dasharray="15 10"
        class="flow"
      />
      <g v-else>
        <text x="475" y="218">× {{ s.pick }} 杯</text>
        <path
          d="M427 248h90l-12 -12m12 12 -12 12"
          stroke="rgb(5 107 96)"
          stroke-width="5"
          fill="none"
        />
      </g>
      <ellipse
        cx="705"
        cy="362"
        :rx="radius"
        ry="20"
        fill="url(#glass)"
        stroke="rgb(40 106 123)"
        stroke-width="3"
      />
      <g v-if="s.pick">
        <path
          :d="`M${705 - radius} ${level} V362 a${radius} 20 0 0 0 ${
            2 * radius
          } 0 V${level}`"
          fill="url(#liquid)"
          opacity=".82"
        />
        <ellipse
          cx="705"
          :cy="level"
          :rx="radius"
          ry="20"
          fill="rgb(113 220 230)"
          stroke="rgb(2 130 153)"
          stroke-width="2"
        />
      </g>
      <rect
        :x="705 - radius"
        :y="362 - height"
        :width="2 * radius"
        :height="height"
        fill="url(#glass)"
      />
      <path
        v-for="side in [-1, 1]"
        :key="side"
        :d="`M${705 + side * radius} 362 v-${height}`"
        stroke="rgb(48 102 120)"
        stroke-width="3"
      />
      <ellipse
        cx="705"
        :cy="362 - height"
        :rx="radius"
        ry="20"
        fill="none"
        stroke="rgb(48 102 120)"
        stroke-width="4"
      />
      <path
        v-for="i in 9"
        :key="i"
        :d="`M${705 + radius} ${362 - (height * i) / 9} h${
          i % 3 === 0 ? 24 : 10
        }`"
        stroke="rgb(24 68 86)"
        stroke-width="2"
      />
      <text x="705" y="418">等底等高圆柱</text>
    </g>
    <g v-else-if="scene === 'square'">
      <g
        v-for="i in [0, 1]"
        :key="i"
        class="hit"
        :transform="`translate(${i ? 545 : 91} 53)`"
        :opacity="s.pick === 2 || s.pick === i ? 1 : 0.48"
        @click="s.pick = i"
      >
        <rect
          width="324"
          height="324"
          rx="3"
          fill="rgb(253 246 223)"
          stroke="rgb(23 61 60)"
          stroke-width="4"
        />
        <template v-if="!i">
          <rect :width="a" :height="a" fill="rgb(135 206 255)" />
          <rect :x="a" :y="a" :width="b" :height="b" fill="rgb(255 200 106)" />
          <path
            :d="`M${a} 0V324M0 ${a}H324M${a} 0L324 ${a}M0 ${a}L${a} 324`"
            fill="none"
            stroke="rgb(29 81 79)"
            stroke-width="3"
          />
          <text :x="a / 2" :y="a / 2 + 8">a²</text>
          <text :x="a + b / 2" :y="a + b / 2 + 8">b²</text>
        </template>
        <template v-else>
          <path
            :d="`M${a} 0L324 ${a}L${b} 324L0 ${b}Z`"
            fill="rgb(114 210 182)"
            stroke="rgb(33 86 83)"
            stroke-width="3"
          />
          <text x="162" y="172" class="atom">c²</text>
        </template>
        <rect width="324" height="324" fill="url(#paperGrid)" opacity=".4" />
        <text x="162" y="366">{{ i ? '斜边上的正方形' : '两个小正方形' }}</text>
      </g>
      <!-- 四块全等三角形只做刚体平移与旋转。中心的两块转过直角。 -->
      <g
        v-if="transfer < 1"
        pointer-events="none"
        :transform="`translate(${91 + 454 * transfer} 53)`"
        stroke="rgb(76 51 24)"
        stroke-width="3"
        fill="rgb(244 169 71)"
      >
        <path :d="`M324 0H${a}L324 ${a}Z M0 324H${a}L0 ${a}Z`" />
        <path
          :d="`M0 0H${b}L0 ${-a}Z`"
          :transform="`translate(${a * (1 - transfer)} ${a * (1 - transfer)}) rotate(${90 * transfer})`"
        />
        <path
          :d="`M0 0H${-a}L0 ${b}Z`"
          :transform="`translate(${a + b * transfer} ${a + b * transfer}) rotate(${90 * transfer})`"
        />
      </g>
      <text x="480" y="234" class="atom">{{ revealed ? '=' : '?' }}</text>
    </g>
    <g v-else-if="scene === 'dna'" class="drag">
      <g v-for="(p, i) in dna" :key="p.id" @click="choose(i)">
        <rect
          v-if="i === s.pick"
          x="104"
          :y="p.y - 12"
          width="397"
          height="24"
          rx="9"
          fill="rgb(255 205 116)"
        />
        <g v-for="side in [-1, 1]" :key="side">
          <line
            v-if="i > 0"
            :x1="303 + side * (dna[i - 1]?.x ?? 0)"
            :y1="dna[i - 1]?.y"
            :x2="303 + side * p.x"
            :y2="p.y"
            :stroke="side < 0 ? 'rgb(2 124 128)' : 'rgb(101 88 173)'"
            stroke-width="12"
            stroke-linecap="round"
          />
          <line
            x1="303"
            :y1="p.y"
            :x2="303 + side * p.x"
            :y2="p.y"
            :stroke="
              [
                'rgb(224 154 43)',
                'rgb(217 77 98)',
                'rgb(57 127 212)',
                'rgb(38 153 81)',
              ][side < 0 ? baseAt(i) : matchingBase(i)]
            "
            stroke-width="9"
          />
          <circle
            :cx="303 + side * p.x"
            :cy="p.y"
            :r="9 + 2 * side * p.z"
            :fill="side < 0 ? 'rgb(0 157 162)' : 'rgb(134 112 212)'"
          />
        </g>
        <rect x="120" :y="p.y - 9" width="364" height="18" fill="transparent" />
      </g>
      <rect
        x="525"
        y="101"
        width="345"
        height="251"
        rx="24"
        fill="rgb(255 252 243)"
        stroke="rgb(158 136 96)"
        stroke-width="2"
      />
      <text x="697" y="151">第 {{ s.pick + 1 }} 个碱基对</text>
      <path
        d="M653 224H743"
        stroke="rgb(62 112 114)"
        stroke-width="4"
        stroke-dasharray="8 6"
      />
      <circle cx="608" cy="224" r="42" fill="rgb(6 122 117)" />
      <circle cx="787" cy="224" r="42" fill="rgb(103 89 168)" />
      <g class="clock">
        <text x="608" y="235" class="atom">{{ bases[baseAt(s.pick)] }}</text>
        <text x="787" y="235" class="atom">{{ bases[s.answer] ?? '?' }}</text>
      </g>
      <text x="697" y="311">
        {{ revealed ? `应配 ${bases[matchingBase(s.pick)]}` : '选出互补碱基' }}
      </text>
    </g>
    <g v-else-if="scene === 'cell'">
      <rect
        :x="175 - s.value * 0.55"
        y="51"
        :width="610 + s.value * 1.1"
        height="350"
        rx="80"
        fill="rgb(210 235 155)"
        stroke="rgb(60 143 91)"
        stroke-width="23"
      />
      <rect
        :x="205 - s.value * 0.55"
        y="80"
        :width="550 + s.value * 1.1"
        height="292"
        rx="69"
        fill="rgb(243 246 187)"
        stroke="rgb(165 138 54)"
        stroke-width="6"
      />
      <ellipse
        :cx="sites[0]?.[0]"
        cy="236"
        rx="158"
        ry="102"
        fill="url(#sap)"
        stroke="rgb(44 152 172)"
        stroke-width="4"
      />
      <circle
        :cx="sites[1]?.[0]"
        cy="302"
        r="52"
        fill="url(#nucleus)"
        stroke="rgb(126 91 156)"
        stroke-width="4"
      />
      <circle
        :cx="(sites[1]?.[0] ?? 612) + 13"
        cy="313"
        r="16"
        fill="rgb(85 40 135)"
      />
      <g
        v-for="(p, i) in [
          [sites[2]?.[0], 143],
          [528, 119],
          [687, 184],
          [260, 279],
          [355, 344],
          [647, 127],
          [250, 197],
          [510, 343],
        ]"
        :key="i"
        :transform="`translate(${p.join(' ')}) rotate(${i % 2 ? -22 : 19})`"
        class="hit"
        @click="choose(2)"
      >
        <ellipse
          rx="39"
          ry="19"
          fill="rgb(72 179 94)"
          stroke="rgb(37 123 72)"
          stroke-width="4"
        />
        <path
          d="M-24 -3h48M-23 4h46M-15 11h30"
          stroke="rgb(186 250 139)"
          stroke-width="3"
        />
      </g>
      <g
        v-for="(p, i) in sites"
        :key="i"
        class="hit"
        :transform="`translate(${p.join(' ')})`"
        @click="choose(i)"
      >
        <circle
          r="22"
          :fill="s.pick === i ? 'rgb(255 206 115)' : 'rgb(255 253 246)'"
          stroke="rgb(19 88 83)"
          stroke-width="3"
        />
        <text y="8">{{ i + 1 }}</text>
      </g>
    </g>
  </svg>
</template>
<style scoped>
.bench {
  position: absolute;
  top: 8%;
  left: 1%;
  width: 98%;
  height: 84%;
  touch-action: none;
  user-select: none;
}

text {
  font:
    700 23px 'Microsoft YaHei',
    sans-serif;
  text-anchor: middle;
  fill: var(--ink);
}

.atom {
  font-size: 34px;
}

.clock text {
  font-variant-numeric: tabular-nums;
  fill: white;
}

.drag {
  cursor: grab;
}

.hit {
  cursor: pointer;
}

.flow {
  animation: pour 0.4s linear infinite;
}

@keyframes pour {
  to {
    stroke-dashoffset: -50;
  }
}
</style>
