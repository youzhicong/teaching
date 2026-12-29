<script setup lang="ts">
import type { Mixture, Tool } from './mixture';

import { computed, onBeforeUnmount, ref, watch } from 'vue';

import { dropSize, ml } from '../burette/model';
import { downloadLesson } from '../workshop/lesson-log';
import Beaker from './beaker.vue';
import ItemIcon from './item-icon.vue';
import {
  advanceDissolution,
  blockVolume,
  canDissolve,
  dissolvedFraction,
  findings,
  mixtureLink,
  observe,
  parseMixture,
  presets,
  setup,
  tools,
} from './mixture';

const props = defineProps<{ route: string }>();
const mix = ref(parseMixture(props.route));
const has = (name: Tool) => mix.value.tools.includes(name);
const drop = ref<{ id: number; sample: 'acid' | 'base' }>();
function dispense(sample: 'acid' | 'base') {
  if (!has('酸碱样品') || !has('胶头滴管') || mix.value[sample] >= 800) {
    return;
  }
  mix.value[sample]++;
  drop.value = { id: (drop.value?.id ?? 0) + 1, sample };
}
const result = computed(() => observe(mix.value));
const kinetic = computed(() => canDissolve(mix.value));
const running = ref(false);
let timer: ReturnType<typeof setInterval> | undefined;
function pause() {
  clearInterval(timer);
  running.value = false;
}
onBeforeUnmount(pause);
function restore(m: Mixture) {
  pause();
  drop.value = undefined;
  mix.value = m;
}
function startOver() {
  pause();
  mix.value.clock = { elapsed: 0, stirred: 0 };
}
function finish() {
  pause();
  delete mix.value.clock;
}
function advance(ticks: number) {
  advanceDissolution(mix.value, ticks);
  if (result.value.fraction === 1) {
    pause();
  }
}
function play() {
  if (running.value) {
    pause();
    return;
  }
  if (result.value.fraction === 1) {
    startOver();
  }
  running.value = true;
  timer = setInterval(() => advance(1), 100);
}
// 加料相当于换用一杯新样品；换测量器材或取放玻璃棒保持当前进度。
watch(
  () => [mix.value, mix.value.water, mix.value.salt, kinetic.value],
  (now, before) => {
    if (
      now[0] !== before[0] ||
      !mix.value.clock ||
      now.every((v, i) => v === before[i])
    ) {
      return;
    }
    if (kinetic.value) {
      startOver();
    } else {
      finish();
    }
  },
);
const rates = computed(() => {
  const elapsed = mix.value.clock?.elapsed ?? 0;
  return [
    { name: '全程静置', ratio: dissolvedFraction({ elapsed, stirred: 0 }) },
    {
      name: '全程搅拌',
      ratio: dissolvedFraction({ elapsed, stirred: elapsed }),
    },
  ];
});
const readings = computed(() => findings(mix.value, result.value));
const link = computed(() => mixtureLink(mix.value));
const shareUrl = ref('');
const copied = ref(false);
const samples = { acid: '酸液', base: '碱液' } as const;
const display = (n: number) => ml(n * dropSize);
const records = ref<{ conditions: string; result: string; url: string }[]>([]);
const last = computed(() => {
  const previous = records.value[0];
  if (!previous || previous.url === link.value || !result.value.wet) {
    return;
  }
  return observe(parseMixture(previous.url.slice(1)));
});
const memo = computed(() => {
  const m = mix.value;
  const r = result.value;
  const items: string[] = [];
  if (m.rod) {
    items.push('玻璃棒');
  }
  if (m.clock) {
    items.push(
      '演示 ' + m.clock.elapsed / 10 + ' s',
      '其中搅拌 ' + m.clock.stirred / 10 + ' s',
    );
  }
  if (has('水')) {
    items.push('水 ' + r.water + ' g');
  }
  if (has('食盐')) {
    items.push('食盐 ' + r.salt + ' g');
  }
  if (has('酸碱样品')) {
    items.push('酸 ' + display(r.acid), '碱 ' + display(r.base));
  }
  if (r.block) {
    items.push('方柱 ' + m.mass + ' g');
  }
  if (r.spring) {
    items.push('目标浸入 ' + m.depth + '%');
  }
  return items.join(' · ');
});
const tips = computed(() => {
  const r = result.value;
  const lines: string[] = [];
  if (!r.wet) {
    lines.push('选水或酸碱样品，并调高用量。杯中有液体后才能测量。');
  }
  if (has('弹簧测力计') && !r.block) {
    lines.push('加上被测物，调节浸入比例，比较测力计和天平的变化。');
  }
  if (has('胶头滴管') && !has('酸碱样品')) {
    lines.push('选酸碱样品，即可用滴管逐滴改变酸液或碱液用量。');
  }
  if (r.wet && has('酸碱样品')) {
    if (!r.tint && !r.paper && !has('pH计')) {
      lines.push('加指示剂、试纸或 pH 计观察酸碱性。');
    } else if (r.acid === r.base && r.acid > 0) {
      lines.push('酸碱恰好等量。再增加一滴碱液，观察颜色和读数。');
    } else {
      lines.push(
        '两种样品浓度相同。把酸液和碱液调到等体积，再试着只改变一滴。',
      );
    }
  }
  if (mix.value.clock && r.fraction < 1) {
    lines.push(
      '盐粒逐渐变小。比较同一时刻的已溶质量，搅拌会改变最后的溶解上限吗？',
    );
  } else if (r.wet && has('食盐') && r.residue > 0) {
    lines.push('杯底还有未溶的盐。逐步加水，观察余盐和密度何时开始变化。');
  }
  if (r.spring) {
    lines.push('向下放绳，拉力随浮力增大而减小。漂浮后绳松弛，拉力为零。');
  } else if (r.block && r.wet) {
    lines.push(
      r.volume < 80
        ? '液层可能太浅。加水后再比较物块和液体的密度。'
        : '保持物块质量不变，改变食盐用量。物块要浮起，液体密度应更大还是更小？',
    );
  }
  if (!lines.length) {
    lines.push(
      '加入食盐或被测物，再选仪表。可以随时更换器材，比较同一个烧杯里的变化。',
    );
  }
  return lines;
});
watch(link, () => {
  shareUrl.value = '';
  copied.value = false;
});
function toggle(t: Tool) {
  drop.value = undefined;
  mix.value.tools = has(t)
    ? mix.value.tools.filter((v) => v !== t)
    : [...mix.value.tools, t];
}
function record() {
  pause();
  const conditions =
    ['烧杯', ...mix.value.tools].join('、') + ' ｜ ' + memo.value;
  records.value.unshift({
    url: link.value,
    conditions,
    result: readings.value.join(' · '),
  });
}
function download() {
  const text = records.value
    .toReversed()
    .map((row, i) =>
      [
        '第 ' + (i + 1) + ' 组',
        row.conditions,
        row.result,
        location.href.split('#')[0] + row.url,
      ].join('\n'),
    )
    .join('\n\n');
  downloadLesson(
    '烧杯自由实验记录.txt',
    '赣学实验室 · 模拟实验记录\n\n' + text,
    'text/plain',
  );
}
async function share() {
  pause();
  const url = location.href.split('#')[0] + link.value;
  shareUrl.value = url;
  try {
    await navigator.clipboard.writeText(url);
    copied.value = shareUrl.value === url;
  } catch {
    copied.value = false;
  }
}
</script>
<template>
  <div class="mix">
    <div class="bar title">
      <h1>烧杯自由实验台</h1>
      <div class="bar presets">
        <button
          v-for="(name, id) in presets"
          :key="id"
          @click="restore(setup(id))"
        >
          {{ name }}
        </button>
      </div>
      <button class="share" @click="share">复制实验链接</button>
    </div>
    <label v-if="shareUrl" class="copy"
      >{{
        copied ? '已复制，打开链接可还原器材和用量' : '请选择并复制实验地址'
      }}
      <input
        readonly
        :value="shareUrl"
        @focus="($event.target as HTMLInputElement).select()"
      />
    </label>
    <div class="workspace">
      <section class="rack">
        <div class="bar">
          <h2>选器材</h2>
          <span>烧杯 + {{ mix.tools.length + Number(!!mix.rod) }} 种</span>
        </div>
        <div class="tools">
          <button
            v-for="t in tools"
            :key="t"
            :aria-pressed="has(t)"
            @click="toggle(t)"
          >
            <ItemIcon :name="t" />{{ t
            }}<span aria-hidden="true">{{ has(t) ? '✓' : '＋' }}</span>
          </button>
          <button :aria-pressed="!!mix.rod" @click="mix.rod = !mix.rod">
            <ItemIcon name="玻璃棒" />玻璃棒
            <span aria-hidden="true">{{ mix.rod ? '✓' : '＋' }}</span>
          </button>
        </div>
        <p>点选加入，再点移除。每次调整都会按当前组合重新计算。</p>
        <p v-if="mix.rod && !kinetic">
          选择水和食盐并移除酸碱样品，即可观察玻璃棒搅拌时的溶解过程。
        </p>
      </section>
      <section class="center">
        <Beaker
          :mix="mix"
          :result="result"
          :reference="last?.level"
          :drop="drop"
          @dispense="dispense"
          @depth="mix.depth = $event"
        />
        <div class="panel">
          <p v-if="result.spring" class="operation">
            上下拖动方柱调节浸入深度。目标 {{ mix.depth }}%，实际
            {{ Math.round((result.displaced * 100) / blockVolume) }}%。
          </p>
          <p v-if="has('胶头滴管') && has('酸碱样品')" class="operation">
            点击杯口的酸液或碱液滴管，每次加入 0.05 mL。
          </p>
          <div v-if="kinetic" class="dissolve">
            <div class="bar">
              <button class="play" :aria-pressed="running" @click="play">
                {{ running ? '暂停' : '观察溶解' }}
              </button>
              <button :aria-pressed="!!mix.rod" @click="mix.rod = !mix.rod">
                {{ mix.rod ? '取出玻璃棒' : '用玻璃棒搅拌' }}
              </button>
              <template v-if="mix.clock">
                <button
                  :disabled="running || result.fraction === 1"
                  @click="advance(10)"
                >
                  推进 1 秒
                </button>
                <button @click="startOver">重新投盐</button>
                <button @click="finish">直接看平衡</button>
              </template>
            </div>
            <template v-if="mix.clock">
              <p class="clock">
                <b
                  >{{ result.fraction === 1 ? '已平衡' : '溶解演示' }} ·
                  {{ (mix.clock.elapsed / 10).toFixed(1) }} s</b
                >
                已溶 {{ result.dissolved.toFixed(2) }} g，平衡时
                {{ result.limit.toFixed(2) }} g
              </p>
              <div v-for="rate in rates" :key="rate.name" class="rate">
                {{ rate.name }}
                <progress
                  :aria-label="`${rate.name}的溶解进度`"
                  :value="rate.ratio"
                  max="1"
                />
                {{ (result.limit * rate.ratio).toFixed(2) }} g
              </div>
              <p>
                同一时刻的两种对照。演示中搅拌使溶解进程加快到静置的 3
                倍，时间仅作比较。调整水或盐会重新投料。
              </p>
            </template>
          </div>
          <div class="bar">
            <h2>观察与读数</h2>
            <button
              class="main"
              :disabled="
                !result.wet || records[0]?.url === link || records.length >= 30
              "
              @click="record"
            >
              记录这一组
            </button>
          </div>
          <div class="observations" :aria-live="running ? 'off' : 'polite'">
            <b v-for="v in readings" :key="v">{{ v }}</b>
          </div>
          <p class="comparison" v-if="last">
            <b>上次记录 · 第 {{ records.length }} 组</b>
            {{ records[0]?.result }}
          </p>
          <p v-for="line in tips" :key="line">{{ line }}</p>
        </div>
      </section>
      <section class="adjust">
        <h2>调节条件</h2>
        <p
          v-if="!has('水') && !has('食盐') && !has('酸碱样品') && !result.block"
        >
          从器材架选择要加入的材料，或直接试试上方的实验组合。
        </p>
        <label v-if="has('水')"
          >水 <b>{{ mix.water }} g</b>
          <input
            type="range"
            v-model.number="mix.water"
            min="0"
            max="200"
            aria-label="水的质量"
          />
        </label>
        <label v-if="has('食盐')"
          >食盐 <b>{{ mix.salt }} g</b>
          <input
            type="range"
            v-model.number="mix.salt"
            min="0"
            max="80"
            step="0.5"
            aria-label="食盐质量"
          />
        </label>
        <div class="bar steps" v-if="has('食盐')">
          <button :disabled="mix.salt === 0" @click="mix.salt = 0">
            去掉食盐
          </button>
          <button :disabled="mix.salt > 75" @click="mix.salt += 5">
            加盐 5 g
          </button>
        </div>
        <template v-if="has('酸碱样品')">
          <div v-for="(title, key) in samples" :key="key">
            <label
              >{{ title }} <b>{{ display(mix[key]) }}</b>
              <input
                type="range"
                min="0"
                max="800"
                :aria-label="`${title}体积`"
                :aria-valuetext="display(mix[key])"
                v-model.number="mix[key]"
              />
            </label>
            <div class="bar steps">
              <button
                :disabled="mix[key] < 20"
                :aria-label="`${title}减少 1 毫升`"
                @click="mix[key] -= 20"
              >
                −1 mL
              </button>
              <button
                :disabled="mix[key] > 780"
                :aria-label="`${title}增加 1 毫升`"
                @click="mix[key] += 20"
              >
                +1 mL
              </button>
              <button
                v-if="has('胶头滴管')"
                :disabled="mix[key] >= 800"
                :aria-label="`${title}加一滴`"
                @click="dispense(key)"
              >
                +一滴
              </button>
            </div>
          </div>
          <p>一元强酸、强碱均为 0.1 mol/L，每滴 0.05 mL。</p>
          <button class="wide" @click="mix.base = mix.acid">
            调到酸碱等体积
          </button>
        </template>
        <div v-if="has('指示剂')" class="bar indicator">
          <span>指示剂</span>
          <button :aria-pressed="mix.dye === '石蕊'" @click="mix.dye = '石蕊'">
            石蕊
          </button>
          <button :aria-pressed="mix.dye === '酚酞'" @click="mix.dye = '酚酞'">
            酚酞
          </button>
        </div>
        <label v-if="result.block"
          >方柱质量 <b>{{ mix.mass }} g</b>
          <input
            type="range"
            v-model.number="mix.mass"
            min="24"
            max="68"
            aria-label="方柱质量"
          />
        </label>
        <label v-if="result.spring"
          >目标浸入比例 <b>{{ mix.depth }}%</b>
          <input
            type="range"
            v-model.number="mix.depth"
            min="0"
            max="100"
            aria-label="目标浸入比例"
          />
        </label>
        <button v-if="result.block" class="wide" @click="toggle('弹簧测力计')">
          {{ result.spring ? '松开挂钩，自由浮沉' : '挂上测力计' }}
        </button>
        <details>
          <summary>读数怎么计算</summary>
          <p>
            这是理想化课堂模型。只用已溶的部分计算液体平均密度，忽略搅拌产生的流动对浮力的影响、玻璃棒的排液量与受力。水及稀酸碱样品按
            1 g/mL 估算。按室温每 100 g 水最多溶解 36 g 食盐，盐水密度取<a
              href="https://www.fisme.science.uu.nl/toepassingen/28121/documents/ullmann_sodium_chloride.pdf#page=3"
              target="_blank"
              rel="noopener noreferrer"
              >20 ℃ 密度表</a
            >的近似值。未溶盐不计入溶液质量。
          </p>
          <p>
            酸碱按 25 ℃
            过量离子与水的电离计算，忽略热效应、反应产物对密度的影响和盐引起的活度变化。颜色供比对，试纸只估读整数。
          </p>
          <p>
            方柱体积 40 cm³，占杯截面三分之一。浮力 = 液体密度 × 排液体积 × g，g
            取 10
            N/kg。示意图纵向按体积标度，仪表及探头不计排水量。测力计悬在天平外，绳松或触底会限制实际浸入比例。
          </p>
        </details>
      </section>
    </div>
    <section class="records">
      <div class="bar">
        <h2>实验记录 · {{ records.length }} / 30</h2>
        <button v-if="records.length" @click="download">下载记录</button>
      </div>
      <p>
        {{
          records.length
            ? '点选记录恢复当时的组合。离开实验台前可下载留存。'
            : '先记录一组，再只改一个条件，比较两次结果。'
        }}
      </p>
      <button
        v-for="(row, i) in records"
        :key="records.length - i"
        class="record"
        @click="restore(parseMixture(row.url.slice(1)))"
      >
        <b>第 {{ records.length - i }} 组 · {{ row.conditions }}</b
        >{{ row.result }}
      </button>
    </section>
  </div>
