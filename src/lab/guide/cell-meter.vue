<script setup lang="ts">
import type { CellMeterSetup } from './cell-meter';
import type { LabNote } from './notebook';

import { computed, ref, watch } from 'vue';

import {
  cellMeterLink,
  cellMeterReading,
  cellParts,
  checkCellMeter,
  currentAxis,
  openVoltage,
  parseCellMeter,
  resistanceAxis,
} from './cell-meter';
import CellMeterBoard from './cell-meter-board.vue';
import { snap } from './experiment';
import ItemIcon from './item-icon.vue';
import { copyTask } from './task';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const setup = ref(parseCellMeter(props.route));
const closed = ref(false);
const amps = ref('');
const volts = ref('');
const saved = ref(false);
const history = ref<LabNote[]>([]);
const address = ref('');
const copied = ref(false);
const missing = computed(() =>
  cellParts.filter((p) => !setup.value.parts.includes(p)),
);
const reading = computed(() => cellMeterReading(setup.value, closed.value));
const ready = computed(
  () => !missing.value.length && (closed.value || !setup.value.current),
);
const check = computed(() =>
  checkCellMeter(setup.value, amps.value, volts.value),
);
const hint = computed(() => {
  if (missing.value.length) {
    return '请装上' + missing.value.join('、') + '。';
  }
  if (!ready.value) {
    return '观察开路电压。闭合模拟开关，比较两只表的示数变化。';
  }
  if (saved.value) {
    return '已记录。保持内阻不变，拖动滑片再测一组，比较路端电压。';
  }
  return check.value.hint;
});

