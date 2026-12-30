<script setup lang="ts">
import type { HeatCup } from './heat-cup';
import type { LabNote } from './notebook';

import { computed, onBeforeUnmount, ref } from 'vue';

import { cups } from '../calorimeter/model';
import { shown } from '../course/topic';
import { room } from '../thermometer/model';
import {
  checkHeat,
  heatCupLink,
  heatParts,
  heatReading,
  lastReading,
  massAxis,
  parseHeatCup,
  releaseEnd,
  riseAxis,
  waterHeat,
} from './heat-cup';
import HeatCupBoard from './heat-cup-board.vue';
import ItemIcon from './item-icon.vue';
import { copyTask } from './task';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const setup = ref(parseHeatCup(props.route));
const missing = computed(() =>
  heatParts.filter((p) => !setup.value.parts.includes(p)),
);
const link = computed(() => heatCupLink(setup.value));
const history = ref<LabNote[]>([]);
const saved = ref(false);
const shareBox = ref('');
const copied = ref(false);
const initial = ref('');
const final = ref('');
const estimate = ref('');
const mixed = ref(false);
const tick = ref(0);
const running = ref(false);
const done = computed(() => tick.value * 2 === setup.value.seconds);
const startReady = computed(() => Number(initial.value) === room);
const evaluation = computed(() =>
  checkHeat(setup.value, initial.value, final.value, estimate.value),
);
const energy = computed(() => {
  const { point } = heatReading(setup.value);
  return [
    { name: '溶液', amount: point.stored },
    { name: '杯体', amount: point.cup },
    { name: '散失', amount: point.loss },
  ].map((row) => ({ ...row, percent: (100 * row.amount) / point.input }));
});
const peak = computed(
  () => heatReading({ ...setup.value, seconds: releaseEnd }).final,
);
const message = computed(() => {
  if (missing.value.length) {
    return '还需装上' + missing.value.join('、') + '。';
  }
  if (!mixed.value) {
    if (startReady.value) {
      return '甲、乙两液初温相同。混合并搅拌，观察探头示数随时间的变化。';
    }
    return initial.value
      ? '再看一次探头示数，记录混合前的温度。'
      : '先读甲液的初温。乙液与甲液等质量、同温，混合后开始计时。';
  }
  if (!done.value) {
    return tick.value * 2 < releaseEnd
      ? '持续搅拌，模拟反应正在放热。'
      : '放热已结束，继续观察温度是否回落。';
  }
  if (!final.value) {
    return (
      '已在 ' + setup.value.seconds + ' s 停表。读出此刻的终温，再算溶液吸热。'
    );
  }
  return evaluation.value.hint;
});
let timer: number | undefined;
function stop() {
  window.clearInterval(timer);
  running.value = false;
}
onBeforeUnmount(stop);
function reset(change: Partial<HeatCup> = {}) {
  stop();
  setup.value = { ...setup.value, ...change };
  tick.value = 0;
  mixed.value = false;
  initial.value = '';
  final.value = '';
  estimate.value = '';
  saved.value = false;
  shareBox.value = '';
  copied.value = false;
}
function toggle(part: string) {
  const parts = heatParts.filter(
    (p) => setup.value.parts.includes(p) !== (p === part),
  );
  reset({ parts });
}
function advance() {
  stop();
  tick.value = setup.value.seconds / 2;
}
function start() {
  if (
    !startReady.value ||
    missing.value.length ||
    running.value ||
    done.value
  ) {
    return;
  }
  mixed.value = true;
  running.value = true;
  timer = window.setInterval(() => {
    tick.value++;
    if (done.value) {
      stop();
    }
  }, 150);
}
function record() {
  const row = evaluation.value.note;
  if (!row || !done.value || saved.value) {
    return;
  }
  history.value = [row, ...history.value].slice(0, 20);
  saved.value = true;
  emit('note', row);
}
async function share() {
  const address = new URL(link.value, location.href);
  address.search = '';
  shareBox.value = address.href;
  copied.value = false;
  copied.value =
    (await copyTask(address.href)) && address.href === shareBox.value;
}
</script>
<template>
  <section class="heat-cup">
    <header>
      <div>
        <h1>量热实验台</h1>
        <p>同一种放热卡，换个杯子或晚一点读数，算出的吸热量还一样吗？</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制链接' : '复制搭建链接' }}
      </button>
    </header>
    <input
      v-if="shareBox"
      :value="shareBox"
      aria-label="量热实验台链接"
      readonly
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="parts">
      <button
        v-for="part in heatParts"
        :key="part"
        :aria-pressed="setup.parts.includes(part)"
        @click="toggle(part)"
      >
        <ItemIcon :name="part" />{{ part
        }}<span v-if="part === '量筒'">× 2</span>
      </button>
      <button
        class="complete primary"
        v-if="missing.length"
        @click="reset({ parts: [...heatParts] })"
      >
        补齐 {{ missing.length }} 件
      </button>
    </div>
    <div class="bench">
      <article>
        <template v-if="!missing.length">
          <div class="summary">
            <b>放热卡 {{ 2 * setup.rise - 1 }} 号 · 共 {{ setup.mass }} g</b>
            <span
              >{{ setup.open ? '敞口' : '加盖' }} · 杯热容
              {{ setup.capacity }} J/℃</span
            >
            <span>{{ setup.seconds }} s 读数</span>
          </div>
          <HeatCupBoard
            :setup="setup"
            :tick="tick"
            :mixed="mixed"
            :running="running"
          />
        </template>
        <p class="message" role="status">{{ message }}</p>
        <div v-if="!missing.length" class="controls">
          <label
            >初温
            <input
              type="number"
              inputmode="decimal"
              aria-label="初温"
              :value="initial"
              :disabled="mixed"
              @input="initial = ($event.target as HTMLInputElement).value"
            />℃</label
          >
          <button
            v-if="!mixed"
            class="mix primary"
            :disabled="!startReady"
            @click="start"
          >
            混合并搅拌
          </button>
          <template v-else-if="!done">
            <button v-if="running" @click="stop">暂停观察</button>
            <button v-else @click="start">继续搅拌</button>
            <button class="advance primary" @click="advance">
              快进至 {{ setup.seconds }} s
            </button>
          </template>
          <template v-else>
            <label
              >终温
              <input
                type="number"
                inputmode="decimal"
                aria-label="终温"
                step="0.01"
                :value="final"
                :disabled="saved"
                @input="final = ($event.target as HTMLInputElement).value"
              />℃</label
            >
            <label
              >溶液吸热
              <input
                type="number"
                inputmode="decimal"
                min="0"
                step="any"
                aria-label="溶液吸热"
                :value="estimate"
                :disabled="saved"
                @input="estimate = ($event.target as HTMLInputElement).value"
              />kJ</label
            >
            <button
              class="record primary"
              :disabled="saved || !evaluation.note"
              @click="record"
            >
              {{ saved ? '已记录' : '记录本次' }}
            </button>
          </template>
          <button class="reset" @click="reset()">重新测量</button>
        </div>
        <div v-if="done" class="review">
          <p>
            按表显温差计算 Q = {{ waterHeat }} × {{ setup.mass }} × (终温 −
            初温) ÷ 1000，结果保留至少两位小数。
          </p>
          <template v-if="evaluation.note">
            <h2>放出的热量去了哪里？</h2>
            <div class="balance" role="img" aria-label="反应放热分配">
              <span
                v-for="row in energy"
                :key="row.name"
                :style="{ width: `${row.percent}%` }"
              ></span>
            </div>
            <div class="summary">
              <b v-for="row in energy" :key="row.name"
                >{{ row.name }} {{ shown(row.amount, 'kJ') }} ·
                {{ row.percent.toFixed(1) }}%</b
              >
            </div>
            <p>
              分配图按模型计算，温度显示到 0.01 ℃，据此估算的结果可能略有差异。
            </p>
            <p v-if="setup.seconds > releaseEnd">
              放热结束时的读数为 {{ peak.toFixed(2) }} ℃。再等
              {{ setup.seconds - releaseEnd }} s，读数降低了
              {{ (peak - Number(final)).toFixed(2) }} ℃。
            </p>
            <div v-if="saved" class="options">
              <button
                v-if="!setup.open || setup.seconds !== lastReading"
                class="cool"
                @click="reset({ open: true, seconds: lastReading })"
              >
                同杯敞口复测至 {{ lastReading }} s
              </button>
              <button
                v-if="setup.open"
                class="cover"
                @click="reset({ open: false })"
              >
                只改为加盖再测
              </button>
            </div>
          </template>
        </div>
      </article>
      <aside>
        <h2>调节实验条件</h2>
        <label
          >溶液质量 <b>{{ setup.mass }} g</b>
          <input
            type="range"
            aria-label="溶液质量"
            :min="massAxis[2]"
            :max="massAxis[3]"
            :step="massAxis[5]"
            :value="setup.mass"
            @input="
              reset({ mass: ($event.target as HTMLInputElement).valueAsNumber })
            "
          />
        </label>
        <label
          >放热卡 <b>{{ 2 * setup.rise - 1 }} 号</b>
          <input
            type="range"
            aria-label="理想温升"
            :min="riseAxis[2]"
            :max="riseAxis[3]"
            :step="riseAxis[5]"
            :value="setup.rise"
            @input="
              reset({ rise: ($event.target as HTMLInputElement).valueAsNumber })
            "
          />
        </label>
        <p>
          同一张卡每克溶液放热相同。所选卡为
          {{ shown(setup.rise * waterHeat, 'J/g') }}。
        </p>
        <div class="options">
          <button
            v-for="(choice, i) in ['加盖', '敞口']"
            :key="choice"
            :aria-pressed="setup.open === !!i"
            @click="setup.open !== !!i && reset({ open: !!i })"
          >
            {{ choice }}
          </button>
        </div>
        <div class="options">
          <span>杯热容</span>
          <button
            v-for="value in cups"
            :key="value"
            :aria-pressed="setup.capacity === value"
            @click="setup.capacity !== value && reset({ capacity: value })"
          >
            {{ value }} J/℃
          </button>
        </div>
        <label
          >读数时刻 <b>{{ setup.seconds }} s</b>
          <input
            type="range"
            aria-label="读数时刻"
            :min="releaseEnd"
            :max="lastReading"
            step="2"
            :value="setup.seconds"
            @input="
              reset({
                seconds: ($event.target as HTMLInputElement).valueAsNumber,
              })
            "
          />
        </label>
        <p>改变条件会重新开始，已记录的数据保留在实验本里。</p>
        <details>
          <summary>量热模型的假设</summary>
          <p>
            模拟两液混合后充分搅拌，前 {{ releaseEnd }} s
            匀速放热，假定无质量损失，溶液比热容取
            {{ waterHeat }}
            J/(g·℃)。加盖视为绝热，敞口时散热功率与液温和室温的差成正比。探头理想且始终浸没。
          </p>
        </details>
      </aside>
    </div>
    <div class="history" v-if="history.length">
      <h2>量热记录 · 点击还原条件</h2>
      <button
        v-for="(row, i) in history"
        :key="i"
        @click="reset(parseHeatCup(row.url.slice(1)))"
      >
        {{ row.condition }} · {{ row.result }}
      </button>
    </div>
  </section>
