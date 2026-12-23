<script setup lang="ts">
import type { Trial } from './lesson-log';

import { computed, onDeactivated, ref, watch } from 'vue';

import { canHearAnswer, useListening } from '../acoustics/audio';
import AcousticsBench from '../acoustics/bench.vue';
import {
  stamp as acousticsStamp,
  tasks as acousticsTasks,
} from '../acoustics/model';
import { acousticsContrast, acousticsView } from '../acoustics/record';
import CalorimeterBench from '../calorimeter/bench.vue';
import {
  stamp as calorimeterStamp,
  tasks as calorimeterTasks,
} from '../calorimeter/model';
import { calorimeterContrast, calorimeterView } from '../calorimeter/record';
import RustBench from '../corrosion/bench.vue';
import { dailyView } from '../corrosion/record';
import DropBench from '../drop/bench.vue';
import { stamp as dropStamp, tasks as dropTasks } from '../drop/model';
import { dropContrast, dropView } from '../drop/record';
import CellBench from '../electrochem/bench.vue';
import { cellContrast, cellView, stamp } from '../electrochem/record';
import ImpactBench from '../impact/bench.vue';
import { range as impactRange } from '../impact/draw';
import { peak as impactPeak, seconds as impactSeconds } from '../impact/model';
import { impactContrast, impactView } from '../impact/record';
import KineticsBench from '../kinetics/bench.vue';
import {
  stamp as kineticsStamp,
  tasks as kineticsTasks,
} from '../kinetics/model';
import { kineticsContrast, kineticsView } from '../kinetics/record';
import RayBench from '../ray/bench.vue';
import { medium as rayMedium } from '../ray/model';
import TapeBench from '../ticker/bench.vue';
import { seconds } from '../ticker/model';
import { contrast, tickView } from '../ticker/record';
import { entryColumns, entryData } from './lesson-log';
import { usePlayback } from './use-playback';

