<script setup lang="ts">
import type { Fringe, Reading } from './fringe';
import type { LabNote } from './notebook';

import { computed, ref, watch } from 'vue';

import { extent, fresh, lights, move, span } from '../fringes/model';
import {
  checkFringe,
  fringeLink,
  fringeParts,
  markers,
  parseFringe,
  slitAxis,
  spacing,
  wavelengthAxis,
} from './fringe';
import FringeBoard from './fringe-board.vue';
import ItemIcon from './item-icon.vue';
import { copyTask } from './task';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const setup = ref(parseFringe(props.route));
const missing = computed(() =>
  fringeParts.filter((p) => !setup.value.parts.includes(p)),
);
const covered = ref(false);
const bound = ref(extent);
const reading = ref(markers(setup.value));
const count = ref('');
const answer = ref('');
const history = ref<LabNote[]>([]);
const saved = ref(false);
const copied = ref(false);
const shareBox = ref('');
const sides = ['left', 'right'] as const;
const width = computed(() => span({ ...fresh(false), ...reading.value }));
const evaluation = computed(() =>
  checkFringe(
    setup.value,
    reading.value,
    covered.value,
    count.value,
    answer.value,
  ),
);
const zoomable = computed(() => spacing(setup.value) <= 2);
function place(next: Reading) {
  reading.value = next;
  answer.value = '';
  count.value = '';
  saved.value = false;
}
function reset(patch: Partial<Fringe> = {}) {
  setup.value = { ...setup.value, ...patch };
  covered.value = false;
  bound.value = zoomable.value ? 4 : extent;
  place(markers(setup.value));
  shareBox.value = '';
  copied.value = false;
}
reset();
watch(
  () => props.route,
  (route) => reset(parseFringe(route)),
);
function toggle(name: string) {
  const parts = fringeParts.filter(
    (part) => setup.value.parts.includes(part) !== (name === part),
  );
  reset({ parts });
}
function zoom() {
  bound.value = bound.value === extent ? 4 : extent;
  if (reading.value.left < -bound.value || reading.value.right > bound.value) {
    place(markers(setup.value));
  }
}
function slide(side: keyof Reading, x: number) {
  const next = { ...fresh(false), ...reading.value };
  move(next, side, Math.max(-bound.value, Math.min(bound.value, x)));
  if (next[side] !== reading.value[side]) {
    place({ left: next.left, right: next.right });
  }
}
function cover() {
  covered.value = !covered.value;
  place(reading.value);
}
function record() {
  const row = evaluation.value.note;
  if (!row || saved.value) {
    return;
  }
  history.value = [
    row,
    ...history.value.filter((r) => r.url !== row.url),
  ].slice(0, 12);
  saved.value = true;
  emit('note', row);
}
async function share() {
  const address = new URL(fringeLink(setup.value), location.href);
  address.search = '';
  shareBox.value = address.href;
  copied.value = false;
  copied.value =
    (await copyTask(address.href)) && shareBox.value === address.href;
}
</script>
<template>
  <section class="fringe">
    <header>
      <div>
        <h1>双缝干涉台</h1>
        <p>换一片滤光片，观察光屏上亮纹间距的变化。</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制链接' : '复制搭建链接' }}
      </button>
    </header>
    <p v-if="shareBox">
      链接保留器材和光路参数。再次打开时双缝全开，可重新测量。
    </p>
    <input
      v-if="shareBox"
      readonly
      aria-label="双缝干涉台链接"
      :value="shareBox"
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="parts">
      <button
        v-for="name in fringeParts"
        :key="name"
        :aria-pressed="setup.parts.includes(name)"
        @click="toggle(name)"
      >
        <ItemIcon :name="name" />{{ name }}
      </button>
    </div>
    <div v-if="missing.length" class="missing">
      <p>还需装上{{ missing.join('、') }}。</p>
      <button class="complete" @click="reset({ parts: [...fringeParts] })">
        一键配齐
      </button>
    </div>
    <div v-else class="bench">
      <article>
        <div class="actions">
          <button class="cover" :aria-pressed="covered" @click="cover">
            {{ covered ? '打开双缝' : '遮住一缝' }}
          </button>
          <button
            class="align"
            :disabled="covered"
            @click="place(markers(setup, true))"
          >
            示范对准亮纹
          </button>
          <button
            v-if="zoomable"
            class="zoom"
            :aria-pressed="bound !== extent"
            @click="zoom"
          >
            {{ bound === extent ? '放大中央区域' : '看全屏条纹' }}
          </button>
        </div>
        <FringeBoard
          :setup="setup"
          :covered="covered"
          :bound="bound"
          :reading="reading"
          @move="slide"
        />
        <div class="message" role="status">{{ evaluation.hint }}</div>
        <template v-if="!covered">
          <div class="rulers">
            <div v-for="(side, i) in sides" :key="side">
              <button
                :aria-label="`${i ? 'B' : 'A'} 左移一格`"
                @click="slide(side, reading[side] - 0.01)"
              >
                −
              </button>
              <b>{{ i ? 'B' : 'A' }} {{ reading[side].toFixed(2) }} mm</b>
              <button
                :aria-label="`${i ? 'B' : 'A'} 右移一格`"
                @click="slide(side, reading[side] + 0.01)"
              >
                ＋
              </button>
            </div>
            <strong>跨度 {{ width.toFixed(2) }} mm</strong>
          </div>
          <div class="actions">
            <label
              >间隔数<input
                aria-label="亮纹间隔数"
                inputmode="numeric"
                v-model="count"
                placeholder="个"
            /></label>
            <label
              >条纹间距<input
                aria-label="条纹间距"
                inputmode="decimal"
                v-model="answer"
                placeholder="mm"
            /></label>
            <button
              class="record"
              :disabled="!evaluation.note || saved"
              @click="record"
            >
              {{ saved ? '已记录' : '记录本次' }}
            </button>
          </div>
        </template>
      </article>
      <aside>
        <h2>光路调节</h2>
        <label
          >波长 <b>{{ setup.nm }} nm</b>
          <input
            type="range"
            aria-label="波长"
            :min="wavelengthAxis[2]"
            :max="wavelengthAxis[3]"
            :step="wavelengthAxis[5]"
            :value="setup.nm"
            @input="
              reset({ nm: ($event.target as HTMLInputElement).valueAsNumber })
            "
          />
        </label>
        <div class="swatches">
          <button
            v-for="light in lights"
            :key="light.nm"
            :aria-pressed="setup.nm === light.nm"
            @click="reset({ nm: light.nm })"
          >
            <i :style="{ background: light.colour }" />{{ light.name }}
          </button>
        </div>
        <label
          >缝间距 <b>{{ setup.slit.toFixed(2) }} mm</b>
          <input
            type="range"
            aria-label="缝间距"
            :min="slitAxis[2]"
            :max="slitAxis[3]"
            :step="slitAxis[5]"
            :value="setup.slit"
            @input="
              reset({ slit: ($event.target as HTMLInputElement).valueAsNumber })
            "
          />
        </label>
        <label
          >屏距 <b>{{ setup.distance.toFixed(1) }} m</b>
          <input
            type="range"
            aria-label="双缝到光屏的距离"
            min="0.5"
            max="1.5"
            step="0.1"
            :value="setup.distance"
            @input="
              reset({
                distance: ($event.target as HTMLInputElement).valueAsNumber,
              })
            "
          />
        </label>
        <h2>如何读数</h2>
        <p>
          拖动 A、B，或点击光屏让较近的测量线移到该处。方向键微调 0.01 mm，按住
          Shift 每次调 0.10 mm。
        </p>
        <p>
          每相邻两条亮纹之间算一个间隔。用跨度除以间隔数，测得平均间距。跨多个间隔测量有助于减小读数误差。
        </p>
        <h2>模型说明</h2>
        <p>
          远场小角度近似下，条纹间距 Δx ≈
          Lλ/d。光强曲线包含单缝衍射包络，屏幕颜色为示意。图表比较模型间距，实验本同时保留实测结果。
        </p>
      </aside>
    </div>
    <section v-if="history.length" class="history">
      <h2>测量记录</h2>
      <button
        v-for="row in history"
        :key="row.url"
        @click="reset(parseFringe(row.url.slice(1)))"
      >
        {{ row.condition }} · {{ row.result }} · 复现
      </button>
    </section>
  </section>