</template>
<style scoped>
.heat-cup {
  padding: 16px 0;
}

header,
.summary,
.controls,
.parts,
.options,
button,
label {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

header,
.summary,
label {
  justify-content: space-between;
}

.parts {
  margin: 14px 0;
}

h1,
h2,
p {
  margin: 0;
}

h1,
h2 {
  font-weight: 700;
}

h1 {
  font-size: clamp(22px, 3vw, 30px);
}

h2 {
  font-size: 17px;
}

p {
  font-size: 15px;
  color: var(--muted);
}

button,
input:not([type='range']) {
  padding: 8px 12px;
  font-size: 15px;
  color: var(--ink);
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button,
summary {
  cursor: pointer;
}

button[aria-pressed='true'],
button:enabled:hover,
.message {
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
  opacity: 0.55;
}

input[type='number'] {
  width: 94px;
}

input[readonly],
input[type='range'] {
  width: 100%;
  accent-color: var(--accent);
}

.bench {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(320px, 29%);
  gap: 16px;
  align-items: start;
}

article,
aside,
.history {
  overflow: hidden;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

aside,
.history,
.review {
  display: grid;
  gap: 12px;
  padding: 14px;
}

.history {
  margin-top: 14px;
}

.summary,
.message,
.controls {
  padding: 14px;
}

.balance {
  display: flex;
  height: 12px;
  overflow: hidden;
  border-radius: var(--small);
}

.balance span:first-child {
  background: var(--accent);
}

.balance span:nth-child(2) {
  background: var(--gold);
}

.balance span:last-child {
  background: var(--muted);
}

.review .summary {
  padding: 0;
  font-size: 14px;
}

.review b::before {
  margin-right: 5px;
  color: var(--accent);
  content: '●';
}

.review b:nth-child(2)::before {
  color: var(--gold);
}

.review b:last-child::before {
  color: var(--muted);
}

@media (max-width: 960px) {
  .bench {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 620px) {
  .parts button {
    padding: 6px;
    font-size: 14px;
  }

  .parts :deep(.item-icon) {
    width: 24px;
    height: 24px;
  }
}
</style>
