<script setup lang="ts">
import type { Burette } from '../burette/model';

import { computed, useId } from 'vue';

import { read } from '../burette/model';
import { fixed } from '../flask/model';

const props = defineProps<{ canDrop: boolean; state: Burette }>();
const emit = defineEmits<{ drop: []; shake: [] }>();
const id = useId();
const paint = (name: string) => 'url(#' + id + name + ')';
const r = computed(() => read(props.state));
const level = computed(() => 40 + r.value.end * 0.036);
// 放大窗以液面最低点为基准。每 0.1 mL 一小格，每半毫升标一次数。
const ticks = computed(() => {
  const current = r.value.end / 10;
  return Array.from({ length: 13 }, (_, i) => Math.round(current) + i - 6)
    .map((n) => ({ n, y: 157 + (n - current) * 19 }))
    .filter((row) => row.y >= 56 && row.y <= 258);
});
// 瓶内液面按截锥体积关系上升，液滴和玻璃壁厚度作了放大。
const surface = computed(() => {
  const fraction = (props.state.acid + r.value.actual) / 8000;
  return 436 - 115 * (1 - Math.cbrt(1 - fraction));
});
function tap() {
  if (props.canDrop) {
    emit('drop');
  }
}
function shake() {
  if (r.value.pending) {
    emit('shake');
  }
}
</script>
<template>
  <svg
    viewBox="0 0 680 490"
    role="group"
    aria-label="滴定装置、放大刻度与酸度计"
  >
    <defs>
      <linearGradient :id="`${id}steel`">
        <stop stop-color="var(--metal)" />
        <stop offset=".35" stop-color="var(--ivory)" />
        <stop offset=".65" stop-color="var(--silver)" />
        <stop offset="1" stop-color="var(--metal)" />
      </linearGradient>
      <linearGradient :id="`${id}glass`">
        <stop stop-color="var(--aqua)" stop-opacity=".55" />
        <stop offset=".14" stop-color="var(--ivory)" stop-opacity=".08" />
        <stop offset=".76" stop-color="var(--aqua)" stop-opacity=".15" />
        <stop offset=".88" stop-color="var(--ivory)" stop-opacity=".45" />
        <stop offset="1" stop-color="var(--aqua)" stop-opacity=".22" />
      </linearGradient>
      <linearGradient :id="`${id}water`" x2="0" y2="1">
        <stop stop-color="var(--aqua)" />
        <stop offset="1" stop-color="var(--deep)" />
      </linearGradient>
      <radialGradient :id="`${id}cloud`">
        <stop stop-color="var(--pink)" />
        <stop offset="1" stop-color="var(--pink)" stop-opacity="0" />
      </radialGradient>
      <path
        :id="`${id}flask`"
        d="M165 307H211V339L271 422Q278 442 252 442H124Q98 442 105 422L165 339Z"
      />
      <clipPath :id="`${id}inside`">
        <use :href="`#${id}flask`" />
      </clipPath>
    </defs>
    <rect width="680" height="490" rx="16" fill="var(--night)" />
    <path
      d="M0 395H680V474Q680 490 664 490H16Q0 490 0 474Z"
      fill="var(--counter)"
    />
    <rect x="32" y="29" width="17" height="411" rx="7" :fill="paint('steel')" />
    <rect x="14" y="435" width="147" height="26" rx="6" fill="var(--metal)" />
    <path d="M28 113H177M28 182H177" stroke-width="11" stroke="var(--silver)" />
    <rect x="25" y="105" width="31" height="89" rx="6" :fill="paint('steel')" />
    <path
      d="M173 24H203V227L192 242V270L188 281L184 270V242L173 227Z"
      :fill="paint('glass')"
      stroke="var(--aqua)"
      stroke-width="2"
    />
    <path
      :d="`M175 ${
        level - 3
      }q13 6 26 0V227L191 241V270L188 280L185 270V241L175 227Z`"
      :fill="paint('water')"
    />
    <path
      v-for="n in 51"
      :key="n"
      :d="`M202 ${40 + (n - 1) * 3.6}h${(n - 1) % 5 ? -8 : -18}`"
      stroke="var(--ivory)"
      stroke-width="1.4"
    />
    <text
      v-for="n in 6"
      :key="`ml${n}`"
      x="157"
      :y="47 + (n - 1) * 36"
      text-anchor="end"
    >
      {{ (n - 1) * 10 }}
    </text>
    <path
      :d="`M174 ${level}H318L346 157`"
      stroke="var(--gold)"
      stroke-width="2"
      stroke-dasharray="7 5"
      fill="none"
    />
    <path :d="`M208 ${level}l14 -7v14Z`" fill="var(--gold)" />
    <g
      class="control"
      role="button"
      aria-label="点击旋塞滴一滴"
      :aria-disabled="!canDrop"
      tabindex="0"
      @click="tap"
      @keydown.enter.prevent="tap"
      @keydown.space.prevent="tap"
    >
      <rect x="86" y="224" width="203" height="53" fill="transparent" />
      <text x="125" y="258" text-anchor="end" fill="var(--gold)">旋塞</text>
      <rect
        x="139"
        y="240"
        width="98"
        height="20"
        rx="6"
        fill="var(--silver)"
      />
      <circle cx="188" cy="250" r="16" fill="var(--ivory)" />
      <rect
        :key="state.passed"
        :class="{ turn: state.passed }"
        x="162"
        y="244"
        width="52"
        height="12"
        rx="6"
        fill="var(--accent)"
      />
    </g>
    <path d="M84 418H291L316 457H65Z" fill="var(--wash)" />
    <ellipse
      cx="189"
      cy="440"
      rx="99"
      ry="9"
      fill="var(--metal)"
      opacity=".48"
    />
    <path
      d="M214 305Q231 221 379 350"
      fill="none"
      stroke="var(--silver)"
      stroke-width="5"
    />
    <g
      class="control"
      role="button"
      tabindex="0"
      aria-label="点击锥形瓶摇匀"
      :aria-disabled="!r.pending"
      @click="shake"
      @keydown.enter.prevent="shake"
      @keydown.space.prevent="shake"
    >
      <g :key="state.mixed" :class="{ sway: state.mixed }">
        <use
          :href="`#${id}flask`"
          :fill="paint('glass')"
          stroke="var(--aqua)"
          stroke-width="3"
        />
        <g :clip-path="paint('inside')">
          <rect
            x="100"
            :y="surface"
            width="178"
            height="89"
            fill="var(--ivory)"
            opacity=".8"
          />
          <rect
            x="100"
            :y="surface"
            width="178"
            height="89"
            fill="var(--pink)"
            :opacity="r.tint * 0.74"
          />
          <ellipse
            cx="188"
            :cy="surface"
            rx="85"
            ry="3"
            fill="var(--ivory)"
            opacity=".6"
          />
          <ellipse
            v-if="r.pending"
            cx="188"
            :cy="surface + 6"
            rx="29"
            ry="15"
            :fill="paint('cloud')"
          />
          <path
            d="M126 418L176 343V315"
            fill="none"
            stroke-width="6"
            stroke="var(--ivory)"
            opacity=".55"
          />
        </g>
        <rect
          x="161"
          y="302"
          width="54"
          height="8"
          rx="4"
          stroke="var(--aqua)"
          :fill="paint('glass')"
        />
      </g>
      <text
        x="188"
        y="479"
        text-anchor="middle"
        :fill="r.pending ? 'var(--gold)' : 'var(--ivory)'"
      >
        {{ r.pending ? '摇匀后观察' : '锥形瓶 · 酚酞' }}
      </text>
    </g>
    <g pointer-events="none">
      <path d="M216 297L192 432" stroke="var(--metal)" stroke-width="12" />
      <path d="M214 297L192 428" stroke="var(--silver)" stroke-width="5" />
      <circle cx="192" cy="432" r="5" fill="var(--night)" />
      <path
        v-if="state.passed"
        :key="state.passed"
        class="fall"
        d="M188 276q-13 19 0 19q13 0 0-19"
        :fill="paint('water')"
        :style="{ '--distance': `${surface - 296}px` }"
      />
    </g>
    <rect x="345" y="14" width="318" height="284" rx="14" fill="var(--wash)" />
    <g fill="var(--ink)">
      <text x="504" y="42" text-anchor="middle">平视放大窗 · mL</text>
      <path
        d="M430 136Q430 157 504 157Q578 157 578 136V258H430Z"
        :fill="paint('water')"
        opacity=".65"
      />
      <path d="M430 54V258M578 54V258" stroke="var(--metal)" stroke-width="4" />
      <g v-for="{ n, y } in ticks" :key="n" :transform="`translate(430 ${y})`">
        <path
          :d="n % 5 ? 'M0 0H39' : 'M0 0H134'"
          stroke="var(--ink)"
          :stroke-width="n % 5 ? 1.7 : 2.8"
        />
        <text v-if="!(n % 5)" x="160" y="7">{{ fixed(n / 10, 1) }}</text>
      </g>
      <path
        d="M430 136Q430 157 504 157Q578 157 578 136"
        fill="none"
        stroke="var(--deep)"
        stroke-width="3"
      />
      <path
        d="M360 157H502"
        stroke="var(--copper)"
        stroke-width="2"
        stroke-dasharray="6 4"
      />
      <path d="M386 149L410 157L386 165Z" fill="var(--copper)" />
      <text x="504" y="285" text-anchor="middle">每小格 0.1 mL</text>
    </g>
    <rect
      x="345"
      y="312"
      width="318"
      height="153"
      rx="19"
      :fill="paint('steel')"
    />
    <rect
      x="358"
      y="325"
      width="292"
      height="127"
      rx="11"
      fill="var(--night)"
    />
    <text x="378" y="375" font-size="28">pH</text>
    <text x="634" y="380" text-anchor="end" fill="var(--aqua)" class="digits">
      {{ r.ph === undefined ? '— —' : fixed(r.ph) }}
    </text>
    <line x1="375" y1="397" x2="637" y2="397" stroke="var(--metal)" />
    <text
      x="504"
      y="432"
      text-anchor="middle"
      :fill="r.pending ? 'var(--gold)' : 'var(--ivory)'"
    >
      {{ r.status }} · {{ r.color }}
    </text>
  </svg>
