<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Entry, Setup } from './model';

import { computed, nextTick, onDeactivated, ref, watch } from 'vue';

import { useIntervalFn } from '@vueuse/core';

import { signed } from '../beam/model';
import { validNumber } from '../investigate/model';
import { useExperimentRecords } from '../workshop/experiment-records';
import { downloadLesson } from '../workshop/lesson-log';
import {
  compare,
  direction,
  evaluate,
  evidence,
  journey,
  prediction,
  presets,
  settings,
  setup,
  verdict,
} from './model';
import { report, restore } from './record';
import Rig from './rig.vue';
const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  lesson: Lesson;
}>();
const emit = defineEmits<{ select: [number] }>();
const { entries, selected, append, choose, empty, temporary } =
  useExperimentRecords('ganxue-potential-v1', restore);
const s = ref<Setup>(setup(presets.沿等势线));

const path = computed(() => journey(s.value));
const voltage = ref('');
const work = ref('');
const reason = ref('');
const masked = ref(false);
const comparing = ref(false);
const enlarged = ref(false);
const clearing = ref(false);
const guide = ref(false);
const submitted = ref<Entry>();
const result = computed(() => submitted.value && evaluate(submitted.value));
const pair = computed(() =>
  selected.value.flatMap((i) => (entries.value[i] ? [entries.value[i]] : [])),
);
const summary = computed(() => {
  const [a, b] = pair.value;
  return a && b ? compare(a, b) : '选择两次记录，对照两条路径的电场力做功。';
});
const fraction = ref(1);
const moving = computed(() =>
  comparing.value
    ? pair.value.some((row) => journey(row).length > 0)
    : path.value.length > 0,
);
const tip = computed(() => {
  const t = fraction.value;
  if (!masked.value && (!path.value.length || (t > 0 && t < 1))) {
    return direction(s.value, t, path.value);
  }
  const help = '拖动 A、B，左右键转向，上下键调半径。外力沿黄线引导。';
  return masked.value ? help : help + '可拖动曲线回看。';
});
function inspect() {
  const { firstStop, secondStop } = path.value;
  const stops = [0, firstStop, secondStop, 1];
  const centers = stops.slice(1).flatMap((end, i) => {
    const start = stops[i] ?? 0;
    return end > start ? [(start + end) / 2] : [];
  });
  seek(centers.find((t) => t > fraction.value) ?? centers[0] ?? 1);
}
const { pause, resume, isActive } = useIntervalFn(
  () => {
    fraction.value = Math.min(1, fraction.value + 0.008);
    if (fraction.value >= 1) {
      pause();
    }
  },
  30,
  { immediate: false },
);
onDeactivated(pause);
function seek(n: number) {
  pause();
  fraction.value = n;
}
function play() {
  if (isActive.value) {
    pause();
    return;
  }
  if (fraction.value === 1) {
    fraction.value = 0;
  }
  resume();
}

function reset() {
  seek(1);
  voltage.value = '';
  work.value = '';
  reason.value = '';
  submitted.value = undefined;
  guide.value = false;
}
watch(() => props.active, reset);
function change(patch: Partial<Setup>) {
  reset();
  s.value = setup({ ...s.value, ...patch });
}
watch(
  [voltage, work, reason],
  () => {
    submitted.value = undefined;
  },
  { flush: 'sync' },
);
function valid(value: string) {
  return validNumber(value) && Math.abs(Number(value)) <= 9999;
}
const ready = computed(
  () => !submitted.value && valid(voltage.value) && valid(work.value),
);
const label = computed(() => {
  if (submitted.value) {
    return '已记录 · 修改后可再测';
  }
  if (
    (voltage.value && !valid(voltage.value)) ||
    (work.value && !valid(work.value))
  ) {
    return '请填写 −9999 到 9999 之间的数值';
  }
  return masked.value ? '记录预测' : '核对并记录';
});
function mask() {
  masked.value = !masked.value;
  guide.value = false;
  if (masked.value && !comparing.value && submitted.value) {
    reset();
  }
}
function submit() {
  if (!ready.value) {
    return;
  }
  const row: Entry = {
    ...setup(s.value),
    slot: props.active,
    group:
      props.groups.find((g) => g.slot === props.active)?.group.trim() || '本组',
    reason: reason.value.trim(),
    voltage: Number(voltage.value),
    work: Number(work.value),
  };
  submitted.value = row;
  append(row);
  seek(1);
}
function history() {
  seek(1);
  comparing.value = !comparing.value;
  enlarged.value = false;
  clearing.value = false;
}
function select(i: number) {
  choose(i);
  seek(1);
  clearing.value = false;
}
async function replay(row: Entry) {
  if (
    row.slot !== props.active &&
    props.groups.some((g) => g.slot === row.slot)
  ) {
    emit('select', row.slot);
    await nextTick();
  }
  history();
  change(row);

  voltage.value = String(row.voltage);
  work.value = String(row.work);
  reason.value = row.reason;
}
function next() {
  const i = props.groups.findIndex((g) => g.slot === props.active);
  const g = props.groups[(i + 1) % props.groups.length];
  if (g) {
    emit('select', g.slot);
  }
}
function clear() {
  empty();
  reset();
  history();
}
function save() {
  downloadLesson(
    props.lesson.title + '-电势实操.html',
    report(props.lesson, entries.value, pair.value),
    'text/html',
  );
}