</template>
<style scoped>
.fringe {
  padding: 18px 0;
  font-variant-numeric: tabular-nums;
}

header,
.parts,
.actions,
.rulers,
.rulers > div,
.missing,
.swatches,
button,
label {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

header,
.rulers {
  justify-content: space-between;
}

h1,
h2,
p {
  margin: 0;
}

h1 {
  font-size: clamp(22px, 3vw, 30px);
  font-weight: 700;
}

h2 {
  font-size: 17px;
  font-weight: 700;
}

p {
  font-size: 15px;
  color: var(--muted);
}

.parts {
  margin: 14px 0;
}

.bench {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(328px, 30%);
  gap: 16px;
  align-items: start;
}

article,
aside,
.history,
.missing {
  overflow: hidden;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

aside,
.history {
  display: grid;
  gap: 14px;
}

.history {
  margin-top: 14px;
}

.actions,
.rulers,
.message,
.missing,
.history,
aside {
  padding: 12px;
}

.rulers {
  padding-bottom: 0;
}

.rulers > div {
  flex-wrap: nowrap;
}

button,
input:not([type='range']) {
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
button:enabled:hover {
  background: var(--mint);
  border-color: var(--accent);
}

button.record {
  font-weight: 700;
  color: var(--ivory);
  background: var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.5;
}

.swatches button {
  gap: 6px;
  padding: 8px;
}

i {
  display: inline-block;
  width: 13px;
  height: 13px;
  border-radius: 50%;
}

input[readonly] {
  width: 100%;
}

input[type='range'] {
  flex: 1;
  min-width: 110px;
  accent-color: var(--accent);
}

.actions input {
  width: 90px;
}

.message {
  background: var(--mint);
}

@media (max-width: 960px) {
  .bench {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 620px) {
  .parts button,
  .actions button {
    padding: 7px;
    font-size: 14px;
  }

  .parts :deep(.item-icon) {
    width: 24px;
    height: 24px;
  }

  .actions,
  .rulers {
    gap: 6px;
    padding: 8px;
  }

  .rulers {
    font-size: 14px;
  }
}
</style>
