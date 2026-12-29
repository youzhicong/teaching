<script setup lang="ts">
import type { LabNote } from './notebook';
import type { Torque } from './torque';

import { computed, ref, watch } from 'vue';

import ItemIcon from './item-icon.vue';
import {
  compareTorque,
  holeName,
  holes,
  parseTorque,
  setLoad,
  shiftLoad,
  stackLimit,
  torqueLink,
  torqueModel,
  torqueParts,
  torqueSetup,
} from './torque';
import TorqueBoard from './torque-board.vue';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const setup = ref(parseTorque(props.route));
const model = computed(() => torqueModel(setup.value));
const link = computed(() => torqueLink(setup.value));
const records = ref<LabNote[]>([]);
const selected = ref(holes.indexOf(4));
const target = ref(holes.indexOf(3));
const count = computed(() => setup.value.loads[selected.value] ?? 0);
const tip = ref('');
const shareBox = ref('');
const copied = ref(false);
const masked = ref(false);
const comparison = computed(() => {
  const [last, before] = records.value;
  if (last && before) {
    return compareTorque(
      parseTorque(before.url.slice(1)),
      parseTorque(last.url.slice(1)),
    );
  }
  return '';
});
function apply(next: Torque) {
  tip.value = '';
  shareBox.value = '';
  copied.value = false;
  setup.value = next;
}
watch(
  () => props.route,
  (route) => apply(parseTorque(route)),
);
function change(i: number, n: number) {
  if (!model.value.ready) {
    return;
  }
  selected.value = i;
  const next = setLoad(setup.value, i, count.value + n);
  if (next === setup.value) {
    tip.value = n > 0 ? '每孔最多挂 4 枚。可拖到其他挂点。' : '该孔没有钩码。';
    return;
  }
  apply(next);
}
function move(from: number, to: number) {
  if (!model.value.ready || from === to) {
    return;
  }
  const next = shiftLoad(setup.value, from, to);
  if (next === setup.value) {
    tip.value = '移入后将超过每孔 4 枚的上限。';
    return;
  }
  apply(next);
  selected.value = to;
  target.value = from;
}
function toggle(name: string) {
  const parts = torqueParts.filter((item) =>
    item === name
      ? !setup.value.parts.includes(item)
      : setup.value.parts.includes(item),
  );
  apply({ ...setup.value, parts });
}
function example() {
  // 左侧 1 × 2 + 1 × 4，右侧 2 × 3。
  const s = torqueSetup();
  s.loads = holes.map(
    (h) => Number([-4, -2].includes(h)) + 2 * Number(h === 3),
  );
  selected.value = holes.indexOf(3);
  apply(s);
}
const saved = computed(() => records.value[0]?.url === link.value);
function record() {
  if (!model.value.recordable || saved.value) {
    return;
  }
  const row = {
    url: link.value,
    condition: model.value.condition,
    result: model.value.result,
  };
  records.value = [row, ...records.value].slice(0, 20);
  emit('note', row);
}
async function share() {
  const addr = new URL(link.value, location.href).href;
  shareBox.value = addr;
  copied.value = false;
  try {
    await navigator.clipboard.writeText(addr);
    copied.value = addr === shareBox.value;
  } catch {
    // 允许在课堂浏览器里手动复制。
  }
}
</script>
<template>
  <section class="torque">
    <header>
      <div>
        <h1>杠杆平衡台</h1>
        <p>一枚钩码能托住两枚吗？先试着只改变挂点。</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制链接' : '复制搭建链接' }}
      </button>
    </header>
    <input
      v-if="shareBox"
      aria-label="杠杆搭建链接"
      readonly
      :value="shareBox"
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="parts">
      <button
        v-for="part in torqueParts"
        :key="part"
        :aria-pressed="setup.parts.includes(part)"
        @click="toggle(part)"
      >
        <ItemIcon :name="part" />{{ part }}
      </button>
      <button
        v-if="setup.parts.length < torqueParts.length"
        @click="apply({ ...setup, parts: [...torqueParts] })"
      >
        一键配齐
      </button>
    </div>
    <div class="workspace">
      <article>
        <TorqueBoard
          :setup="setup"
          :selected="selected"
          @change="change"
          @move="move"
        />
        <div class="status" role="status">
          <b>{{ model.state }}</b>
          {{
            tip ||
            (!masked || !model.ready
              ? model.advice
              : '先计算左右各挂点的力矩，再揭晓。')
          }}
        </div>
        <div v-if="model.ready" class="values">
          <div v-for="(arm, index) in [model.left, model.right]" :key="index">
            <span>{{ index === 0 ? '左侧' : '右侧' }} · {{ arm.count }} N</span>
            <p>{{ arm.expression }}</p>
            <strong>{{ masked ? '待计算' : `${arm.sum} N·cm` }}</strong>
          </div>
        </div>
      </article>
      <aside>
        <h2>试一试</h2>
        <div class="actions">
          <button @click="apply(torqueSetup(2))">两侧等臂</button>
          <button @click="example">多点平衡</button>
          <button @click="apply({ ...setup, loads: holes.map(() => 0) })">
            清空钩码
          </button>
        </div>
        <fieldset :disabled="!model.ready">
          <legend>调整挂点</legend>
          <div class="tools">
            <select v-model="selected" aria-label="当前挂点" @change="tip = ''">
              <option v-for="(h, i) in holes" :key="h" :value="i">
                {{ holeName(h) }}
              </option>
            </select>
            <button
              aria-label="取下一枚"
              :disabled="!count"
              @click="change(selected, -1)"
            >
              −
            </button>
            <b>{{ count }} 枚</b>
            <button
              aria-label="增加一枚"
              :disabled="count >= stackLimit"
              @click="change(selected, 1)"
            >
              ＋
            </button>
          </div>
          <div class="tools">
            <select v-model="target" aria-label="移至挂点" @change="tip = ''">
              <option v-for="(h, i) in holes" :key="h" :value="i">
                {{ holeName(h) }}
              </option>
            </select>
            <button
              :disabled="!count || selected === target"
              @click="move(selected, target)"
            >
              移到此处
            </button>
          </div>
        </fieldset>
        <p>点击挂孔加一枚，拖动整组钩码换孔。键盘选中挂孔后，按上下键增减。</p>
        <label><input type="checkbox" v-model="masked" /> 遮住计算结果</label>
        <button
          class="record"
          :disabled="!model.recordable || masked || saved"
          @click="record"
        >
          {{ saved ? '已记录' : '记录本次' }}
        </button>
      </aside>
    </div>
    <details>
      <summary>怎样比较多组钩码的作用？</summary>
      <p>
        空杆已用螺母调平。每枚钩码重 1 N，每格 1
        cm。先将同一侧各组的重力乘以它到支点的水平距离，再把各组的乘积相加。两侧总力矩相等时平衡。
      </p>
      <p>
        读数按横杆水平时计算。倾斜只示意转动方向，忽略支点摩擦、细绳及挂钩重量。取下刻度尺只隐藏刻度，理论值仍可查看。搭建示例会自动配齐器材。
      </p>
    </details>
    <section v-if="records.length && !masked" class="history">
      <h2>对照记录 · 最近 20 次</h2>
      <p v-if="comparison">{{ comparison }}</p>
      <button
        v-for="(row, i) in records"
        :key="i"
        @click="apply(parseTorque(row.url.slice(1)))"
      >
        <b>{{ row.condition }}</b> · {{ row.result }} · 复现
      </button>
    </section>
  </section>