const props = defineProps<{
  columns: string[];
  images: string[];
  trials: Trial[];
}>();
defineEmits<{ close: []; replay: [index: number] }>();
const { channel, unavailable, listen, stop } = useListening();
onDeactivated(stop);
const left = ref(0);
const right = ref(props.trials.length - 1);
const tick = ref(-1);
const soundRuns = computed(() => {
  const a = props.trials[left.value]?.acoustics;
  const b = props.trials[right.value]?.acoustics;
  return a && b && a.task === b.task ? { a, b } : undefined;
});
const heatRuns = computed(() => {
  const a = props.trials[left.value]?.calorimeter;
  const b = props.trials[right.value]?.calorimeter;
  return a && b && a.task === b.task ? { a, b } : undefined;
});
const flights = computed(() => {
  const a = props.trials[left.value]?.drop;
  const b = props.trials[right.value]?.drop;
  return a && b && a.task === b.task ? { a, b } : undefined;
});
const runs = computed(() => {
  const a = props.trials[left.value]?.kinetics;
  const b = props.trials[right.value]?.kinetics;
  return a && b && a.task === b.task ? { a, b } : undefined;
});
const impacts = computed(() => {
  const a = props.trials[left.value]?.impact;
  const b = props.trials[right.value]?.impact;
  return a && b && a.task === b.task
    ? { a, b, extent: impactRange(a, b) }
    : undefined;
});
function timeLabel(n: number) {
  if (soundRuns.value) {
    return acousticsStamp(soundRuns.value.a, n);
  }
  if (heatRuns.value) {
    return calorimeterStamp(heatRuns.value.a, n);
  }
  if (flights.value) {
    return dropStamp(flights.value.a, n);
  }
  if (runs.value) {
    return kineticsStamp(runs.value.a, n);
  }
  const time = impacts.value ? impactSeconds(n) : seconds(n);
  return time.toFixed(2) + ' s';
}
const sharedTicks = computed(() => {
  if (soundRuns.value) {
    return Math.min(soundRuns.value.a.seen, soundRuns.value.b.seen);
  }
  if (heatRuns.value) {
    return Math.min(heatRuns.value.a.seen, heatRuns.value.b.seen);
  }
  if (flights.value) {
    return Math.min(flights.value.a.seen, flights.value.b.seen);
  }
  if (runs.value) {
    return Math.min(runs.value.a.seen, runs.value.b.seen);
  }
  if (impacts.value) {
    return Math.min(impacts.value.a.reached, impacts.value.b.reached);
  }
  const a = props.trials[left.value]?.tape;
  const b = props.trials[right.value]?.tape;
  return a && b ? Math.min(a.tick, b.tick) : 0;
});
const replay = usePlayback<number>(
  tick,
  160,
  (n) => n < 0 || n >= sharedTicks.value,
  (n) => n + 1,
);
const { phase, playing } = replay;
onDeactivated(replay.pause);
function toggle() {
  if (tick.value >= sharedTicks.value) {
    tick.value = 0;
  }
  replay.play();
}
const motionHint = computed(() => {
  if (soundRuns.value && reveal.value) {
    return acousticsContrast(soundRuns.value.a, soundRuns.value.b, tick.value);
  }
  if (heatRuns.value && reveal.value) {
    return calorimeterContrast(heatRuns.value.a, heatRuns.value.b, tick.value);
  }
  if (flights.value && reveal.value) {
    return dropContrast(flights.value.a, flights.value.b, tick.value);
  }
  if (runs.value && reveal.value) {
    return kineticsContrast(runs.value.a, runs.value.b, tick.value);
  }
  if (impacts.value && reveal.value) {
    return impactContrast(impacts.value.a, impacts.value.b, tick.value);
  }
  const a = props.trials[left.value]?.tape;
  const b = props.trials[right.value]?.tape;
  return a && b && tick.value >= 0 && reveal.value
    ? contrast(a, b, tick.value)
    : '';
});
const day = ref(0);
const interval = ref(-1);
const common = computed(() => {
  const a = props.trials[left.value]?.cell;
  const b = props.trials[right.value]?.cell;
  if (a && b && a.task === b.task) {
    return { max: Math.min(a.history.length, b.history.length), sample: a };
  }
  return undefined;
});
const chemicalHint = computed(() => {
  const b = props.trials[right.value]?.cell;
  return common.value && b && reveal.value
    ? cellContrast(common.value.sample, b, interval.value)
    : '';
});
const timed = usePlayback<number>(
  interval,
  1100,
  (n) => n < 0 || n >= (common.value?.max ?? 0),
  (n) => n + 1,
);
onDeactivated(timed.pause);
function runBoth() {
  if (interval.value === (common.value?.max ?? 0)) {
    interval.value = 0;
  }
  timed.play();
}
const reveal = ref(true);
const sharedDays = computed(() => {
  const a = props.trials[left.value]?.corrosion;
  const b = props.trials[right.value]?.corrosion;
  return a && b && a.task === b.task ? Math.min(a.day, b.day) : 0;
});
watch([left, right, reveal], () => {
  stop();
  replay.pause();
  timed.pause();
  interval.value = -1;
  day.value = 0;
  tick.value = -1;
});
watch(tick, (n, old) => {
  if (n === 0 || old < 0) {
    stop();
  }
});
const pair = computed(() =>
  [left.value, right.value].map((index) => {
    const trial = props.trials[index]!;
    const cell =
      trial.cell && reveal.value
        ? cellView(trial.cell, interval.value)
        : undefined;
    const soundRun =
      trial.acoustics && reveal.value
        ? acousticsView(trial.acoustics, tick.value)
        : undefined;
    const heatRun =
      trial.calorimeter && reveal.value
        ? calorimeterView(trial.calorimeter, tick.value)
        : undefined;
    const flight =
      trial.drop && reveal.value ? dropView(trial.drop, tick.value) : undefined;
    const run =
      trial.kinetics && reveal.value
        ? kineticsView(trial.kinetics, tick.value)
        : undefined;
    const collision =
      trial.impact && reveal.value
        ? impactView(trial.impact, tick.value)
        : undefined;
    const strip =
      trial.tape && reveal.value ? tickView(trial.tape, tick.value) : undefined;
    const frame =
      trial.corrosion && reveal.value
        ? dailyView(trial.corrosion, day.value)
        : undefined;
    return {
      trial,
      index,
      image: props.images[index],
      frame,
      soundRun,
      heatRun,
      flight,
      run,
      collision,
      strip,
      cell,
      data:
        soundRun?.data ??
        heatRun?.data ??
        flight?.data ??
        run?.data ??
        collision?.data ??
        cell?.data ??
        strip?.data ??
        frame?.data ??
        entryData(trial),
      headings:
        soundRun?.columns ??
        heatRun?.columns ??
        flight?.columns ??
        run?.columns ??
        collision?.columns ??
        cell?.columns ??
        strip?.columns ??
        frame?.columns ??
        entryColumns(trial, props.columns),
    };
  }),
);
const changed = computed(() =>
  props.columns.map(
    (_, i) => pair.value[0]?.data[i] !== pair.value[1]?.data[i],
  ),
);
const same = computed(
  () => pair.value[0]?.trial.question === pair.value[1]?.trial.question,
);
</script>
<template>
  <section class="paired" aria-label="双组同屏">
    <div class="pair-bar">
      <h2>双组同屏</h2>
      <template v-if="common?.max && reveal">
        <button
          @click="
            timed.pause();
            interval = interval < 0 ? 0 : -1;
          "
        >
          {{ interval < 0 ? '分段对照' : '回到作答' }}
        </button>
        <button
          v-if="interval >= 0"
          :aria-pressed="timed.playing.value"
          @click="runBoth"
        >
          {{ timed.playing.value ? '暂停对照' : '同步推进' }}
        </button>
        <label v-if="interval >= 0" class="timeline">
          {{ stamp(common.sample, interval)
          }}<input
            v-model.number="interval"
            type="range"
            min="0"
            :max="common.max"
            aria-label="共同观察进度"
            @input="timed.pause"
          />{{ stamp(common.sample, common.max) }}
        </label>
        <span v-else>比较同一进度下两组金属片的变化</span>
      </template>
      <template v-else-if="sharedTicks && reveal">
        <button
          @click="
            replay.pause();
            tick = tick >= 0 ? -1 : 0;
          "
        >
          {{ tick >= 0 ? '回到作答' : '同步回放' }}
        </button>
        <button v-if="tick >= 0" :aria-pressed="playing" @click="toggle">
          <template v-if="playing">暂停回放</template
          ><template v-else>{{
            runs || flights || heatRuns || soundRuns ? '一起观察' : '一起发车'
          }}</template>
        </button>
        <label v-if="tick >= 0" class="timeline"
          >{{ timeLabel(tick)
          }}<input
            v-model.number="tick"
            type="range"
            min="0"
            :max="sharedTicks"
            aria-label="两组共同回放时刻"
            @input="replay.pause"
          />{{ timeLabel(sharedTicks) }}</label
        >
        <button
          v-if="impacts && tick >= 0"
          @click="
            replay.pause();
            tick = impactPeak;
          "
        >
          力峰
        </button>
        <span v-if="tick < 0 && soundRuns">比较现场声与按记录推算的声音</span
        ><span v-else-if="tick < 0 && heatRuns">同一时刻的两组温度</span
        ><span v-else-if="tick < 0 && flights">比较相同时刻的两组落体</span
        ><span v-else-if="tick < 0 && runs">同一时刻比较两组乙瓶</span
        ><span v-else-if="tick < 0">{{
          impacts ? '同一时刻比较两组碰撞' : '在同一时刻比较车头位置和纸带'
        }}</span>
      </template>
      <template v-else-if="sharedDays > 1 && reveal">
        <button @click="day = day ? 0 : 1">
          {{ day ? '回到作答' : '逐日对照' }}
        </button>
        <label v-if="day" class="timeline"
          >第 {{ day }} 天<input
            v-model.number="day"
            type="range"
            min="1"
            :max="sharedDays"
            aria-label="两组共同观察日"
          />共 {{ sharedDays }} 天</label
        >
        <span v-else>比较两组的操作过程</span>
      </template>
      <span v-else>对比两次实验，找出改变的条件</span>
      <button @click="reveal = !reveal">
        {{ reveal ? '隐藏读数' : '揭晓读数' }}
      </button>
      <button class="close" @click="$emit('close')">返回记录</button>
    </div>
    <h3 v-if="chemicalHint">{{ chemicalHint }}</h3>
    <h3 v-else-if="motionHint">{{ motionHint }}</h3>
    <h3 v-else-if="same">{{ pair[0]?.trial.question }}</h3>
    <div class="sides">
      <div
        class="side"
        v-for="(
          {
            trial,
            index,
            image,
            data,
            frame,
            soundRun,
            heatRun,
            flight,
            run,
            collision,
            strip,
            cell: chemistry,
            headings,
          },
          side
        ) in pair"
        :key="side"
      >
        <div class="title">
          <select
            :value="index"
            :aria-label="side ? '右侧记录' : '左侧记录'"
            @change="
              side
                ? (right = Number(($event.target as HTMLSelectElement).value))
                : (left = Number(($event.target as HTMLSelectElement).value))
            "
          >
            <option
              v-for="(row, i) in trials"
              :key="i"
              :value="i"
              :disabled="i === (side ? left : right)"
            >
              {{ i + 1 }} · {{ row.group }}
            </option>
          </select>
          <template v-if="trial.acoustics">
            <small v-if="unavailable">声音不可用</small>
            <template v-else>
              <button
                :aria-pressed="channel === `real${index}`"
                @click="listen(trial.acoustics, 'actual', `real${index}`)"
              >
                {{ channel === `real${index}` ? '停止' : '听现场' }}
              </button>
              <button
                v-if="reveal && tick < 0"
                :aria-pressed="channel === `estimate${index}`"
                @click="listen(trial.acoustics, 'estimate', `estimate${index}`)"
              >
                {{ channel === `estimate${index}` ? '停止' : '听记录' }}
              </button>
              <button
                v-if="reveal && tick < 0 && canHearAnswer(trial.acoustics)"
                :aria-pressed="channel === `student${index}`"
                @click="listen(trial.acoustics, 'student', `student${index}`)"
              >
                {{ channel === `student${index}` ? '停止' : '听作答' }}
              </button>
            </template>
          </template>
          <button @click="$emit('replay', index)">复现实验 →</button>
        </div>
        <p v-if="!same">{{ trial.question }}</p>
        <div class="photo">
          <CellBench
            v-if="chemistry"
            :state="chemistry.state"
            :active="false"
            show="history"
          />
          <CellBench
            v-else-if="trial.cell && !reveal"
            :state="trial.cell"
            :active="false"
            show="question"
          />
          <AcousticsBench
            v-else-if="soundRun"
            :state="soundRun.state"
            :phase="phase"
            :active="false"
            show="history"
          />
          <AcousticsBench
            v-else-if="trial.acoustics && !reveal"
            :state="trial.acoustics"
            :active="false"
            show="question"
          />
          <CalorimeterBench
            v-else-if="heatRun"
            :state="heatRun.state"
            :phase="phase"
            :active="false"
            show="history"
          />
          <CalorimeterBench
            v-else-if="trial.calorimeter && !reveal"
            :state="trial.calorimeter"
            :active="false"
            show="question"
          />
          <DropBench
            v-else-if="flight"
            :state="flight.state"
            :phase="phase"
            :active="false"
            show="history"
          />
          <DropBench
            v-else-if="trial.drop && !reveal"
            :state="trial.drop"
            :active="false"
            show="question"
          />
          <KineticsBench
            v-else-if="run"
            :state="run.state"
            :phase="phase"
            :active="false"
            show="history"
          />
          <KineticsBench
            v-else-if="trial.kinetics && !reveal"
            :state="trial.kinetics"
            :active="false"
            show="question"
          />
          <ImpactBench
            v-else-if="collision"
            :state="collision.state"
            :extent="impacts?.extent"
            :phase="phase"
            :active="false"
            show="history"
          />
          <ImpactBench
            v-else-if="trial.impact && !reveal"
            :state="trial.impact"
            :extent="impacts?.extent"
            :active="false"
            show="question"
          />
          <TapeBench
            v-else-if="strip"
            :state="strip.state"
            :phase="phase"
            :active="false"
            show="history"
          />
          <TapeBench
            v-else-if="trial.tape && !reveal"
            :state="trial.tape"
            :active="false"
            show="question"
          />
          <RustBench
            v-else-if="frame"
            :state="frame.state"
            :active="false"
            show="history"
          />
          <RustBench
            v-else-if="trial.corrosion && !reveal"
            :state="trial.corrosion"
            :active="false"
            show="question"
          />
          <RayBench
            v-else-if="trial.ray && !reveal"
            :state="trial.ray"
            :active="false"
            show="question"
          />
          <img
            v-else-if="image"
            :src="image"
            :alt="`${trial.group}实验记录画面`"
          />
          <span v-else>这次记录没有截图，可点「复现实验」查看装置。</span>
        </div>
        <div class="explain">
          <p v-if="trial.cell && !reveal">
            <b>初始装置</b>第一段结束时，两组会有什么不同？
          </p>
          <p v-else-if="trial.acoustics && !reveal">
            <b>预测</b>{{ acousticsTasks[trial.acoustics.task]?.[1] }}
          </p>
          <p v-else-if="trial.calorimeter && !reveal">
            <b>预测</b>{{ calorimeterTasks[trial.calorimeter.task]?.[1] }}
          </p>
          <p v-else-if="trial.drop && !reveal">
            <b>预测</b>{{ dropTasks[trial.drop.task]?.[1] }}
          </p>
          <p v-else-if="trial.kinetics && !reveal">
            <b>预测</b>{{ kineticsTasks[trial.kinetics.task]?.[1] }}
          </p>
          <p v-else-if="trial.impact && !reveal">
            <b>预测</b>两车会相撞吗？先比较质量和初速度。
          </p>
          <p v-else-if="trial.tape && !reveal">
            <b>预测</b>同一时刻，哪辆车走得更远？观察拉力、阻力和车上的砝码。
          </p>
          <p v-else-if="trial.corrosion && !reveal">
            <b>初始装置</b>经过
            {{ trial.corrosion.day }} 天，实验结果可能有哪些不同？
          </p>
          <p v-else-if="trial.ray && !reveal">
            <b>{{ rayMedium(trial.ray) }}</b>观察量角起点，预测出射方向。
          </p>
          <p
            v-else-if="
              !soundRun &&
              !heatRun &&
              !flight &&
              !run &&
              !collision &&
              !chemistry &&
              !frame &&
              !strip
            "
          >
            <b>猜想</b>{{ trial.prediction || '未填写' }}
          </p>
          <template v-if="reveal">
            <div class="values">
              <div
                v-for="(cell, j) in data"
                :key="j"
                :class="{ delta: changed[j] }"
              >
                <small
                  >{{ headings[j] }}{{ changed[j] ? ' · 不同' : '' }}</small
                >
                <strong>{{ cell }}</strong>
              </div>
            </div>
            <p
              v-if="
                !soundRun &&
                !heatRun &&
                !flight &&
                !run &&
                !collision &&
                !chemistry &&
                !frame &&
                !strip &&
                trial.thought
              "
            >
              <b>观察</b>{{ trial.thought }}
            </p>
            <p
              v-if="
                !soundRun &&
                !heatRun &&
                !flight &&
                !run &&
                !collision &&
                !chemistry &&
                !frame &&
                !strip &&
                trial.note
              "
            >
              <b>点评</b>{{ trial.note }}
            </p>
          </template>
        </div>
      </div>
    </div>
  </section>
