<script setup lang="ts">
import type { LabNote } from './notebook';
import type { ScopeSetup } from './scope';

import { computed, ref, watch } from 'vue';

import { shown } from '../course/topic';
import { snap } from './experiment';
import ItemIcon from './item-icon.vue';
import {
  checkScope,
  parseScope,
  peakAxis,
  scopeLink,
  scopeParts,
  scopeReading,
  timeAxis,
} from './scope';
import ScopeBoard from './scope-board.vue';
import { copyTask } from './task';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const setup = ref(parseScope(props.route));
const missing = computed(() =>
  scopeParts.filter((p) => !setup.value.parts.includes(p)),
);
const state = ref<'frozen' | 'idle' | 'running'>('idle');
const axes = { time: timeAxis, peak: peakAxis };
const bases = [1, 2, 4];
const scales = [0.5, 1, 2, 5];
const bestScale = computed(
  () => scales.find((n) => n * 4 >= setup.value.peak) ?? 5,
);
const scale = ref(bestScale.value);
const step = ref(4);
// 变更时基后让待测点留在屏内，采样窗口不会越过课例的 0 至 40 ms。
const start = computed(() =>
  Math.min(
    timeAxis[3] - step.value * 10,
    Math.max(0, setup.value.time - 5 * step.value),
  ),
);
const end = computed(() => start.value + step.value * 10);
const cursor = ref(0);
const reading = computed(() => scopeReading(cursor.value, setup.value.peak));
const clipped = computed(() => Math.abs(reading.value) > 4 * scale.value);
const saved = ref(false);
const answer = ref('');
const history = ref<LabNote[]>([]);
const shared = ref('');
const copied = ref(false);
const check = computed<ReturnType<typeof checkScope>>(() => {
  if (missing.value.length) {
    return { hint: '还需装上' + missing.value.join('、') + '。' };
  }
  if (state.value === 'idle') {
    return { hint: '点击“启动扫描”，观察电流探头采集的周期波形。' };
  }
  if (state.value === 'running') {
    return {
      hint: '按上升过零点同步触发，亮迹慢放。点击“冻结波形”后拖动游标。',
    };
  }
  if (clipped.value) {
    return { hint: '游标处的波形超出屏幕。调大每格电流值，或点“自动量程”。' };
  }
  if (cursor.value !== setup.value.time) {
    return {
      hint:
        '移动游标到 ' + setup.value.time + ' ms，观察波形在零线上方还是下方。',
    };
  }
  return checkScope(setup.value, answer.value);
});
function move(time: number) {
  cursor.value = Math.min(
    end.value,
    Math.max(start.value, snap(timeAxis, time)),
  );
  if (!saved.value) {
    answer.value = '';
  }
}
watch(step, () => move(cursor.value));
function reset(change: Partial<ScopeSetup> = {}) {
  state.value = 'idle';
  setup.value = { ...setup.value, ...change };
  saved.value = false;
  scale.value = bestScale.value;
  step.value = 4;
  move(0);
  copied.value = false;
  shared.value = '';
}
watch(
  () => props.route,
  (route) => reset(parseScope(route)),
);
function toggle(item: string) {
  reset({
    parts: scopeParts.filter(
      (p) => setup.value.parts.includes(p) !== (p === item),
    ),
  });
}
function freeze() {
  state.value = 'frozen';
  move(start.value);
}
function record() {
  const row = check.value.note;
  if (!row || saved.value) {
    return;
  }
  saved.value = true;
  history.value = [
    row,
    ...history.value.filter((item) => item.url !== row.url),
  ].slice(0, 20);
  emit('note', row);
}
function changeSign() {
  const raw = answer.value.trim();
  answer.value = /^[-−－]/.test(raw)
    ? raw.slice(1)
    : '-' + raw.replace(/^\+/, '');
}
async function share() {
  const url = new URL(scopeLink(setup.value), location.href);
  url.search = '';
  shared.value = url.href;
  copied.value = false;
  copied.value = (await copyTask(url.href)) && shared.value === url.href;
}
</script>
<template>
  <section class="scope">
    <header>
      <div>
        <h1>交流示波台</h1>
        <p>从上升过零点计时，比较正负半周的电流方向。</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制链接' : '复制搭建链接' }}
      </button>
    </header>
    <input
      v-if="shared"
      readonly
      aria-label="交流示波台链接"
      :value="shared"
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="parts">
      <button
        v-for="p in scopeParts"
        :key="p"
        :aria-pressed="setup.parts.includes(p)"
        @click="toggle(p)"
      >
        <ItemIcon :name="p" />{{ p }}
      </button>
      <button
        v-if="missing.length"
        class="complete primary"
        @click="reset({ parts: [...scopeParts] })"
      >
        补齐 {{ missing.length }} 件
      </button>
    </div>
    <div class="bench">
      <article>
        <template v-if="!missing.length">
          <div class="controls">
            <strong>50 Hz · 正弦交流</strong>
            <button
              v-if="state === 'running'"
              class="freeze primary"
              @click="freeze"
            >
              冻结波形
            </button>
            <button v-else class="run primary" @click="state = 'running'">
              {{ state === 'idle' ? '启动扫描' : '重新扫描' }}
            </button>
            <button @click="reset()">复位</button>
          </div>
          <ScopeBoard
            :state="state"
            :cursor="cursor"
            :peak="setup.peak"
            :start="start"
            :step="step"
            :scale="scale"
            @move="move"
          />
          <div class="controls">
            <label
              >时基<select v-model.number="step" aria-label="时基">
                <option v-for="n in bases" :key="n" :value="n">
                  {{ n }} ms/格
                </option>
              </select></label
            >
            <label
              >电流刻度<select v-model.number="scale" aria-label="电流刻度">
                <option v-for="n in scales" :key="n" :value="n">
                  {{ n }} A/格
                </option>
              </select></label
            >
            <button @click="scale = bestScale">自动量程</button>
          </div>
          <label v-if="state === 'frozen'" class="readout">
            游标 {{ cursor.toFixed(1) }} ms
            <strong>{{
              clipped ? '超量程' : `${reading.toFixed(3)} A`
            }}</strong>
            <input
              type="range"
              aria-label="读数游标"
              :min="start"
              :max="end"
              :step="timeAxis[5]"
              :value="cursor"
              @input="move(($event.target as HTMLInputElement).valueAsNumber)"
            />
          </label>
          <p v-if="setup.peak > 4 * scale">
            峰值超过当前量程，波峰或波谷可能超出屏幕。
          </p>
        </template>
        <p v-if="state !== 'frozen'" class="message" role="status">
          {{ check.hint }}
        </p>
      </article>
      <aside>
        <h2>设置取样条件</h2>
        <label v-for="(axis, key) in axes" :key="key">
          {{ key === 'time' ? '取样时间' : '电流峰值' }}
          <strong>{{ shown(setup[key], axis[1]) }}</strong>
          <input
            type="range"
            :aria-label="axis[0]"
            :min="axis[2]"
            :max="axis[3]"
            :step="axis[5] ?? 1"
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
        <h2>读取 {{ setup.time }} ms 处的电流</h2>
        <p>
          冻结后拖动波形上的金色游标，或用方向键每次移动 0.5
          ms。零线上方为正，下方为负。
        </p>
        <template v-if="state === 'frozen'">
          <div class="controls">
            <label
              >瞬时电流<input
                v-model="answer"
                type="text"
                inputmode="decimal"
                aria-label="瞬时电流"
                :disabled="saved"
                @keyup.enter="record"
              />A</label
            >
            <button
              aria-label="切换正负号"
              :disabled="saved"
              @click="changeSign"
            >
              ±
            </button>
          </div>
          <p class="message" role="status">
            {{
              saved ? '已记录。保持峰值不变，换一个取样时刻再试。' : check.hint
            }}
          </p>
          <button
            class="record primary"
            :disabled="saved || !check.note"
            @click="record"
          >
            {{ saved ? '已记录' : '记录本次' }}
          </button>
          <p v-if="saved">
            相邻两个上升过零点相隔 20 ms。时间增加 10
            ms，瞬时电流变为原来的相反数。
          </p>
        </template>
      </aside>
    </div>
    <section v-if="history.length" class="history">
      <h2>示波记录</h2>
      <button
        v-for="row in history"
        :key="row.url"
        @click="reset(parseScope(row.url.slice(1)))"
      >
        <span>{{ row.condition }}</span><strong>{{ row.result }}</strong
        >复现 ↗
      </button>
    </section>
  </section>
