<script setup lang="ts">
import type { Extension } from './extension';
import type { LabNote } from './notebook';

import { computed, onBeforeUnmount, ref, watch } from 'vue';

import { masses, natural } from '../spring/model';
import {
  checkExtension,
  extensionLink,
  extensionNote,
  extensionParts,
  extensionStep,
  maxMass,
  parseExtension,
  readExtension,
  springMotion,
} from './extension';
import ExtensionBoard from './extension-board.vue';
import ItemIcon from './item-icon.vue';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const setup = ref(parseExtension(props.route));
const model = computed(() => readExtension(setup.value));
const link = computed(() => extensionLink(setup.value));
const offset = ref(0);
const temporary = ref(false);
const masked = ref(false);
const answer = ref(['', '', '']);
const fields = ['空载示数', '挂码示数', '伸长量'];
const shareBox = ref('');
const copied = ref(false);
const rows = ref<LabNote[]>([]);
const saved = computed(() => rows.value[0]?.url === link.value);
const loaded = computed(() =>
  temporary.value ? { ...setup.value, grams: 0 } : setup.value,
);
const position = ref(model.value.position);
const moving = ref(false);
const feedback = computed(() =>
  checkExtension(setup.value, offset.value, answer.value),
);
const complete = computed(() => answer.value.every((v) => v.trim()));
const blocked = computed(
  () =>
    moving.value ||
    temporary.value ||
    masked.value ||
    !model.value.ready ||
    saved.value,
);
const message = computed(() => {
  const r = model.value;
  if (r.missing.length) {
    return '还需装上' + r.missing.join('、') + '。';
  }
  if (moving.value) {
    return '指针还在振动，请等它稳定后再读数。';
  }
  if (temporary.value) {
    return '已临时卸码。读红色指针对应的空载刻度，再按“挂回原钩码”。';
  }
  if (r.overloaded) {
    return (
      '挂重超出本弹簧的标定范围，已触发模拟限位。请减至 ' +
      r.limit +
      ' g 以内再测量。'
    );
  }
  if (masked.value) {
    return '水平观察指针。可临时卸码读原长，两次读数之间保持尺位不变。';
  }
  if (offset.value) {
    return '尺零点在悬点上方，两次示数都会偏大，差值不变。';
  }
  if (!setup.value.grams) {
    return '红色指针与蓝色空载线重合。加挂钩码，观察指针下移的距离。';
  }
  return '保持弹簧不变，多挂一枚钩码。记录两次后，在实验本中比较伸长量。';
});
const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
let frame = 0;
function settle() {
  cancelAnimationFrame(frame);
  moving.value = false;
  position.value = readExtension(loaded.value).position;
}
watch(loaded, (s) => {
  if (
    reduced?.matches ||
    readExtension(s).missing.length ||
    position.value === readExtension(s).position
  ) {
    settle();
    return;
  }
  cancelAnimationFrame(frame);
  const start = performance.now();
  const at = springMotion(s, position.value);
  moving.value = true;
  function step(now: number) {
    const t = Math.max(0, now - start) / 1000;
    if (t >= 1.45) {
      settle();
      return;
    }
    position.value = at(t);
    frame = requestAnimationFrame(step);
  }
  frame = requestAnimationFrame(step);
});
onBeforeUnmount(() => cancelAnimationFrame(frame));
function adjust(patch: Partial<Extension>) {
  temporary.value = false;
  setup.value = { ...setup.value, ...patch };
}
function toggle(p: string) {
  const parts = extensionParts.filter((name) =>
    name === p
      ? !setup.value.parts.includes(p)
      : setup.value.parts.includes(name),
  );
  adjust({ parts, grams: parts.includes('钩码组') ? setup.value.grams : 0 });
}
function restore(url: string) {
  offset.value = 0;
  adjust(parseExtension(url.slice(1)));
}
watch(
  () => props.route,
  (route) => restore('#' + route),
);
watch([link, offset], () => {
  answer.value = ['', '', ''];
});
watch(link, () => {
  shareBox.value = '';
  copied.value = false;
});
function record() {
  if (blocked.value) {
    return;
  }
  const row = extensionNote(setup.value);
  if (row) {
    rows.value = [row, ...rows.value].slice(0, 20);
    emit('note', row);
  }
}
async function share() {
  const url = new URL(link.value, location.href).href;
  shareBox.value = url;
  copied.value = false;
  try {
    await navigator.clipboard.writeText(url);
    copied.value = shareBox.value === url;
  } catch {
    // 复制受限时保留可选中的地址。
  }
}
</script>
<template>
  <section class="extension">
    <header>
      <div>
        <h1>弹簧测量台</h1>
        <p>多挂一枚钩码，弹簧的总长和伸长量会怎样变化？</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制链接' : '复制搭建链接' }}
      </button>
    </header>
    <input
      v-if="shareBox"
      :value="shareBox"
      readonly
      aria-label="弹簧测量台链接"
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="parts">
      <button
        v-for="p in extensionParts"
        :key="p"
        :aria-pressed="setup.parts.includes(p)"
        @click="toggle(p)"
      >
        <ItemIcon :name="p" />{{ p }}
      </button>
      <button
        v-if="model.missing.length"
        class="primary"
        @click="adjust({ parts: [...extensionParts] })"
      >
        补齐 {{ model.missing.length }} 件
      </button>
    </div>
    <div class="workspace">
      <article>
        <div class="canvas">
          <ExtensionBoard
            :setup="loaded"
            :offset="offset"
            :moving="moving"
            :position="position"
            @offset="offset = $event"
          />
        </div>
        <p class="message" role="status">{{ message }}</p>
        <div class="actions pane">
          <label><input type="checkbox" v-model="masked" />先估读</label>
          <button
            class="empty"
            :disabled="!!model.missing.length || !setup.grams"
            @click="temporary = !temporary"
          >
            {{ temporary ? '挂回原钩码' : '临时卸码' }}
          </button>
          <button v-if="moving" @click="settle">等到稳定</button>
          <button class="primary record" :disabled="blocked" @click="record">
            {{ saved ? '已记录' : '记录本次' }}
          </button>
        </div>
        <template v-if="model.ready">
          <div v-if="masked" class="pane exercise">
            <p>单位 cm，允许半小格误差。先读尺，再用两次示数作差。</p>
            <div class="grid">
              <label v-for="(field, i) in fields" :key="field"
                >{{ field }}
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  inputmode="decimal"
                  :aria-label="field"
                  :value="answer[i]"
                  @input="answer[i] = ($event.target as HTMLInputElement).value"
                />
              </label>
            </div>
            <p role="status" v-if="complete && !moving && !temporary">
              {{ feedback }}
            </p>
            <button
              class="reveal"
              :disabled="moving || temporary"
              @click="masked = false"
            >
              揭晓读数
            </button>
          </div>
          <div v-else-if="!moving && !temporary" class="pane results">
            <div class="grid">
              <span
                >空载示数<b
                  >{{ (natural + offset / 10).toFixed(2) }} cm</b
                ></span
              >
              <span
                >挂码示数<b
                  >{{
                    (natural + offset / 10 + model.position).toFixed(2)
                  }}
                  cm</b
                ></span
              >
              <span
                >伸长量<b>{{ model.position.toFixed(2) }} cm</b></span
              >
            </div>
            <p>
              弹力 {{ setup.grams / 100 }} N · 伸长量 Δx = L − L₀。用 F = kΔx
              时记得把厘米换成米。
            </p>
          </div>
        </template>
      </article>
      <aside>
        <h2>调节挂重</h2>
        <label
          >钩码总质量 <b>{{ setup.grams }} g</b>
          <input
            aria-label="钩码总质量"
            type="range"
            min="0"
            :max="maxMass"
            :step="extensionStep"
            :value="setup.grams"
            :disabled="!setup.parts.includes('钩码组')"
            @input="
              adjust({
                grams: ($event.target as HTMLInputElement).valueAsNumber,
              })
            "
          />
        </label>
        <div class="actions">
          <button
            v-for="m in masses"
            :key="m"
            :disabled="
              !setup.parts.includes('钩码组') || setup.grams + m > maxMass
            "
            @click="adjust({ grams: setup.grams + m })"
          >
            +{{ m }} g
          </button>
          <button
            :disabled="!setup.grams"
            @click="adjust({ grams: Math.max(0, setup.grams - 50) })"
          >
            −50 g
          </button>
          <button :disabled="!setup.grams" @click="adjust({ grams: 0 })">
            清空挂重
          </button>
        </div>
        <p>g 取 10 N/kg。滑块可配出等效挂重，图中钩码片数仅作示意。</p>
        <h2>更换弹簧</h2>
        <label
          >劲度系数 <b>{{ setup.k }} N/m</b>
          <input
            type="range"
            aria-label="劲度系数"
            min="10"
            max="100"
            step="5"
            :value="setup.k"
            :disabled="!setup.parts.includes('弹簧')"
            @input="
              adjust({ k: ($event.target as HTMLInputElement).valueAsNumber })
            "
          />
        </label>
        <p>
          模拟自动卸码后换簧，再挂回同一组钩码。当前最大标定挂重
          {{ model.limit }} g。
        </p>
        <h2>校准刻度尺</h2>
        <label
          >尺零点上移 <b>{{ offset }} mm</b>
          <input
            v-model.number="offset"
            type="range"
            aria-label="尺零点上移"
            min="0"
            max="20"
            :disabled="!setup.parts.includes('刻度尺')"
          />
        </label>
        <div class="actions">
          <button
            :disabled="!setup.parts.includes('刻度尺')"
            @click="offset = 0"
          >
            零点对齐悬点
          </button>
          <button
            :disabled="!setup.parts.includes('刻度尺')"
            @click="offset = 7"
          >
            上移 7 mm
          </button>
        </div>
        <p>
          直接上下拖动尺子，或用方向键微调。尺位和试填内容仅用于本次练习，复现时会重新对齐。
        </p>
      </aside>
    </div>
    <section v-if="rows.length" class="history">
      <h2>测量记录</h2>
      <p>记录采用静止后的模型值，保留到百分之一厘米。</p>
      <button v-for="(row, i) in rows" :key="i" @click="restore(row.url)">
        {{ row.condition }} · {{ row.result }} · 复现
      </button>
    </section>
  </section>
