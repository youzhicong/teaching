<script setup lang="ts">
import type { FlightSetup } from './flight';
import type { LabNote } from './notebook';

import { computed, onBeforeUnmount, ref, watch } from 'vue';

import { seconds } from '../drop/model';
import {
  checkFlight,
  flightLink,
  flightParts,
  flightPoint,
  parseFlight,
  speedAxis,
  timeAxis,
} from './flight';
import FlightBoard from './flight-board.vue';
import ItemIcon from './item-icon.vue';
import { copyTask } from './task';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const setup = ref(parseFlight(props.route));
const history = ref<LabNote[]>([]);
const shareBox = ref('');
const copied = ref(false);
const frame = ref(0);
const running = ref(false);
const started = ref(false);
const saved = ref(false);
const x = ref('');
const y = ref('');
const expose = ref(true);
const project = ref(true);
const interval = ref(2);
const missing = computed(() =>
  flightParts.filter((p) => !setup.value.parts.includes(p)),
);
const target = computed(() => setup.value.seconds * 20);
const done = computed(
  () => started.value && !running.value && frame.value === target.value,
);
const playLabel = computed(() => {
  if (done.value) {
    return '再放一次';
  }
  return frame.value ? '继续回放' : '同步释放';
});
const current = computed(() => flightPoint(setup.value, frame.value));
const test = computed(() => checkFlight(setup.value, x.value, y.value));
const message = computed(() => {
  if (missing.value.length) {
    return (
      '还需装上' + missing.value.join('、') + '。落球套件含平抛球和参照球。'
    );
  }
  if (!done.value) {
    if (!target.value) {
      return '目标为 0 s，点击“读取初始帧”，检查两球释放时的位置。';
    }
    return '从同一高度同步释放。暂停后拖动时间轴或逐帧观察，两球的球心始终等高吗？';
  }
  if (saved.value) {
    return '已记录。水平位移 x = v₀t，竖直位移 y = ½gt²。保持时间不变，把初速度换成另一档，哪段位移不变？';
  }
  return test.value.hint;
});