</template>
<style scoped>
.scope,
article,
aside,
.history,
.bench {
  display: grid;
  gap: 12px;
  align-content: start;
  min-width: 0;
}

.scope {
  padding: 16px 0;
  font-variant-numeric: tabular-nums;
}

header,
.parts,
.controls,
label,
button {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

header,
.history button,
aside > label,
.readout {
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

button,
select,
input[type='text'],
input[readonly] {
  min-width: 0;
  padding: 8px 10px;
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

button.primary,
button[aria-pressed='true'] {
  color: var(--ivory);
  background: var(--accent);
  border-color: var(--accent);
}

button:enabled:hover {
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.55;
}

input[type='range'] {
  width: 100%;
  min-height: 26px;
  margin: 0;
  accent-color: var(--accent);
  cursor: pointer;
}

input[type='text'] {
  width: 7em;
}

.bench {
  grid-template-columns: minmax(0, 1fr) minmax(285px, 32%);
}

article,
aside {
  padding: 14px;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

.controls > strong {
  margin-inline-end: auto;
}

.message,
.readout {
  padding: 10px 12px;
  color: var(--ink);
  background: var(--mint);
  border-radius: var(--small);
}

.readout strong {
  font-size: 20px;
  color: var(--accent);
}

.record {
  justify-content: center;
}

@media (max-width: 940px) {
  .bench {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 600px) {
  article,
  aside {
    padding: 8px;
  }

  .parts button {
    padding: 7px;
  }

  .controls > strong {
    width: 100%;
  }
}
</style>
