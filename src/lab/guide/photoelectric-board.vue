<script setup lang="ts">
import { computed, ref, useId } from 'vue';

import { topics } from '../course/catalog';
import { fixed } from '../flask/model';
import { photonReading } from './field-optics';
import { beamColour } from './fringe';

const props = defineProps<{ a: number; b: number; fraction: number }>();
const topic = topics.photoelectric;
if (!topic) {
  throw new Error('缺少光电效应课例');
}
const read = topic.read;
const id = useId();
const paint = (name: string) => 'url(#' + id + name + ')';
const bright = ref(false);
const observation = computed(() => photonReading(props.a, props.b));
const kinetic = computed(() => read(props.a, props.b));
const below = computed(() => observation.value.phase === 'below');
const nm = computed(() => 300_000 / props.a);
const colour = computed(() => beamColour(Math.max(400, nm.value)));
const factor = computed(() => (bright.value ? 2 : 1));
const source = 108;
const cathode = 523;
const anode = 258;
const arrival = 0.24;
const status = computed(() => {
  if (props.fraction < arrival) {
    return '光子向阴极传播';
  }
  return below.value ? '没有光电子逸出' : '光电子逸出';
});

// 每个亮点代表一束光子，光强加倍使入射间隔减半。吸收前后分别演示光子与最快的光电子。
const tracks = computed(() => {
  const gap = 0.25 / (observation.value.flux * factor.value);
  const start = Math.sqrt(kinetic.value);
  // 取正向电压 1 V。在匀强电场中，以板间距为单位的位移为 2√E·t + t²。
  const duration = 1 / (start + Math.sqrt(kinetic.value + 1));
  const count = 1 + Math.floor(props.fraction / gap);
  return Array.from({ length: count }, (_, i) => {
    const time = props.fraction - gap * i - arrival;
    const photon = time < 0;
    const t = time / 0.56;
    const x = photon
      ? cathode + ((cathode - source) * time) / arrival
      : cathode - (cathode - anode) * (2 * start * t + t * t);
    return {
      index: i,
      x,
      y: 135 + ((i % 5) - 2) * 16,
      photon,
      electron: !photon && !below.value && t < duration,
      flash: !photon && time < 0.042,
    };
  }).filter((p) => p.photon || p.electron || p.flash);
});
</script>

