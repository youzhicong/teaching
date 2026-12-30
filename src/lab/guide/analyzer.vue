<script setup lang="ts">
import type { Analyzer } from './analyzer';
import type { LabNote } from './notebook';

import { computed, ref, watch } from 'vue';

import Curve from '../polarization/curve.vue';
import { compare, equation, placements } from '../polarization/model';
import {
  analyzerLink,
  analyzerParts,
  checkAnalyzer,
  parseAnalyzer,
  sourceAxis,
} from './analyzer';
import AnalyzerBoard from './analyzer-board.vue';
import ItemIcon from './item-icon.vue';
import { copyTask } from './task';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const setup = ref(parseAnalyzer(props.route));
const on = ref(false);
const answer = ref('');
const saved = ref(false);
const copied = ref(false);
const shareBox = ref('');
const rows = ref<LabNote[]>([]);
const missing = computed(() =>
  analyzerParts.filter((p) => !setup.value.parts.includes(p)),
);
const evaluation = computed(() => checkAnalyzer(setup.value, answer.value));
const previous = computed(() => {
  const last = rows.value[0];
  if (last && analyzerLink(setup.value) !== last.url) {
    return compare(parseAnalyzer(last.url.slice(1)), setup.value);
  }
  return '';
});
function clear() {
  answer.value = '';
  saved.value = false;
}
function adjust(patch: Partial<Analyzer>) {
  setup.value = { ...setup.value, ...patch };
  clear();
  copied.value = false;
  shareBox.value = '';
}
function reset(s: Analyzer) {
  on.value = false;
  adjust(s);
}
watch(
  () => props.route,
  (r) => reset(parseAnalyzer(r)),
);
function toggle(p: string) {
  const parts = analyzerParts.filter(
    (v) => setup.value.parts.includes(v) !== (v === p),
  );
  reset({ ...setup.value, parts });
}
function power() {
  on.value = !on.value;
  clear();
}
function record() {
  const row = evaluation.value.note;
  if (!on.value || !row || saved.value) {
    return;
  }
  rows.value = [row, ...rows.value.filter((r) => r.url !== row.url)].slice(
    0,
    16,
  );
  saved.value = true;
  emit('note', row);
}
async function share() {
  const url = new URL(analyzerLink(setup.value), location.href);
  url.search = '';
  shareBox.value = url.href;
  copied.value = false;
  copied.value = (await copyTask(url.href)) && shareBox.value === url.href;
}
</script>
<template>
  <section class="analyzer">
    <header>
      <div>
        <h1>偏振光实验台</h1>
        <p>转动检偏器，看屏上的光斑何时消失。多放一片，能让光斑重新出现吗？</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制搭建链接' : '复制搭建链接' }}
      </button>
    </header>
    <input
      v-if="shareBox"
      aria-label="偏振光实验台链接"
      readonly
      :value="shareBox"
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="parts">
      <button
        v-for="p in analyzerParts"
        :key="p"
        :aria-pressed="setup.parts.includes(p)"
        @click="toggle(p)"
      >
        <ItemIcon :name="p" />{{ p }}
      </button>
      <button
        v-if="missing.length"
        class="primary complete"
        @click="reset({ ...setup, parts: [...analyzerParts] })"
      >
        补齐 {{ missing.length }} 件
      </button>
    </div>
    <p v-if="missing.length" class="message" role="status">
      还缺{{ missing.join('、') }}。配齐后再接通光源。
    </p>
    <div v-else class="bench">
      <article>
        <div class="actions">
          <button class="primary power" :aria-pressed="on" @click="power">
            {{ on ? '关闭光源' : '接通光源' }}
          </button>
          <span>沿光路向右观察，拖动转盘或用方向键微调 1°。</span>
        </div>
        <AnalyzerBoard
          :setup="setup"
          :on="on"
          @angle="adjust({ angle: $event })"
          @middle="adjust({ middle: $event })"
        />
        <div class="actions">
          <label
            >透射光强<input
              v-model="answer"
              :disabled="!on || saved"
              aria-label="透射光强"
              type="text"
              inputmode="decimal"
              @keydown.enter.prevent="record"
              placeholder="读数显窗"
              maxlength="18"
          /></label>
          <button
            type="button"
            @click="record"
            class="primary record"
            :disabled="!on || !evaluation.note || saved"
          >
            {{ saved ? '已记录' : '记录本次' }}
          </button>
        </div>
        <div class="message" role="status">
          <p v-if="!on">先接通光源。关灯时仪表待机，不能用零示数判断消光。</p>
          <template v-else>
            <p>{{ evaluation.hint }}</p>
            <b v-if="evaluation.note">{{ equation(setup) }}</b>
            <p v-if="previous">{{ previous }}</p>
          </template>
        </div>
      </article>
      <aside>
        <h2>光源与检偏器</h2>
        <label
          >起偏后光强 <b>{{ setup.source }}</b>
          <input
            type="range"
            aria-label="起偏后光强"
            :min="sourceAxis[2]"
            :max="sourceAxis[3]"
            :value="setup.source"
            @input="
              adjust({
                source: ($event.target as HTMLInputElement).valueAsNumber,
              })
            "
          />
        </label>
        <label
          >检偏器角度 <b>{{ setup.angle }}°</b>
          <input
            type="range"
            aria-label="检偏器角度"
            min="0"
            max="180"
            :value="setup.angle"
            @input="
              adjust({
                angle: ($event.target as HTMLInputElement).valueAsNumber,
              })
            "
          />
        </label>
        <div class="actions">
          <button
            v-for="a in [0, 45, 90, 135, 180]"
            :key="a"
            :aria-pressed="setup.angle === a"
            @click="adjust({ angle: a })"
          >
            {{ a }}°
          </button>
        </div>
        <p>
          起偏片固定在 0°。默认两片时，入射光强 I₀
          取检偏器前的相对光强。光斑明暗仅作示意。
        </p>
        <h2>加片对照</h2>
        <div class="actions">
          <button
            v-for="option in placements"
            :key="option.key"
            :class="option.key"
            :aria-pressed="setup.placement === option.key"
            @click="adjust({ placement: option.key })"
          >
            {{ option.name }}
          </button>
        </div>
        <label v-if="setup.placement !== 'out'"
          >附加片角度 <b>{{ setup.middle }}°</b>
          <input
            type="range"
            aria-label="附加片角度"
            min="0"
            max="180"
            :value="setup.middle"
            @input="
              adjust({
                middle: ($event.target as HTMLInputElement).valueAsNumber,
              })
            "
          />
        </label>
        <p>
          把检偏器转到 90°，再把 45° 的附加片分别插在中间和末端，比较两次读数。
        </p>
      </aside>
    </div>
    <section v-if="rows.length" class="history">
      <h2>测量记录 · 选择一行复现</h2>
      <button
        v-for="row in rows"
        :key="row.url"
        @click="reset(parseAnalyzer(row.url.slice(1)))"
      >
        {{ row.condition }} · {{ row.result }}
      </button>
      <details v-if="!missing.length && on">
        <summary>展开理论曲线，拖动曲线调节检偏器</summary>
        <Curve
          axis="angle"
          :setup="setup"
          :limit="setup.source"
          @turn="adjust({ angle: $event })"
        />
      </details>
    </section>
  </section>
