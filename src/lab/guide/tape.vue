<script setup lang="ts">
import type { LabNote } from './notebook';
import type { TapeAnswer, TapeSetup } from './tape';

import { computed, onBeforeUnmount, ref, watch } from 'vue';

import { shown } from '../course/topic';
import { frequency, names, seconds } from '../ticker/model';
import { snap } from './experiment';
import ItemIcon from './item-icon.vue';
import {
  checkTape,
  deltaAxis,
  parseTape,
  tapeLink,
  tapeParts,
  tapeReading,
  timeAxis,
} from './tape';
import TapeBoard from './tape-board.vue';
import { copyTask } from './task';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const setup = ref(parseTape(props.route));
const axes = { delta: deltaAxis, duration: timeAxis };
const fields = {
  gaps: ['每段间隔数', '个'],
  ab: ['AB 距离', 'cm'],
  bc: ['BC 距离', 'cm'],
  acceleration: ['加速度', 'm/s²'],
} as const;
const blank = (): TapeAnswer => ({
  gaps: '',
  ab: '',
  bc: '',
  acceleration: '',
});
const answer = ref(blank());
const history = ref<LabNote[]>([]);
const copied = ref(false);
const shareBox = ref('');
const powered = ref(false);
const running = ref(false);
const saved = ref(false);
const tick = ref(0);
const cursor = ref(0);
const missing = computed(() =>
  tapeParts.filter((p) => !setup.value.parts.includes(p)),
);
const reading = computed(() => tapeReading(setup.value));
const done = computed(() => tick.value === reading.value.model.C);
const check = computed(() => checkTape(setup.value, answer.value));
const position = computed(() =>
  shown(reading.value.dots[cursor.value] ?? 0, 'cm'),
);
const spacing = computed(() => {
  const { dots } = reading.value;
  const i = cursor.value;
  return shown((dots[i] ?? 0) - (dots[i - 1] ?? 0), 'cm');
});
const hint = computed(() => {
  if (missing.value.length) {
    return '还需装上' + missing.value.join('、') + '。';
  }
  if (!powered.value) {
    return '先接通打点计时器电源，再让小车拖着纸带通过 A 点。';
  }
  if (done.value) {
    return saved.value
      ? '已记录。保持每段时长不变，调大速度增量，再比较两段的距离差。'
      : check.value.hint;
  }
  if (running.value) {
    return '正在慢放。观察打点的时间间隔和相邻两点的距离，哪一个在变？';
  }
  return tick.value
    ? '已暂停。拖动纸带上的游标逐点读数，再继续至 C 点。'
    : '打点计时器已通电。以 A 为起点，放行小车或逐点观察。';
});