const inputs = [
  { key: 'a', label: 'A 半径' },
  { key: 'b', label: 'B 半径' },
  { key: 'via', label: '绕行半径' },
] as const;
</script>
<template>
  <section class="pt-bench">
    <header class="line">
      <b>电势实操</b>
      <template v-if="!comparing">
        <button v-for="(ex, n) in presets" :key="n" @click="change(ex)">
          {{ n }}
        </button>
      </template>
      <button :aria-pressed="masked" @click="mask">
        {{ masked ? '揭晓结果' : '暂不揭晓' }}
      </button>
      <button class="push" :disabled="!entries.length" @click="history">
        {{ comparing ? '返回实操' : `分组对照 · ${entries.length}` }}
      </button>
      <button :disabled="!entries.length || masked" @click="save">
        导出实验
      </button>
    </header>
    <article :class="{ wide: comparing, enlarged }">
      <template v-if="!comparing">
        <div class="controls">
          <label v-for="input in inputs" :key="input.key" class="line">
            {{ input.label }}
            <input
              type="range"
              min="5"
              max="40"
              :aria-label="input.label"
              :value="s[input.key]"
              @input="
                change({
                  [input.key]: Number(
                    ($event.target as HTMLInputElement).value,
                  ),
                })
              "
            />
            <b>{{ s[input.key] }} cm</b>
          </label>
          <label class="line"
            >源电荷 Q
            <input
              type="range"
              aria-label="源电荷量大小"
              min="1"
              max="10"
              :value="Math.abs(s.source)"
              @input="
                change({
                  source:
                    Math.sign(s.source) *
                    Number(($event.target as HTMLInputElement).value),
                })
              "
            />
            <b>{{ s.source > 0 ? '+' : '' }}{{ s.source }} nC</b>
          </label>
        </div>
        <div class="scene" data-experiment-snapshot>
          <div class="line state">
            <b>A {{ s.alpha }}° → B {{ s.beta }}°</b>
            <span>逆时针 {{ path.sweep }}°</span>
            <button class="push" @click="change({ source: -s.source })">
              源电荷反号
            </button>
            <button @click="change({ probe: -s.probe })">试探电荷反号</button>
          </div>
          <Rig
            :s="s"
            :fraction="fraction"
            :masked="masked"
            @move="change"
            @seek="seek"
          />
        </div>
      </template>
      <template v-else>
        <div class="line">
          <b>分组对照</b>
          <div class="tabs line">
            <button
              v-for="(row, i) in entries"
              :key="i"
              :aria-pressed="selected.includes(i)"
              @click="select(i)"
            >
              {{ i + 1 }} · {{ row.group }}
            </button>
          </div>
          <button v-if="pair.length" @click="enlarged = !enlarged">
            {{ enlarged ? '显示作答' : '放大对照' }}
          </button>
          <button @click="clearing = !clearing">
            {{ clearing ? '取消' : '清空电势记录' }}
          </button>
          <button v-if="clearing" @click="clear">确认清空</button>
        </div>
        <div v-if="pair.length" class="duo" data-experiment-snapshot>
          <section v-for="(row, i) in pair" :key="i">
            <div class="line state">
              <b>{{ row.group }}</b><span class="push">{{
                settings(row)
              }}</span>
            </div>

            <Rig :s="row" :fraction="fraction" :masked="masked" readonly />
            <b class="frame">{{ masked ? prediction(row) : evidence(row) }}</b>
          </section>
        </div>
      </template>
      <div v-if="!comparing || pair.length" class="line timeline">
        <button class="focus" :disabled="!moving" @click="play">
          {{ isActive ? '暂停' : '慢放路径' }}
        </button>
        <button @click="seek(0)">起点 A</button>
        <input
          type="range"
          min="0"
          max="1"
          step="0.001"
          :value="fraction"
          aria-label="移动进度"
          :disabled="!moving"
          @input="seek(Number(($event.target as HTMLInputElement).value))"
        />
        <template v-if="!comparing">
          <button :disabled="!path.firstStop" @click="seek(path.firstStop)">
            首段末
          </button>
          <button :disabled="!path.sweep" @click="seek(path.secondStop)">
            圆弧末
          </button>
        </template>
        <span v-else>按路程比例同步</span>
        <button @click="seek(1)">终点 B</button>
      </div>
      <p v-if="!comparing" class="tip">{{ tip }}</p>
      <template v-else>
        <p class="tip">
          {{
            masked ? '先看两组预测。路径改变后，电场力的总功会变吗？' : summary
          }}
        </p>
        <div v-if="!enlarged" class="duo replies">
          <section v-for="(row, i) in pair" :key="i">
            <div class="line">
              <b>{{ prediction(row) }}</b><button
                class="push"
                @click="replay(row)"
              >
                恢复条件
              </button>
            </div>
            <p v-if="row.reason">理由 · {{ row.reason }}</p>
            <div
              v-if="!masked"
              class="note"
              :class="{ retry: !evaluate(row).correct }"
            >
              <p>{{ verdict(row) }} · {{ evaluate(row).feedback }}</p>
            </div>
          </section>
        </div>
      </template>
    </article>
    <aside v-if="!comparing">
      <div class="line">
        <select
          aria-label="电势实验小组"
          :value="active"
          @change="
            emit('select', Number(($event.target as HTMLSelectElement).value))
          "
        >
          <option v-for="g in groups" :key="g.slot" :value="g.slot">
            {{ g.group }}
          </option>
        </select>
        <button v-if="groups.length > 1" @click="next">下一组接手 →</button>
      </div>

      <form @submit.prevent="submit">
        <h2>走不同的路径，总功会变吗？</h2>
        <label class="line aim"
          >B 点电势<input
            v-model.trim="voltage"
            maxlength="12"
            inputmode="decimal"
            aria-label="B 点电势"
            placeholder="预测 φB"
          />
          V</label
        >
        <label class="line aim"
          >电场力总功<input
            v-model.trim="work"
            maxlength="12"
            inputmode="decimal"
            aria-label="电场力总功"
            placeholder="预测 A 到 B 的功"
          />
          pJ</label
        >
        <textarea
          v-model="reason"
          aria-label="电势预测理由"
          maxlength="300"
          rows="2"
          placeholder="写下你的依据，哪一段做正功？哪一段做负功？"
        ></textarea>
        <small>以无穷远为零电势。允许误差 ±0.5 V 和 ±0.5 pJ。</small>
        <button class="focus" :disabled="!ready">{{ label }}</button>
      </form>
      <small v-if="temporary">无法暂存，请在离开前导出实验。</small>
      <div v-if="masked" class="note" role="status">
        <b>{{ submitted ? '预测已保存，可交给下一组' : '读数已隐藏' }}</b>
        <p>保持 A、B 不动，只改变绕行半径。两组都记录后，在分组对照中揭晓。</p>
      </div>
      <div
        v-else-if="submitted && result"
        class="note"
        :class="{ retry: !result.correct }"
        role="status"
      >
        <b>{{ verdict(submitted) }}</b>
        <p>φB {{ signed(path.end) }} V · 总功 {{ signed(path.total) }} pJ</p>
        <p>{{ result.feedback }}</p>
        <div class="line">
          <button v-if="moving" @click="inspect">逐段看方向</button>
          <button v-if="!result.correct" @click="mask">隐藏读数再预测</button>
          <button v-else @click="change({ via: s.via === 10 ? 30 : 10 })">
            只换绕行半径再测
          </button>
        </div>
      </div>
      <div v-else class="note" role="status">
        <b>观察电场与做功</b>
        <p>蓝箭头表示电场方向。试探电荷反号后，力和电场的方向还一致吗？</p>
        <button @click="guide = !guide">
          {{ guide ? '收起公式' : '查看计算提示' }}
        </button>
        <small v-if="guide"
          >φ = kQ/r，k 取 9 × 10⁹ N·m²/C²。Q 用 nC、r 用 cm 时，φ =
          900Q/r（V）。W = q(φA − φB)，1 pC × 1 V = 1 pJ。</small
        >
      </div>
    </aside>
  </section>
