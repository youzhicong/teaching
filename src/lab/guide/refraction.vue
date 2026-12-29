<script setup lang="ts">
import type { LabNote } from './notebook';

import { computed, ref, watch } from 'vue';

import { degree } from '../ray/model';
import ItemIcon from './item-icon.vue';
import {
  discAngle,
  discParts,
  discSetup,
  parseRefraction,
  readRefraction,
  refractionLink,
  selectDiscPart,
} from './refraction';
import RefractionBoard from './refraction-board.vue';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const setup = ref(parseRefraction(props.route));
const reading = computed(() => readRefraction(setup.value));
const link = computed(() => refractionLink(setup.value));
const masked = ref(false);
const guess = ref('');
const shareBox = ref('');
const copied = ref(false);
const rows = ref<LabNote[]>([]);
const saved = computed(() => rows.value[0]?.url === link.value);
const media = [
  { n1: 1, n2: 1.33, name: '空气 → 水' },
  { n1: 1, n2: 1.5, name: '空气 → 玻璃' },
  { n1: 1.5, n2: 1, name: '玻璃 → 空气' },
];
const controls = [
  { name: '入射侧折射率', key: 'n1' },
  { name: '另一侧折射率', key: 'n2' },
] as const;
const criticalStops = computed(() => {
  const c = reading.value.critical;
  if (c === undefined) {
    return [];
  }
  return [
    { label: '临界前', angle: discAngle(c - 1) },
    { label: '恰好临界', angle: c },
    { label: '临界后', angle: discAngle(c + 1) },
  ];
});
const target = computed(() =>
  reading.value.mirror ? reading.value.reflected : reading.value.refracted,
);
const feedback = computed(() => {
  if (!guess.value.trim()) {
    return '';
  }
  if (guess.value === '无') {
    return target.value === undefined
      ? '判断正确，已发生全反射。'
      : '还有出射方向，留意界面附近的光线。';
  }
  if (target.value === undefined) {
    return '观察界面下方，是否还能找到折射光？';
  }
  const answer = Number(guess.value);
  if (!Number.isFinite(answer) || answer < 0 || answer > 90) {
    return '请输入 0 到 90 之间的角度。';
  }
  if (Math.abs(answer - target.value) <= 1) {
    return '估读正确，误差在 1° 以内。';
  }
  if (Math.abs(answer + target.value - 90) <= 1) {
    return '检查起点，从法线开始量角。';
  }
  return '沿出射光读外圈刻度，每小格 1°。';
});
const message = computed(() => {
  const r = reading.value;
  if (!r.ready) {
    return '还需' + r.missing.join('、') + '。';
  }
  if (masked.value) {
    return '沿光线方向读数。0° 对准法线，虚线光路表示临界时的极限方向。';
  }
  if (r.mirror) {
    return '固定光源，改变镜面转角。法线跟着镜面转，反射光方向转过镜面转角的两倍。';
  }
  if (r.kind === 'total') {
    return '超过临界角，折射光消失。减小入射角，找一找折射光刚出现的位置。';
  }
  if (r.kind === 'edge') {
    return '恰好临界，折射角为 90°。蓝色虚线标出极限方向，此时没有光能穿过界面。';
  }
  if (!r.hasReflection) {
    return '两侧折射率相同，光沿原方向传播，没有界面反射。';
  }
  if (!r.incident) {
    return '光线垂直入射，反射光原路返回，透射光方向不变。';
  }
  return setup.value.n1 < setup.value.n2
    ? '光射入折射率较大的介质，折射光更靠近法线。'
    : '光射入折射率较小的介质，折射光远离法线。';
});
watch(
  () => props.route,
  (route) => {
    setup.value = parseRefraction(route);
  },
);
watch(link, () => {
  guess.value = '';
  shareBox.value = '';
  copied.value = false;
});
function medium(n1: number, n2: number) {
  setup.value = { ...setup.value, n1, n2, angle: discAngle(setup.value.angle) };
}
function record() {
  if (!reading.value.ready || saved.value || masked.value) {
    return;
  }
  const { condition, result } = reading.value;
  const note = { condition, result, url: link.value };
  rows.value = [note, ...rows.value].slice(0, 20);
  emit('note', note);
}
async function share() {
  const url = new URL(link.value, location.href).href;
  shareBox.value = url;
  copied.value = false;
  try {
    await navigator.clipboard.writeText(url);
    copied.value = shareBox.value === url;
  } catch {
    // 允许从输入框手动复制。
  }
}
</script>
<template>
  <section class="disc">
    <header>
      <div>
        <h1>光学转盘</h1>
        <p>拖动光源，找到折射光刚好沿界面的那一刻。</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制链接' : '复制搭建链接' }}
      </button>
    </header>
    <input
      v-if="shareBox"
      aria-label="光学转盘链接"
      readonly
      :value="shareBox"
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="parts">
      <button
        v-for="part in discParts"
        :key="part"
        :aria-pressed="setup.parts.includes(part)"
        @click="setup = selectDiscPart(setup, part)"
      >
        <ItemIcon :name="part" />{{ part }}
      </button>
      <button
        v-if="!reading.ready"
        class="primary"
        @click="setup.parts = discSetup(reading.mirror).parts"
      >
        补齐装置
      </button>
    </div>
    <div class="bench">
      <article>
        <RefractionBoard :setup="setup" @angle="setup.angle = $event" />
        <div class="message" role="status">{{ message }}</div>
        <div class="actions">
          <label><input type="checkbox" v-model="masked" /> 先估读</label>
          <button
            class="primary record"
            :disabled="!reading.ready || saved || masked"
            @click="record"
          >
            {{ saved ? '已记录' : '记录本次' }}
          </button>
        </div>
        <template v-if="reading.ready">
          <div v-if="masked" class="guess">
            <label
              >估读{{ reading.mirror ? '反射角' : '折射角' }}
              <input
                type="number"
                min="0"
                max="90"
                step="0.1"
                aria-label="估读角度"
                :value="guess === '无' ? '' : guess"
                @input="guess = ($event.target as HTMLInputElement).value"
              />
              °</label
            >
            <button
              v-if="!reading.mirror"
              :aria-pressed="guess === '无'"
              @click="guess = '无'"
            >
              无折射光
            </button>
            <button @click="masked = false">揭晓读数</button>
            <p role="status">{{ feedback }}</p>
          </div>
          <div v-else class="results">
            <span
              >入射角<b>{{ degree(reading.incident) }}</b></span
            >
            <span
              >反射角<b>{{
                reading.hasReflection ? degree(reading.reflected) : '无反射光'
              }}</b></span
            >
            <span v-if="reading.mirror"
              >反射光转角<b>{{ degree(2 * setup.turn) }}</b></span
            >
            <span v-else
              >折射角<b>{{
                reading.refracted === undefined
                  ? '全反射'
                  : degree(reading.refracted)
              }}</b></span
            >
          </div>
        </template>
      </article>
      <aside>
        <h2>调节光源</h2>
        <label
          >光源位置<b>{{ degree(setup.angle) }}</b>
          <input
            type="range"
            aria-label="光源位置"
            min="0"
            max="85"
            step="0.1"
            v-model.number="setup.angle"
          />
        </label>
        <div class="options">
          <button
            v-for="angle in [0, 30, 45, 60]"
            :key="angle"
            :aria-pressed="setup.angle === angle"
            @click="setup.angle = angle"
          >
            {{ angle }}°
          </button>
        </div>
        <p>光源位置相对初始法线。也可拖动银色光源，或选中后用方向键微调。</p>
        <template v-if="reading.mirror">
          <h2>平面镜反射</h2>
          <label
            >向光源转动镜面<b>{{ setup.turn }}°</b>
            <input
              type="range"
              aria-label="镜面转角"
              min="0"
              max="15"
              v-model.number="setup.turn"
            />
          </label>
          <div class="options">
            <button
              v-for="turn in [0, 5, 10, 15]"
              :key="turn"
              :aria-pressed="setup.turn === turn"
              @click="setup.turn = turn"
            >
              {{ turn }}°
            </button>
          </div>
          <p>观察镜面转动后量角器的零刻度，比较反射角和新的入射角。</p>
        </template>
        <template v-else>
          <h2>选择介质</h2>
          <div class="options">
            <button
              v-for="m in media"
              :key="m.name"
              :aria-pressed="setup.n1 === m.n1 && setup.n2 === m.n2"
              @click="medium(m.n1, m.n2)"
            >
              {{ m.name }}
            </button>
            <button class="swap" @click="medium(setup.n2, setup.n1)">
              交换两侧
            </button>
          </div>
          <label v-for="c in controls" :key="c.key"
            >{{ c.name }}<b>{{ setup[c.key].toFixed(2) }}</b>
            <input
              type="range"
              :aria-label="c.name"
              :value="setup[c.key]"
              min="1"
              max="2"
              step="0.01"
              @input="
                setup = {
                  ...setup,
                  angle: discAngle(setup.angle),
                  [c.key]: ($event.target as HTMLInputElement).valueAsNumber,
                }
              "
            />
          </label>
          <template v-if="reading.critical !== undefined">
            <h2>
              寻找临界角
              <b v-if="reading.ready && !masked">{{
                degree(reading.critical)
              }}</b>
            </h2>
            <div class="options stops">
              <button
                v-for="stop in criticalStops"
                :key="stop.label"
                :aria-pressed="setup.angle === stop.angle"
                @click="setup.angle = stop.angle"
              >
                {{ stop.label }}
              </button>
            </div>
          </template>
          <p v-else>从折射率大的介质向折射率小的介质入射，才能找到临界角。</p>
        </template>
      </aside>
    </div>
    <details>
      <summary>如何读转盘上的光路？</summary>
      <p>
        反射角等于入射角。两种介质的折射率为 n₁ 和 n₂ 时，n₁ sin i = n₂ sin
        r。所有角都从当前法线量起。先固定光源，只改变一侧的折射率，再观察光的偏转。
      </p>
      <p>
        单界面几何光学模型，半圆光学块表示折射率较大的一侧，光线沿半径通过弧面。外圈光屏显示光斑，光线颜色区分方向，亮度不代表光强。平面镜与光学块共用中心位置，装上其中一件会替换另一件。
      </p>
    </details>
    <section class="history" v-if="rows.length">
      <h2>对照记录 · 最近 20 次</h2>
      <button
        v-for="(row, i) in rows"
        :key="i"
        @click="setup = parseRefraction(row.url.slice(1))"
      >
        {{ row.condition }} · {{ row.result }} · 复现
      </button>
    </section>
  </section>