</template>
<style scoped>
.extension {
  padding: 16px 0;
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
  font-weight: 700;
}

p {
  font-size: 15px;
  color: var(--muted);
}

header,
.actions,
.parts,
.parts button {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

header {
  justify-content: space-between;
}

.parts,
.history {
  margin: 16px 0;
}

button,
input[type='number'],
input[readonly] {
  padding: 8px 12px;
  font: inherit;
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

button:disabled {
  cursor: default;
  opacity: 0.55;
}

.primary {
  color: var(--ivory);
  background: var(--accent);
}

input {
  accent-color: var(--accent);
}

input[type='range'],
input[type='number'],
input[readonly] {
  box-sizing: border-box;
  display: block;
  width: 100%;
  margin-top: 6px;
}

.workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(325px, 30%);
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
.pane,
.message {
  padding: 16px;
}

aside,
.history,
.exercise,
.results {
  display: grid;
  gap: 12px;
}

.canvas {
  overflow-x: auto;
}

.message {
  background: var(--mint);
}

.grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.grid b {
  display: block;
  font-size: 19px;
}

b {
  color: var(--accent);
}

.history button {
  text-align: left;
}

@media (max-width: 930px) {
  .workspace {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 580px) {
  .canvas :deep(svg) {
    min-width: 520px;
  }

  .parts button {
    padding: 6px;
  }

  .grid b {
    font-size: 16px;
  }

  .pane {
    padding: 12px;
  }
}
</style>
