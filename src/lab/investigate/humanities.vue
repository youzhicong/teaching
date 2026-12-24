<script setup lang="ts">
import type { Mission, Work } from './model';

import { computed, ref, useId } from 'vue';

import { archiveTasks, budgets, paintings } from './cases';

const props = defineProps<{
  readonly: boolean;
  task: Mission;
}>();
const w = defineModel<Work>({ required: true });
const id = useId();
const goal = computed(() => budgets[w.value.version]);
const remaining = computed(() => 80 - w.value.a - w.value.b);
const focused = ref(0);
const order = computed(() => {
  const n = ((props.task.scene.length + props.task.version) % 2) + 1;
  return [n, (n + 1) % 3, (n + 2) % 3];
});
function toggle(i: number) {
  if (props.readonly) {
    return;
  }
  const list = w.value.marks;
  w.value.marks = list.includes(i)
    ? list.filter((k) => k !== i)
    : [...list.slice(-1), i];
}
function assign(i: number) {
  if (props.readonly) {
    return;
  }
  const list = w.value.marks;
  const previous = list.indexOf(i);
  if (previous >= 0) {
    list[previous] = list[focused.value] ?? -1;
  }
  list[focused.value] = i;
  const next = list.indexOf(-1);
  focused.value = next < 0 ? (focused.value + 1) % 3 : next;
}
function dim(i: number) {
  return !w.value.marks.length || w.value.marks.includes(i) ? 1 : 0.32;
}
</script>
<template>
  <div v-if="task.kind === 'verse'" class="verse">
    <svg
      viewBox="0 0 860 332"
      aria-label="楼阁、晚霞、远山、飞鸟与江上小舟的意象画"
    >
      <defs>
        <linearGradient :id="`${id}sky`" x2="0" y2="1">
          <stop stop-color="rgb(87 129 149)" />
          <stop offset=".45" stop-color="rgb(247 187 123)" />
          <stop offset=".65" stop-color="rgb(255 231 163)" />
          <stop offset="1" stop-color="rgb(67 118 121)" />
        </linearGradient>
        <linearGradient :id="`${id}river`" x2=".2" y2="1">
          <stop stop-color="rgb(255 218 153)" />
          <stop offset="1" stop-color="rgb(43 110 125)" />
        </linearGradient>
      </defs>
      <rect width="860" height="332" rx="14" :fill="`url(#${id}sky)`" />
      <g :opacity="dim(3)" @click="toggle(3)">
        <circle cx="596" cy="112" r="48" fill="rgb(255 240 177)" />
        <path
          d="M261 77Q491 41 551 72T854 49Q770 98 680 87T261 77M18 90Q145 48 233 79T456 89Q285 130 18 90"
          fill="rgb(252 179 118 / 80%)"
        />
        <path d="M390 103Q600 89 715 108L443 117Z" fill="rgb(255 217 158)" />
      </g>
      <g :opacity="dim(1)" @click="toggle(1)">
        <path
          d="M0 200L0 130L85 91L202 170L296 100L357 139L421 108L562 184L742 111L803 125L860 87V218Z"
          fill="rgb(115 139 135)"
        />
        <path
          d="M0 207V157L113 119L217 188L338 132L415 181L508 164L594 198L764 149L860 113V211Z"
          fill="rgb(53 99 102)"
        />
        <path
          d="M0 207L137 174L340 194L456 204L647 200L860 172V222Z"
          fill="rgb(28 74 80)"
        />
      </g>
      <g :opacity="dim(4)" @click="toggle(4)">
        <rect
          x="0"
          y="205"
          width="860"
          height="127"
          :fill="`url(#${id}river)`"
        />
        <path
          v-for="i in 14"
          :key="i"
          :d="`M${570 - i * 2 + (i % 4) * 11} ${205 + i * 8}h${i * 7 + 22}`"
          stroke="rgb(255 225 141 / 72%)"
          stroke-width="3"
        />
        <path
          d="M21 217H184M260 230H421M730 240H858M353 262H480M258 293H371M651 309H784M455 320H617"
          stroke="rgb(230 240 218 / 62%)"
          stroke-width="2"
        />
      </g>
      <g :opacity="dim(0)" @click="toggle(0)">
        <path
          d="M0 332V256Q63 221 178 239L318 298L439 332Z"
          fill="rgb(25 68 68)"
        />
        <g
          v-for="(scale, i) in [0.68, 0.86, 1]"
          :key="scale"
          :transform="`translate(144 ${57 + i * 60}) scale(${scale})`"
        >
          <rect x="-69" y="25" width="138" height="57" fill="rgb(104 47 35)" />
          <rect
            v-for="n in 5"
            :key="n"
            :x="-82 + n * 25"
            y="33"
            width="13"
            height="34"
            fill="rgb(241 166 92)"
          />
          <path
            d="M-121 3Q-74 26 -12 -19L0 -39L12 -19Q74 26 121 3L89 25H-89Z"
            fill="rgb(18 55 60)"
            stroke="rgb(23 58 61)"
            stroke-width="3"
          />
          <path
            d="M-88 29H88M-87 69H87"
            stroke="rgb(222 140 64)"
            stroke-width="5"
          />
        </g>
        <path
          d="M21 266H275M36 255V292M78 255V302M121 255V302M164 255V302M212 255V302M261 255V296"
          stroke="rgb(114 60 40)"
          stroke-width="6"
        />
      </g>
      <g :opacity="dim(2)" @click="toggle(2)">
        <g class="bird">
          <path
            d="M385 93Q401 81 416 96Q431 75 451 78Q428 90 419 107Q399 94 385 93Z"
            fill="rgb(24 51 60)"
          />
          <path d="M397 95L420 96L440 90L425 100L434 108Z" fill="white" />
        </g>
      </g>
      <g :opacity="dim(5)" @click="toggle(5)">
        <g class="boat">
          <path d="M456 264H589L566 279H482Z" fill="rgb(38 46 51)" />
          <path d="M522 263V214" stroke="currentColor" stroke-width="3" />
          <path
            d="M517 215L480 258H517ZM527 222L552 254H527Z"
            fill="rgb(249 222 174)"
          />
          <path
            d="M460 284H595M485 292H566"
            stroke="rgb(240 221 176)"
            stroke-width="2"
          />
        </g>
      </g>
    </svg>
    <div class="choices">
      <button
        v-for="(name, i) in paintings"
        :key="name"
        :aria-pressed="w.marks.includes(i)"
        @click="toggle(i)"
      >
        {{ name }}
      </button>
    </div>
    <p>点画面或下方词语选两处，第三次选择将替换第一处。画面为创作意象示意。</p>
  </div>
  <div v-else-if="task.kind === 'archive'" class="archive">
    <button
      v-for="(item, i) in archiveTasks[w.version]?.clues"
      :key="item[0]"
      :aria-pressed="w.marks.includes(i)"
      @click="toggle(i)"
    >
      <b>{{ ['甲', '乙', '丙', '丁'][i] }} · {{ item[0] }}</b>
      <span>{{ item[1] }}</span>
      <small>{{ w.marks.includes(i) ? '已引用 ✓' : '选为证据' }}</small>
    </button>
  </div>
  <div v-else-if="task.kind === 'budget' && goal" class="budget">
    <h3>{{ goal.name }} · 80 万元</h3>
    <div class="ledger">
      <div
        v-for="(entry, i) in [
          { label: '绿化', value: w.a, min: goal.green },
          { label: '照明', value: w.b, min: goal.light },
          { label: '维护', value: remaining, min: goal.reserve },
        ]"
        :key="i"
      >
        <p>
          {{ entry.label }} <b>{{ entry.value }} 万</b>
        </p>
        <div class="track">
          <span :style="{ width: `${Math.max(0, entry.value) * 2}%` }"></span
          ><i :style="{ left: `${entry.min * 2}%` }"></i>
        </div>
        <small>至少 {{ entry.min }} 万</small>
      </div>
    </div>
    <label
      >绿化
      <input
        aria-label="绿化经费"
        type="range"
        min="0"
        max="50"
        v-model.number="w.a"
      />
      {{ w.a }} 万</label
    >
    <label
      >照明
      <input
        aria-label="照明经费"
        type="range"
        min="0"
        max="50"
        v-model.number="w.b"
      />
      {{ w.b }} 万</label
    >
    <p>
      维护经费取剩余金额。{{
        remaining < 0
          ? `已超支 ${-remaining} 万元。`
          : `还可用于维护 ${remaining} 万元。`
      }}
    </p>
  </div>
  <div v-else class="matching">
    <div class="choices">
      <span>已选左侧第 {{ focused + 1 }} 项</span
      ><button
        @click="
          w.marks = [-1, -1, -1];
          focused = 0;
        "
      >
        重新配对
      </button>
    </div>
    <div class="pair">
      <div>
        <button
          v-for="(pair, i) in task.items"
          :key="i"
          :aria-pressed="!readonly && i === focused"
          @click="focused = i"
        >
          <b>{{ i + 1 }}</b> {{ pair[0] }}
          <small>{{ task.items[w.marks[i] ?? -1]?.[1] ?? '待配对' }}</small>
        </button>
      </div>
      <div>
        <button
          v-for="i in order"
          :key="i"
          :aria-pressed="w.marks.includes(i)"
          @click="assign(i)"
        >
          {{ task.items[i]?.[1] }}
          <small>{{
            w.marks.includes(i) ? `对应 ${w.marks.indexOf(i) + 1}` : '选择'
          }}</small>
        </button>
      </div>
    </div>
  </div>
