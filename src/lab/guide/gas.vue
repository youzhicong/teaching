<script setup lang="ts">
import type { Gas } from './gas';
import type { LabNote } from './notebook';

import { computed, onBeforeUnmount, ref, watch } from 'vue';

import { instant, notes, unit } from '../gas/record';
import {
  compareGas,
  gasLink,
  gasModes,
  gasNote,
  gasSetup,
  parseGas,
  readGas,
} from './gas';
import GasBoard from './gas-board.vue';
import ItemIcon from './item-icon.vue';
import { kit } from './kits';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const setup = ref(parseGas(props.route));
const model = computed(() => readGas(setup.value));
const url = computed(() => gasLink(setup.value));
const boyle = computed(() => setup.value.scene === 'boyle');
const chemistry = computed(() => setup.value.scene === 'idealvolume');
const choices = computed(() => kit(setup.value.scene));
const rows = ref<LabNote[]>([]);
const saved = computed(() => rows.value[0]?.url === url.value);
const masked = ref(false);
const paused = ref(false);
const running = ref(false);
const answer = ref('');
const shareBox = ref('');
const copied = ref(false);
const dynamic = computed(() => {
  const s = setup.value;
  return boyle.value ? s.fast && s.volume !== 50 : s.target !== 300;
});
const feedback = computed(() => {
  if (!answer.value.trim()) {
    return '';
  }
  const value = Number(answer.value);
  if (!Number.isFinite(value) || value < 0) {
    return '请输入非负数。';
  }
  let tolerance = setup.value.scene === 'boyle' ? 10 : 5;
  if (chemistry.value) {
    tolerance = 0.01;
  }
  if (Math.abs(value - model.value.value) <= tolerance + 1e-8) {
    return '在允许误差内。可以揭晓读数并核对。';
  }
  if (chemistry.value) {
    return '用当前总体积除以物质的量，注意单位。';
  }
  return '再看一次量程与分度值，估读到半小格以内。';
});
const guide = computed(() => {
  if (!model.value.ready) {
    return '还需装上' + model.value.missing.join('、') + '。';
  }
  if (masked.value) {
    if (chemistry.value) {
      return '读取 V，计算 V/n，结果保留两位小数。';
    }
    return (
      '请根据表针位置估读绝对压强。每小格 ' + (boyle.value ? 20 : 10) + ' kPa。'
    );
  }
  if (dynamic.value && setup.value.time !== null) {
    return '换热尚未结束。记录这次读数，再点“充分稳定”进行对照。';
  }
  return notes[setup.value.scene];
});
const comparison = computed(() => {
  const [b, a] = rows.value;
  if (a && b) {
    return compareGas(parseGas(a.url.slice(1)), parseGas(b.url.slice(1)));
  }
  return '';
});
let timer: ReturnType<typeof setInterval> | undefined;
function pause() {
  clearInterval(timer);
  running.value = false;
}
onBeforeUnmount(pause);
function restore(s: Gas) {
  pause();
  setup.value = s;
}
watch(
  () => props.route,
  (route) => restore(parseGas(route)),
);
watch(url, () => {
  shareBox.value = '';
  copied.value = false;
  answer.value = '';
});
function adjust(patch: Partial<Gas>) {
  const next = { ...setup.value, ...patch };
  if (next.scene === 'boyle' && next.fast && next.volume !== 50) {
    next.time = 0;
  } else {
    next.time = null;
  }
  restore(next);
}
function toggle(item: string) {
  const parts = choices.value.filter((p) =>
    p === item ? !setup.value.parts.includes(p) : setup.value.parts.includes(p),
  );
  restore({ ...setup.value, parts });
}
function seek(time: null | number) {
  pause();
  setup.value.time = time;
}
function play() {
  if (running.value) {
    pause();
    return;
  }
  if (setup.value.time === null || setup.value.time >= 10) {
    setup.value.time = 0;
  }
  running.value = true;
  timer = setInterval(() => {
    setup.value.time = Math.round((setup.value.time ?? 0) * 10 + 1) / 10;
    if (setup.value.time >= 10) {
      pause();
    }
  }, 100);
}
function record() {
  const row = gasNote(setup.value);
  if (!row || saved.value || masked.value) {
    return;
  }
  pause();
  rows.value = [row, ...rows.value].slice(0, 20);
  emit('note', row);
}
async function share() {
  pause();
  const address = new URL(url.value, location.href).href;
  shareBox.value = address;
  copied.value = false;
  try {
    await navigator.clipboard.writeText(address);
    copied.value = shareBox.value === address;
  } catch {
    // 保留可手动复制的地址。
  }
}
</script>
<template>
  <section class="gas">
    <header>
      <div>
        <h1>气体压强台</h1>
        <p>选择气室，改变体积或温度，观察压强表与微粒热运动。</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制链接' : '复制搭建链接' }}
      </button>
    </header>
    <input
      v-if="shareBox"
      aria-label="气体压强台链接"
      :value="shareBox"
      readonly
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="parts">
      <button
        v-for="name in choices"
        :key="name"
        :aria-pressed="setup.parts.includes(name)"
        @click="toggle(name)"
      >
        <ItemIcon :name="name" />{{ name }}
      </button>
      <button
        v-if="!model.ready"
        class="complete"
        @click="setup.parts = [...choices]"
      >
        补齐 {{ model.missing.length }} 件
      </button>
    </div>
    <div class="bench">
      <article>
        <GasBoard
          :setup="setup"
          :paused="paused"
          :masked="masked"
          @volume="adjust({ volume: $event })"
          @lock="adjust({ locked: !setup.locked })"
          @time="seek"
        />
        <p v-if="model.ready" class="mobile-hint">
          左右滑动查看气筒和仪表，也可用下方滑块调节。
        </p>
        <p class="message" role="status">{{ guide }}</p>
        <div v-if="model.ready" class="actions">
          <button @click="paused = !paused">
            {{ paused ? '继续粒子运动' : '暂停粒子运动' }}
          </button>
          <label
            ><input
              v-model="masked"
              type="checkbox"
              @change="pause"
            />先估读</label
          >
          <button class="record" :disabled="masked || saved" @click="record">
            {{ saved ? '已记录' : '记录本次' }}
          </button>
        </div>
        <template v-if="model.ready">
          <div v-if="masked" class="guess">
            <input
              v-model="answer"
              type="text"
              inputmode="decimal"
              aria-label="估读结果"
              placeholder="填入读数"
            />
            {{ unit(setup) }}<button @click="masked = false">揭晓读数</button>
            <p role="status">{{ feedback }}</p>
          </div>
          <div v-else class="readout">
            <b>{{ model.result }}</b>
          </div>
        </template>
      </article>
      <aside>
        <h2>切换装置</h2>
        <div class="modes">
          <button
            v-for="(name, key) in gasModes"
            :key="key"
            :aria-pressed="key === setup.scene"
            @click="restore(gasSetup(key))"
          >
            {{ name }}
          </button>
        </div>
        <p>
          {{
            chemistry
              ? '初温 300 K，外压恒定。'
              : '初态 50 mL、300 K。改变初压会改变气体的量。'
          }}
        </p>
        <label
          >{{ chemistry ? '外压' : '初压' }} <b>{{ setup.pressure }} kPa</b>
          <input
            type="range"
            aria-label="设定压强"
            min="80"
            :max="chemistry ? 200 : 120"
            :step="chemistry ? 5 : 1"
            :value="setup.pressure"
            @input="
              adjust({
                pressure: ($event.target as HTMLInputElement).valueAsNumber,
              })
            "
          />
        </label>
        <template v-if="boyle">
          <label
            >调节后体积 <b>{{ setup.volume }} mL</b>
            <input
              type="range"
              aria-label="气体体积"
              min="20"
              max="100"
              :value="setup.volume"
              @input="
                adjust({
                  volume: ($event.target as HTMLInputElement).valueAsNumber,
                })
              "
            />
          </label>
          <div class="actions">
            <button
              :aria-pressed="!setup.fast"
              @click="adjust({ fast: false })"
            >
              等温缓推
            </button>
            <button :aria-pressed="setup.fast" @click="adjust({ fast: true })">
              快速调节
            </button>
          </div>
        </template>
        <template v-else>
          <label
            >恒温环境 <b>{{ setup.target }} K</b>
            <input
              type="range"
              aria-label="环境温度"
              :min="chemistry ? 250 : 200"
              :max="chemistry ? 400 : 500"
              step="5"
              :value="setup.target"
              @input="
                adjust({
                  target: ($event.target as HTMLInputElement).valueAsNumber,
                })
              "
            />
          </label>
          <label v-if="chemistry"
            >物质的量 <b>{{ setup.amount }} mol</b>
            <input
              type="range"
              aria-label="气体用量"
              min="0.5"
              max="2"
              step="0.25"
              :value="setup.amount"
              @input="
                adjust({
                  amount: ($event.target as HTMLInputElement).valueAsNumber,
                })
              "
            />
          </label>
          <button
            v-else
            class="lock"
            :aria-pressed="setup.locked"
            @click="adjust({ locked: !setup.locked })"
          >
            {{ setup.locked ? '定容 · 点此松开活塞' : '恒压 · 点此锁定活塞' }}
          </button>
          <p>超出常压液态水范围时，水浴槽代表理想恒温环境。</p>
        </template>
        <template v-if="model.ready">
          <label
            >换热取样 <b>{{ instant(setup.time) }}</b>
            <input
              type="range"
              aria-label="取样时刻"
              min="0"
              max="10"
              step="0.1"
              :value="setup.time ?? 10"
              @input="seek(($event.target as HTMLInputElement).valueAsNumber)"
            />
          </label>
          <div class="actions">
            <button @click="seek(0)">
              {{ boyle ? '调节刚结束' : '初始瞬间' }}
            </button>
            <button class="play" :disabled="!dynamic" @click="play">
              {{ running ? '暂停换热' : '播放换热' }}
            </button>
            <button class="steady" @click="seek(null)">充分稳定</button>
          </div>
          <p>虚线为环境温度。图中只画最初 10 秒，充分稳定取最终平衡值。</p>
        </template>
      </aside>
    </div>
    <section v-if="rows.length" class="history">
      <h2>取样记录</h2>
      <p v-if="comparison">{{ comparison }}</p>
      <div v-for="(row, i) in rows" :key="i" class="line">
        <div>
          <p>{{ row.condition }}</p>
          <b>{{ row.result }}</b>
        </div>
        <button @click="restore(parseGas(row.url.slice(1)))">复现</button>
      </div>
    </section>
  </section>