let timer: number | undefined;
function pause() {
  window.clearInterval(timer);
  running.value = false;
}
onBeforeUnmount(pause);
function move(to: number) {
  cursor.value = Math.min(tick.value, Math.max(0, Math.round(to)));
}
function advance(to: number) {
  if (!powered.value || done.value) {
    return;
  }
  tick.value = Math.min(reading.value.model.C, to);
  move(tick.value);
  if (done.value) {
    pause();
  }
}
function start() {
  if (!powered.value || running.value || done.value) {
    return;
  }
  running.value = true;
  timer = window.setInterval(() => advance(tick.value + 1), 50);
}
function reset(change: Partial<TapeSetup> = {}) {
  pause();
  tick.value = 0;
  cursor.value = 0;
  powered.value = false;
  saved.value = false;
  setup.value = { ...setup.value, ...change };
  answer.value = blank();
  copied.value = false;
  shareBox.value = '';
}
watch(
  () => props.route,
  (route) => reset(parseTape(route)),
);
function toggle(p: string) {
  reset({
    parts: tapeParts.filter(
      (name) => setup.value.parts.includes(name) !== (name === p),
    ),
  });
}
function record() {
  const row = check.value.note;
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
  const url = new URL(tapeLink(setup.value), location.href);
  url.search = '';
  shareBox.value = url.href;
  copied.value = false;
  copied.value = (await copyTask(url.href)) && shareBox.value === url.href;
}
</script>
<template>
  <section class="tape">
    <header>
      <div>
        <h1>纸带测速台</h1>
        <p>比较两段等时纸带，用距离差测出小车的加速度。</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制链接' : '复制搭建链接' }}
      </button>
    </header>
    <input
      v-if="shareBox"
      readonly
      aria-label="纸带测速台链接"
      :value="shareBox"
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="parts">
      <button
        v-for="p in tapeParts"
        :key="p"
        :aria-pressed="setup.parts.includes(p)"
        @click="toggle(p)"
      >
        <ItemIcon :name="p" />{{ p }}
      </button>
      <button
        v-if="missing.length"
        class="complete primary"
        @click="reset({ parts: [...tapeParts] })"
      >
        补齐 {{ missing.length }} 件
      </button>
    </div>
    <div class="bench">
      <article>
        <template v-if="!missing.length">
          <div class="controls spread">
            <strong
              >计时 {{ seconds(tick).toFixed(2) }} /
              {{ (2 * setup.duration).toFixed(2) }} s</strong
            >
            <span>{{ frequency }} Hz · 每 {{ seconds(1) }} s 一点</span>
          </div>
          <TapeBoard
            :powered="powered"
            :running="running"
            :reading="reading"
            :tick="tick"
            :cursor="cursor"
            @move="move"
          />
          <div class="controls">
            <button
              v-if="!done"
              class="power"
              :aria-pressed="powered"
              :disabled="powered"
              @click="powered = true"
            >
              {{ powered ? '已通电' : '接通电源' }}
            </button>
            <template v-if="!done">
              <button v-if="running" class="pause" @click="pause">暂停</button>
              <button
                v-else
                class="play primary"
                :disabled="!powered"
                @click="start"
              >
                {{ tick ? '继续' : '放行小车' }} · 0.4 倍速
              </button>
              <button
                class="step"
                :disabled="!powered || running"
                @click="advance(tick + 1)"
              >
                打下一点
              </button>
              <button
                class="advance"
                :disabled="!powered"
                @click="advance(reading.model.C)"
              >
                快进到 C
              </button>
            </template>
            <strong v-else>打点完成 · 共 {{ tick + 1 }} 点</strong>
            <button class="reset" @click="reset()">换新纸带</button>
          </div>
          <div v-if="powered" class="ruler">
            <div class="spread">
              <strong>第 {{ cursor + 1 }} 点 · {{ position }}</strong>
              <span
                >距 A {{ cursor }} 个间隔 ·
                {{ seconds(cursor).toFixed(2) }} s</span
              >
              <span>距前一点 {{ cursor ? spacing : '—' }}</span>
            </div>
            <input
              type="range"
              aria-label="读数游标"
              :aria-valuetext="`第 ${cursor + 1} 点，${position}`"
              min="0"
              :max="tick"
              :value="cursor"
              :disabled="running || !tick"
              @input="move(($event.target as HTMLInputElement).valueAsNumber)"
            />
            <div class="jumps">
              <button :disabled="running || !cursor" @click="move(cursor - 1)">
                上一点
              </button>
              <button
                v-for="name in names"
                :key="name"
                :aria-pressed="cursor === reading.model[name]"
                :disabled="running || tick < reading.model[name]"
                @click="move(reading.model[name])"
              >
                {{ name }}
              </button>
              <button
                :disabled="running || cursor === tick"
                @click="move(cursor + 1)"
              >
                下一点
              </button>
            </div>
          </div>
        </template>
        <p v-if="!done" class="message" role="status">{{ hint }}</p>
      </article>
      <aside>
        <h2>设定每段运动条件</h2>
        <label v-for="(axis, key) in axes" :key="key">
          {{ axis[0] }} <strong>{{ shown(setup[key], axis[1]) }}</strong>
          <input
            type="range"
            :aria-label="axis[0]"
            :min="axis[2]"
            :max="axis[3]"
            :step="axis[5]"
            :value="setup[key]"
            @input="
              reset({
                [key]: snap(
                  axis,
                  ($event.target as HTMLInputElement).valueAsNumber,
                ),
              })
            "
          />
        </label>
        <h2>测量 AB 和 BC</h2>
        <p>
          两段各用时 T，含端点在内的点数比间隔数多
          1。拖动读数游标，或用方向键逐点移动。
        </p>
        <template v-if="done">
          <p class="marks">
            A 0 cm · B {{ reading.ab }} cm · C {{ reading.total }} cm
          </p>
          <label v-for="([label, unit], key) in fields" :key="key">
            {{ label }}
            <span>
              <input
                v-model="answer[key]"
                type="text"
                :inputmode="key === 'gaps' ? 'numeric' : 'decimal'"
                :aria-label="label"
                :disabled="saved"
                @keyup.enter="record"
              />
              {{ unit }}
            </span>
          </label>
          <p class="message" role="status">{{ hint }}</p>
          <button
            class="record primary"
            :disabled="saved || !check.note"
            @click="record"
          >
            {{ saved ? '已记录' : '记录本次' }}
          </button>
          <div v-if="check.note" class="solution">
            <strong>用平均速度复核</strong>
            <p>
              AB 段 {{ shown(reading.ab / 100, 'm') }} ÷ {{ setup.duration }} s
              =
              {{ shown(reading.v1, 'm/s') }}
            </p>
            <p>
              BC 段 {{ shown(reading.bc / 100, 'm') }} ÷ {{ setup.duration }} s
              =
              {{ shown(reading.v2, 'm/s') }}
            </p>
            <p>
              平均速度等于每段中点时刻的瞬时速度。两段中点时刻相差
              {{ setup.duration }} s。
            </p>
            <strong
              >a = {{ setup.delta }} m/s ÷ {{ setup.duration }} s ≈
              {{ reading.a.toFixed(2) }} m/s²</strong
            >
          </div>
        </template>
        <p v-else>完成打点后，读出三点位置并填写数据。</p>
        <p class="formula">
          匀加速时，a = (BC − AB) / T²。计算前先把距离换成米。
        </p>
      </aside>
    </div>
    <section v-if="history.length" class="history">
      <h2>纸带记录</h2>
      <button
        v-for="row in history"
        :key="row.url"
        @click="reset(parseTape(row.url.slice(1)))"
      >
        <span>{{ row.condition }}</span><strong>{{ row.result }}</strong
        ><span>复现 ↗</span>
      </button>
    </section>
  </section>
