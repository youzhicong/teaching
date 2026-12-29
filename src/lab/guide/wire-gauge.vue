<script setup lang="ts">
import type { LabNote } from './notebook';
import type { WireGauge } from './wire-gauge';

import { computed, ref, watch } from 'vue';

import ItemIcon from './item-icon.vue';
import {
  gaugeFeedback,
  gaugeNote,
  gaugeParts,
  gaugeScale,
  gaugeState,
  materials,
  parseWireGauge,
  wireGaugeLink,
} from './wire-gauge';
import WireGaugeBoard from './wire-gauge-board.vue';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const setup = ref(parseWireGauge(props.route));
const state = computed(() => gaugeState(setup.value));
const url = computed(() => wireGaugeLink(setup.value));
const gap = ref(1500);
const inserted = ref(setup.value.parts.includes('金属丝'));
const clips = ref({ left: false, right: false });
const base = ref<number | string>('');
const ticks = ref<number | string>('');
const zero = ref<number | string>(setup.value.offset ? '' : '0');
const revealed = ref(false);
const history = ref<LabNote[]>([]);
const shareBox = ref('');
const copied = ref(false);
const minimum = computed(() => (inserted.value ? state.value.diameter : 0));
const contact = computed(() => gap.value === minimum.value);
const canRead = computed(
  () => state.value.ready && inserted.value && contact.value,
);
const connected = computed(() => clips.value.left && clips.value.right);
const saved = computed(() => history.value[0]?.url === url.value);
const feedback = computed(() =>
  gaugeFeedback(setup.value, base.value, ticks.value, zero.value),
);
const answer = computed(() => gaugeScale(state.value.indicated));
const checked = computed(
  () => canRead.value && (revealed.value || !feedback.value),
);
const canRecord = computed(
  () => checked.value && connected.value && !saved.value,
);
const instruction = computed(() => {
  if (!state.value.ready) {
    return '还需安装' + state.value.missing.join('、') + '。';
  }
  if (!inserted.value) {
    return contact.value
      ? '两面已闭合。此时的示值就是零误差，记下后放回金属丝。'
      : '转动微分筒，直到两测量面闭合。';
  }
  if (!contact.value) {
    return '向下拖动微分筒，用测力棘轮让测量面刚好贴住金属丝。';
  }
  if (!checked.value) {
    return '已贴合。读出下方放大刻度并填写读数，或查看示范。';
  }
  if (!connected.value) {
    return '依次点击电阻表下方的两个接线夹，将它们夹到这段金属丝的两端。';
  }
  return '两端已接通。固定温度，忽略表笔、接触电阻和引线电阻。';
});
function resetReading() {
  base.value = '';
  ticks.value = '';
  revealed.value = false;
}
function restore(next: WireGauge) {
  setup.value = next;
  clips.value = { left: false, right: false };
  inserted.value = next.parts.includes('金属丝');
  gap.value = 1500;
  zero.value = next.offset ? '' : '0';
  resetReading();
  shareBox.value = '';
  copied.value = false;
}
watch(
  () => props.route,
  (route) => restore(parseWireGauge(route)),
);
function change(patch: Partial<WireGauge>) {
  restore({ ...setup.value, ...patch });
}
function setDiameter(event: Event) {
  const input = event.target as HTMLInputElement;
  if (Number.isFinite(input.valueAsNumber)) {
    const diameter = Math.max(0.3, Math.min(1.3, input.valueAsNumber));
    change({ size: Math.round(diameter * 100) - 30 });
  }
  input.value = (state.value.diameter / 1000).toFixed(2);
}
function toggle(name: string) {
  change({
    parts: gaugeParts.filter((p) =>
      p === name
        ? !setup.value.parts.includes(p)
        : setup.value.parts.includes(p),
    ),
  });
}
function move(n: number) {
  const value = Math.max(minimum.value, Math.min(1500, Math.round(n)));
  if (gap.value !== value) {
    gap.value = value;
    resetReading();
  }
}
function insert() {
  inserted.value = !inserted.value;
  gap.value = inserted.value ? 1500 : 0;
  resetReading();
}
function clip(side: 'left' | 'right') {
  if (state.value.ready) {
    clips.value[side] = !clips.value[side];
  }
}
function record() {
  const row = gaugeNote(setup.value);
  if (!row || !canRecord.value) {
    return;
  }
  history.value = [row, ...history.value].slice(0, 20);
  emit('note', row);
}
async function share() {
  const address = new URL(url.value, location.href).href;
  shareBox.value = address;
  copied.value = false;
  try {
    await navigator.clipboard.writeText(address);
    copied.value = address === shareBox.value;
  } catch {
    // 教室浏览器禁用剪贴板时允许手动复制。
  }
}
</script>
<template>
  <section class="wire-gauge">
    <header>
      <div>
        <h1>金属丝测量台</h1>
        <p>测出直径，接上电阻表。把直径增加一倍，电阻怎样变化？</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制链接' : '复制搭建链接' }}
      </button>
    </header>
    <input
      v-if="shareBox"
      aria-label="金属丝测量台链接"
      type="text"
      readonly
      :value="shareBox"
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="parts">
      <button
        v-for="p in gaugeParts"
        :key="p"
        :aria-pressed="setup.parts.includes(p)"
        @click="toggle(p)"
      >
        <ItemIcon :name="p" />{{ p }}{{ p === '鳄鱼夹' ? ' × 2' : '' }}
      </button>
      <button
        v-if="!state.ready"
        class="complete"
        @click="change({ parts: [...gaugeParts] })"
      >
        补齐 {{ state.missing.length }} 件
      </button>
    </div>
    <div class="bench">
      <article>
        <div class="viewport">
          <WireGaugeBoard
            :setup="setup"
            :gap="gap"
            :inserted="inserted"
            :left="clips.left"
            :right="clips.right"
            @move="move"
            @clip="clip"
          />
        </div>
        <p class="mobile-hint">
          左右滑动查看刻度和电阻表，也可用下方按钮操作。
        </p>
        <p class="instruction" role="status">{{ instruction }}</p>
        <template v-if="state.ready">
          <div class="actions">
            <button class="zero" @click="insert">
              {{ inserted ? '取丝校零' : '放回金属丝' }}
            </button>
            <button class="tighten" @click="move(0)">棘轮收紧</button>
            <button :disabled="contact" @click="move(gap - 10)">
              收紧一格
            </button>
            <button :disabled="gap === 1500" @click="move(gap + 10)">
              松开一格
            </button>
            <button @click="move(1500)">退回起点</button>
          </div>
          <div class="actions">
            <button
              class="left"
              :aria-pressed="clips.left"
              @click="clip('left')"
            >
              {{ clips.left ? '左夹已接' : '接左夹' }}
            </button>
            <button
              class="right"
              :aria-pressed="clips.right"
              @click="clip('right')"
            >
              {{ clips.right ? '右夹已接' : '接右夹' }}
            </button>
            <span>{{ connected ? '电阻表已接通' : 'OL · 断路' }}</span>
            <button class="record" :disabled="!canRecord" @click="record">
              {{ saved ? '已记录' : '记录本次' }}
            </button>
          </div>
          <div v-if="checked" class="answer">
            <b
              >参考直径 · {{ answer.base.toFixed(1) }} +
              {{ answer.divisions.toFixed(1) }} × 0.01 −
              {{ (setup.offset / 1000).toFixed(3) }} =
              {{ (state.diameter / 1000).toFixed(3) }} mm</b
            >
            <p>
              由 S = πd²/4 算得
              {{ state.measuredArea.toFixed(4) }}
              mm²。电阻表按未舍入面积计算，估读会带来微小差异。
            </p>
            <p v-if="connected">R = ρL/S ≈ {{ state.ohms.toFixed(3) }} Ω</p>
          </div>
        </template>
      </article>
      <aside>
        <h2>01 选择线样</h2>
        <div class="actions">
          <button
            v-for="(item, i) in materials"
            :key="item.name"
            :aria-pressed="setup.metal === i"
            @click="change({ metal: i })"
          >
            {{ item.name }}
          </button>
        </div>
        <p>教学取值 ρ = {{ state.metal.rho }} Ω·mm²/m</p>
        <label
          >长度 <b>{{ setup.length }} m</b>
          <input
            aria-label="金属丝长度"
            type="range"
            min="1"
            max="20"
            :value="setup.length"
            @input="
              change({
                length: ($event.target as HTMLInputElement).valueAsNumber,
              })
            "
          />
        </label>
        <div class="actions">
          <button
            :aria-pressed="!setup.byDiameter"
            @click="change({ byDiameter: false, size: 6 })"
          >
            按截面积
          </button>
          <button
            :aria-pressed="setup.byDiameter"
            @click="change({ byDiameter: true, size: 30 })"
          >
            按直径
          </button>
        </div>
        <label
          >{{ setup.byDiameter ? '试样编号' : '标称截面积' }}
          <b>{{
            setup.byDiameter
              ? `${setup.size + 1} 号`
              : `${state.area.toFixed(2)} mm²`
          }}</b>
          <input
            aria-label="线样编号"
            type="range"
            min="0"
            :max="setup.byDiameter ? 100 : 18"
            :value="setup.size"
            @input="
              change({
                size: ($event.target as HTMLInputElement).valueAsNumber,
              })
            "
          />
        </label>
        <details v-if="setup.byDiameter">
          <summary>备课设置 · 查看标称直径</summary>
          <label
            >直径（mm）
            <input
              aria-label="标称直径"
              type="number"
              min="0.30"
              max="1.30"
              step="0.01"
              :value="(state.diameter / 1000).toFixed(2)"
              @change="setDiameter"
          /></label>
          <p>1～101 号依次增加 0.01 mm。</p>
        </details>
        <label
          ><input
            type="checkbox"
            aria-label="偏零练习"
            :checked="!!setup.offset"
            @change="change({ offset: setup.offset ? 0 : 20 })"
          />
          偏零练习 · 先取丝校零</label
        >
        <h2>02 核对读数</h2>
        <p>固定套筒上下两排相差 0.5 mm。微分筒每格 0.01 mm，估读到 0.1 格。</p>
        <label
          >零误差（mm）<input
            type="number"
            class="offset"
            step="0.001"
            v-model="zero"
            :disabled="!state.ready"
        /></label>
        <label
          >固定套筒（mm）<input
            type="number"
            class="base"
            step="0.5"
            v-model="base"
            :disabled="!canRead"
        /></label>
        <label
          >微分筒（格）<input
            type="number"
            class="ticks"
            step="0.1"
            v-model="ticks"
            :disabled="!canRead"
        /></label>
        <p v-if="canRead" role="status" class="feedback">
          {{ feedback || '读数正确，允许末位相差 1 个单位。' }}
        </p>
        <button
          class="demonstrate"
          :disabled="!canRead"
          @click="revealed = !revealed"
        >
          {{ revealed ? '收起示范' : '查看读数示范' }}
        </button>
        <p>图中尺寸为放大示意。两处展示同一根试样，记录保存模拟参考值。</p>
      </aside>
    </div>
    <section v-if="history.length" class="history">
      <h2>测量记录</h2>
      <div v-for="(row, index) in history" :key="index" class="line">
        <div>
          <p>{{ row.condition }}</p>
          <b>{{ row.result }}</b>
        </div>
        <button @click="restore(parseWireGauge(row.url.slice(1)))">复现</button>
      </div>
    </section>
  </section>
