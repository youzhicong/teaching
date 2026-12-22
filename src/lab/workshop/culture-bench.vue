<script setup lang="ts">
import type { Inquiry } from './inquiry';

import { computed, ref } from 'vue';

import { activities } from '../lessons';
import { bins, setValue, voteResult } from './inquiry';

const s = defineModel<Inquiry>({ required: true });
const scene = s.value.scene;
const peach = scene === 'peach';
const svg = ref<SVGSVGElement>();
const votes = computed(() => voteResult(s.value.votes));
const water = computed(() => 359 - s.value.value * 2.5);
const chars = computed(() => [...s.value.text]);
const picked = computed(() => activities[scene]?.value(s.value.value));
let dragging = false;
function level(e: PointerEvent) {
  if (!dragging || !svg.value) {
    return;
  }
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    svg.value.getScreenCTM()!.inverse(),
  );
  setValue(s.value, Math.max(0, Math.min(100, Math.round((359 - p.y) / 2.5))));
}
function begin(e: PointerEvent) {
  if (scene !== 'bridge' || e.button !== 0) {
    return;
  }
  svg.value?.setPointerCapture(e.pointerId);
  dragging = true;
  level(e);
}
function swap(i: number) {
  if (s.value.value !== 0 || !chars.value[i]) {
    return;
  }
  const j = s.value.answer;
  if (j < 0) {
    s.value.answer = i;
    return;
  }
  const letters = [...chars.value];
  [letters[i], letters[j]] = [letters[j]!, letters[i]!];
  s.value.text = letters.join('');
  s.value.answer = -1;
}
</script>
<template>
  <svg
    ref="svg"
    class="illustration"
    viewBox="0 0 960 460"
    role="img"
    aria-label="课堂情境操作图"
    @pointerdown="begin"
    @pointermove="level"
    @pointerup="dragging = false"
    @pointercancel="dragging = false"
  >
    <defs>
      <linearGradient id="day" x2="0" y2="1">
        <stop stop-color="rgb(194 229 224)" />
        <stop offset=".65" stop-color="rgb(255 241 204)" />
        <stop offset="1" stop-color="rgb(116 151 131)" />
      </linearGradient>
      <linearGradient id="night" x2="0" y2="1">
        <stop stop-color="rgb(23 46 77)" />
        <stop offset=".82" stop-color="rgb(117 160 170)" />
        <stop offset="1" stop-color="rgb(229 209 170)" />
      </linearGradient>
      <linearGradient id="river" x2=".18" y2="1">
        <stop :stop-color="peach ? 'rgb(202 223 189)' : 'rgb(114 150 157)'" />
        <stop
          offset="1"
          :stop-color="peach ? 'rgb(81 157 154)' : 'rgb(26 64 80)'"
        />
      </linearGradient>
      <linearGradient id="seal" x2="1" y2=".48">
        <stop stop-color="rgb(241 203 144)" />
        <stop offset=".7" stop-color="rgb(207 151 88)" />
        <stop offset="1" stop-color="rgb(166 98 56)" />
      </linearGradient>
      <radialGradient id="moon">
        <stop stop-color="white" />
        <stop offset=".33" stop-color="rgb(255 239 191)" />
        <stop offset="1" stop-color="rgb(255 247 217)" stop-opacity="0" />
      </radialGradient>
      <clipPath id="frame">
        <rect x="22" y="19" width="916" height="414" rx="32" />
      </clipPath>
      <pattern
        id="masonry"
        width="72"
        height="48"
        patternUnits="userSpaceOnUse"
      >
        <rect width="72" height="48" fill="rgb(203 173 131)" />
        <path
          d="M0 0H72M0 24H72M0 0V24M36 24V48"
          fill="none"
          stroke="rgb(150 118 84)"
          stroke-width="1.6"
        />
      </pattern>
      <path id="shoulder" d="M-45 0 V-25 A45 45 0 0 1 45 -25 V0Z" />
    </defs>
    <g
      v-if="peach || scene === 'cliff'"
      clip-path="url(#frame)"
      class="hit"
      @click="setValue(s, (s.value + 1) % 3)"
    >
      <rect
        width="960"
        height="460"
        :fill="peach ? 'url(#day)' : 'url(#night)'"
      />
      <g
        v-if="!peach && s.value"
        :transform="`translate(680 ${s.value === 1 ? 159 : 102})`"
      >
        <circle r="98" fill="url(#moon)" />
        <circle r="32" fill="rgb(255 247 211)" />
      </g>
      <path
        v-for="i in 3"
        :key="i"
        :transform="`translate(${-i * 60} ${i * 34})`"
        d="M0 145L147 87 181 104 230 65 307 129 417 80 520 144 572 121 681 139 734 83 801 126 905 87 1146 139V233H0Z"
        :fill="peach ? 'rgb(39 107 98)' : 'rgb(19 47 67)'"
        :opacity="0.13 + i * 0.18"
      />
      <rect y="259" width="960" height="205" fill="url(#river)" />
      <path
        v-for="n in 28"
        :key="n"
        :d="`M${50 + ((n * 331) % 852)} ${270 + ((n * 73) % 162)}h${
          15 + ((n * 7) % 60)
        }`"
        stroke="rgb(216 233 222)"
        opacity=".43"
        stroke-width="2"
      />
      <g v-if="!peach">
        <path
          d="M0 119L170 77 220 171 292 220 356 261 0 327ZM960 150L848 138 784 233 690 259 960 280Z"
          fill="rgb(25 55 70)"
        />
        <path d="M25 123L154 89 110 205 83 163 63 213Z" fill="rgb(52 84 98)" />
        <path
          v-for="n in s.value * 9"
          :key="n"
          :d="`M${677 - n * 3 + Math.sin(n) * 18} ${265 + n * 8}h${26 + n * 4}`"
          stroke="rgb(255 237 186)"
          stroke-width="4"
          stroke-linecap="round"
          opacity=".77"
        />
        <path
          v-if="s.value === 2"
          d="M0 292Q462 215 960 281"
          fill="none"
          stroke="rgb(232 247 236)"
          stroke-width="37"
          opacity=".29"
        />
      </g>
      <g v-else>
        <path
          d="M0 254Q240 221 433 282L120 460H0ZM960 230L552 275 864 460H960Z"
          fill="rgb(130 165 98)"
        />
        <template v-if="s.value === 2">
          <path
            d="M0 317L411 267 920 258 960 352 611 394 332 458 0 390Z"
            fill="rgb(195 189 96)"
          />
          <path
            v-for="i in 8"
            :key="i"
            :d="`M${i * 123 - 120} 414 L${i * 67 + 81} 285`"
            stroke="rgb(119 146 77)"
            stroke-width="7"
          />
          <g
            v-for="n in 4"
            :key="n"
            :transform="`translate(${102 + n * 151} ${n % 2 ? 266 : 224})`"
          >
            <rect width="113" height="70" fill="rgb(255 241 202)" />
            <rect x="41" y="25" width="30" height="45" fill="rgb(110 73 54)" />
            <path d="M-19 3L15 -31H100L130 3Z" fill="rgb(56 77 80)" />
          </g>
        </template>
        <g v-else-if="s.value === 1">
          <path
            d="M0 231L104 66 336 29 482 42 721 12 960 87V430L520 337V219Q477 137 434 219V335L0 448Z"
            fill="rgb(53 90 76)"
          />
          <path
            d="M28 243L318 57 403 141 252 244 87 312ZM605 132L701 44 905 169 888 279Z"
            fill="rgb(73 111 96)"
          />
        </g>
        <g v-else>
          <g
            v-for="(x, i) in [54, 147, 212, 759, 825, 910]"
            :key="x"
            :transform="`translate(${x} ${183 + (i % 3) * 21})`"
          >
            <path
              d="M0 138Q18 53 -5 -34M4 71L-45 18M7 44L57 -14"
              stroke="rgb(113 71 53)"
              stroke-width="13"
              fill="none"
            />
            <circle
              v-for="j in 25"
              :key="j"
              :cx="Math.sin(j * 11) * 74"
              :cy="Math.cos(j * 8) * 42 - 19"
              :r="19 + (j % 4) * 6"
              :fill="
                ['rgb(239 139 155)', 'rgb(249 182 184)', 'rgb(255 210 201)'][
                  j % 3
                ]
              "
            />
          </g>
        </g>
      </g>
      <g
        v-if="!peach || s.value < 2"
        :transform="`translate(${366 + s.value * 80} ${360 - s.value * 23})`"
      >
        <ellipse rx="100" ry="8" fill="rgb(5 46 62 / 0.333)" />
        <path
          d="M-98 -36Q-3 -14 92 -41L60 -3H-64Z"
          fill="rgb(133 72 41)"
          stroke="rgb(69 45 35)"
          stroke-width="4"
        />
        <path d="M-6 -27L5 -68H35L46 -27" fill="rgb(193 142 72)" />
        <circle cx="18" cy="-80" r="14" fill="rgb(169 105 63)" />
        <path d="M-13 -85L18 -108 50 -85Z" fill="rgb(243 195 112)" />
        <path d="M-64 13L68 -86" stroke="rgb(102 66 49)" stroke-width="7" />
      </g>
      <rect
        x="51"
        y="47"
        width="189"
        height="59"
        rx="6"
        fill="rgb(255 249 235 / 0.929)"
      />
      <text x="145" y="87" class="literature">{{ picked }}</text>
    </g>
    <g v-else-if="scene === 'bridge'" class="level">
      <rect x="20" y="27" width="920" height="395" rx="18" fill="url(#day)" />
      <g clip-path="url(#frame)">
        <path
          d="M60 155Q480 8 900 155V400H824Q480 -58 136 400H60Z"
          fill="url(#masonry)"
          stroke="rgb(110 77 51)"
          stroke-width="5"
        />
        <path
          d="M35 156Q480 3 925 156M35 129Q480 -24 925 129"
          stroke="rgb(151 109 67)"
          stroke-width="9"
          fill="none"
        />
        <path
          v-for="n in 17"
          :key="n"
          :d="`M${n * 54 - 6} ${45 + Math.pow(n - 9, 2) * 1.19}v35`"
          stroke="rgb(120 85 55)"
          stroke-width="9"
        />
        <path
          d="M131 399Q480 -72 829 399"
          fill="none"
          stroke="rgb(132 92 56)"
          stroke-width="15"
        />
        <g v-if="!s.second">
          <use
            v-for="x in [130, 236, 724, 830]"
            :key="x"
            href="#shoulder"
            :transform="`translate(${x} ${[130, 830].includes(x) ? 229 : 184})`"
            fill="rgb(255 241 205)"
            stroke="rgb(118 83 52)"
            stroke-width="6"
          />
        </g>
        <rect
          x="20"
          :y="water"
          width="920"
          height="340"
          fill="rgb(22 142 186)"
          opacity=".55"
        />
        <path
          v-for="n in 12"
          :key="n"
          :d="`M${(n * 233) % 990} ${water + 14 + n * 14}h120`"
          stroke="rgb(234 250 250)"
          stroke-width="4"
          stroke-dasharray="16 8"
          class="flow"
        />
        <path :d="`M0 ${water}H960`" stroke="rgb(7 85 120)" stroke-width="4" />
        <rect
          x="406"
          :y="water - 23"
          width="148"
          height="46"
          rx="23"
          fill="rgb(255 254 247)"
        />
        <text x="480" :y="water + 8">↕ {{ s.value }}%</text>
      </g>
    </g>
    <g v-else-if="scene === 'print'">
      <rect
        x="42"
        y="72"
        width="433"
        height="321"
        fill="rgb(87 55 35)"
        rx="10"
      />
      <rect
        x="53"
        y="83"
        width="411"
        height="294"
        fill="rgb(134 97 62)"
        rx="8"
      />
      <g
        v-for="(letter, i) in chars"
        :key="i"
        class="letter-block"
        :class="{ hit: s.value === 0 }"
        :transform="`translate(${258 + (1 - (i % 3)) * (s.value ? 122 : 137)} ${
          227 + (Math.floor(i / 3) - 0.5) * (s.value ? 123 : 143)
        })`"
        @click="swap(i)"
      >
        <rect
          x="-57"
          y="-49"
          width="115"
          height="117"
          rx="8"
          fill="rgb(67 39 16)"
        />
        <rect
          x="-58"
          y="-58"
          width="116"
          height="117"
          rx="6"
          fill="url(#seal)"
          :stroke="i === s.answer ? 'rgb(255 235 115)' : 'rgb(102 56 23)'"
          :stroke-width="i === s.answer ? 7 : 2"
        />
        <text transform="scale(-1 1)" y="31" class="type">{{ letter }}</text>
      </g>
      <g
        class="sheet"
        :transform="s.value === 2 ? 'translate(0 0)' : 'translate(449 0)'"
      >
        <rect
          x="60"
          y="88"
          width="395"
          height="280"
          fill="rgb(255 248 220)"
          stroke="rgb(218 174 117)"
          stroke-width="3"
          rx="4"
        />
        <path
          d="M74 103H439V354H74Z"
          fill="none"
          stroke="rgb(184 103 66)"
          stroke-width="2"
        />
        <g v-if="s.value === 3">
          <text
            v-for="(letter, i) in chars"
            :key="i"
            :x="258 + ((i % 3) - 1) * 122"
            :y="197 + Math.floor(i / 3) * 123"
            class="type"
          >
            {{ letter }}
          </text>
        </g>
        <text v-else x="258" y="236" class="literature">
          {{ s.value === 2 ? '按压纸面' : '待印' }}
        </text>
      </g>
      <text x="258" y="427">字模 · 反字</text>
      <text x="707" y="427">{{ s.value === 3 ? '纸面 · 正字' : '印纸' }}</text>
    </g>
    <g v-else-if="scene === 'green'">
      <rect
        x="334"
        y="25"
        width="292"
        height="142"
        fill="rgb(255 253 243)"
        rx="20"
        stroke="rgb(197 183 139)"
        stroke-width="2"
      />
      <g transform="translate(480 76)">
        <g v-if="!s.value">
          <path
            d="M-48 -20L10 -36 51 -17V25L-10 40 -48 22Z"
            fill="rgb(195 139 74)"
          />
          <path d="M-48 -20L-6 1 51 -17 10 -36Z" fill="rgb(233 188 116)" />
          <path
            d="M-21 -28L22 -7V31"
            fill="none"
            stroke="rgb(246 214 146)"
            stroke-width="10"
          />
        </g>
        <path
          v-else-if="s.value === 1"
          d="M-28 -23Q-19 -42 0 -32Q21 -41 26 -26Q-9 0 25 25Q3 42 -27 25Q12 0 -28 -23Z"
          fill="rgb(239 105 68)"
          stroke="rgb(142 84 57)"
          stroke-width="4"
        />
        <path
          v-else-if="s.value === 2"
          d="M-60 24L60 -24"
          stroke="rgb(117 135 141)"
          stroke-width="19"
        />
        <path
          v-else
          d="M-34 -17L-4 -39 37 -21 44 9 9 35 -39 25Z"
          fill="rgb(201 185 168)"
        />
      </g>
      <text x="480" y="150">{{ picked }}</text>
      <g
        v-for="(name, i) in bins"
        :key="name"
        class="hit"
        :transform="`translate(${154 + i * 217} 238)`"
        @click="s.answer = i"
      >
        <rect
          v-if="s.answer === i"
          x="-102"
          y="-44"
          width="204"
          height="226"
          rx="18"
          fill="rgb(255 246 204)"
          stroke="rgb(213 138 34)"
          stroke-width="5"
        />
        <g
          :fill="
            [
              'rgb(34 109 188)',
              'rgb(35 134 81)',
              'rgb(197 66 66)',
              'rgb(82 97 115)',
            ][i]
          "
        >
          <path d="M-79 0H79L63 145H-63Z" />
          <rect
            x="-87"
            :y="s.answer === i ? -33 : -18"
            width="174"
            height="20"
            rx="6"
          />
        </g>
        <path
          d="M-56 4L-44 125"
          stroke="rgb(255 255 255 / 0.333)"
          stroke-width="9"
        />
        <text y="53" class="white">{{ s.answer === i ? '✓' : i + 1 }}</text>
        <text y="99" class="white">{{ name }}</text>
      </g>
    </g>
    <g v-else-if="scene === 'council'">
      <rect
        x="31"
        y="42"
        width="530"
        height="360"
        rx="40"
        fill="rgb(135 177 120)"
        stroke="rgb(84 119 78)"
        stroke-width="5"
      />
      <path
        d="M54 220H540M298 54V391"
        stroke="rgb(241 222 174)"
        stroke-width="36"
      />
      <g
        v-for="i in 2"
        :key="i"
        :transform="`translate(${i === 1 ? 170 : 421} 225)`"
      >
        <g v-if="!s.value || (s.value === 2 && i === 1)">
          <g
            v-for="dy in [-76, 76]"
            :key="dy"
            :transform="`translate(0 ${dy})`"
          >
            <rect
              x="-72"
              y="-34"
              width="144"
              height="68"
              rx="6"
              fill="rgb(78 65 53)"
            />
            <rect
              v-for="k in 4"
              :key="k"
              x="-84"
              :y="-34 + (k - 1) * 18"
              width="168"
              height="14"
              rx="4"
              fill="url(#seal)"
            />
          </g>
        </g>
        <g v-else>
          <rect
            x="-93"
            y="-145"
            width="186"
            height="285"
            rx="9"
            fill="rgb(64 139 168)"
          />
          <path
            d="M-81 -132H81V126H-81ZM-81 0H81"
            fill="none"
            stroke="white"
            stroke-width="4"
          />
          <circle r="38" fill="none" stroke="white" stroke-width="4" />
          <circle cx="30" cy="-76" r="18" fill="rgb(255 150 41)" />
        </g>
      </g>
      <rect
        x="591"
        y="42"
        width="339"
        height="360"
        rx="20"
        fill="rgb(255 253 245)"
        stroke="rgb(202 189 169)"
        stroke-width="2"
      />
      <text x="760" y="91">举手表决 · {{ votes.total }} 票</text>
      <g
        v-for="(v, i) in s.votes"
        :key="i"
        class="hit"
        :transform="`translate(616 ${155 + i * 84})`"
        @click="setValue(s, i)"
      >
        <text x="56">{{ activities.council?.value(i) }}</text>
        <text x="255">{{ v }} 票</text>
        <rect y="14" width="283" height="14" rx="7" fill="rgb(231 229 215)" />
        <rect
          y="14"
          :width="(283 * v) / (votes.total || 1)"
          height="14"
          rx="7"
          fill="rgb(8 117 104)"
        />
      </g>
    </g>
  </svg>
</template>
<style scoped>
.illustration {
  position: absolute;
  inset: 8% 1%;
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

.literature,
.type {
  font:
    700 34px KaiTi,
    serif;
}

.type {
  font-size: 88px;
  fill: rgb(48 36 26);
}

.hit {
  cursor: pointer;
}

.level {
  cursor: ns-resize;
}

.white {
  fill: white;
}

.flow {
  animation: ripple 1.8s linear infinite;
}

.sheet,
.letter-block {
  transition: transform 0.62s cubic-bezier(0.19, 0.78, 0.28, 1);
}

@keyframes ripple {
  to {
    stroke-dashoffset: 48;
  }
}

@media (prefers-reduced-motion: reduce) {
  .sheet,
  .letter-block {
    transition: none;
  }

  .flow {
    animation: none;
  }
}
</style>