</template>
<style scoped>
svg {
  --night: rgb(16 43 55);
  --counter: rgb(35 72 82);
  --metal: rgb(81 108 122);
  --silver: rgb(175 205 214);
  --aqua: rgb(162 238 249);
  --deep: rgb(25 125 181);
  --pink: rgb(254 62 138);
  --copper: rgb(185 58 18);

  display: block;
  width: 100%;
  font-size: 21px;
  font-weight: 600;
  user-select: none;
  fill: var(--ivory);
}

.digits {
  font-family: monospace;
  font-size: 46px;
}

.control[aria-disabled='false'] {
  cursor: pointer;
}

.control:focus-visible {
  outline: 2px solid var(--gold);
}

.fall {
  opacity: 0;
}

@media (prefers-reduced-motion: no-preference) {
  .fall {
    animation: drip 0.33s ease-in;
  }

  .turn {
    transform-origin: 188px 250px;
    animation: turn 0.22s ease-out;
  }

  .sway {
    transform-origin: 188px 307px;
    animation: swirl 0.4s ease-in-out;
  }
}

@keyframes drip {
  from {
    opacity: 1;
    transform: translateY(0);
  }

  to {
    opacity: 1;
    transform: translateY(var(--distance));
  }
}

@keyframes turn {
  50% {
    transform: rotate(65deg);
  }
}

@keyframes swirl {
  25% {
    transform: rotate(4deg);
  }

  70% {
    transform: rotate(-3deg);
  }
}
</style>
