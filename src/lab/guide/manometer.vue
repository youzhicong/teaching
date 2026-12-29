<script setup lang="ts">
import type { Manometer, PressurePart } from './manometer';
import type { LabNote } from './notebook';

import { computed, ref, watch } from 'vue';

import { shown } from '../course/topic';
import { liquids } from '../overflow/model';
import ItemIcon from './item-icon.vue';
import {
  compareManometers,
  faces,
  manometerLink,
  manometerParts,
  parseManometer,
  readManometer,
} from './manometer';
import ManometerBoard from './manometer-board.vue';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const setup = ref(parseManometer(props.route));
const reading = computed(() => readManometer(setup.value));
const records = ref<Manometer[]>([]);
const latest = computed(() => records.value[0]);
const previous = computed(() =>
  latest.value ? readManometer(latest.value).difference : undefined,
);
const comparison = computed(() =>
  latest.value ? compareManometers(latest.value, setup.value) : '',
);
const link = computed(() => manometerLink(setup.value));
const url = ref('');
const copied = ref(false);
const saved = computed(
  () => !!latest.value && manometerLink(latest.value) === link.value,
);
const estimate = ref('');
const masked = ref(false);
const feedback = computed(() => {
  if (!estimate.value.trim() || !reading.value.ready) {
    return '';
  }
  const answer = Number(estimate.value);
  if (!Number.isFinite(answer) || answer < 0) {
    return '请输入非负数。';
  }
  if (Math.abs(answer - reading.value.difference) <= 0.5) {
    return '估读正确，允许半小格误差。';
  }
  return '读两管的竖直高度差，别只看一端偏离零线的距离。';
});
const has = (part: PressurePart) => setup.value.parts.includes(part);
const status = computed(() => {
  const m = reading.value;
  if (!m.connected) {
    return (
      '请补齐' +
      m.missing.filter((name) => name !== '刻度尺').join('、') +
      '，再测量。'
    );
  }
  if (setup.value.leak) {
    return '导管漏气，两边都通大气。此时液面等高，无法判断探头所受液体压强。';
  }
  if (!m.ready) {
    return '可以观察水柱升降，装上刻度尺后再估读和记录。';
  }
  if (setup.value.depth === 0) {
    return '膜面中心与液面齐平，两管液面都在零刻度。向下拖动探头开始测量。';
  }
  if (masked.value) {
    return '从中央的零线向上下两边数刻度，每小格 1 cm。揭晓读数后可以记录。';
  }
  return (
    comparison.value ||
    '观察左管下降与右管上升的距离。先记录一次，再转动探头或调整深度。'
  );
});
watch(
  () => props.route,
  (route) => {
    setup.value = parseManometer(route);
  },
);
watch(link, () => {
  estimate.value = '';
  url.value = '';
  copied.value = false;
});
function toggle(part: PressurePart) {
  setup.value.parts = manometerParts.filter((p) =>
    p === part ? !has(p) : has(p),
  );
  if (!has('密封导管')) {
    setup.value.leak = false;
  }
}
function record() {
  const { ready, condition, result } = reading.value;
  if (!ready || saved.value || masked.value) {
    return;
  }
  records.value.unshift({ ...setup.value, parts: [...setup.value.parts] });
  records.value = records.value.slice(0, 20);
  emit('note', { url: link.value, condition, result });
}
function restore(row: Manometer) {
  setup.value = { ...row, parts: [...row.parts] };
}
async function share() {
  const next = new URL(link.value, location.href).href;
  url.value = next;
  try {
    await navigator.clipboard.writeText(next);
    copied.value = url.value === next;
  } catch {
    // 保留只读地址，方便手动复制。
  }
}
</script>
<template>
  <section class="manometer">
    <header>
      <div>
        <h1>液体压强台</h1>
        <p>拖动探头，观察 U 形管。保持膜面中心深度不变，转一转会怎样？</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制链接' : '复制搭建链接' }}
      </button>
    </header>
    <input
      v-if="url"
      :value="url"
      aria-label="液体压强台链接"
      readonly
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="parts">
      <button
        v-for="item in manometerParts"
        :key="item"
        :aria-pressed="has(item)"
        @click="toggle(item)"
      >
        <ItemIcon :name="item" />{{ item }}
      </button>
      <button
        v-if="reading.missing.length"
        class="primary"
        @click="setup.parts = [...manometerParts]"
      >
        补齐 {{ reading.missing.length }} 件
      </button>
    </div>
    <div class="bench">
      <article>
        <ManometerBoard
          :setup="setup"
          :previous="previous"
          @depth="setup.depth = $event"
        />
        <div role="status" class="message">{{ status }}</div>
        <div class="actions">
          <label><input type="checkbox" v-model="masked" /> 先估读</label>
          <span v-if="latest">绿色虚线为上次液面</span>
          <button
            class="primary"
            :disabled="!reading.ready || saved || masked"
            @click="record"
          >
            {{ saved ? '已记录' : '记录本次' }}
          </button>
        </div>
        <template v-if="reading.ready">
          <div v-if="masked" class="guess">
            <label
              >液面差
              <input
                type="number"
                aria-label="估读液面差"
                min="0"
                step="0.1"
                :value="estimate"
                @input="estimate = ($event.target as HTMLInputElement).value"
              />
              cm</label
            >
            <button @click="masked = false">揭晓读数</button>
            <p role="status">{{ feedback }}</p>
          </div>
          <div v-else class="results">
            <span
              >左降 / 右升<b>各 {{ shown(reading.half, 'cm') }}</b></span
            >
            <span
              >液面差 ΔH<b>{{ shown(reading.difference, 'cm') }}</b></span
            >
            <span
              >液体压强<b>{{ shown(reading.pressure ?? 0, 'Pa') }}</b></span
            >
          </div>
        </template>
      </article>
      <aside>
        <h2>调节探头</h2>
        <label
          >液面下深度<b>{{ setup.depth }} cm</b>
          <input
            type="range"
            aria-label="液面下深度"
            min="0"
            max="60"
            v-model.number="setup.depth"
          />
        </label>
        <div class="options">
          <button
            v-for="depth in [0, 20, 40, 60]"
            :key="depth"
            :aria-pressed="setup.depth === depth"
            @click="setup.depth = depth"
          >
            {{ depth }} cm
          </button>
        </div>
        <p>黄色膜面中心为测量点。按住拖动，或用上下键微调。</p>
        <div class="options">
          <button
            v-for="(face, i) in faces"
            :key="face"
            :aria-pressed="setup.face === i"
            @click="setup.face = i"
          >
            {{ face }}
          </button>
        </div>
        <h2>更换样品</h2>
        <label
          >液体密度<b>{{ setup.density }} kg/m³</b>
          <input
            type="range"
            aria-label="液体密度"
            min="800"
            max="1300"
            step="50"
            v-model.number="setup.density"
          />
        </label>
        <div class="options">
          <button
            v-for="liquid in liquids"
            :key="liquid.name"
            :aria-pressed="setup.density === liquid.density"
            @click="setup.density = liquid.density"
          >
            {{ liquid.name }}
          </button>
        </div>
        <h2>检查气密性</h2>
        <button
          :disabled="!has('密封导管')"
          class="leak"
          @click="setup.leak = !setup.leak"
        >
          {{ setup.leak ? '重新密封' : '模拟导管漏气' }}
        </button>
      </aside>
    </div>
    <details>
      <summary>为什么要读两管液面差？</summary>
      <p>
        静止液体的压强 p = ρgh，深度 h 从自由液面向下量。U 形管装有密度为 1000
        kg/m³
        的有色水，左管接探头、右管通大气。两管等截面，左降与右升之和才是液面差
        ΔH。每相差 1 cm 对应 100 Pa。
      </p>
      <p>
        本台取 g = 10
        N/kg，读数为相对大气的压强。按膜面中心的点压强模拟，显示平衡液位，忽略膜弹性、气体压缩和晃动。漏气模拟为两管完全通大气。
      </p>
    </details>
    <section class="history" v-if="records.length">
      <h2>对照记录 · 最近 20 次</h2>
      <button v-for="(row, i) in records" :key="i" @click="restore(row)">
        {{ readManometer(row).condition }} · {{ readManometer(row).result }} ·
        复现
      </button>
    </section>
  </section>