</template>
<style scoped>
.verse,
.matching,
.budget {
  display: grid;
  gap: 1em;
}

.verse svg g {
  cursor: pointer;
  transition: opacity 0.25s;
}

.bird {
  animation: flight 8s ease-in-out infinite alternate;
}

.boat {
  animation: sail 10s ease-in-out infinite alternate;
}

@keyframes flight {
  to {
    transform: translate(120px, -35px);
  }
}

@keyframes sail {
  to {
    transform: translate(-74px, 4px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .bird,
  .boat {
    animation: none;
  }
}

.choices,
.budget label,
.pair button {
  display: flex;
  gap: 0.6em;
  align-items: center;
}

.choices button {
  flex: 1;
}

.matching .choices {
  justify-content: space-between;
}

.matching .choices button {
  flex: none;
}

.archive,
.pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1em;
}

.archive button,
.pair button {
  text-align: left;
  white-space: normal;
}

.archive button {
  display: grid;
  gap: 14px;
  align-content: space-between;
  padding: 1.1em;
  background: var(--paper);
}

.archive button span {
  font:
    1.1em/1.6 SimSun,
    serif;
}

.archive small,
.pair small {
  margin-left: auto;
  color: var(--accent);
}

.pair > div {
  display: grid;
  grid-template-rows: repeat(3, 1fr);
  gap: 0.6em;
}

.pair b {
  color: var(--accent);
}

.ledger {
  display: grid;
  gap: 1.1em;
  padding: 1.2em;
  background: var(--paper);
  border-radius: var(--small);
}

.ledger > div {
  display: grid;
  grid-template-columns: 7em 1fr 7em;
  gap: 12px;
  align-items: center;
}

.track {
  position: relative;
  height: 1em;
  background: var(--line);
  border-radius: 5px;
}

.track span {
  display: block;
  height: 100%;
  background: var(--accent);
  border-radius: 5px;
  transition: width 0.12s;
}

.track i {
  position: absolute;
  top: -4px;
  height: calc(100% + 8px);
  border-left: 3px solid var(--orange);
}
</style>
