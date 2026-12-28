<script setup lang="ts">
import type { Setup } from './model';

import { computed, ref, useId } from 'vue';

import { signed } from '../impact/model';
import { endTick, limit, sample, states, travel } from './model';

const props = defineProps<{
  masked: boolean;
  readonly?: boolean;
  s: Setup;
  scaleMass?: number;
}>();
const emit = defineEmits<{ seek: [number] }>();
const id = useId();
const sheet = ref<SVGSVGElement>();
const paint = (key: string) => 'url(#' + id + key + ')';
const p = computed(() => sample(props.s));
const limitTick = computed(() => endTick(props.s));
const cabin = computed(() => 21 + 172 * (1 - p.value.height / travel(props.s)));
const platform = computed(() =>
  props.masked ? 215 : 201 + p.value.force / 55,
);
const x = (t: number) => 535 + (380 * t) / limitTick.value;
const v = (speed: number) => 169 - 5.45 * speed;
// 并排回放的力图共用一个量程，避免两组质量不同却看到相似高度的曲线。
const maxForce = computed(
  () => Math.ceil((14.8 * (props.scaleMass ?? props.s.mass)) / 100) * 100,
);
const n = (force: number) => 408 - (111 * force) / maxForce.value;
const ticks = computed(() =>
  props.s.mode === 'fall' ? [0, 20, 40] : [0, 20, 60, 100, 140, 160],
);
const plot = computed(() => {
  const speed: string[] = [];
  const force: string[] = [];
  let previous = 0;
  for (const t of ticks.value) {
    const q = sample(props.s, t);
    const at = x(t);
    speed.push(at + ',' + v(q.velocity));
    if (t) {
      force.push(at + ',' + n(previous));
    }
    force.push(at + ',' + n(q.force));
    previous = q.force;
  }
  return { speed: speed.join(' '), force: force.join(' ') };
});
const vectors = computed(() => [
  { x: 44, name: 'v', color: 'var(--speed)', val: p.value.velocity },
  { x: 379, name: 'a', color: 'var(--accel)', val: p.value.acceleration },
]);
function spring(dx: number) {
  const y = platform.value + 7;
  let d = 'M' + dx + ' ' + y;
  for (let i = 1; i <= 8; i++) {
    d += ' L' + (dx + (i % 2 === 0 ? 6 : -6)) + ' ' + (y + (i * (236 - y)) / 9);
  }
  return d + ' L' + dx + ' 236';
}
function scrub(e: PointerEvent) {
  const el = e.currentTarget as SVGRectElement;
  const m = sheet.value?.getScreenCTM();
  if (!m || props.readonly || !e.isPrimary) {
    return;
  }
  if (e.type === 'pointerdown' && e.button === 0) {
    el.setPointerCapture(e.pointerId);
    el.focus({ preventScroll: true });
  }
  if (el.hasPointerCapture(e.pointerId)) {
    const pos = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    emit('seek', limit(props.s, ((pos.x - x(0)) * limitTick.value) / 380));
  }
}
function key(e: KeyboardEvent) {
  const step = e.shiftKey ? 10 : 1;
  const t = props.s.tick;
  const steps: Record<string, number> = {
    ArrowLeft: t - step,
    ArrowRight: t + step,
    Home: 0,
    End: limitTick.value,
  };
  const tick = steps[e.key];
  if (tick !== undefined && !props.readonly) {
    e.preventDefault();
    e.stopPropagation();
    emit('seek', limit(props.s, tick));
  }
}
</script>
<template>
  <svg
    class="lift-rig"
    viewBox="0 0 960 468"
    aria-label="升降机剖面、速度和支持力随时间的变化"
    ref="sheet"
  >
    <defs>
      <linearGradient :id="`${id}back`" x2="0" y2="1">
        <stop stop-color="rgb(25 67 86)" />
        <stop offset="1" stop-color="rgb(9 32 51)" />
      </linearGradient>
      <linearGradient :id="`${id}panel`" x2="0" y2="1">
        <stop stop-color="rgb(181 223 231)" />
        <stop offset=".57" stop-color="rgb(121 180 200)" />
        <stop offset="1" stop-color="rgb(66 125 148)" />
      </linearGradient>
      <linearGradient :id="`${id}metal`">
        <stop stop-color="rgb(107 149 172)" />
        <stop offset=".24" stop-color="rgb(229 244 244)" />
        <stop offset=".55" stop-color="rgb(163 194 210)" />
        <stop offset="1" stop-color="rgb(66 111 137)" />
      </linearGradient>
      <linearGradient :id="`${id}coat`">
        <stop stop-color="rgb(8 92 109)" />
        <stop offset=".65" stop-color="rgb(11 154 158)" />
        <stop offset="1" stop-color="rgb(6 91 113)" />
      </linearGradient>
      <pattern
        :id="`${id}tower`"
        patternUnits="userSpaceOnUse"
        width="82"
        height="84"
      >
        <rect width="82" height="84" fill="rgb(15 43 60)" />
        <path
          d="M0 0H82V84M0 0L82 84M0 84L82 0"
          stroke="rgb(30 65 82)"
          fill="none"
          stroke-width="4"
        />
      </pattern>
    </defs>
    <rect width="960" height="468" rx="21" :fill="paint('back')" />
    <rect
      x="70"
      y="10"
      width="283"
      height="448"
      rx="10"
      :fill="paint('tower')"
    />
    <g v-for="rail in [78, 336]" :key="rail">
      <rect :x="rail" y="11" width="10" height="446" :fill="paint('metal')" />
      <rect
        v-for="i in 9"
        :key="i"
        :x="rail - 3"
        :y="i * 47 - 9"
        width="16"
        height="6"
        rx="2"
        fill="rgb(108 154 178)"
      />
    </g>
    <line
      v-for="cable in [195, 211, 227]"
      :key="cable"
      :x1="cable"
      :x2="cable"
      y1="10"
      :y2="cabin + 7"
      stroke="rgb(176 202 208)"
      stroke-width="5"
    />
    <g :transform="`translate(0,${cabin})`">
      <rect
        x="88"
        width="247"
        height="253"
        rx="9"
        :fill="paint('metal')"
        stroke="rgb(231 244 243)"
        stroke-width="2"
      />
      <rect
        x="99"
        y="12"
        width="225"
        height="228"
        rx="3"
        :fill="paint('panel')"
      />
      <path
        d="M99 12L115 32V224L99 240ZM324 12L308 32V224L324 240Z"
        fill="rgb(61 103 127)"
      />
      <path d="M99 12H324L308 32H115Z" fill="rgb(109 146 160)" />
      <path d="M99 240H324L308 224H115Z" fill="rgb(169 196 205)" />
      <path
        d="M119 36V220H304V36ZM211 35V220"
        stroke="rgb(99 151 173)"
        fill="none"
        stroke-width="2"
      />
      <rect
        x="159"
        y="17"
        width="104"
        height="8"
        rx="4"
        fill="rgb(248 255 224)"
      />
      <line
        x1="118"
        y1="160"
        x2="305"
        y2="160"
        stroke="rgb(66 104 125)"
        stroke-width="6"
      />
      <line
        x1="118"
        y1="158"
        x2="305"
        y2="158"
        stroke="rgb(199 220 225)"
        stroke-width="3"
      />
      <rect x="150" y="235" width="122" height="6" rx="2" fill="var(--inked)" />
      <g v-if="!masked">
        <path
          v-for="dx in [169, 195, 227, 253]"
          :key="dx"
          :d="spring(dx)"
          stroke="rgb(40 75 97)"
          fill="none"
          stroke-width="2"
        />
      </g>
      <rect
        v-if="masked"
        x="151"
        :y="platform"
        width="120"
        height="22"
        rx="3"
        fill="rgb(41 80 99)"
      />
      <rect
        x="149"
        :y="platform"
        width="124"
        height="8"
        rx="3"
        fill="var(--inked)"
      />
      <rect
        x="150"
        :y="platform"
        width="122"
        height="3"
        rx="2"
        :fill="masked ? 'white' : 'var(--support)'"
      />
      <g :transform="`translate(211,${platform})`">
        <g
          stroke="rgb(29 51 78)"
          stroke-width="17"
          stroke-linecap="round"
          fill="none"
        >
          <path d="M-11 -69L-13 -35L-13 -10 M11 -69L13 -35L13 -10" />
        </g>
        <path
          d="M-22 -11H-5V0H-31Q-33 -8 -22 -11M22 -11H5V0H31Q33 -8 22 -11"
          fill="rgb(24 38 61)"
        />
        <path d="M-31 -2H-5M5 -2H31" stroke="white" stroke-width="2" />
        <path d="M-19 -78H19V-58L0 -61L-19 -58Z" fill="rgb(29 51 78)" />
        <rect
          x="-8"
          y="-120"
          width="16"
          height="21"
          rx="4"
          fill="rgb(216 149 104)"
        />
        <path
          d="M-33 -76V-61M33 -76V-61"
          stroke="rgb(248 192 139)"
          stroke-width="11"
          stroke-linecap="round"
        />
        <path
          d="M-18 -101Q-27 -100 -31 -86L-33 -71M18 -101Q27 -100 31 -86L33 -71"
          stroke="rgb(8 98 117)"
          stroke-width="14"
          fill="none"
          stroke-linecap="round"
        />
        <path
          d="M-23 -102L-9 -109Q0 -100 9 -109L23 -102L20 -66H-20Z"
          :fill="paint('coat')"
        />
        <path
          d="M-9 -108L0 -99L9 -108M0 -99V-68M-17 -76L-10 -83M17 -76L10 -83"
          fill="none"
          stroke="rgb(132 226 214)"
          stroke-width="2"
        />
        <ellipse cy="-126" rx="17" ry="20" fill="rgb(252 201 153)" />
        <path
          d="M-17 -121Q-26 -151 -2 -151 Q23 -152 17 -121L11 -137Q0 -130 -13 -132Z"
          fill="rgb(36 43 59)"
        />
        <path
          d="M-7 -126V-124M7 -126V-124M-4 -116Q0 -114 4 -116"
          stroke-linecap="round"
          fill="none"
          stroke-width="2.8"
          stroke="rgb(57 45 48)"
        />
      </g>
      <g :transform="`translate(0,${platform - 94})`">
        <g v-if="!masked && p.force > 0">
          <line
            x1="140"
            x2="140"
            y1="0"
            :y2="-p.force * 0.078"
            stroke="var(--teal)"
            stroke-width="7"
            stroke-linecap="round"
          />
          <path
            d="M-10 7L0 -6L10 7Z"
            :transform="`translate(140,${-p.force * 0.078})`"
            fill="var(--teal)"
          />
        </g>
        <circle cx="140" r="4" fill="var(--teal)" />
        <text x="140" y="28" fill="var(--inked)">{{ masked ? '?' : 'N' }}</text>
        <line
          x1="282"
          x2="282"
          y1="0"
          :y2="p.weight * 0.078"
          stroke="rgb(188 66 12)"
          stroke-width="7"
          stroke-linecap="round"
        />
        <path
          d="M-10 -7L0 6L10 -7Z"
          :transform="`translate(282,${p.weight * 0.078})`"
          fill="rgb(188 66 12)"
        />
        <circle cx="282" r="4" fill="rgb(188 66 12)" />
        <text x="282" y="-14" fill="var(--inked)">G</text>
      </g>
    </g>
    <g
      v-for="item in vectors"
      :key="item.name"
      :transform="`translate(${item.x},0)`"
      :fill="item.color"
    >
      <text y="55" font-size="31" font-style="italic">{{ item.name }}</text>
      <line
        y1="92"
        y2="356"
        stroke="rgb(109 159 178)"
        stroke-width="2"
        stroke-dasharray="3 7"
      />
      <path d="M-16 224H16" stroke="rgb(152 190 205)" stroke-width="2" />
      <g
        v-if="item.val"
        :transform="`translate(0,224) scale(1,${Math.sign(item.val)})`"
      >
        <path
          :d="`M0 0V${-Math.abs(item.val) * 11}`"
          :stroke="item.color"
          stroke-width="7"
          stroke-linecap="round"
        />
        <path
          d="M-11 6L0 -9L11 6Z"
          :transform="`translate(0,${-Math.abs(item.val) * 11})`"
        />
      </g>
      <circle cy="224" r="5" />
      <text v-if="!item.val" y="403" font-size="19">为零</text>
      <text v-if="item.val" y="403" font-size="19">
        {{ item.val > 0 ? '向上' : '向下' }}
      </text>
    </g>
    <rect x="420" y="12" width="528" height="444" rx="14" fill="var(--inked)" />
    <text x="444" y="48" class="start" fill="var(--support)" font-size="24">
      支持力 {{ masked ? '?' : p.force }} N
    </text>
    <text v-if="!masked" x="691" y="48" fill="var(--support)" font-size="24">
      {{ states[p.state] }}
    </text>
    <text x="922" y="48" class="end" fill="var(--gravity)" font-size="23">
      重力 {{ p.weight }} N
    </text>
    <text x="444" y="89" class="start" fill="var(--speed)">
      v {{ signed(p.velocity, 2) }} m/s
    </text>
    <text x="922" y="89" class="end" fill="var(--accel)">
      a {{ signed(p.acceleration, 1) }} m/s²
    </text>
    <g v-for="t in ticks" :key="t">
      <path
        :d="`M${x(t)} 108V230 M${x(t)} 298V408`"
        stroke="var(--grid)"
        stroke-width="1.5"
      />
      <text :x="x(t)" y="438" class="minor">{{ t / 20 }}</text>
    </g>
    <text x="472" y="438" class="minor">t / s</text>
    <g v-for="value in [-10, 0, 10]" :key="value">
      <line
        x1="535"
        x2="915"
        :y1="v(value)"
        :y2="v(value)"
        :stroke="value ? 'var(--grid)' : 'var(--faint)'"
        stroke-width="1.5"
      />
      <text x="518" :y="v(value) + 7" class="minor end">{{ value }}</text>
    </g>
    <text x="475" y="144" class="minor">m/s</text>
    <polyline
      :points="plot.speed"
      fill="none"
      stroke="var(--speed)"
      stroke-width="5"
      stroke-linejoin="round"
    />
    <text x="445" y="269" class="start">{{ p.phase }}</text>
    <text x="922" y="269" class="end">t = {{ p.time.toFixed(2) }} s</text>
    <g v-if="!masked">
      <text x="467" y="320" class="minor">N</text>
      <g v-for="value in [maxForce, 0]" :key="value">
        <line
          x1="535"
          x2="915"
          :y1="n(value)"
          :y2="n(value)"
          stroke="var(--grid)"
          stroke-width="2"
        />
        <text x="519" :y="n(value) + 6" class="minor end">{{ value }}</text>
      </g>
      <line
        x1="535"
        x2="915"
        :y1="n(p.weight)"
        :y2="n(p.weight)"
        stroke="var(--gravity)"
        stroke-width="2.5"
        stroke-dasharray="7 4"
      />
      <text
        v-if="n(p.weight) < 386"
        x="518"
        :y="n(p.weight) + 7"
        class="end"
        fill="var(--gravity)"
      >
        {{ p.weight }}
      </text>
      <polyline
        :points="plot.force"
        fill="none"
        stroke="var(--support)"
        stroke-width="5"
        stroke-linejoin="round"
      />
      <line
        :x1="x(s.tick)"
        :x2="x(s.tick)"
        y1="292"
        y2="412"
        stroke="white"
        stroke-width="2"
      />
      <circle
        :cx="x(s.tick)"
        :cy="n(p.force)"
        r="7"
        fill="var(--support)"
        stroke="white"
        stroke-width="2.5"
      />
    </g>
    <g v-else>
      <rect
        x="445"
        y="297"
        width="478"
        height="117"
        rx="12"
        fill="rgb(23 60 80)"
      />
      <text x="684" y="344" fill="var(--support)">暂时遮住秤示数</text>
      <text x="684" y="380" class="minor">先看速度图线，判断加速度方向</text>
    </g>
    <line
      :x1="x(s.tick)"
      :x2="x(s.tick)"
      y1="107"
      y2="232"
      stroke="white"
      stroke-width="2"
    />
    <circle
      :cx="x(s.tick)"
      :cy="v(p.velocity)"
      r="7"
      fill="var(--speed)"
      stroke="white"
      stroke-width="2.5"
    />
    <rect
      v-if="!readonly"
      x="522"
      y="101"
      width="406"
      height="346"
      rx="9"
      role="slider"
      tabindex="0"
      aria-label="图线取样时刻"
      aria-valuemin="0"
      :aria-valuemax="limitTick / 20"
      :aria-valuenow="p.time"
      :aria-valuetext="`${p.time.toFixed(2)} 秒`"
      fill="transparent"
      @pointerdown="scrub"
      @pointermove="scrub"
      @keydown="key"
    />
  </svg>
</template>
<style scoped>
.lift-rig {
  --teal: rgb(0 102 96);
  --speed: rgb(107 207 255);
  --accel: rgb(240 197 255);
  --support: rgb(89 233 188);
  --gravity: rgb(255 182 101);
  --inked: rgb(10 32 51);
  --grid: rgb(57 91 114);
  --faint: rgb(171 203 223);

  display: block;
  width: 100%;
  font: 600 22px sans-serif;
  font-variant-numeric: tabular-nums;
  user-select: none;
  text-anchor: middle;
  fill: rgb(237 248 255);
}

.start {
  text-anchor: start;
}

.end {
  text-anchor: end;
}

.minor {
  font-size: 18px;
  fill: var(--faint);
}

[role='slider'] {
  touch-action: none;
  cursor: ew-resize;
  outline: none;
}

[role='slider']:focus-visible {
  stroke: var(--support);
  stroke-width: 2;
}
</style>