</template>
<style scoped>
.manometer {
  padding: 18px 0;
  font-variant-numeric: tabular-nums;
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

p,
.actions span,
.results span {
  font-size: 15px;
  color: var(--muted);
}

header,
.actions,
.parts,
.options,
.guess,
button {
  display: flex;
  gap: 8px;
  align-items: center;
}

header,
.parts,
.options,
.actions,
.guess {
  flex-wrap: wrap;
}

header {
  justify-content: space-between;
}

.parts {
  margin: 15px 0;
}

button,
input:not([type='range']) {
  padding: 8px 12px;
  font-size: 15px;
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

button.primary {
  font-weight: 700;
  color: var(--ivory);
  background: var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.55;
}

input {
  accent-color: var(--accent);
}

input[type='range'],
input[readonly] {
  width: 100%;
  margin: 8px 0 0;
}

input[type='number'] {
  width: 92px;
}

.bench {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(336px, 29%);
  gap: 16px;
  align-items: start;
}

aside,
article,
details,
.history {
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

aside,
details,
.history,
.message,
.actions {
  padding: 14px;
}

aside b {
  float: right;
  color: var(--accent);
}

.options button {
  padding: 7px 10px;
}

.actions button {
  margin-left: auto;
}

.message {
  background: var(--mint);
}

.results,
.guess {
  padding: 0 14px 14px;
}

.results {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.results b {
  display: block;
  font-size: 18px;
  color: var(--ink);
}

details,
.history {
  margin-top: 14px;
}

summary {
  cursor: pointer;
}

details p {
  margin-top: 8px;
}

.history button {
  text-align: left;
}

@media (max-width: 930px) {
  .bench {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 580px) {
  .parts button {
    padding: 6px;
    font-size: 14px;
  }

  .parts :deep(.item-icon) {
    width: 24px;
    height: 24px;
  }

  .results b {
    font-size: 15px;
  }
}
</style>