</template>
<style scoped>
.tape {
  padding: 16px 0;
  font-variant-numeric: tabular-nums;
}

header,
.parts,
button,
.controls,
.spread,
.jumps,
label {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

header,
.spread,
label,
.history button {
  justify-content: space-between;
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

.parts {
  margin: 14px 0;
}

button,
input[type='text'],
input[readonly] {
  min-height: 42px;
  padding: 8px 12px;
  font-size: 15px;
  color: var(--ink);
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button {
  cursor: pointer;
}

button[aria-pressed='true'],
button:enabled:hover,
.message,
.solution {
  background: var(--mint);
  border-color: var(--accent);
}

button.primary {
  justify-content: center;
  font-weight: 700;
  color: var(--ivory);
  background: var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.55;
}

input {
  accent-color: var(--accent);
}

input[type='text'] {
  width: 95px;
}

input[type='range'],
input[readonly] {
  width: 100%;
  min-height: 30px;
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

.controls,
.ruler,
.message,
.solution,
.formula {
  padding: 12px 14px;
}

.ruler,
.formula {
  background: var(--wash);
}

.marks,
.message {
  color: var(--ink);
}

.solution {
  display: grid;
  gap: 8px;
}

aside,
.history {
  display: grid;
  gap: 12px;
  padding: 14px;
}

.jumps button {
  flex-grow: 1;
  justify-content: center;
}

.history {
  margin-top: 14px;
}

.history button {
  text-align: left;
}

@media (max-width: 960px) {
  .bench {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 620px) {
  .ruler .spread {
    display: grid;
    gap: 2px;
  }

  .parts button,
  .jumps button {
    padding: 6px;
    font-size: 14px;
  }

  .parts :deep(.item-icon) {
    width: 24px;
    height: 24px;
  }

  .controls,
  .ruler {
    padding: 8px;
  }
}
</style>
