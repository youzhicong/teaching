<script setup lang="ts">
import type { Setup } from './model';

import { computed, onActivated, onDeactivated, ref, useId, watch } from 'vue';

import { useRafFn } from '@vueuse/core';

import { signed } from '../impact/model';
import { observe } from './model';
import { current } from './record';

const props = defineProps<{
  masked: boolean;
  paused: boolean;
  readonly?: boolean;
  setup: Setup;
}>();
const emit = defineEmits<{ shutter: [] }>();
const id = useId();
const paint = (name: string) => `url(#${id}-${name})`;
const result = computed(() => observe(props.setup));
const caption = computed(() => (props.setup.shutter ? '移开挡板' : '插入挡板'));
const clock = ref(0);
const active = ref(true);
const { resume, pause } = useRafFn(
  ({ delta }) => {
    clock.value += Math.min(65, delta) / 1000;
  },
  { immediate: false, fpsLimit: 30 },
);
onActivated(() => {
  active.value = true;
});
onDeactivated(() => {
  active.value = false;
});
watch(
  () => active.value && !props.paused,
  (run) => {
    if (run) {
      resume();
    } else {
      pause();
    }
  },
  { immediate: true, flush: 'sync' },
);

// 单色光以近似色相区分，紫外光用假色表示。
const light = computed(() => {
  const f = props.setup.frequency;
  const uv = f >= 790;
  const hue = Math.max(0, Math.min(276, (f - 455) * 0.88));
  return {
    color: `hsl(${hue} 100% 66%)`,
    name: uv ? '紫外光 · 示意色' : '单色光',
    length: props.setup.shutter ? 55 : 371,
    power: Math.sqrt(props.setup.intensity / 10),
  };
});
// 不把挡板前的入射光也遮掉。单位时间通过的光子数随光强增大、频率升高而减少。
const photons = computed(() => {
  const count = Math.ceil(3 + 1.7 * result.value.flux);
  return Array.from({ length: count }, (_, i) => ({
    x: 110 + 371 * ((clock.value * 0.72 + (i + 0.5) / count) % 1),
    y: 115 + ((i % 3) - 1) * 6,
  })).filter(({ x }) => x < light.value.length + 110);
});

