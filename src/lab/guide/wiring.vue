<script setup lang="ts">
import type { Board } from '../wiring/board';
import type { LabNote } from './notebook';

import { computed, ref, watch } from 'vue';

import { shown } from '../course/topic';
import WiringBench from '../wiring/bench.vue';
import { goals } from '../wiring/board';
import WiringControls from '../wiring/controls.vue';
import DialView from '../wiring/dials.vue';
import { dials, freshEstimate, readingNote } from '../wiring/reading';
import { circuitData } from '../wiring/record';
import { useWiring } from '../wiring/use-wiring';
import { noteCondition } from './notebook';
import { distribution, parseWiring, wiringItems, wiringLink } from './wiring';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const question = ref('');
const hint = ref('');
const records = ref<{ board: Board; note: string; text: string }[]>([]);
const inspecting = ref(false);
const estimate = ref(freshEstimate());
const shareUrl = ref('');
const copied = ref(false);
const {
  board,
  reading,
  highlight,
  showCurrent,
  history,
  cutting,
  slide,
  edit,
  undo,
  remember,
  resetBoard,
  setGoal,
  replayBoard,
} = useWiring('diy', question);
const initial = parseWiring(props.route);
setGoal(initial.board.goal);
replayBoard(initial.board);
remember();
const items = computed(() =>
  board.value ? wiringItems(board.value, initial.picked) : undefined,
);
const energy = computed(() =>
  board.value && reading.value
    ? distribution(board.value, reading.value)
    : undefined,
);
const meters = computed(() =>
  reading.value ? dials(reading.value, estimate.value) : [],
);
const mayCheck = computed(() =>
  meters.value.some((m) => !m.unavailable && m.filled),
);
watch(board, () => {
  estimate.value = freshEstimate();
  hint.value = '';
  shareUrl.value = '';
  copied.value = false;
});
async function share() {
  if (!board.value) {
    return;
  }
  const url = new URL(wiringLink(board.value), location.href).href;
  shareUrl.value = url;
  try {
    await navigator.clipboard.writeText(url);
    copied.value = shareUrl.value === url;
  } catch {
    // 教室浏览器可能禁用剪贴板，仍可手动复制链接。
  }
}
function change(next: Board) {
  hint.value = '';
  edit(next);
}
function record() {
  const r = reading.value;
  const b = board.value;
  if (!r || !b || r.short) {
    return;
  }
  const data = circuitData(b);
  const row = {
    board: b,
    text: data.join(' · '),
    note: [
      `甲灯 ${shown(r.power, 'W')}`,
      `乙灯 ${shown(r.otherPower, 'W')}`,
      readingNote(r, estimate.value),
    ]
      .filter(Boolean)
      .join(' · '),
  };
  records.value.unshift(row);
  const url = wiringLink(b);
  emit('note', {
    url,
    condition: noteCondition(url),
    result: [...data.slice(2), row.note].join(' · '),
  });
}
</script>
<template>
  <section v-if="board && reading" class="wire">
    <header>
      <h1>自由接线</h1>
      <button @click="share">复制接线链接</button>
    </header>
    <label v-if="shareUrl" class="share">
      {{
        copied
          ? '已复制，学生打开即可还原接线、开关与阻值'
          : '请选择并复制接线链接'
      }}
      <input
        readonly
        :value="shareUrl"
        @focus="($event.target as HTMLInputElement).select()"
      />
    </label>
    <p v-if="initial.invalid" role="alert">
      接线地址不完整，已改用双灯串联示例。
    </p>
    <p>
      {{ goals[board.goal][1] }}
      可选「空台接线」自行搭建。改接导线时模拟开关会自动断开。
    </p>
    <div v-if="items && initial.picked.length" class="inventory">
      <p>所选器材中已接线的有 {{ items.used.join('、') || '零种' }}。</p>
      <p v-if="items.extra.length">
        实验台补充了 {{ items.extra.join('、') }}。
      </p>
      <small>按器材种类匹配，数量根据当前接线计算。</small>
    </div>
    <div class="surface">
      <div v-show="!inspecting" class="diy-preview">
        <WiringBench
          :active="!inspecting"
          :board="board"
          :cutting="cutting"
          :highlight="highlight"
          :masked="false"
          :reading="reading"
          :show-current="showCurrent"
          @change="change"
          @slide="slide"
          @hint="hint = $event"
        />
      </div>
      <div v-if="inspecting" class="diy-preview">
        <DialView :reading="reading" :estimate="estimate" />
      </div>
      <WiringControls
        v-model:highlight="highlight"
        v-model:cutting="cutting"
        v-model:show-current="showCurrent"
        :board="board"
        :can-undo="history.length > 0"
        scene="diy"
        @edit="change"
        @goal="setGoal"
        @slide="slide"
        @undo="undo"
        @remember="remember"
        @restore="resetBoard()"
      />
    </div>
    <div class="reading">
      <button :aria-pressed="inspecting" @click="inspecting = !inspecting">
        {{ inspecting ? '回到接线台' : '放大表盘，练习估读' }}
      </button>
      <template v-if="inspecting">
        <label v-for="m in meters" :key="m.unit">
          {{ m.name }}
          <small v-if="m.unavailable">{{ m.unavailable }}</small>
          <template v-else>
            <input
              v-model="estimate[m.unit]"
              inputmode="decimal"
              :aria-label="`${m.name}估读`"
              @input="estimate.checked = false"
            />
            {{ m.unit }}
            <small v-if="estimate.checked">{{ m.comment }}</small>
          </template>
        </label>
        <button :disabled="!mayCheck" @click="estimate.checked = true">
          核对读数
        </button>
      </template>
    </div>
    <div class="measure" role="status">
      <div>
        <b>{{ reading.status }}</b> {{ hint || reading.tip }}
        <p v-if="!reading.short && (!inspecting || estimate.checked)">
          总电流 {{ shown(reading.total, 'A') }} · 电源输出
          {{ shown(board.volts * reading.total, 'W') }}
        </p>
      </div>
      <button
        :disabled="reading.short || (inspecting && !estimate.checked)"
        @click="record"
      >
        记录接法
      </button>
      <div
        v-if="energy && !reading.short && (!inspecting || estimate.checked)"
        class="power"
      >
        <div v-for="load in energy.loads" :key="load.name">
          <b>{{ load.name }} · {{ shown(load.watts, 'W') }}</b>
          <span>{{ shown(load.amps, 'A') }}</span>
          <div class="track">
            <i :style="{ width: `${load.percent}%` }"></i>
          </div>
          <small>{{
            energy.watts > 0
              ? `占输出功率 ${load.percent.toFixed(1)}%`
              : '无功率输出'
          }}</small>
        </div>
        <small
          >按定值电阻模拟灯丝，亮度随功率变化。理想导线、开关与电表不消耗电能。</small
        >
      </div>
    </div>
    <h2 v-if="records.length">实验记录 · {{ records.length }} 组</h2>
    <button
      v-for="(row, i) in records"
      :key="i"
      class="row"
      @click="
        replayBoard(row.board);
        hint = '';
      "
    >
      {{ row.text }}<br />
      {{ row.note }} · <b>复现接法</b>
    </button>
  </section>