</template>
<style scoped>
.torque {
  padding: 16px 0;
  font-variant-numeric: tabular-nums;
}

h1,
h2,
p,
fieldset {
  margin: 0;
}

h1 {
  font-size: clamp(24px, 3vw, 32px);
}

h2,
legend {
  font-size: 18px;
  font-weight: 700;
}

p {
  font-size: 15px;
  color: var(--muted);
}

header,
.parts,
.actions,
.tools,
.parts button {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

header {
  justify-content: space-between;
}

.parts {
  margin: 16px 0;
}

button,
select,
input[readonly] {
  padding: 8px 12px;
  font: inherit;
  font-size: 15px;
  color: inherit;
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

input[readonly] {
  width: 100%;
  cursor: text;
}

input {
  accent-color: var(--accent);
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

.record {
  font-weight: 700;
  color: var(--ivory);
  background: var(--accent);
}

.workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(330px, 29%);
  gap: 16px;
  align-items: start;
}

article,
aside,
details,
.history {
  overflow: hidden;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

aside,
details,
.history,
.status,
.values {
  padding: 16px;
}

aside,
.history,
.values,
fieldset {
  display: grid;
  gap: 12px;
}

.status {
  background: var(--mint);
}

.status b {
  margin-right: 10px;
}

.values {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.values strong {
  font-size: 20px;
  color: var(--accent);
}

fieldset {
  min-width: 0;
  padding: 10px 0 0;
  margin-top: 6px;
  border: none;
}

.tools select {
  min-width: 106px;
}

.tools button {
  font-size: 16px;
}

details,
.history {
  margin-top: 16px;
}

summary {
  cursor: pointer;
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
  .parts button {
    padding: 6px;
    font-size: 14px;
  }

  .parts :deep(.item-icon) {
    width: 23px;
    height: 23px;
  }

  .values strong {
    font-size: 17px;
  }
}
</style>