</template>
<style scoped>
.disc {
  padding: 18px 0;
  font-variant-numeric: tabular-nums;
}

h1,
h2,
p {
  margin: 0;
}

h1 {
  font-size: clamp(24px, 3vw, 32px);
}

h2 {
  font-size: 18px;
}

p,
.results span {
  font-size: 15px;
  color: var(--muted);
}

header,
.parts,
.options,
.guess,
.actions,
button {
  display: flex;
  gap: 8px;
  align-items: center;
}

header,
.parts,
.options,
.guess,
.actions {
  flex-wrap: wrap;
}

header,
.actions {
  justify-content: space-between;
}

.parts {
  margin: 15px 0;
}

button,
input[type='number'],
input[readonly] {
  padding: 8px 12px;
  font: inherit;
  color: inherit;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button {
  cursor: pointer;
}

button:enabled:hover {
  border-color: var(--accent);
}

button[aria-pressed='true'] {
  background: var(--mint);
  border-color: var(--accent);
}

button.primary {
  font-weight: 700;
  color: var(--ivory);
  background: var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.5;
}

input {
  accent-color: var(--accent);
}

input[type='range'],
input[readonly] {
  width: 100%;
  margin: 8px 0 0;
}

input[type='number'] {
  width: 96px;
}

.bench {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(326px, 31%);
  gap: 16px;
  align-items: start;
}

aside,
article,
details,
.history {
  overflow: hidden;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

aside,
.history {
  display: grid;
  gap: 14px;
}

aside,
details,
.history,
.message,
.actions {
  padding: 14px;
}

aside b {
  float: right;
  color: var(--accent);
}

.options button {
  padding: 7px 10px;
  font-size: 15px;
}

.message {
  background: var(--mint);
}

.results,
.guess {
  padding: 0 14px 14px;
}

.results {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.results b {
  display: block;
  font-size: 18px;
  color: var(--ink);
}

details,
.history {
  margin-top: 14px;
}

summary {
  cursor: pointer;
}

details p {
  margin-top: 8px;
}

.history button {
  text-align: left;
}

@media (max-width: 930px) {
  .bench {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 580px) {
  .parts button {
    padding: 6px;
    font-size: 14px;
  }

  .parts :deep(.item-icon) {
    width: 24px;
    height: 24px;
  }

  .results b {
    font-size: 15px;
  }
}
</style>
