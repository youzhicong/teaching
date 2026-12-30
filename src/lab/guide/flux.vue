<script setup lang="ts">
import type { FluxSetup } from './flux';
import type { LabNote } from './notebook';

import { computed, onBeforeUnmount, ref, watch } from 'vue';

import { signed } from '../impact/model';
import { paths } from '../induction/model';
import {
  changeAxis,
  checkFlux,
  fluxLink,
  fluxParts,
  fluxRun,
  parseFlux,
  span,
  turnsAxis,
} from './flux';
import FluxBoard from './flux-board.vue';
import ItemIcon from './item-icon.vue';
import { copyTask } from './task';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [entry: LabNote] }>();
const setup = ref(parseFlux(props.route));
const missing = computed(() =>
  fluxParts.filter((p) => !setup.value.parts.includes(p)),
);
const run = computed(() => fluxRun(setup.value));
const address = ref('');
const copied = ref(false);
const history = ref<LabNote[]>([]);
const ms = ref(0);
const playing = ref(false);
const done = computed(() => !playing.value && ms.value === span);
const answer = ref('');
const saved = ref(false);
const current = computed(() => run.value.at(ms.value));
const test = computed(() => checkFlux(setup.value, answer.value));
const message = computed(() => {
  if (missing.value.length) {
    return '请装上' + missing.value.join('、') + '。';
  }
  if (saved.value) {
    return '已记录。水平白虚线标出平均电动势。试试对比静止和穿过时的波形。';
  }
  if (done.value) {
    return test.value.hint;
  }
  if (playing.value) {
    return '观察绿色曲线最陡的地方，对应的黄色曲线离零线有多远？';
  }
  return '拖动磁铁或波形上的游标，逐毫秒查看读数。采集到 100 ms 后核算平均值。';
});
let frame = 0;
function pause() {
  if (playing.value) {
    cancelAnimationFrame(frame);
    playing.value = false;
  }
}
onBeforeUnmount(pause);
function seek(t: number) {
  pause();
  ms.value = Math.min(span, Math.max(0, Math.round(t)));
}
function play() {
  if (playing.value) {
    pause();
    return;
  }
  if (done.value) {
    ms.value = 0;
  }
  playing.value = true;
  const start = performance.now();
  const initial = ms.value;
  function tick(now: number) {
    ms.value = Math.min(
      span,
      initial + Math.floor(Math.max(0, now - start) / 40),
    );
    if (ms.value >= span) {
      pause();
      return;
    }
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
}
function reset(change: Partial<FluxSetup>) {
  seek(0);
  setup.value = { ...setup.value, ...change };
  answer.value = '';
  saved.value = false;
  address.value = '';
  copied.value = false;
}
watch(
  () => props.route,
  (route) => reset(parseFlux(route)),
);
function toggle(part: string) {
  reset({
    parts: fluxParts.filter(
      (p) => setup.value.parts.includes(p) !== (p === part),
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
    ...history.value.filter((h) => h.url !== row.url),
  ].slice(0, 20);
  emit('note', row);
}
async function share() {
  const url = new URL(fluxLink(setup.value), location.href);
  url.search = '';
  address.value = url.href;
  copied.value = (await copyTask(url.href)) && address.value === url.href;
}
</script>
<template>
  <section class="flux">
    <header>
      <div>
        <h1>电磁感应台</h1>
        <p>只改变磁铁的运动方式，比较瞬时电动势和全程平均值。</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制链接' : '复制搭建链接' }}
      </button>
    </header>
    <input
      v-if="address"
      :value="address"
      aria-label="电磁感应台链接"
      readonly
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="parts">
      <button
        v-for="p in fluxParts"
        :key="p"
        :aria-pressed="setup.parts.includes(p)"
        @click="toggle(p)"
      >
        <ItemIcon :name="p" />{{ p }}
      </button>
      <button
        class="complete primary"
        v-if="missing.length"
        @click="reset({ parts: [...fluxParts] })"
      >
        补齐 {{ missing.length }} 件
      </button>
    </div>
    <div class="bench">
      <article>
        <template v-if="!missing.length">
          <FluxBoard
            :key="fluxLink(setup)"
            :setup="setup"
            :run="run"
            :ms="ms"
            :saved="saved"
            @seek="seek"
          />
          <div class="live">
            <b>{{ ms }} ms</b>
            <span
              >每匝 Φ <b>{{ signed(current.flux) }} mWb</b></span
            >
            <span
              >瞬时 E <b>{{ signed(current.emf) }} V</b></span
            >
          </div>
          <input
            type="range"
            min="0"
            :max="span"
            :value="ms"
            aria-label="回放时刻"
            :aria-valuetext="`${ms} ms`"
            @input="seek(($event.target as HTMLInputElement).valueAsNumber)"
          />
          <div class="controls">
            <button class="play primary" @click="play">
              {{ playing ? '暂停' : '40 倍慢放' }}
            </button>
            <button class="back" :disabled="!ms" @click="seek(ms - 1)">
              −1 ms
            </button>
            <button :disabled="done" @click="seek(ms + 1)">+1 ms</button>
            <button class="advance" :disabled="done" @click="seek(span)">
              采集至末帧
            </button>
            <button @click="seek(0)">回到起点</button>
          </div>
          <template v-if="done">
            <p>
              每匝磁通量从 {{ signed(run.at(0).flux) }} mWb 变为
              {{ signed(current.flux) }} mWb，历时 {{ span }} ms。
            </p>
            <form @submit.prevent="record">
              <label
                >平均电动势
                <input
                  aria-label="平均电动势"
                  type="text"
                  maxlength="14"
                  inputmode="decimal"
                  v-model="answer"
                  :readonly="saved"
                />
                V</label
              >
              <button
                type="button"
                v-if="!saved"
                aria-label="切换答案正负号"
                @click="
                  answer = answer.trim().startsWith('-')
                    ? answer.trim().slice(1)
                    : `-${answer.trim().replace(/^\+/, '')}`
                "
              >
                ±
              </button>
              <button
                type="button"
                class="record primary"
                :disabled="!test.note || saved"
                @click="record"
              >
                {{ saved ? '已记录' : '核对并记录' }}
              </button>
            </form>
          </template>
        </template>
        <p class="message" role="status">{{ message }}</p>
      </article>
      <aside>
        <h2>磁铁运动</h2>
        <div class="controls">
          <button
            v-for="(p, i) in paths"
            :key="p.name"
            :aria-pressed="setup.path === i"
            @click="reset({ path: i })"
          >
            {{ p.name }}
          </button>
        </div>
        <p>推入与抽出沿同一路径往返。穿过时从左侧移至右侧。</p>
        <button
          class="flip"
          @click="reset({ polarity: setup.polarity === 1 ? -1 : 1 })"
        >
          翻转磁铁 · 当前 {{ setup.polarity > 0 ? 'N' : 'S' }} 极朝右
        </button>
        <label
          >中心磁通量大小 <strong>{{ setup.strength }} mWb</strong>
          <input
            type="range"
            aria-label="中心磁通量大小"
            :value="setup.strength"
            min="1"
            :max="changeAxis[3]"
            @input="
              reset({
                strength: ($event.target as HTMLInputElement).valueAsNumber,
              })
            "
          />
        </label>
        <label
          >线圈匝数 <strong>{{ setup.turns }} 匝</strong>
          <input
            type="range"
            aria-label="线圈匝数"
            :value="setup.turns"
            :min="turnsAxis[2]"
            :max="turnsAxis[3]"
            :step="turnsAxis[5]"
            @input="
              reset({
                turns: ($event.target as HTMLInputElement).valueAsNumber,
              })
            "
          />
        </label>
        <h2>平均电动势 Ē = −N ΔΦ / Δt</h2>
        <p>ΔΦ 为每匝的末磁通量减去初磁通量。向右为正，1 mWb/ms = 1 V。</p>
        <p>
          磁铁在采集段内匀速移动或保持静止，电压传感器视为理想。黄色轨迹的量程随峰值自动调节，绕线密度为示意。
        </p>
      </aside>
    </div>
    <section class="history" v-if="history.length">
      <h2>采集记录</h2>
      <button
        v-for="row in history"
        :key="row.url"
        @click="reset(parseFlux(row.url.slice(1)))"
      >
        <span>{{ row.condition }}</span><b>{{ row.result }}</b> 复现 ↗
      </button>
    </section>
  </section>
</template>
<style scoped>
.flux,
article,
aside,
.history,
.bench {
  display: grid;
  gap: 12px;
  min-width: 0;
}

.flux {
  padding: 16px 0;
  font-variant-numeric: tabular-nums;
}

header,
.parts,
.controls,
form,
button,
label,
.live {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

header,
label,
.history button,
.live {
  justify-content: space-between;
}

h1,
h2,
p {
  margin: 0;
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

input:not([type='range']),
button {
  min-width: 0;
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

input[type='range'],
input[readonly] {
  width: 100%;
  accent-color: var(--accent);
}

input[type='text'] {
  width: 95px;
}

.bench {
  grid-template-columns: minmax(0, 1fr) minmax(290px, 30%);
  align-items: start;
}

article,
aside,
.history {
  padding: 14px;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

.message {
  padding: 9px;
  color: var(--ink);
  border-radius: var(--small);
}

@media (max-width: 850px) {
  .bench {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 550px) {
  article,
  aside,
  .history {
    padding: 8px;
  }

  button {
    padding: 7px;
  }

  .live {
    font-size: 14px;
  }
}
</style>
