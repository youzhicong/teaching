<script setup lang="ts">
import type { LabNote } from './notebook';

import { computed, onBeforeUnmount, ref, watch } from 'vue';

import { options } from '../precipitation/model';
import {
  balanceAxes,
  balanceParts,
  checkEquilibrium,
  equilibriumLink,
  parseEquilibrium,
} from './equilibrium';
import { snap } from './experiment';
import {
  checkIonCup,
  ionAxes,
  ionCupLink,
  ionCupParts,
  parseIonCup,
} from './ion-cup';
import IonCupBoard from './ion-cup-board.vue';
import ItemIcon from './item-icon.vue';
import { benchTitles, noteKey } from './notebook';
import {
  checkRateCell,
  parseRateCell,
  rateAxis,
  rateCellLink,
  rateCellParts,
  timeAxis,
} from './rate-cell';
import ReactionBoard from './reaction-board.vue';
import { copyTask } from './task';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();

function load(route: string) {
  switch (noteKey('#' + route)) {
    case 'ion-cup': {
      const s = parseIonCup(route);
      return {
        key: 'ion-cup' as const,
        a: s.silver,
        b: s.chloride,
        parts: s.parts,
        kit: ionCupParts,
        axes: [ionAxes.silver, ionAxes.chloride] as const,
        label: '沉淀理论量',
        unit: 'mmol',
        start: '混合离子',
        end: '查看沉降结果',
        principle: '每对图标代表 0.5 mmol 沉淀。观察沉降后未配对的离子。',
      };
    }
    case 'rate-cell': {
      const s = parseRateCell(route);
      return {
        key: 'rate-cell' as const,
        a: s.seconds,
        b: s.k,
        parts: s.parts,
        kit: rateCellParts,
        axes: [timeAxis, rateAxis] as const,
        label: '剩余浓度',
        unit: 'mol/L',
        start: '启动采集',
        end: '到采样时刻',
        principle:
          '一级反应 A → B，初始浓度 1 mol/L。观察相同时间间隔内浓度如何变化。',
      };
    }
    default: {
      const s = parseEquilibrium(route);
      return {
        key: 'eq-cell' as const,
        a: s.k,
        b: s.initial,
        parts: s.parts,
        kit: balanceParts,
        axes: balanceAxes,
        label: '平衡产物浓度',
        unit: 'mol/L',
        start: '开始反应',
        end: '查看平衡态',
        principle:
          '恒容，初始只有 A。时间和速率用相对单位示意，平衡态取长期极限。',
      };
    }
  }
}
const setup = ref(load(props.route));
const isIon = computed(() => setup.value.key === 'ion-cup');
const isRate = computed(() => setup.value.key === 'rate-cell');
const missing = computed(() =>
  setup.value.kit.filter((name) => !setup.value.parts.includes(name)),
);
const fraction = ref(0);
const running = ref(false);
const mixed = ref(false);
const answer = ref('');
const choice = ref('');
const saved = ref(false);
const history = ref<LabNote[]>([]);
const shareBox = ref('');
const copied = ref(false);
const result = computed(() => {
  const { key, a, b, parts } = setup.value;
  if (key === 'ion-cup') {
    const s = { silver: a, chloride: b, parts };
    return {
      url: ionCupLink(s),
      ...checkIonCup(s, answer.value, choice.value),
    };
  }
  if (key === 'rate-cell') {
    const s = { seconds: a, k: b, parts };
    return { url: rateCellLink(s), ...checkRateCell(s, answer.value) };
  }
  const s = { k: a, initial: b, parts };
  return { url: equilibriumLink(s), ...checkEquilibrium(s, answer.value) };
});
const done = computed(
  () => fraction.value === 1 && !running.value && !missing.value.length,
);
const duration = computed(() => {
  if (isRate.value) {
    return setup.value.a * 1000;
  }
  return isIon.value ? 3600 : 6000;
});
const speed = ref(1);
let frame = 0;
function pause() {
  cancelAnimationFrame(frame);
  running.value = false;
}
function reset() {
  pause();
  fraction.value = 0;
  mixed.value = false;
  answer.value = '';
  choice.value = '';
  saved.value = false;
  shareBox.value = '';
  copied.value = false;
}
function restore(route: string) {
  reset();
  setup.value = load(route);
}
watch(() => props.route, restore);
onBeforeUnmount(pause);
function seek(t: number) {
  pause();
  if (missing.value.length || (isIon.value && !mixed.value)) {
    return;
  }
  fraction.value = Math.min(1, Math.max(0, t));
  if (!done.value && !saved.value) {
    answer.value = '';
    choice.value = '';
  }
}
function play() {
  if (running.value) {
    pause();
    return;
  }
  if (missing.value.length) {
    return;
  }
  if (done.value) {
    reset();
  }
  mixed.value = true;
  if (!duration.value) {
    seek(1);
    return;
  }
  running.value = true;
  let last = performance.now();
  function tick(now: number) {
    fraction.value = Math.min(
      1,
      fraction.value + (Math.max(0, now - last) * speed.value) / duration.value,
    );
    last = now;
    if (fraction.value >= 1) {
      pause();
      return;
    }
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
}
function toggle(name: string) {
  reset();
  const s = setup.value;
  s.parts = s.kit.filter((p) => s.parts.includes(p) !== (name === p));
}
function change(i: number, n: number) {
  reset();
  const s = setup.value;
  if (i === 0) {
    s.a = snap(s.axes[0], n);
  } else {
    s.b = snap(s.axes[1], n);
  }
}
function record() {
  const row = result.value.note;
  if (!row || !done.value || saved.value) {
    return;
  }
  saved.value = true;
  history.value = [
    row,
    ...history.value.filter((r) => r.url !== row.url),
  ].slice(0, 16);
  emit('note', row);
}
async function share() {
  const url = new URL(result.value.url, location.href);
  url.search = '';
  shareBox.value = url.href;
  copied.value = false;
  if ((await copyTask(url.href)) && shareBox.value === url.href) {
    copied.value = true;
  }
}
const playText = computed(() => {
  if (running.value) {
    return '暂停';
  }
  if (done.value) {
    return '重新观察';
  }
  return mixed.value ? '继续' : setup.value.start;
});
</script>
<template>
  <section class="reaction" :class="[setup.key]">
    <header>
      <div>
        <small>化学反应 · 课堂模拟</small>
        <h1>{{ benchTitles[setup.key] }}</h1>
      </div>
      <button @click="share">复制装置链接</button>
    </header>
    <label v-if="shareBox"
      >{{ copied ? '已复制' : '请手动复制'
      }}<input
        aria-label="装置分享链接"
        :value="shareBox"
        readonly
        @focus="($event.target as HTMLInputElement).select()"
    /></label>
    <div class="stage">
      <div class="panel">
        <p>{{ setup.principle }}</p>
        <div v-if="missing.length" class="missing">
          <h2>请先装上{{ missing.join('、') }}</h2>
          <button
            @click="
              reset();
              setup.parts = [...setup.kit];
            "
          >
            补齐器材
          </button>
        </div>
        <template v-else>
          <IonCupBoard
            v-if="isIon"
            :silver="setup.a"
            :chloride="setup.b"
            :fraction="fraction"
          />
          <ReactionBoard
            v-else
            :rate="isRate"
            :a="setup.a"
            :b="setup.b"
            :fraction="fraction"
            :done="done"
          />
          <div class="actions">
            <button class="primary play" :class="{ mix: isIon }" @click="play">
              {{ playText }}
            </button>
            <button
              class="advance"
              :disabled="done || (isIon && !mixed)"
              @click="seek(1)"
            >
              {{ setup.end }}
            </button>
            <select aria-label="回放速度" v-model="speed">
              <option v-for="v in [0.5, 1, 2, 5]" :key="v" :value="v">
                {{ v }} 倍速
              </option>
            </select>
            <button @click="reset">复位</button>
          </div>
          <label class="progress"
            >回放
            <input
              type="range"
              min="0"
              max="1000"
              step="1"
              aria-label="反应进度"
              :disabled="isIon && !mixed"
              :value="Math.round(fraction * 1000)"
              @input="
                seek(Number(($event.target as HTMLInputElement).value) / 1000)
              "
            />
            <b>{{ Math.round(fraction * 100) }}%</b>
          </label>
          <form @submit.prevent="record" class="measure">
            <label
              >{{ setup.label }}（{{ setup.unit }}）<input
                :disabled="!done || saved"
                v-model="answer"
                :aria-label="setup.label"
                inputmode="decimal"
                autocomplete="off"
                placeholder="填入读数"
            /></label>
            <label v-if="isIon"
              >剩余离子<select
                aria-label="剩余离子"
                v-model="choice"
                :disabled="!done || saved"
              >
                <option value="">请选择</option>
                <option v-for="o in options" :key="o">{{ o }}</option>
              </select></label
            >
            <button
              class="record primary"
              :disabled="!done || !result.note || saved"
            >
              {{ saved ? '已记录' : '核对并记录' }}
            </button>
            <p role="status" v-if="done">
              {{ saved ? result.note?.result : result.hint }}
            </p>
            <p v-else>完成观察后填写读数。可以暂停并拖动进度条回看。</p>
          </form>
        </template>
      </div>
      <aside class="panel">
        <h2>实验条件</h2>
        <label v-for="(axis, i) in setup.axes" :key="axis[0]">
          <span
            >{{ axis[0] }}
            <b>{{ i ? setup.b : setup.a }} {{ axis[1] }}</b></span
          >
          <input
            :aria-label="axis[0]"
            type="range"
            :min="axis[2]"
            :max="axis[3]"
            :step="axis[5] ?? 1"
            :value="i ? setup.b : setup.a"
            @input="
              change(i, Number(($event.target as HTMLInputElement).value))
            "
          />
        </label>
        <h2>器材架 · {{ setup.parts.length }} / {{ setup.kit.length }}</h2>
        <div class="parts">
          <button
            v-for="name in setup.kit"
            :key="name"
            :aria-pressed="setup.parts.includes(name)"
            @click="toggle(name)"
          >
            <ItemIcon :name="name" />{{ name }}
          </button>
        </div>
        <small>点选器材可装卸，调整条件后需重新测量。</small>
        <template v-if="history.length"
          ><h2>本台记录</h2>
          <button
            v-for="r in history"
            :key="r.url"
            class="recall"
            @click="restore(r.url.slice(1))"
          >
            {{ r.condition }} · {{ r.result }} ↺
          </button></template
        >
      </aside>
    </div>
  </section>
</template>
<style scoped>
.reaction,
.panel,
label,
.missing {
  display: grid;
  gap: 12px;
  align-content: start;
  min-width: 0;
}

.reaction {
  margin-top: 18px;
}

.panel,
.missing {
  padding: 16px;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

.stage {
  display: grid;
  grid-template-columns: minmax(0, 2.3fr) minmax(254px, 1fr);
  gap: 14px;
}

h1,
h2,
p {
  margin: 0;
}

h1 {
  font-family: STZhongsong, serif;
  font-size: clamp(24px, 3vw, 32px);
}

h2 {
  font-size: 18px;
}

header,
.actions,
.parts,
.measure,
.progress {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

header,
.progress {
  justify-content: space-between;
}

label {
  gap: 6px;
}

small,
p {
  color: var(--muted);
}

button,
input,
select {
  min-width: 0;
  max-width: 100%;
  padding: 8px 12px;
  font: inherit;
  color: var(--ink);
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

input[type='range'] {
  width: 100%;
  padding: 0;
  accent-color: var(--accent);
}

.progress input {
  flex: 1;
}

button,
select,
input[type='range'] {
  cursor: pointer;
}

button:disabled,
select:disabled,
input:disabled {
  cursor: default;
  opacity: 0.55;
}

.parts button {
  display: grid;
  flex: 1 0 82px;
  justify-items: center;
  font-size: 14px;
}

.parts svg {
  width: 32px;
  height: 32px;
}

.parts button[aria-pressed='true'],
.measure,
.missing {
  background: var(--mint);
}

.parts button[aria-pressed='true'],
button:hover {
  border-color: var(--accent);
}

.measure {
  align-items: flex-end;
  padding: 14px;
  border-radius: var(--small);
}

.measure label {
  flex: 1 0 116px;
  max-width: 100%;
}

.measure p {
  flex-basis: 100%;
}

.primary {
  color: var(--ivory);
  background: var(--accent);
}

.recall {
  font-size: 14px;
  text-align: left;
}

aside b {
  float: right;
  color: var(--accent);
}

@media (max-width: 860px) {
  .stage {
    grid-template-columns: minmax(0, 1fr);
  }

  .panel {
    padding: 10px;
  }
}
</style>
