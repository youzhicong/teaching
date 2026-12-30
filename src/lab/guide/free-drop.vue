<script setup lang="ts">
import type { FreeDropSetup } from './free-drop';
import type { LabNote } from './notebook';

import { computed, onBeforeUnmount, ref, watch } from 'vue';

import { fields, seconds } from '../drop/model';
import { fixed } from '../flask/model';
import { snap } from './experiment';
import {
  checkFreeDrop,
  dropParts,
  freeDropFrames,
  freeDropLink,
  freeDropRange,
  freeDropReading,
  gravityAxis,
  parseFreeDrop,
  timeAxis,
} from './free-drop';
import FreeDropBoard from './free-drop-board.vue';
import ItemIcon from './item-icon.vue';
import { copyTask } from './task';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const setup = ref(parseFreeDrop(props.route));
const time = ref(0);
const speed = ref(0.25);
const strobe = ref(true);
const running = ref(false);
const answer = ref('');
const saved = ref(false);
const history = ref<LabNote[]>([]);
const shared = ref('');
const copied = ref(false);
const fieldNames = ['月球', '火星', '地球', '近似值'];
const missing = computed(() =>
  dropParts.filter((part) => !setup.value.parts.includes(part)),
);
const done = computed(
  () => !running.value && time.value === setup.value.seconds,
);
const reading = computed(() =>
  freeDropReading(time.value, setup.value.gravity),
);
const scale = computed(() => freeDropRange(setup.value.seconds));
const series = computed(() => freeDropFrames(setup.value, time.value));
const test = computed(() => checkFreeDrop(setup.value, answer.value));
const action = computed(() => {
  if (running.value) {
    return '暂停';
  }
  if (done.value) {
    return '再次释放';
  }
  return time.value ? '继续下落' : '释放落球';
});
const message = computed(() => {
  if (missing.value.length) {
    return '还需装上' + missing.value.join('、') + '。';
  }
  if (done.value) {
    return saved.value
      ? '已记录。试试改变重力加速度，比较相同时间内的下落距离。'
      : test.value.hint;
  }
  if (running.value) {
    return '观察每个时段的位移。暂停可逐帧前后查看。';
  }
  return time.value
    ? '已暂停。向前或向后移动一帧，相差 0.05 s。'
    : '从静止释放，球心对准零刻度。先预测下落距离，再按释放键。';
});