<template>
  <div class="photocell" :style="{ '--ray': colour }">
    <div class="meter">
      <span
        >截止频率<b>{{ fixed(observation.threshold, 3) }} THz</b></span
      >
      <span
        >最大初动能<b>{{ fixed(kinetic, 3) }} eV</b></span
      >
    </div>
    <div class="stage">
      <svg
        viewBox="0 0 660 305"
        role="img"
        :aria-label="`光子穿过网状阳极 A 射到光敏阴极 K。正向电压 1 伏。频率 ${a} THz，${status}。`"
      >
        <defs>
          <linearGradient :id="`${id}glass`" x2="0" y2="1">
            <stop stop-color="var(--steel)" stop-opacity=".65" />
            <stop offset=".12" stop-color="var(--ice)" stop-opacity=".21" />
            <stop offset=".32" stop-color="var(--steel)" stop-opacity=".05" />
            <stop offset=".72" stop-color="var(--well)" stop-opacity=".48" />
            <stop offset=".91" stop-color="var(--steel)" stop-opacity=".3" />
            <stop offset="1" stop-color="var(--ice)" stop-opacity=".55" />
          </linearGradient>
          <linearGradient :id="`${id}metal`" x2="0" y2="1">
            <stop stop-color="var(--ice)" />
            <stop offset=".4" stop-color="var(--steel)" />
            <stop offset=".86" stop-color="var(--well)" />
            <stop offset="1" stop-color="var(--steel)" />
          </linearGradient>
          <linearGradient :id="`${id}coating`">
            <stop stop-color="var(--gold)" />
            <stop offset=".5" stop-color="var(--copper)" />
            <stop offset="1" stop-color="var(--ice)" />
          </linearGradient>
          <radialGradient :id="`${id}spot`">
            <stop stop-color="var(--ice)" />
            <stop offset=".32" stop-color="var(--ray)" />
            <stop offset="1" stop-color="var(--ray)" stop-opacity="0" />
          </radialGradient>
        </defs>
        <g text-anchor="middle" fill="var(--ice)">
          <text x="69" y="45">单色光</text>
          <text x="251" y="32">A 阳极</text>
          <text x="525" y="32">K 阴极</text>
        </g>
        <path
          d="M258 192V264Q258 274 268 274H369M408 274H568Q580 274 580 262V135H535"
          fill="none"
          stroke="var(--steel)"
          stroke-width="6"
        />
        <g stroke="var(--ice)" stroke-width="4">
          <path d="M369 249V298M381 262V286M381 274H408" />
        </g>
        <g fill="var(--ice)">
          <text x="332" y="263">+</text>
          <text x="395" y="263">−</text>
          <text x="443" y="263">1 V</text>
        </g>
        <rect
          x="141"
          y="48"
          width="471"
          height="174"
          rx="84"
          :fill="paint('glass')"
          stroke="var(--steel)"
          stroke-width="2.5"
        />
        <path
          d="M164 100 Q184 59 228 59H522 Q565 59 586 94"
          fill="none"
          stroke="var(--ice)"
          opacity=".58"
          stroke-width="5"
          stroke-linecap="round"
        />
        <path
          d="M213 211H515"
          stroke="var(--ice)"
          opacity=".25"
          stroke-width="4"
        />
        <rect
          x="244"
          y="213"
          width="28"
          height="17"
          rx="4"
          :fill="paint('metal')"
        />
        <rect
          x="20"
          y="76"
          width="64"
          height="118"
          rx="14"
          :fill="paint('metal')"
        />
        <rect
          x="61"
          y="84"
          width="47"
          height="102"
          rx="7"
          :fill="paint('metal')"
          stroke="var(--steel)"
          stroke-width="2"
        />
        <path
          v-for="i in 3"
          :key="i"
          :d="`M${61 + 9 * i} 90v90`"
          stroke="var(--well)"
          stroke-width="4"
          opacity=".56"
        />
        <ellipse
          cx="107"
          cy="135"
          rx="9"
          ry="48"
          fill="var(--ray)"
          stroke="var(--steel)"
          stroke-width="3"
        />
        <rect
          :x="source"
          y="94"
          :width="(cathode - source) * Math.min(1, fraction / arrival)"
          height="82"
          fill="var(--ray)"
          :opacity="0.1 * factor"
        />
        <g stroke="var(--steel)" fill="none">
          <rect
            x="251"
            y="79"
            width="14"
            height="112"
            rx="5"
            stroke-width="4"
          />
          <path
            v-for="i in 10"
            :key="i"
            :d="`M252 ${i * 10 + 76} h12`"
            stroke-width="2"
          />
        </g>
        <rect
          :x="cathode"
          y="75"
          width="24"
          height="120"
          rx="5"
          :fill="paint('coating')"
        />
        <path d="M523 82V188" stroke="var(--gold)" stroke-width="4" />
        <g v-for="p in tracks" :key="p.index">
          <g v-if="p.photon" :transform="`translate(${p.x} ${p.y})`">
            <path d="M-22 0H0" stroke="var(--ray)" stroke-width="3" />
            <circle r="11" :fill="paint('spot')" />
          </g>
          <circle
            v-if="p.flash"
            :cx="cathode"
            :cy="p.y"
            r="16"
            :fill="paint('spot')"
          />
          <g v-if="p.electron" :transform="`translate(${p.x} ${p.y})`">
            <path
              d="M23 0H4"
              stroke="var(--aqua)"
              opacity=".6"
              stroke-width="2"
            />
            <circle
              r="6.5"
              fill="var(--aqua)"
              stroke="var(--well)"
              stroke-width="1.5"
            />
            <path d="M-3 0H3" stroke="var(--well)" stroke-width="2" />
          </g>
        </g>
        <text x="22" y="254" fill="var(--ice)">光子 →</text>
        <text x="22" y="287" fill="var(--aqua)">
          {{ below ? '未达截止频率' : '← 光电子' }}
        </text>
      </svg>
    </div>
    <div class="budget">
      <span
        >光子能量 hν<b>{{ fixed(observation.photon, 5) }} eV</b></span
      >
      <span
        >逸出功 W<b>{{ fixed(b, 3) }} eV</b></span
      >
      <div class="strip" aria-hidden="true">
        <i
          :style="{
            width: `${(Math.min(observation.photon, b) / 4.2) * 100}%`,
          }"
        ></i>
        <i :style="{ width: `${(kinetic / 4.2) * 100}%` }"></i>
        <em :style="{ left: `${(b / 4.2) * 100}%` }"></em>
      </div>
      <small>{{
        below
          ? '光子能量未到刻线，动能栏按约定记 0。'
          : '刻线表示逸出功，绿色部分是最大初动能。'
      }}</small>
    </div>
    <div class="actions">
      <span>{{ status }} · {{ a >= 790 ? '紫外光（示意色）' : '单色光' }}</span>
      <button type="button" :aria-pressed="bright" @click="bright = !bright">
        {{ bright ? '还原光强' : '光强加倍' }}
      </button>
    </div>
    <small
      >粒子束慢放示意。固定频率和材料，比较光强改变前后每秒入射的光子数与最大初动能。</small
    >
  </div>
</template>

<style scoped>
.photocell {
  --steel: rgb(136 173 191);
  --well: rgb(11 30 42);
  --deep: rgb(17 49 61);
  --aqua: rgb(80 241 210);
  --ice: rgb(234 250 251);
  --copper: rgb(181 91 28);

  display: grid;
  gap: 10px;
  min-width: 0;
  font-size: 14px;
  color: var(--muted);
}

.meter,
.actions,
.budget {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.meter {
  padding: 12px 16px;
  color: var(--ice);
  background: var(--well);
  border-radius: var(--corner) var(--corner) 0 0;
}

.meter span:last-child,
.budget span:nth-child(2) {
  text-align: right;
}

b {
  display: block;
  font-size: clamp(15px, 2.6vw, 20px);
  color: var(--ink);
}

.meter b {
  color: var(--gold);
}

.meter span:last-child b {
  color: var(--aqua);
}

.stage {
  margin-top: -10px;
  background: var(--deep);
  border-radius: 0 0 var(--corner) var(--corner);
}

svg {
  display: block;
  width: 100%;
  font-size: 23px;
  font-weight: 600;
}

.budget {
  padding: 12px 14px;
  background: var(--mint);
  border-radius: var(--small);
}

.strip {
  position: relative;
  display: flex;
  flex-basis: 100%;
  height: 14px;
  margin: 4px 0;
  background: var(--line);
  border-radius: var(--small);
}

.strip i:first-child {
  background: var(--gold);
  border-radius: var(--small) 0 0 var(--small);
}

.strip i:nth-child(2) {
  background: var(--accent);
}

.strip em {
  position: absolute;
  top: -5px;
  bottom: -5px;
  width: 3px;
  background: var(--ink);
}

small {
  font-size: 14px;
}

button {
  min-height: 42px;
  padding: 8px 12px;
  font: inherit;
  color: var(--accent);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--accent);
  border-radius: var(--small);
}

button[aria-pressed='true'] {
  color: var(--ivory);
  background: var(--accent);
}
</style>