// 匀强电场中，电子向左的位移占极板间距的比例为 2√E·t + U·t²
// （约去共同时间因子）。反压时不足以到达 A 的电子转向并返回 K。
const tracks = computed(() => {
  const { kinetic, fraction, phase, flux } = result.value;
  if (
    props.masked ||
    !['flow', 'stopped'].includes(phase) ||
    (kinetic === 0 && props.setup.voltage <= 0)
  ) {
    return [];
  }
  const u = props.setup.voltage;
  const turnLimit = Math.min(kinetic, Math.max(0, -u));
  const mixed = fraction > 0 && fraction < 1;
  return [-1, 1].map((side) => {
    const back = fraction === 0 || (mixed && side > 0);
    const energy = back ? turnLimit * 0.82 : (kinetic + turnLimit) / 2;
    const speed = Math.sqrt(energy);
    const duration = back
      ? (2 * speed) / -u
      : 1 / (speed + Math.sqrt(energy + u));
    const weight = back ? 1 - fraction : fraction;
    const count = Math.ceil(flux * weight * (mixed ? 1 : 0.5));
    const cx = 481 - 201 * speed * duration;
    const end = back ? 481 : 280;
    const y = 115 + side * 13;
    // 反向电压很大时，短轨迹只显示少量代表性电子，避免彼此遮挡。
    const capacity = back ? Math.max(1, Math.floor((481 - cx) / 24)) : 10;
    const path = `M481 ${y}Q${cx} ${y + side * 13} ${end} ${y + side * 26}`;
    return {
      back,
      side,
      count: Math.min(count, capacity),
      path,
      cx,
      end,
      y,
      period: Math.max(0.65, Math.min(2, duration * 1.55)),
    };
  });
});
const particles = computed(() =>
  tracks.value.flatMap((track, j) => {
    const { count, period, back, side, cx, end, y } = track;
    return Array.from({ length: count }, (_, i) => {
      const t = (clock.value / period + (i + 0.32 + j * 0.23) / count) % 1;
      const x = 481 * (1 - t) ** 2 + 2 * t * (1 - t) * cx + end * t ** 2;
      return { x, y: y + side * 26 * t, back };
    });
  }),
);
const potential = computed(() => {
  const u = props.setup.voltage;
  if (!u) {
    return { a: '', k: '', left: 'var(--silver)', right: 'var(--silver)' };
  }
  const plus = 'var(--hot)';
  const minus = 'var(--cold)';
  return u > 0
    ? { a: '+', k: '−', left: plus, right: minus }
    : { a: '−', k: '+', left: minus, right: plus };
});
const marks = Array.from({ length: 21 }, (_, i) => {
  const angle = 5 * i - 50;
  const radians = (angle * Math.PI) / 180;
  return { angle, x: 95 * Math.sin(radians), y: -95 * Math.cos(radians) + 5 };
});
function toggle() {
  if (!props.readonly) {
    emit('shutter');
  }
}
</script>
<template>
  <svg
    class="photo-tube"
    viewBox="0 0 800 275"
    role="group"
    aria-label="单色光穿过网状阳极 A 照向阴极 K。外电路串联电源和电流计。"
    :style="{ '--ray': light.color }"
  >
    <defs>
      <linearGradient :id="`${id}-bench`" x2="0" y2="1">
        <stop stop-color="var(--frame)" />
        <stop offset=".73" stop-color="var(--dark)" />
        <stop offset=".74" stop-color="var(--rim)" />
        <stop offset="1" stop-color="var(--dark)" />
      </linearGradient>
      <linearGradient :id="`${id}-metal`" x2="0" y2="1">
        <stop stop-color="var(--silver)" />
        <stop offset=".2" stop-color="var(--glint)" />
        <stop offset=".4" stop-color="var(--silver)" />
        <stop offset=".76" stop-color="var(--rim)" />
        <stop offset="1" stop-color="var(--silver)" />
      </linearGradient>
      <linearGradient :id="`${id}-bulb`" x2="0" y2="1">
        <stop stop-color="var(--rim)" />
        <stop offset=".19" stop-color="var(--frame)" />
        <stop offset=".5" stop-color="var(--dark)" />
        <stop offset=".85" stop-color="var(--frame)" />
        <stop offset="1" stop-color="var(--rim)" />
      </linearGradient>
      <linearGradient :id="`${id}-beam`" x2="0" y2="1">
        <stop stop-color="var(--ray)" stop-opacity="0" />
        <stop offset=".35" stop-color="var(--ray)" stop-opacity=".78" />
        <stop offset=".5" stop-color="var(--glint)" />
        <stop offset=".65" stop-color="var(--ray)" stop-opacity=".78" />
        <stop offset="1" stop-color="var(--ray)" stop-opacity="0" />
      </linearGradient>
      <radialGradient :id="`${id}-spot`">
        <stop stop-color="var(--glint)" />
        <stop offset=".28" stop-color="var(--ray)" />
        <stop offset="1" stop-color="var(--ray)" stop-opacity="0" />
      </radialGradient>
    </defs>
    <rect width="800" height="275" rx="14" :fill="paint('bench')" />
    <g fill="none" stroke="var(--silver)" opacity=".11">
      <path v-for="n in 7" :key="n" :d="`M0 ${26 * n}H800`" />
      <path v-for="n in 30" :key="n" :d="`M${26 * n} 0V202`" />
    </g>
    <!-- 真空管和电极 -->
    <rect
      x="215"
      y="43"
      width="328"
      height="145"
      rx="62"
      :fill="paint('bulb')"
      stroke="var(--silver)"
      stroke-width="2"
    />
    <path
      d="M237 75Q251 51 282 51H472M522 157Q509 181 476 181H298"
      fill="none"
      stroke="var(--glint)"
      stroke-width="4"
      opacity=".5"
      stroke-linecap="round"
    />
    <text x="272" y="28">网状阳极 A</text>
    <text x="487" y="28">阴极 K</text>
    <text x="341" y="29" :fill="potential.left" font-size="24">
      {{ potential.a }}
    </text>
    <text x="538" y="29" :fill="potential.right" font-size="24">
      {{ potential.k }}
    </text>
    <rect
      x="267"
      y="60"
      width="12"
      height="108"
      rx="3"
      fill="none"
      stroke="var(--silver)"
      stroke-width="3"
    />
    <path
      v-for="n in 17"
      :key="n"
      :d="`M268 ${60 + n * 6}h10`"
      stroke="var(--silver)"
      stroke-width="2"
    />
    <path
      d="M273 168V196M494 115H550"
      stroke="var(--silver)"
      stroke-width="7"
    />
    <rect
      x="482"
      y="60"
      width="13"
      height="110"
      rx="4"
      :fill="paint('metal')"
    />
    <path d="M482 61V169" stroke="var(--gold)" stroke-width="4" />
    <!-- 单色光源 -->
    <text x="103" y="28">
      {{ setup.frequency }} THz · 光强 {{ setup.intensity }}
    </text>
    <text x="103" y="54" font-size="16" fill="var(--silver)">
      {{ light.name }}
    </text>
    <path
      d="M61 135V186M31 188H91"
      stroke="var(--silver)"
      stroke-width="10"
      stroke-linecap="round"
    />
    <rect x="39" y="93" width="71" height="44" :fill="paint('metal')" />
    <rect x="18" y="80" width="65" height="70" rx="10" :fill="paint('metal')" />
    <path
      v-for="n in 5"
      :key="n"
      :d="`M${17 + n * 11} 83v64`"
      stroke="var(--frame)"
      stroke-width="4"
    />
    <ellipse
      cx="108"
      cy="115"
      rx="7"
      ry="22"
      fill="var(--ray)"
      stroke="var(--glint)"
      stroke-width="3"
    />
    <g :opacity="light.power">
      <rect
        x="110"
        y="83"
        :width="light.length"
        height="64"
        :fill="paint('beam')"
      />
      <ellipse
        :cx="110 + light.length"
        cy="115"
        rx="19"
        ry="36"
        :fill="paint('spot')"
      />
    </g>
    <circle
      v-for="(p, i) in photons"
      :key="i"
      :cx="p.x"
      :cy="p.y"
      r="3.5"
      fill="var(--glint)"
      stroke="var(--ray)"
      stroke-width="1.5"
    />
    <!-- 挡板和操作手柄 -->
    <g
      class="shutter"
      :role="readonly ? undefined : 'button'"
      :tabindex="readonly ? undefined : 0"
      :aria-label="readonly ? undefined : caption"
      @click="toggle"
      @keydown.enter.prevent.stop="toggle"
      @keydown.space.prevent.stop="toggle"
    >
      <rect x="108" y="76" width="87" height="148" fill="transparent" />
      <path
        d="M170 120V229"
        stroke="var(--silver)"
        stroke-width="6"
        v-if="setup.shutter"
      />
      <g :transform="`translate(170 ${setup.shutter ? 78 : 146})`">
        <rect
          x="-8"
          width="16"
          height="74"
          rx="4"
          fill="var(--dark)"
          stroke="var(--silver)"
          stroke-width="2"
        />
        <path
          v-for="n in 4"
          :key="n"
          :d="`M-6 ${n * 13}l12 -7`"
          stroke="var(--gold)"
          stroke-width="5"
        />
      </g>
      <rect
        class="handle"
        x="24"
        y="215"
        width="178"
        height="43"
        rx="9"
        fill="var(--frame)"
        stroke="var(--silver)"
        stroke-width="2"
      />
      <text v-if="readonly" x="113" y="243">
        {{ setup.shutter ? '已挡光' : '通光中' }}
      </text>
      <g v-else>
        <path
          :transform="`translate(49 236) scale(1 ${setup.shutter ? 1 : -1})`"
          d="M0 -10V10M-7 3L0 10L7 3"
          stroke="var(--gold)"
          stroke-width="3"
          fill="none"
        />
        <text x="127" y="243">{{ caption }}</text>
      </g>
    </g>
    <!-- 不同方向的轨迹用同一电子符号，虚线箭头提示运动方向。 -->
    <g v-for="(track, i) in tracks" :key="i" fill="var(--electron)">
      <path
        :d="track.path"
        fill="none"
        stroke="var(--electron)"
        stroke-opacity=".72"
        stroke-dasharray="4 4"
        stroke-width="1.5"
      />
      <path
        :transform="`translate(${track.end} ${track.y + 26 * track.side}) scale(${track.back ? 1 : -1} 1)`"
        d="M0 0L-11 -5V5Z"
      />
    </g>
    <g
      v-for="(p, i) in particles"
      :key="i"
      :data-electron="p.back ? 'return' : 'collect'"
      :transform="`translate(${p.x} ${p.y})`"
    >
      <circle r="6" fill="var(--electron)" stroke="var(--dark)" />
      <path d="M-3 0h6" stroke="var(--dark)" stroke-width="1.8" />
    </g>
    <text x="381" y="176" font-size="16">
      W = {{ setup.work.toFixed(1) }} eV
    </text>
    <!-- 可调电源和电流计串联 -->
    <rect
      x="292"
      y="211"
      width="212"
      height="52"
      rx="10"
      fill="var(--frame)"
      stroke="var(--silver)"
    />
    <rect
      x="580"
      y="15"
      width="202"
      height="224"
      rx="17"
      fill="var(--rim)"
      stroke="var(--silver)"
      stroke-width="2"
    />
    <g fill="none" stroke-width="5">
      <path d="M273 195V225Q273 237 285 237H312" :stroke="potential.left" />
      <path
        d="M550 115H551Q563 115 563 127V208Q563 220 575 220H603M760 220V247Q760 259 748 259H530Q520 259 520 249V247Q520 237 510 237H484"
        :stroke="potential.right"
      />
    </g>
    <circle cx="312" cy="237" r="12" :fill="potential.left" />
    <circle cx="484" cy="237" r="12" :fill="potential.right" />
    <g fill="var(--dark)" font-size="21">
      <text x="312" y="244">{{ potential.a }}</text>
      <text x="484" y="244">{{ potential.k }}</text>
    </g>
    <text x="398" y="244">U {{ signed(setup.voltage) }} V</text>
    <g transform="translate(681 143)">
      <rect
        x="-92"
        y="-119"
        width="184"
        height="128"
        rx="11"
        fill="var(--dial)"
      />
      <g fill="var(--dark)" font-size="15">
        <path
          d="M-60 -50A78 78 0 0 1 60 -50"
          fill="none"
          stroke="var(--dark)"
          stroke-width="2"
        />
        <g v-for="(mark, i) in marks" :key="i">
          <path
            :transform="`rotate(${mark.angle})`"
            :d="i % 2 ? 'M0 -78v6' : 'M0 -78v11'"
            stroke="var(--dark)"
            stroke-width="2"
          />
          <text v-if="i % 4 === 0" :x="mark.x" :y="mark.y">{{ i / 2 }}</text>
        </g>
      </g>
      <g v-if="!masked">
        <path
          class="needle"
          :transform="`rotate(${10 * result.current - 50})`"
          d="M-2 0L-1 -77Q0 -84 1 -77L2 0Z"
          fill="var(--needle)"
        />
        <circle
          r="7"
          fill="var(--dark)"
          stroke="var(--silver)"
          stroke-width="2"
        />
      </g>
      <rect x="-92" y="17" width="184" height="42" rx="8" fill="var(--dark)" />
      <text x="-50" y="44" font-size="16">相对电流</text>
      <text v-if="masked" x="38" y="45" font-size="20">待揭晓</text>
      <text
        v-else
        class="reading"
        x="38"
        y="46"
        fill="var(--electron)"
        font-size="23"
      >
        {{ current(setup) }}
      </text>
      <circle
        v-for="x in [-78, 79]"
        :key="x"
        :cx="x"
        cy="77"
        r="9"
        fill="var(--dark)"
        :stroke="potential.right"
        stroke-width="4"
      />
      <text y="83" font-size="16">灵敏电流计</text>
    </g>
  </svg>
</template>
<style scoped>
.photo-tube {
  --dark: rgb(8 23 33);
  --frame: rgb(27 54 67);
  --rim: rgb(51 86 102);
  --silver: rgb(170 199 208);
  --glint: rgb(239 251 255);
  --gold: rgb(255 199 92);
  --electron: rgb(99 254 218);
  --hot: rgb(255 121 105);
  --cold: rgb(108 186 255);
  --needle: rgb(189 57 40);
  --dial: rgb(255 250 230);

  display: block;
  width: 100%;
  height: auto;
  font-size: 18px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  user-select: none;
  text-anchor: middle;
  fill: var(--glint);
}

.shutter[role='button'] {
  cursor: pointer;
  outline: none;
}

.shutter[role='button']:hover .handle,
.shutter:focus-visible .handle {
  stroke: var(--gold);
  stroke-width: 3;
}
</style>
