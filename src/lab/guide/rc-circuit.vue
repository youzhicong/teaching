<script setup lang="ts">
import type { Mode } from '../capacitor/model';
import type { LabNote } from './notebook';
import type { RcSetup } from './rc-circuit';

import { computed, onBeforeUnmount, ref, watch } from 'vue';

import {
  capacitances,
  direction,
  directions,
  initials,
  modes,
  sample,
} from '../capacitor/model';
import { showCurrent } from '../capacitor/record';
import ItemIcon from './item-icon.vue';
import {
  checkRc,
  parseRcCircuit,
  rcCircuitLink,
  rcParts,
  rcSetup,
  schedule,
  switchAt,
  timeAxis,
} from './rc-circuit';
import RcCircuitBoard from './rc-circuit-board.vue';
import { copyTask } from './task';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const setup = ref(parseRcCircuit(props.route));
const history = ref<LabNote[]>([]);
const answer = ref('');
const saved = ref(false);
const running = ref(false);
const tick = ref(0);
const shareBox = ref('');
const copied = ref(false);
const overlay = ref(false);
const link = computed(() => rcCircuitLink(setup.value));
const missing = computed(() =>
  rcParts.filter((p) => !setup.value.parts.includes(p)),
);
const previous = computed(() => {
  const row = history.value.find((item) => item.url !== link.value);
  return row ? parseRcCircuit(row.url.slice(1)) : undefined;
});
const time = computed(() => tick.value / 10);
const done = computed(() => time.value === setup.value.seconds);
const reading = computed(() => sample(setup.value, time.value));
const test = computed(() => checkRc(setup.value, answer.value));
const message = computed(() => {
  if (missing.value.length) {
    return '还需装上' + missing.value.join('、') + '。';
  }
  if (done.value) {
    return saved.value
      ? '已记录。调整取样时间或更换电阻再做一次，可叠加上次的曲线。'
      : test.value.hint;
  }
  if (reading.value.mode === 'open') {
    return '已断开。理想电容器的电压保持不变，切到放电挡后电压才会下降。';
  }
  if (reading.value.mode === 'drain' && !reading.value.voltage) {
    return '电容器没有储存电荷。先充电一段时间，或选择“预充后放电”。';
  }
  if (!running.value) {
    return '可先预测目标时刻的电压，再启动计时。点图中触点或下方按钮拨挡。';
  }
  return '观察电流大小和曲线的斜率。中途拨挡能改变电流方向，端电压保持连续。';
});
let timer: number | undefined;
function pause() {
  window.clearInterval(timer);
  running.value = false;
}
onBeforeUnmount(pause);
function start() {
  if (running.value || done.value || missing.value.length) {
    return;
  }
  running.value = true;
  timer = window.setInterval(() => {
    tick.value++;
    if (done.value) {
      pause();
    }
  }, 100);
}
function advance() {
  pause();
  tick.value = setup.value.seconds * 10;
}
function clear() {
  answer.value = '';
  saved.value = false;
  shareBox.value = '';
  copied.value = false;
}
function reset(change: Partial<RcSetup> = {}) {
  pause();
  setup.value = { ...setup.value, ...change };
  tick.value = 0;
  clear();
}
watch(
  () => props.route,
  (route) => reset(parseRcCircuit(route)),
);
function turn(mode: Mode) {
  if (mode !== reading.value.mode) {
    setup.value = switchAt(setup.value, time.value, mode);
    clear();
  }
}
function setTime(seconds: number) {
  reset({
    seconds,
    switches: setup.value.switches.filter((s) => s.time <= seconds),
  });
}
function toggle(name: string) {
  reset({
    parts: rcParts.filter(
      (p) => setup.value.parts.includes(p) !== (p === name),
    ),
  });
}
function record() {
  const row = test.value.note;
  if (!done.value || saved.value || !row) {
    return;
  }
  saved.value = true;
  history.value = [
    row,
    ...history.value.filter((item) => item.url !== row.url),
  ].slice(0, 20);
  emit('note', row);
}
async function share() {
  const url = new URL(link.value, location.href);
  url.search = '';
  shareBox.value = url.href;
  copied.value = false;
  copied.value = (await copyTask(url.href)) && shareBox.value === url.href;
}
</script>
<template>
  <section class="rc-circuit">
    <header>
      <div>
        <h1>电容充放电台</h1>
        <p>拨动双掷开关，比较充电、断开和放电时的电压与电流。</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制链接' : '复制搭建链接' }}
      </button>
    </header>
    <input
      v-if="shareBox"
      readonly
      aria-label="电容充放电台链接"
      :value="shareBox"
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="parts">
      <button
        v-for="p in rcParts"
        :key="p"
        :aria-pressed="setup.parts.includes(p)"
        @click="toggle(p)"
      >
        <ItemIcon :name="p" />{{ p }}
      </button>
      <button
        v-if="missing.length"
        class="complete primary"
        @click="reset({ parts: [...rcParts] })"
      >
        补齐 {{ missing.length }} 件
      </button>
    </div>
    <div class="bench">
      <article>
        <template v-if="!missing.length">
          <div class="controls">
            <strong
              >计时 {{ time.toFixed(1) }} /
              {{ setup.seconds.toFixed(1) }} s</strong
            >
            <span>初压 {{ setup.initial }} V</span
            ><span>τ = {{ reading.tau }} s</span>
          </div>
          <RcCircuitBoard
            :setup="setup"
            :time="time"
            :running="running"
            :previous="overlay ? previous : undefined"
            @turn="turn"
          />
          <div class="controls live">
            <strong>端电压 {{ reading.voltage.toFixed(2) }} V</strong>
            <span>Q = {{ reading.charge.toFixed(3) }} mC</span>
            <span
              >I = {{ showCurrent(reading.current) }} mA ·
              {{ directions[direction(setup, time)] }}</span
            >
          </div>
          <div class="controls">
            <button
              v-for="(label, mode) in modes"
              :key="mode"
              :class="mode"
              :aria-pressed="reading.mode === mode"
              @click="turn(mode)"
            >
              {{ label }}
            </button>
            <button class="reset" @click="reset()">从头重放</button>
          </div>
          <div class="controls" v-if="!done">
            <button v-if="running" class="pause" @click="pause">
              暂停计时
            </button>
            <button v-else class="play primary" @click="start">
              {{ tick ? '继续计时' : '启动计时' }}
            </button>
            <button class="step" :disabled="running" @click="tick++">
              + 0.1 s
            </button>
            <button class="advance" @click="advance">
              快进至 {{ setup.seconds }} s
            </button>
          </div>
          <div v-else class="controls">
            <label
              >端电压
              <input
                v-model="answer"
                type="text"
                inputmode="decimal"
                aria-label="电容器端电压"
                :disabled="saved"
                placeholder="读到 0.01"
                @keyup.enter="record"
              />
              V
            </label>
            <button
              class="record primary"
              :disabled="saved || !test.note"
              @click="record"
            >
              {{ saved ? '已记录' : '记录本次' }}
            </button>
          </div>
        </template>
        <p class="message" role="status">{{ message }}</p>
        <div class="controls" v-if="previous && !missing.length">
          <label
            ><input
              type="checkbox"
              v-model="overlay"
            />叠加上次记录的曲线</label
          >
          <p v-if="overlay">
            黄色虚线 · {{ previous.resistance }} kΩ ·
            {{ previous.capacitance }} μF · 初压 {{ previous.initial }} V ·
            {{ schedule(previous) }}
          </p>
        </div>
      </article>
      <aside>
        <h2>取样与元件</h2>
        <label
          >取样时刻 <strong>{{ setup.seconds.toFixed(1) }} s</strong>
          <input
            type="range"
            aria-label="取样时刻"
            :value="setup.seconds"
            :min="timeAxis[2]"
            :max="timeAxis[3]"
            :step="timeAxis[5]"
            @input="setTime(($event.target as HTMLInputElement).valueAsNumber)"
          />
        </label>
        <label
          >电阻 R <strong>{{ setup.resistance }} kΩ</strong>
          <input
            type="range"
            aria-label="电阻"
            :value="setup.resistance"
            min="0.5"
            max="5"
            step="0.5"
            @input="
              reset({
                resistance: ($event.target as HTMLInputElement).valueAsNumber,
              })
            "
          />
        </label>
        <label
          >电容 C
          <select
            aria-label="电容"
            :value="setup.capacitance"
            @change="
              reset({
                capacitance: Number(($event.target as HTMLSelectElement).value),
              })
            "
          >
            <option v-for="v in capacitances" :key="v" :value="v">
              {{ v }} μF
            </option>
          </select>
        </label>
        <label
          >初始电压
          <select
            aria-label="初始电压"
            :value="setup.initial"
            @change="
              reset({
                initial: Number(($event.target as HTMLSelectElement).value),
              })
            "
          >
            <option v-for="v in initials" :key="v" :value="v">{{ v }} V</option>
          </select>
        </label>
        <div class="schedule">
          <h2>拨挡顺序</h2>
          <p>{{ schedule(setup) }}</p>
          <p>调节参数后从 0 s 重放。缩短取样时间会移除之后的拨挡。</p>
        </div>
        <div class="modes">
          <button
            class="empty"
            @click="reset({ initial: 0, switches: rcSetup().switches })"
          >
            从零充电
          </button>
          <button
            class="full"
            @click="
              reset({ initial: 6, switches: [{ mode: 'drain', time: 0 }] })
            "
          >
            预充后放电
          </button>
          <button
            class="cycle"
            @click="
              reset({
                initial: 0,
                seconds: 8,
                switches: [
                  { time: 0, mode: 'charge' },
                  { time: 3, mode: 'open' },
                  { time: 5, mode: 'drain' },
                ],
              })
            "
          >
            充电 → 断开 → 放电
          </button>
        </div>
        <p>
          时间常数 τ = RC。电阻用 kΩ、电容用 μF 时，两者乘积除以 1000 得到秒数。
        </p>
        <p>
          采用理想 6 V
          电源，忽略电容漏电和电压表分流。正电流流入正极板，亮点沿约定电流方向移动，极板符号表示电荷量的相对变化。
        </p>
      </aside>
    </div>
    <section v-if="history.length" class="history">
      <h2>测量记录</h2>
      <button
        v-for="row in history"
        :key="row.url"
        @click="reset(parseRcCircuit(row.url.slice(1)))"
      >
        <span>{{ row.condition }}</span><strong>{{ row.result }}</strong
        ><span>复现 ↗</span>
      </button>
    </section>
  </section>
</template>
<style scoped>
.rc-circuit {
  padding: 16px 0;
}

header,
.controls,
.parts,
button,
label,
.modes {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

header,
label,
.live {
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
input[type='text'],
input[readonly],
select {
  padding: 8px 12px;
  font-size: 15px;
  color: var(--ink);
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button,
select {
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

input[type='text'] {
  width: 110px;
}

input[readonly],
input[type='range'] {
  width: 100%;
}

input {
  accent-color: var(--accent);
}

.bench {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(300px, 29%);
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
.history {
  display: grid;
  gap: 14px;
  padding: 14px;
}

.history {
  margin-top: 14px;
}

.history button {
  justify-content: space-between;
  text-align: left;
}

.controls,
.message {
  padding: 12px 14px;
}

.live {
  background: var(--wash);
}

.schedule {
  padding-top: 10px;
  border-top: 1px solid var(--line);
}

.schedule p {
  margin-top: 5px;
  overflow-wrap: anywhere;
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

  .controls {
    padding: 8px;
  }
}
</style>