// 只比较两个完整且相邻的曝光时段，末帧不足一个间隔时保留上一组数据。
const segments = computed(() => {
  const count = Math.floor(frame.value / interval.value);
  return Array.from({ length: Math.min(count, 2) }, (_, i) => {
    const end = (Math.max(0, count - 2) + i + 1) * interval.value;
    const a = flightPoint(setup.value, end - interval.value);
    const b = flightPoint(setup.value, end);
    return { end, from: a.t, to: b.t, dx: b.x - a.x, dy: b.y - a.y };
  });
});
let animation: number | undefined;
function pause() {
  if (animation !== undefined) {
    cancelAnimationFrame(animation);
    animation = undefined;
  }
  running.value = false;
  frame.value = Math.round(frame.value);
}
onBeforeUnmount(pause);
function seek(n: number) {
  pause();
  started.value = true;
  frame.value = Math.min(target.value, Math.max(0, Math.round(n)));
}
function play() {
  if (running.value || missing.value.length || !target.value) {
    return;
  }
  const initial = done.value ? 0 : frame.value;
  started.value = true;
  running.value = true;
  frame.value = initial;
  const start = performance.now();
  function tick(now: number) {
    // 四分之一速回放，真实 40 ms 对应表上 0.01 s，两把数字尺与表头共享同一个时刻。
    const hundredths = Math.floor(Math.max(0, now - start) / 40);
    frame.value = Math.min(target.value, initial + hundredths / 5);
    if (frame.value >= target.value) {
      pause();
      return;
    }
    animation = requestAnimationFrame(tick);
  }
  animation = requestAnimationFrame(tick);
}
function reset(change: Partial<FlightSetup> = {}) {
  pause();
  frame.value = 0;
  setup.value = { ...setup.value, ...change };
  started.value = false;
  saved.value = false;
  x.value = '';
  y.value = '';
  shareBox.value = '';
  copied.value = false;
}
watch(
  () => props.route,
  (route) => reset(parseFlight(route)),
);
function toggle(p: string) {
  reset({
    parts: flightParts.filter(
      (item) => setup.value.parts.includes(item) !== (item === p),
    ),
  });
}
function record() {
  const row = test.value.note;
  if (!row || saved.value || !done.value) {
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
  const url = new URL(flightLink(setup.value), location.href);
  url.search = '';
  shareBox.value = url.href;
  copied.value = false;
  copied.value = (await copyTask(url.href)) && shareBox.value === url.href;
}
</script>

<template>
  <section class="flight">
    <header>
      <div>
        <h1>平抛运动台</h1>
        <p>橙球沿水平槽抛出，绿球同时自由下落。比较两球在同一时刻的高度。</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制链接' : '复制搭建链接' }}
      </button>
    </header>
    <input
      v-if="shareBox"
      readonly
      aria-label="平抛运动台链接"
      :value="shareBox"
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="parts">
      <button
        v-for="p in flightParts"
        :key="p"
        :aria-pressed="setup.parts.includes(p)"
        @click="toggle(p)"
      >
        <ItemIcon :name="p" />{{ p }}
      </button>
      <button
        v-if="missing.length"
        class="complete primary"
        @click="reset({ parts: [...flightParts] })"
      >
        补齐 {{ missing.length }} 件
      </button>
    </div>
    <div class="bench">
      <article>
        <template v-if="!missing.length">
          <FlightBoard
            :setup="setup"
            :frame="frame"
            :interval="interval"
            :project="project"
            :expose="expose"
          />
          <div class="controls live">
            <strong
              >{{ current.t.toFixed(2) }} /
              {{ setup.seconds.toFixed(2) }} s</strong
            >
            <span
              >向右 x <b>{{ current.x.toFixed(3) }} m</b></span
            >
            <span
              >向下 y <b>{{ current.y.toFixed(3) }} m</b></span
            >
          </div>
          <div class="controls">
            <input
              aria-label="逐帧回放"
              :aria-valuetext="`${current.t.toFixed(2)} 秒`"
              type="range"
              min="0"
              :max="target"
              step="1"
              :disabled="!target"
              :value="Math.round(frame)"
              @input="seek(($event.target as HTMLInputElement).valueAsNumber)"
            />
            <button v-if="running" class="pause primary" @click="pause">
              暂停
            </button>
            <button v-else-if="target" class="play primary" @click="play">
              {{ playLabel }} · ¼ 速
            </button>
            <button
              class="back"
              :disabled="running || !frame"
              @click="seek(frame - 1)"
            >
              − 0.05 s
            </button>
            <button
              class="step"
              :disabled="running || frame >= target"
              @click="seek(frame + 1)"
            >
              + 0.05 s
            </button>
            <button v-if="!done" class="advance" @click="seek(target)">
              {{ target ? `快进至 ${setup.seconds} s` : '读取初始帧' }}
            </button>
            <button class="reset" @click="reset()">复位</button>
          </div>
          <div v-if="done" class="controls answers">
            <label
              >水平位移
              <input
                v-model="x"
                :disabled="saved"
                aria-label="水平位移"
                type="text"
                inputmode="decimal"
                placeholder="向右"
                @keyup.enter="record"
              />
              m</label
            >
            <label
              >竖直位移
              <input
                v-model="y"
                :disabled="saved"
                aria-label="竖直位移"
                type="text"
                inputmode="decimal"
                placeholder="向下"
                @keyup.enter="record"
              />
              m</label
            >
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
      </article>
      <aside>
        <h2>抛出条件</h2>
        <label
          >飞行时间 <strong>{{ setup.seconds.toFixed(2) }} s</strong>
          <input
            aria-label="飞行时间"
            type="range"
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
        <label
          >初速度 <strong>{{ setup.speed }} m/s</strong>
          <input
            aria-label="初速度"
            type="range"
            :min="speedAxis[2]"
            :max="speedAxis[3]"
            :step="speedAxis[5] ?? 1"
            :value="setup.speed"
            @input="
              reset({
                speed: ($event.target as HTMLInputElement).valueAsNumber,
              })
            "
          />
        </label>
        <h2>分运动观察</h2>
        <div class="options">
          <label><input type="checkbox" v-model="project" />显示投影</label>
          <label><input type="checkbox" v-model="expose" />等时曝光</label>
        </div>
        <template v-if="expose && !missing.length">
          <label
            >曝光间隔
            <select aria-label="曝光间隔" v-model="interval">
              <option v-for="n in [1, 2, 4]" :key="n" :value="n">
                {{ seconds(n).toFixed(2) }} s
              </option>
            </select>
          </label>
          <div v-if="segments.length" class="segments">
            <p>最近完整间隔内的位移</p>
            <button
              v-for="item in segments"
              :key="item.end"
              @click="seek(item.end)"
            >
              <b>{{ item.from.toFixed(2) }} 至 {{ item.to.toFixed(2) }} s</b>
              <span>向右 {{ item.dx.toFixed(3) }} m</span>
              <span>向下 {{ item.dy.toFixed(3) }} m</span>
            </button>
          </div>
          <p v-else-if="target < interval">
            目标时刻早于下一次曝光，可延长飞行时间或缩短间隔。
          </p>
          <p v-else>
            观察橙球在横轴上的投影。每次曝光之间，横向间距和竖向间距各怎样变化？
          </p>
        </template>
        <p>
          忽略空气阻力，g = 9.8
          m/s²。横纵同尺，按目标时刻自动缩放。球与器材为示意，结束帧只表示取样时刻。
        </p>
      </aside>
    </div>
    <section v-if="history.length" class="history">
      <h2>测量记录</h2>
      <button
        v-for="row in history"
        :key="row.url"
        @click="reset(parseFlight(row.url.slice(1)))"
      >
        <span>{{ row.condition }}</span><strong>{{ row.result }}</strong
        ><span>复现 ↗</span>
      </button>
    </section>
  </section>
</template>

<style scoped>
.flight {
  padding: 16px 0;
  font-variant-numeric: tabular-nums;
}

header,
.parts,
.controls,
button,
label,
.options {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

header,
aside > label,
.history button,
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
  width: 100px;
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
  text-align: left;
}

.controls,
.message {
  padding: 12px 14px;
}

.live,
.answers {
  background: var(--wash);
}

.segments {
  display: grid;
  gap: 6px;
}

.segments button {
  padding: 6px;
  font-size: 14px;
}

.segments b {
  width: 100%;
  text-align: left;
}

@media (max-width: 960px) {
  .bench {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 620px) {
  .parts button,
  .controls button {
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

  .live strong {
    width: 100%;
  }
}
</style>