function reset(change: Partial<CellMeterSetup>, power = false) {
  setup.value = { ...setup.value, ...change };
  closed.value = power && setup.value.current > 0;
  saved.value = false;
  amps.value = '';
  volts.value = '';
  address.value = '';
  copied.value = false;
}
watch(
  () => props.route,
  (route) => reset(parseCellMeter(route)),
);
function toggle(part: string) {
  reset({
    parts: cellParts.filter(
      (p) => setup.value.parts.includes(p) !== (p === part),
    ),
  });
}
function switchPower() {
  if (!missing.value.length) {
    reset({ current: setup.value.current || currentAxis[4] }, !closed.value);
  }
}
function slide(value: number) {
  const current = snap(currentAxis, Math.max(currentAxis[5] ?? 0.05, value));
  if (current !== setup.value.current) {
    reset({ current }, closed.value);
  }
}
function record() {
  const row = check.value.note;
  if (!ready.value || saved.value || !row) {
    return;
  }
  saved.value = true;
  history.value = [
    row,
    ...history.value.filter((item) => item.url !== row.url),
  ].slice(0, 21);
  emit('note', row);
}
async function share() {
  const url = new URL(cellMeterLink(setup.value), location.href);
  url.search = '';
  address.value = url.href;
  copied.value = false;
  copied.value = (await copyTask(url.href)) && address.value === url.href;
}
</script>
<template>
  <section class="cell-meter">
    <header>
      <div>
        <h1>电源内阻台</h1>
        <p>用电流表和电压表测量同一电池，探究路端电压随电流的变化。</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制链接' : '复制搭建链接' }}
      </button>
    </header>
    <input
      v-if="address"
      readonly
      :value="address"
      aria-label="电源内阻台链接"
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="parts">
      <button
        v-for="part in cellParts"
        :key="part"
        :aria-pressed="setup.parts.includes(part)"
        @click="toggle(part)"
      >
        <ItemIcon :name="part" />{{ part }}
      </button>
      <button
        v-if="missing.length"
        class="complete primary"
        @click="reset({ parts: [...cellParts] })"
      >
        补齐 {{ missing.length }} 件
      </button>
    </div>
    <div v-if="missing.length" class="message" role="status">{{ hint }}</div>
    <div v-else class="bench">
      <article>
        <div class="spread pad">
          <strong>{{ closed ? '电路闭合' : '开关断开' }} · 理想电表</strong
          ><span>左 V 并联 · 右 A 串联</span>
        </div>
        <CellMeterBoard
          :setup="setup"
          :closed="closed"
          @toggle="switchPower"
          @slide="slide"
        />
        <div class="pad">
          <div class="controls">
            <button
              class="power primary"
              :aria-pressed="closed"
              @click="switchPower"
            >
              {{ closed ? '断开开关' : '闭合开关' }}
            </button>
            <button
              class="open"
              :disabled="!setup.current"
              @click="reset({ current: 0 })"
            >
              测开路电压
            </button>
            <button class="reset" @click="reset(parseCellMeter(route))">
              恢复初始设置
            </button>
          </div>
          <label class="spread"
            ><strong>外电流预设</strong><b>{{ setup.current.toFixed(2) }} A</b>
            <input
              type="range"
              aria-label="外电流"
              :min="currentAxis[2]"
              :max="currentAxis[3]"
              :step="currentAxis[5]"
              :value="setup.current"
              @input="
                reset(
                  {
                    current: snap(
                      currentAxis,
                      Number(($event.target as HTMLInputElement).value),
                    ),
                  },
                  closed,
                )
              "
            />
          </label>
          <p>
            滑片按电流挡位标定。拖动图中滑片向右增大外阻，电流减小。选 0 A
            自动断开。导线上的黄线表示电流，流动方向按正电荷定向移动的方向标注。
          </p>
        </div>
      </article>
      <aside>
        <h2>选择电池</h2>
        <label class="spread"
          >内阻 r<b>{{ setup.resistance.toFixed(1) }} Ω</b>
          <input
            type="range"
            aria-label="内阻"
            :value="setup.resistance"
            :min="resistanceAxis[2]"
            :max="resistanceAxis[3]"
            :step="resistanceAxis[5]"
            @input="
              reset({
                resistance: snap(
                  resistanceAxis,
                  Number(($event.target as HTMLInputElement).value),
                ),
              })
            "
          />
        </label>
        <p>更换电池后自动断开。模拟电池的电动势相同。</p>
        <h2>双表读数</h2>
        <div class="readings">
          <span
            >电压表 <b>{{ reading.voltage.toFixed(3) }} V</b></span
          >
          <span
            >电流表 <b>{{ reading.current.toFixed(3) }} A</b></span
          >
        </div>
        <label class="spread"
          >电流 I
          <input
            v-model="amps"
            type="text"
            inputmode="decimal"
            aria-label="电流表示数"
            placeholder="A"
            :disabled="!ready || saved"
            @keyup.enter="record"
        /></label>
        <label class="spread"
          >路端电压 U<input
            v-model="volts"
            type="text"
            inputmode="decimal"
            aria-label="路端电压"
            placeholder="V"
            :disabled="!ready || saved"
            @keyup.enter="record"
        /></label>
        <p class="message" role="status">{{ hint }}</p>
        <button
          class="record primary"
          :disabled="!ready || !check.note || saved"
          @click="record"
        >
          {{ saved ? '已记录' : '记录本次' }}
        </button>
        <section v-if="ready && check.note" class="result">
          <strong>电压分配 · E = U + Ir</strong>
          <div class="bar">
            <span
              :style="{ width: `${(100 * reading.voltage) / openVoltage}%` }"
            ></span>
          </div>
          <p>
            路端 {{ reading.voltage.toFixed(3) }} V ＋ 内阻分压
            {{ reading.drop.toFixed(3) }} V ＝ 电动势
            {{ openVoltage.toFixed(3) }} V
          </p>
          <p>将电流作横轴，路端电压作纵轴，比较直线斜率与内阻的关系。</p>
        </section>
      </aside>
    </div>
    <section v-if="history.length" class="history">
      <h2>测量记录</h2>
      <button
        v-for="row of history"
        :key="row.url"
        class="spread"
        @click="reset(parseCellMeter(row.url.slice(1)))"
      >
        <span>{{ row.condition }}</span><strong>{{ row.result }}</strong
        >复现 ↗
      </button>
    </section>
  </section>
</template>
<style scoped>
.cell-meter {
  padding: 16px 0;
  font-variant-numeric: tabular-nums;
}

header,
.spread,
.controls,
.parts,
button,
.readings {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

header,
.spread,
.readings {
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
.readings {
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

input[type='text'] {
  width: 104px;
}

input[type='range'],
input[readonly] {
  width: 100%;
  min-height: 30px;
  accent-color: var(--accent);
}

.bench {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(310px, 31%);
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
.result {
  display: grid;
  gap: 12px;
}

.controls {
  margin-bottom: 12px;
}

.pad,
aside,
.message,
.history,
.readings,
.result {
  padding: 12px 14px;
}

.readings b {
  display: block;
  font-size: 18px;
}

.result {
  background: var(--wash);
}

.bar {
  height: 12px;
  overflow: hidden;
  background: var(--gold);
  border-radius: var(--small);
}

.bar span {
  display: block;
  height: 100%;
  background: var(--accent);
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
  .parts button,
  .controls button {
    padding: 6px;
    font-size: 14px;
  }

  .parts :deep(.item-icon) {
    width: 24px;
    height: 24px;
  }

  .pad,
  aside,
  .readings {
    padding: 10px;
  }
}
</style>