</template>
<style scoped>
.wire {
  padding-top: 16px;
}

.wire h1 {
  font-size: 26px;
}

.surface,
.measure {
  margin: 14px 0;
  overflow: auto;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

.diy-preview {
  position: relative;
  min-width: 660px;
  height: clamp(340px, 51vh, 650px);
  background: linear-gradient(150deg, var(--mint), var(--ivory));
}

.surface :deep(.circuit-controls) {
  min-width: 660px;
}

header,
.reading,
.measure {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
}

.measure,
.inventory {
  padding: 16px;
}

.inventory {
  margin-top: 10px;
  background: var(--mint);
  border-radius: var(--small);
}

.wire small {
  color: var(--muted);
}

.share input,
.reading input {
  width: 6em;
  padding: 6px 10px;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.share input {
  width: 100%;
}

.power {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  width: 100%;
}

.power > small {
  grid-column: 1 / -1;
}

.power span {
  display: block;
}

.track,
.track i {
  height: 8px;
  background: var(--line);
  border-radius: var(--small);
}

.track i {
  display: block;
  background: var(--accent);
}

@media (max-width: 620px) {
  .power {
    grid-template-columns: 1fr;
  }

  .power span {
    float: right;
  }
}

.measure b,
.measure p {
  font-weight: 700;
  color: var(--accent);
}

header button,
.reading button,
.measure button,
.row {
  padding: 8px 15px;
  font: inherit;
  color: var(--ivory);
  cursor: pointer;
  background: var(--accent);
  border: 0;
  border-radius: var(--small);
}

.row {
  display: block;
  margin-bottom: 6px;
  color: var(--ink);
  text-align: left;
  background: var(--mint);
}

button:disabled {
  cursor: default;
  opacity: 0.55;
}
</style>