</template>
<style scoped>
.paired {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
  overflow-wrap: anywhere;
}

.pair-bar,
.title {
  display: flex;
  gap: 14px;
  align-items: center;
}

.pair-bar {
  padding: 10px 18px;
  color: var(--ivory);
  background: var(--ink);
  border-radius: var(--small);
}

h2,
h3,
p {
  margin: 0;
}

h2 {
  font-size: 1.25em;
}

h3 {
  flex-shrink: 0;
  max-height: 3em;
  overflow: auto;
  text-align: center;
}

.timeline {
  display: flex;
  flex: 1;
  gap: 14px;
  align-items: center;
  font-weight: bold;
  white-space: nowrap;
}

.timeline input {
  flex: 1;
  min-width: 50px;
  accent-color: var(--gold);
  cursor: pointer;
}

.pair-bar span {
  margin-right: auto;
}

button,
select {
  min-width: 0;
  max-width: 70%;
  padding: 7px 14px;
  font: inherit;
  font-weight: 700;
  color: var(--accent);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.close {
  color: var(--ink);
  background: var(--gold);
}

.title button[aria-pressed='true'] {
  color: var(--ink);
  background: var(--gold);
}

.title:has(button[aria-pressed]) {
  gap: clamp(3px, 0.55vw, 12px);
  padding-inline: 9px;
}

.title:has(button[aria-pressed]) button {
  padding-inline: 7px;
  white-space: nowrap;
}

.title:has(button[aria-pressed]) select {
  flex: 1;
}

button:hover {
  background: var(--mint);
}

.sides {
  display: grid;
  flex: 1;
  grid-template-rows: auto auto minmax(215px, 1fr) auto;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 18px;
  min-height: 0;
  overflow: auto;
}

.side {
  display: grid;
  grid-template-rows: subgrid;
  grid-row: 1/-1;
  min-height: 0;
  overflow: auto;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

.title {
  justify-content: space-between;
  padding: 10px 16px;
}

.title select {
  font-size: 1.12em;
  background: var(--mint);
}

.side > p {
  padding: 0 16px 8px;
}

.photo {
  --grid: rgb(51 104 98 / 8%);

  position: relative;
  display: grid;
  grid-row: 3;
  place-items: center;
  min-height: 215px;
  background-color: rgb(245 244 235);
  background-image:
    linear-gradient(var(--grid) 1px, transparent 1px),
    linear-gradient(90deg, var(--grid) 1px, transparent 1px);
  background-size: 18px 18px;
  border-block: 1px solid var(--line);
}

img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.explain {
  display: grid;
  flex-shrink: 0;
  grid-row: 4;
  gap: 10px;
  align-content: start;
  max-height: max(167px, 27vh);
  padding: 12px 16px;
  overflow: auto;
}

.explain b {
  margin-right: 12px;
  color: var(--accent);
}

.values {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}

.values div {
  padding: 8px;
  background: var(--mint);
  border-radius: var(--small);
}

.values .delta {
  background: rgb(255 236 196);
}

strong {
  display: block;
  font-size: 1.05em;
  white-space: pre-line;
}

small {
  font-size: 0.85em;
  color: var(--muted);
}

@media (max-height: 780px) {
  .paired {
    gap: 7px;
  }

  .pair-bar,
  .title,
  .explain {
    padding: 7px 12px;
  }

  .explain {
    gap: 6px;
  }

  .values div {
    padding: 6px;
  }
}
</style>