</template>
<style scoped>
.pt-bench {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(356px, 30vw, 540px);
  gap: clamp(8px, 1.2vh, 16px) 12px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.pt-bench :deep(*) {
  box-sizing: border-box;
}

header,
.wide {
  grid-column: 1/-1;
}

.line {
  display: flex;
  gap: 0.5em;
  align-items: center;
}

.push {
  margin-left: auto;
}

h2,
p {
  margin: 0;
  overflow-wrap: anywhere;
}

h2,
header > b {
  font-size: 1.12em;
}

button,
select,
.aim input,
textarea {
  min-width: 0;
  padding: 0.43em 0.69em;
  margin: 0;
  font: inherit;
  color: inherit;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button,
select {
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

button[aria-pressed='true'],
button:enabled:hover {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

button.focus {
  color: var(--ivory);
  background: var(--accent);
  border-color: var(--accent);
}

button.focus:enabled:hover {
  color: var(--ivory);
  background: var(--ink);
}

button:disabled {
  cursor: default;
  opacity: 0.55;
}

article,
aside,
form,
.scene,
.note {
  display: flex;
  flex-direction: column;
  gap: 0.64em;
  min-width: 0;
}

article,
aside {
  padding: clamp(12px, 1.15vw, 22px);
  overflow: auto;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

article > *,
aside > * {
  flex-shrink: 0;
}

.timeline input,
.aim input,
.controls label,
select,
.controls input {
  flex: 1;
}

.scene {
  flex: 1 1 0;
  gap: 0.45em;
  min-height: 220px;
}

.scene :deep(.pt-rig) {
  display: block;
  flex: 1;
  width: 100%;
  height: 0;
  min-height: 0;
}

.state {
  gap: 0.8em;
  color: var(--muted);
}

.timeline input,
.controls input {
  min-width: 0;
  accent-color: var(--accent);
  cursor: pointer;
}

.tip {
  font-size: 0.96em;
  color: var(--accent);
  text-align: center;
}

.controls {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.6em;
}

.controls label {
  min-width: 0;
  margin-right: 1em;
}

.aim input {
  text-align: center;
}

.frame {
  color: var(--accent);
  text-align: center;
}

.tabs {
  flex: 1;
  min-width: 0;
  overflow: auto;
}

.tabs button {
  flex: none;
}

.duo {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1em;
}

.duo section {
  display: flex;
  flex-direction: column;
  gap: 0.32em;
  min-width: 0;
}

.wide .state {
  font-size: 0.95em;
  white-space: nowrap;
}

.wide .note {
  gap: 0.17em;
  padding: 0.33em 0.66em;
}

.wide button {
  padding: 0.3em 0.55em;
}

.wide .duo :deep(.pt-rig) {
  max-height: 37vh;
}

.wide.enlarged .duo :deep(.pt-rig) {
  max-height: 52vh;
}

@media (max-height: 780px) {
  .wide {
    gap: 0.37em;
  }

  .wide .duo :deep(.pt-rig) {
    max-height: 34vh;
  }

  .replies {
    font-size: 0.94em;
  }
}

@media (max-width: 1180px) {
  .wide .state {
    font-size: 0.83em;
  }
}

textarea {
  resize: vertical;
}

.note {
  gap: 0.32em;
  padding: 0.7em 0.85em;
  color: var(--accent);
  background: var(--mint);
  border-radius: var(--small);
}

.note p {
  color: var(--ink);
}

.note.retry {
  color: rgb(145 65 15);
  background: rgb(255 240 219);
}

small {
  font-size: 0.87em;
  line-height: 1.4;
  color: var(--muted);
}

@media (max-height: 780px) {
  article,
  aside,
  form {
    gap: 0.48em;
  }

  .note {
    padding: 0.55em 0.7em;
    font-size: 0.94em;
  }

  button,
  select {
    padding-block: 0.38em;
  }
}

@media (max-width: 1180px) {
  .pt-bench {
    grid-template-columns: minmax(0, 1fr) 320px;
    column-gap: 9px;
  }

  button,
  select {
    padding-inline: 0.49em;
  }

  .line {
    gap: 0.37em;
  }

  .timeline,
  .state,
  .controls {
    font-size: 0.91em;
  }

  header {
    font-size: 0.9em;
  }
}

.controls b {
  min-width: 5em;
  font-variant-numeric: tabular-nums;
  text-align: end;
}

.wide .state b {
  overflow: hidden;
  text-overflow: ellipsis;
}

.wide .frame {
  overflow-wrap: anywhere;
}

.state button {
  padding-block: 0.26em;
}

@media (max-height: 780px) {
  .wide .duo :deep(.pt-rig) {
    max-height: 31vh;
  }
}
</style>