</template>
<style scoped>
.wire-gauge {
  margin-top: 16px;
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

p {
  font-size: 15px;
  color: var(--muted);
}

header,
.actions,
.parts,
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

button,
summary {
  cursor: pointer;
}

button:disabled {
  cursor: default;
  opacity: 0.5;
}

button:enabled:hover {
  border-color: var(--accent);
}

button[aria-pressed='true'],
.tighten,
.answer {
  background: var(--mint);
  border-color: var(--accent);
}

button.record,
.complete {
  color: var(--ivory);
  background: var(--accent);
}

.record {
  margin-left: auto;
}

.bench {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(334px, 29%);
  gap: 16px;
  align-items: start;
}

article,
aside,
.history {
  display: grid;
  gap: 12px;
  min-width: 0;
  padding: 16px;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

article {
  grid-template-columns: minmax(0, 1fr);
}

.viewport {
  overflow-x: auto;
  border-radius: var(--small);
}

.mobile-hint {
  display: none;
}

@media (max-width: 700px) {
  .mobile-hint {
    display: block;
  }
}

.instruction,
.answer {
  padding: 12px;
  border-radius: var(--small);
}

.instruction {
  color: var(--ink);
  background: var(--wash);
}

input {
  accent-color: var(--accent);
}

input[type='range'],
input[readonly] {
  width: 100%;
}

input[type='number'],
aside b {
  float: right;
}

input[type='number'] {
  width: 96px;
  padding: 4px 6px;
}

.history {
  margin-top: 16px;
}

.line {
  padding-top: 12px;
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
    padding: 9px;
  }

  button {
    font-size: 14px;
  }
}
</style>