</template>
<style scoped>
.bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.title {
  gap: 14px;
  margin: 18px 0;
}

h1 {
  margin-right: auto;
  font-size: clamp(22px, 2vw, 29px);
}

h2 {
  margin-right: auto;
  font-size: 19px;
}

section {
  overflow: hidden;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

.rack,
.adjust,
.panel,
.records {
  padding: 16px;
}

.workspace {
  display: grid;
  grid-template-columns: minmax(230px, 21%) minmax(0, 1fr) minmax(274px, 23%);
  gap: 14px;
  align-items: start;
}

button {
  padding: 8px 12px;
  font: inherit;
  font-size: 15px;
  color: var(--ink);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button:enabled:hover,
button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.5;
}

button.main,
button.share {
  color: var(--ivory);
  background: var(--accent);
  border-color: var(--accent);
}

p,
.rack .bar span {
  font-size: 14px;
  color: var(--muted);
}

p {
  margin: 10px 0 0;
}

.tools {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
  margin-top: 14px;
}

.tools button {
  position: relative;
  display: grid;
  gap: 5px;
  justify-items: center;
  padding: 9px 0;
  font-size: 14px;
}

.tools span {
  position: absolute;
  top: 1px;
  right: 5px;
  font-weight: 700;
}

.adjust label {
  display: block;
  margin-top: 14px;
}

.adjust label b {
  float: right;
  color: var(--accent);
}

input {
  display: block;
  width: 100%;
  min-height: 28px;
  accent-color: var(--accent);
  cursor: pointer;
}

.copy {
  display: block;
  margin-bottom: 14px;
}

.copy input {
  font: inherit;
  cursor: text;
}

.observations {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}

.operation {
  margin: 0 0 10px;
  color: var(--accent);
}

.dissolve {
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--line);
}