</template>
<style scoped>
.analyzer {
  --amber: rgb(164 73 18);

  padding: 16px 0;
  font-variant-numeric: tabular-nums;
}

header,
.parts,
.actions,
label,
button {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

header {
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

p,
.actions span {
  font-size: 15px;
  color: var(--muted);
}

.parts,
.history {
  margin: 14px 0;
}

.bench {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(320px, 31%);
  gap: 14px;
  align-items: start;
}

article,
aside,
.history {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 13px;
  min-width: 0;
  padding: 14px;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

button,
input:not([type='range']) {
  padding: 8px 10px;
  font: inherit;
  font-size: 15px;
  color: inherit;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button,
summary {
  cursor: pointer;
}

button:enabled:hover,
button[aria-pressed='true'] {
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
  opacity: 0.5;
}

input[readonly] {
  box-sizing: border-box;
  width: 100%;
}

input[type='range'] {
  width: 100%;
  min-width: 0;
  height: 28px;
  accent-color: var(--accent);
}

input[type='text'] {
  width: 134px;
}

.message {
  padding: 12px;
  background: var(--mint);
  border-radius: var(--small);
}

.message p {
  color: var(--ink);
}

label b,
summary {
  font-weight: 700;
  color: var(--accent);
}

@media (max-width: 970px) {
  .bench {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 600px) {
  .parts button,
  button {
    padding: 7px;
    font-size: 14px;
  }

  .parts :deep(.item-icon) {
    width: 24px;
    height: 24px;
  }

  article,
  aside,
  .history {
    gap: 8px;
    padding: 8px;
  }
}
</style>