</template>
<style scoped>
.gas {
  padding: 18px 0;
  font-variant-numeric: tabular-nums;
}

.mobile-hint {
  display: none;
}

@media (max-width: 700px) {
  .mobile-hint {
    display: block;
  }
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

p {
  font-size: 15px;
  color: var(--muted);
}

header,
.parts,
.modes,
.actions,
.guess,
.line,
button {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

header,
.line {
  justify-content: space-between;
}

.parts {
  margin: 15px 0;
}

button,
input:not([type='range'], [type='checkbox']) {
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

button:disabled {
  cursor: default;
  opacity: 0.55;
}

button.record,
button.complete {
  color: var(--ivory);
  background: var(--accent);
}

button.record {
  margin-left: auto;
}

input {
  accent-color: var(--accent);
}

input[type='range'],
input[readonly] {
  width: 100%;
  margin: 8px 0 0;
}

.guess input {
  width: 130px;
}

.bench {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(330px, 29%);
  gap: 16px;
  align-items: start;
}

article,
aside,
.history {
  display: grid;
  gap: 13px;
  padding: 16px;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

aside b {
  float: right;
  color: var(--accent);
}

.message,
.readout {
  padding: 12px;
  color: var(--ink);
  background: var(--wash);
  border-radius: var(--small);
}

.readout {
  background: var(--mint);
}

.history {
  margin-top: 16px;
}

.line {
  padding-top: 10px;
  border-top: 1px solid var(--line);
}

@media (max-width: 970px) {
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
    font-size: 14px;
  }
}
</style>