.rate {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) 5.5em;
  gap: 10px;
  align-items: center;
  margin-top: 6px;
  font-size: 14px;
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.rate progress {
  width: 100%;
  accent-color: var(--accent);
}

.clock b {
  margin-right: 8px;
  color: var(--accent);
}

.observations b {
  padding: 5px 9px;
  font-size: 15px;
  color: var(--accent);
  background: var(--mint);
  border-radius: var(--small);
}

.comparison {
  padding: 7px 10px;
  background: var(--wash);
  border-left: 3px solid var(--gold);
}

.comparison b {
  display: block;
  color: var(--ink);
}

.steps button,
.indicator button {
  flex: 1;
  padding: 7px 4px;
  font-size: 14px;
}

.indicator,
.wide,
details,
.records {
  margin-top: 16px;
}

.wide,
.record {
  width: 100%;
}

details {
  padding-top: 14px;
  border-top: 1px solid var(--line);
}

summary,
a {
  color: var(--accent);
  cursor: pointer;
}

.record {
  display: grid;
  gap: 4px;
  margin-top: 10px;
  text-align: left;
}

.record b {
  color: var(--accent);
}

@media (max-width: 1080px) {
  .workspace {
    grid-template-columns: minmax(0, 1fr) 285px;
  }

  .rack {
    grid-column: 1/-1;
  }

  .tools {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }

  .tools button {
    display: flex;
    justify-content: center;
  }

  .tools svg {
    width: 24px;
    height: 24px;
  }
}

@media (max-width: 760px) {
  .workspace {
    grid-template-columns: 1fr;
  }

  .tools {
    grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
  }

  .tools button,
  .presets button {
    padding: 7px 4px;
    font-size: 14px;
  }

  .tools span {
    display: none;
  }

  .rack,
  .adjust,
  .panel,
  .records {
    padding: 12px;
  }

  .title,
  .bar {
    gap: 6px;
  }

  .title h1 {
    order: 0;
  }

  .share {
    order: 1;
  }

  .presets {
    order: 2;
  }

  .observations b {
    font-size: 14px;
  }
}
</style>