let frame = 0;
function pause() {
  if (running.value) {
    running.value = false;
    cancelAnimationFrame(frame);
  }
}
function seek(t: number) {
  pause();
  time.value = Math.min(setup.value.seconds, snap(timeAxis, t));
}
function play() {
  if (running.value) {
    seek(time.value);
    return;
  }
  if (missing.value.length || !setup.value.seconds) {
    return;
  }
  if (done.value) {
    seek(0);
  }
  running.value = true;
  let last = performance.now();
  function tick(now: number) {
    const elapsed = Math.max(0, now - last) / 1000;
    last = now;
    time.value = Math.min(
      setup.value.seconds,
      time.value + elapsed * speed.value,
    );
    if (time.value >= setup.value.seconds) {
      pause();
      return;
    }
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
}
onBeforeUnmount(pause);
function reset(change: Partial<FreeDropSetup>) {
  seek(0);
  setup.value = { ...setup.value, ...change };
  answer.value = '';
  saved.value = false;
  copied.value = false;
  shared.value = '';
}
watch(
  () => props.route,
  (route) => reset(parseFreeDrop(route)),
);
function toggle(name: string) {
  reset({
    parts: dropParts.filter(
      (part) => setup.value.parts.includes(part) !== (part === name),
    ),
  });
}
function record() {
  const row = test.value.note;
  if (!done.value || !row || saved.value) {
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
  const url = new URL(freeDropLink(setup.value), location.href);
  url.search = '';
  shared.value = url.href;
  copied.value = false;
  copied.value = (await copyTask(url.href)) && shared.value === url.href;
}
</script>
<template>
  <section class="free-drop">
    <header>
      <div>
        <h1>自由落体台</h1>
        <p>从静止释放小球。看等时拍下的球影，判断速度怎样变化。</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制链接' : '复制搭建链接' }}
      </button>
    </header>
    <input
      v-if="shared"
      readonly
      aria-label="自由落体台链接"
      :value="shared"
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="parts">
      <button
        v-for="p in dropParts"
        :key="p"
        :aria-pressed="setup.parts.includes(p)"
        @click="toggle(p)"
      >
        <ItemIcon :name="p" />{{ p }}
      </button>
      <button
        v-if="missing.length"
        class="complete primary"
        @click="reset({ parts: [...dropParts] })"
      >
        补齐 {{ missing.length }} 件
      </button>
    </div>
    <div class="bench">
      <article>
        <template v-if="!missing.length">
          <div class="live controls">
            <span>计时 {{ fixed(time) }} / {{ fixed(setup.seconds) }} s</span>
            <strong>下落距离 {{ fixed(reading.distance, 3) }} m</strong>
            <span>速度 {{ fixed(reading.speed, 3) }} m/s ↓</span>
          </div>
          <FreeDropBoard
            :setup="setup"
            :time="time"
            :strobe="strobe"
            :running="running"
          />
          <div class="controls playback">
            <template v-if="setup.seconds">
              <input
                type="range"
                aria-label="逐帧查看"
                min="0"
                :max="setup.seconds"
                :step="timeAxis[5]"
                :value="time"
                @input="seek(($event.target as HTMLInputElement).valueAsNumber)"
              />
              <button class="play primary" @click="play">{{ action }}</button>
              <button
                class="back"
                :disabled="running || !time"
                @click="seek(time - seconds(1))"
              >
                上一帧
              </button>
              <button
                class="step"
                :disabled="running || done"
                @click="seek(time + seconds(1))"
              >
                下一帧
              </button>
              <button class="reset" @click="seek(0)">归零</button>
              <button v-if="!done" class="advance" @click="seek(setup.seconds)">
                快进至 {{ fixed(setup.seconds) }} s
              </button>
            </template>
            <p v-else>当前观察释放瞬间。增大下落时间即可播放。</p>
          </div>
          <div v-if="done" class="controls entry">
            <label
              >下落距离
              <input
                v-model="answer"
                type="text"
                aria-label="下落距离"
                placeholder="读到 0.001"
                inputmode="decimal"
                :disabled="saved"
                @keyup.enter="record"
              />
              m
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
        <details v-if="!missing.length && series.frames.length">
          <summary>
            逐段查看位移 · {{ series.frames.length }} 个完整时段
          </summary>
          <p>
            下表保留六位小数，便于比较短时段位移。选择一行，回看该段末尾的球心位置。
          </p>
          <button
            v-for="(segment, i) in series.frames"
            :key="segment.end"
            :aria-pressed="!running && time === segment.end"
            @click="seek(segment.end)"
          >
            <span
              >{{ i + 1 }} · {{ fixed(segment.start) }} –
              {{ fixed(segment.end) }} s</span
            >
            <strong>{{ fixed(segment.change, 6) }} m</strong>
          </button>
        </details>
      </article>
      <aside>
        <h2>释放条件</h2>
        <label
          >下落时间 <strong>{{ fixed(setup.seconds) }} s</strong>
          <input
            type="range"
            aria-label="下落时间"
            :min="timeAxis[2]"
            :max="timeAxis[3]"
            :step="timeAxis[5]"
            :value="setup.seconds"
            @input="
              reset({
                seconds: ($event.target as HTMLInputElement).valueAsNumber,
              })
            "
          />
        </label>
        <div class="controls">
          <button
            v-for="t in [0.5, 1, 1.5]"
            :key="t"
            :aria-pressed="setup.seconds === t"
            @click="reset({ seconds: t })"
          >
            {{ fixed(t) }} s
          </button>
        </div>
        <label
          >重力加速度 <strong>{{ fixed(setup.gravity, 1) }} m/s²</strong>
          <input
            type="range"
            aria-label="重力加速度"
            :min="gravityAxis[2]"
            :max="gravityAxis[3]"
            :step="gravityAxis[5]"
            :value="setup.gravity"
            @input="
              reset({
                gravity: ($event.target as HTMLInputElement).valueAsNumber,
              })
            "
          />
        </label>
        <div class="controls fields">
          <button
            v-for="(g, i) in fields"
            :key="g"
            :aria-pressed="setup.gravity === g"
            @click="reset({ gravity: g })"
          >
            {{ fieldNames[i] }} {{ g }}
          </button>
        </div>
        <h2>频闪观察</h2>
        <label
          >播放速度
          <select v-model="speed" aria-label="播放速度">
            <option
              v-for="rate in [0.1, 0.25, 0.5, 1]"
              :key="rate"
              :value="rate"
            >
              {{ rate }} ×
            </option>
          </select>
        </label>
        <label>叠加等时球影 <input v-model="strobe" type="checkbox" /></label>
        <p>
          每 {{ fixed(series.interval) }} s
          拍一次。条形长度表示各完整时段的位移，序号与球影对应。
        </p>
        <p v-if="series.frames.length >= 3" class="prompt">
          比较前三个完整时段的位移。用第一段作单位，后两段分别是几倍？
        </p>
        <p>
          尺子量程 {{ scale }} m，每小格
          {{ Number((scale * 20).toFixed(1)) }}
          mm。量程随目标时间调整，球和支架为示意。忽略空气阻力。
        </p>
      </aside>
    </div>
    <section v-if="history.length" class="history">
      <h2>测量记录</h2>
      <button
        v-for="row in history"
        :key="row.url"
        @click="reset(parseFreeDrop(row.url.slice(1)))"
      >
        <span>{{ row.condition }}</span><strong>{{ row.result }}</strong
        ><span>复现 ↗</span>
      </button>
    </section>
  </section>
</template>
<style scoped>
.free-drop {
  padding: 16px 0;
  font-variant-numeric: tabular-nums;
}

header,
.controls,
.parts,
button,
label {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

header,
label,
.live,
.history button {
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
  min-height: 42px;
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
  width: 114px;
}

input[readonly],
input[type='range'] {
  width: 100%;
  min-width: 0;
}

input[type='range'] {
  height: 26px;
  margin: 0;
}

input[type='checkbox'] {
  width: 20px;
  height: 20px;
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
  gap: 12px;
  padding: 14px;
}

.fields {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
}

.history {
  margin-top: 14px;
}

.history button {
  text-align: left;
}

.playback,
.live,
.entry,
.message {
  padding: 10px 14px;
}

.live strong,
.prompt {
  color: var(--accent);
}

.entry {
  border-top: 1px solid var(--line);
}

details {
  padding: 12px;
}

summary {
  font-weight: 700;
  color: var(--accent);
  cursor: pointer;
}

details button {
  justify-content: space-between;
  width: 100%;
  margin-top: 6px;
}

@media (max-width: 960px) {
  .bench {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 620px) {
  button {
    padding: 6px 8px;
    font-size: 14px;
  }

  .parts :deep(.item-icon) {
    width: 24px;
    height: 24px;
  }

  .playback,
  .live,
  .entry {
    padding: 8px;
  }
}
</style>
