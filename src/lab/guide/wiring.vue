<script setup lang="ts">
import type { Board } from '../wiring/board';

import { ref } from 'vue';

import { numberText } from '../course/topic';
import WiringBench from '../wiring/bench.vue';
import { goals } from '../wiring/board';
import WiringControls from '../wiring/controls.vue';
import { useWiring } from '../wiring/use-wiring';

const props = defineProps<{ route: string }>();
const question = ref('');
const hint = ref('');
const records = ref<{ board: Board; text: string }[]>([]);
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
const target = props.route.split('/')[2] ?? '';
setGoal(
  Object.hasOwn(goals, target) ? (target as keyof typeof goals) : 'series',
);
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
  records.value.unshift({
    board: b,
    text:
      b.volts +
      ' V · 总电流 ' +
      numberText(r.total) +
      ' A · 甲灯 ' +
      numberText(r.power) +
      ' W · 乙灯 ' +
      numberText(r.otherPower) +
      ' W',
  });
}
</script>
<template>
  <section v-if="board && reading" class="wire">
    <h1>自由接线</h1>
    <p>
      {{ question }} 可选「空台接线」自行搭建。改接导线时模拟开关会自动断开。
    </p>
    <div class="surface">
      <div class="diy-preview">
        <WiringBench
          active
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
    <div class="measure" role="status">
      <div>
        <b>{{ reading.status }}</b> {{ hint || reading.tip }}
        <p v-if="!reading.short">
          总电流 {{ numberText(reading.total) }} A 甲灯
          {{ numberText(reading.power) }} W 乙灯
          {{ numberText(reading.otherPower) }} W
        </p>
      </div>
      <button :disabled="reading.short" @click="record">记录接法</button>
    </div>
    <button
      v-for="(row, i) in records"
      :key="i"
      class="row"
      @click="
        replayBoard(row.board);
        hint = '';
      "
    >
      {{ row.text }} 复现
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
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
  margin: 14px 0;
  overflow: auto;
}
.diy-preview {
  position: relative;
  height: clamp(340px, 51vh, 650px);
  min-width: 660px;
  background: linear-gradient(150deg, var(--mint), var(--ivory));
}
.surface :deep(.circuit-controls) {
  min-width: 660px;
}
.measure {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 16px;
}
.measure b,
.measure p {
  color: var(--accent);
  font-weight: 700;
}
.measure button,
.row {
  font: inherit;
  background: var(--accent);
  border: 0;
  border-radius: var(--small);
  padding: 8px 15px;
  color: var(--ivory);
  cursor: pointer;
}
.row {
  display: block;
  margin-bottom: 6px;
  color: var(--ink);
  background: var(--mint);
}
</style>
