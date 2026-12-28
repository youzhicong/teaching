<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Entry, Mode, Setup, State } from './model';

import { computed, nextTick, onDeactivated, ref, watch } from 'vue';

import { useIntervalFn } from '@vueuse/core';

import { signed } from '../impact/model';
import { validNumber } from '../investigate/model';
import { useExperimentRecords } from '../workshop/experiment-records';
import { downloadLesson } from '../workshop/lesson-log';
import {
  compare,
  endTick,
  evaluate,
  evidence,
  explain,
  initial,
  limit,
  mirror,
  modes,
  prediction,
  sample,
  settings,
  setup,
  states,
  stops,
  travel,
  verdict,
} from './model';
import { report, restore } from './record';
import Rig from './rig.vue';
const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  lesson: Lesson;
}>();
const emit = defineEmits<{ back: []; select: [number] }>();
const { entries, selected, append, choose, empty, temporary } =
  useExperimentRecords('ganxue-lift-v1', restore);

const s = ref<Setup>(setup(initial));
const p = computed(() => sample(s.value));
const other = computed(() => mirror(s.value));
const force = ref('');
const state = ref<State>();
const paired = ref(false);
const clock = ref(0);
const reason = ref('');
const masked = defineModel<boolean>('masked', { required: true });
const comparing = ref(false);
const enlarged = ref(false);
const clearing = ref(false);
const submitted = ref<Entry>();
const result = computed(() => submitted.value && evaluate(submitted.value));
const pair = computed(() =>
  selected.value.flatMap((i) => (entries.value[i] ? [entries.value[i]] : [])),
);
const summary = computed(() => {
  const [a, b] = pair.value;
  return a && b ? compare(a, b) : '选择两次记录，比较两次秤示数与加速度方向。';
});

const maxTick = computed(() =>
  comparing.value
    ? Math.max(0, ...pair.value.map((r) => r.tick))
    : endTick(s.value),
);
const cursor = computed(() => (comparing.value ? clock.value : s.value.tick));
const replaying = computed(() => clock.value < maxTick.value);
const matchedTick = ref(40);
const earlier = computed(() => ({
  ...setup(s.value),
  tick: matchedTick.value,
}));
const boards = computed(() => {
  if (comparing.value) {
    return pair.value.map((row) => ({
      ...setup(row),
      tick: Math.min(row.tick, clock.value),
    }));
  }
  if (paired.value) {
    const later = mirror(earlier.value);
    if (later) {
      return [earlier.value, later];
    }
  }
  return [];
});
const heaviest = computed(() =>
  Math.max(...boards.value.map((r) => r.mass), 0),
);
const { pause, resume, isActive } = useIntervalFn(
  () => {
    update(cursor.value + 1);
    if (cursor.value >= maxTick.value) {
      pause();
    }
  },
  50,
  { immediate: false },
);
onDeactivated(pause);
function reset() {
  pause();
  state.value = undefined;
  reason.value = '';
  force.value = '';
  submitted.value = undefined;
}
watch(() => props.active, reset);
watch(
  [force, state, reason],
  () => {
    submitted.value = undefined;
  },
  { flush: 'sync' },
);
function change(patch: Partial<Setup>) {
  reset();
  s.value = setup({ ...s.value, ...patch });
}
function switchMode(mode: Mode) {
  if (mode === s.value.mode) {
    return;
  }
  let tick = s.value.tick;
  if (mode === 'fall') {
    tick = 30;
  } else if (s.value.mode === 'fall') {
    tick = initial.tick;
  }
  change({ mode, tick });
}
function update(tick: number) {
  if (comparing.value) {
    clock.value = Math.max(0, Math.min(tick, maxTick.value));
    return;
  }
  const next = limit(s.value, tick);
  if (next !== s.value.tick) {
    if (submitted.value) {
      reset();
    }
    s.value.tick = next;
  }
}
function seek(tick: number) {
  pause();
  update(tick);
}
function play() {
  if (isActive.value) {
    pause();
    return;
  }
  if (submitted.value && !comparing.value) {
    reset();
  }
  if (cursor.value >= maxTick.value) {
    update(0);
  }
  resume();
}
function twin() {
  pause();
  if (!paired.value && other.value) {
    matchedTick.value = Math.min(s.value.tick, other.value.tick);
  }
  paired.value = !paired.value;
}
function useMoment(index: number) {
  const chosen = boards.value[index];
  if (chosen) {
    paired.value = false;
    change(chosen);
  }
}
function history() {
  pause();
  paired.value = false;
  comparing.value = !comparing.value;
  clock.value = maxTick.value;
  enlarged.value = false;
  clearing.value = false;
}
function select(i: number) {
  pause();
  choose(i);
  clock.value = maxTick.value;
  clearing.value = false;
}
function mask() {
  const hide = !masked.value;
  masked.value = hide;
  if (hide && submitted.value && !comparing.value) {
    reset();
  }
}
const valid = computed(
  () =>
    validNumber(force.value) &&
    Number(force.value) >= 0 &&
    Number(force.value) <= 2000,
);
const label = computed(() => {
  if (submitted.value) {
    return '已记录 · 修改后可再测';
  }
  if (isActive.value) {
    return '暂停后记录';
  }
  if (force.value && !valid.value) {
    return '请填写 0 到 2000 之间的数值';
  }
  return masked.value ? '记录预测' : '核对并记录';
});
const ready = computed(
  () => !isActive.value && !submitted.value && state.value && valid.value,
);
function submit() {
  if (!ready.value || !state.value) {
    return;
  }
  const row: Entry = {
    ...setup(s.value),
    slot: props.active,
    group:
      props.groups.find((g) => g.slot === props.active)?.group.trim() || '本组',
    force: Number(force.value),
    state: state.value,
    reason: reason.value.trim(),
  };
  submitted.value = row;
  append(row);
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

  force.value = String(row.force);
  state.value = row.state;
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
    props.lesson.title + '-升降机实操.html',
    report(props.lesson, entries.value, pair.value),
    'text/html',
  );
}
</script>

<template>
  <section class="lift-bench">
    <header class="line">
      <button @click="emit('back')">← 小组探究</button>
      <b>升降机实操</b>
      <template v-if="!comparing && !paired">
        <button
          v-for="(name, k) in modes"
          :key="k"
          :aria-pressed="s.mode === k"
          @click="switchMode(k)"
        >
          {{ name }}
        </button>
      </template>
      <button
        v-if="!comparing"
        :aria-pressed="paired"
        :disabled="!other"
        @click="twin"
      >
        {{ paired ? '返回调节' : '同速对照' }}
      </button>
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
    <article
      :class="{ wide: comparing || paired, enlarged: enlarged || paired }"
    >
      <template v-if="!paired && !comparing">
        <div class="controls">
          <label class="line"
            >质量<input
              type="range"
              aria-label="乘客质量"
              min="10"
              max="80"
              step="5"
              :value="s.mass"
              @input="
                change({
                  mass: Number(($event.target as HTMLInputElement).value),
                })
              "
            /><b>{{ s.mass }} kg</b></label
          >
          <label v-if="s.mode !== 'fall'" class="line"
            >加速与制动<input
              type="range"
              aria-label="加速度大小"
              min="0.2"
              max="5"
              step="0.2"
              :value="s.power"
              @input="
                change({
                  power: Number(($event.target as HTMLInputElement).value),
                })
              "
            /><b>{{ s.power.toFixed(1) }} m/s²</b></label
          >
          <b v-else>释放后 a = −9.8 m/s²</b>
        </div>
        <div class="scene" data-experiment-snapshot>
          <div class="line state">
            <b>{{ modes[s.mode] }} · {{ s.mass }} kg</b>
            <span
              >高度 {{ p.height.toFixed(2) }} /
              {{ travel(s).toFixed(1) }} m</span
            >
            <span class="push">向上为正</span>
          </div>
          <Rig :s="s" :masked="masked" @seek="seek" />
        </div>
      </template>
      <template v-else>
        <div v-if="paired" class="line">
          <b>同速对照</b>
          <span>两次速度均为 {{ signed(sample(earlier).velocity) }} m/s</span>
          <span class="push">拖动下方滑杆，同时改变两个取样时刻</span>
        </div>
        <div v-else class="line">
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
            {{ clearing ? '取消' : '清空升降机记录' }}
          </button>
          <button v-if="clearing" @click="clear">确认清空</button>
        </div>

        <div v-if="boards.length" class="duo" data-experiment-snapshot>
          <section v-for="(row, i) in boards" :key="i">
            <div class="line state">
              <b v-if="paired">{{ sample(row).phase }}</b>
              <b v-else>{{ pair[i]?.group }}</b>
              <span class="push">{{ settings(row) }}</span>
            </div>
            <Rig :s="row" :masked="masked" :scale-mass="heaviest" readonly />
            <b v-if="!masked" class="frame">{{ evidence(row) }}</b>
            <b v-else-if="comparing && pair[i]" class="frame">{{
              prediction(pair[i])
            }}</b>
          </section>
        </div>
      </template>
      <div v-if="paired" class="line timeline">
        <button @click="useMoment(0)">选加速时刻作答</button>
        <span>慢</span>
        <input
          type="range"
          aria-label="同速取样"
          min="21"
          max="59"
          step="1"
          v-model.number="matchedTick"
          :aria-valuetext="`${signed(sample(earlier).velocity)} m/s`"
        />
        <span>快</span>
        <button @click="useMoment(1)">选制动时刻作答</button>
      </div>
      <div v-else-if="!comparing || pair.length" class="line timeline">
        <button class="focus" :disabled="!maxTick" @click="play">
          {{ isActive ? '暂停' : '播放行程' }}
        </button>
        <button @click="seek(0)">起点</button>
        <input
          type="range"
          aria-label="行程时刻"
          min="0"
          :max="maxTick"
          step="1"
          :value="cursor"
          :aria-valuetext="`${(cursor / 20).toFixed(2)} 秒`"
          @input="seek(Number(($event.target as HTMLInputElement).value))"
        />
        <template v-if="!comparing">
          <button
            v-for="stop in stops(s)"
            :key="stop.tick"
            :aria-pressed="s.tick === stop.tick"
            @click="seek(stop.tick)"
          >
            {{ stop.text }}
          </button>
        </template>
        <template v-else>
          <span>各组停在作答时刻</span>
          <button @click="seek(maxTick)">查看原帧</button>
        </template>
      </div>
      <div v-if="paired" class="note">
        <b>{{
          masked ? '速度相同，秤示数也相同吗？' : '速度相同，加速度方向相反。'
        }}</b>
        <p v-if="!masked">
          比较两条速度图线在白线处的斜率。支持力之差为
          {{ Math.abs(2 * s.mass * s.power).toFixed(0) }} N，重力不变。
        </p>
        <p v-else>分别判断两个时刻的加速度方向，然后揭晓秤示数。</p>
      </div>
      <p class="tip" v-else-if="!comparing">
        {{
          s.mode === 'fall'
            ? '仅展示释放后的第一秒，不模拟碰撞。拖动白线，观察速度怎样变化。'
            : '拖动图中白线取样。加速或制动时点「同速对照」，看相同速度下的两次读数。'
        }}
      </p>
      <template v-else>
        <p v-if="replaying" class="tip">回放中 · 下方保留两组在原时刻的作答</p>
        <p v-else class="tip">
          {{
            masked
              ? '先看两组预测，再比较各自的速度方向和加速度方向。'
              : summary
          }}
        </p>
        <div v-if="!enlarged" class="duo replies">
          <section v-for="(row, i) in pair" :key="i">
            <div class="line">
              <b>{{ (row.tick / 20).toFixed(2) }} s · {{ prediction(row) }}</b
              ><button class="push" @click="replay(row)">恢复条件</button>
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
    <aside v-if="!comparing && !paired">
      <div class="line">
        <select
          aria-label="升降机实验小组"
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
        <h2>{{ p.time.toFixed(2) }} 秒时，秤会怎样显示？</h2>
        <div class="choices">
          <button
            type="button"
            v-for="(name, k) in states"
            :key="k"
            :aria-pressed="state === k"
            @click="state = k"
          >
            {{ name }}
          </button>
        </div>
        <label class="line aim"
          >支持力<input
            v-model.trim="force"
            maxlength="12"
            inputmode="decimal"
            aria-label="预测支持力"
            placeholder="输入秤示数"
          />
          N</label
        >
        <textarea
          v-model="reason"
          maxlength="300"
          aria-label="升降机预测理由"
          rows="2"
          placeholder="说说判断依据。速度和加速度分别指向哪里？"
        ></textarea>
        <small>g 取 9.8 m/s²，允许误差 ±0.5 N。秤显示力的大小。</small>
        <button class="focus" :disabled="!ready">{{ label }}</button>
      </form>
      <small v-if="temporary">无法暂存，请在离开前导出实验。</small>
      <div class="note" v-if="masked" role="status">
        <b>{{ submitted ? '已保存，可交给下一组' : '读数已隐藏' }}</b>
        <p>先读速度和加速度，预测秤示数。两组记录后，在分组对照中一起揭晓。</p>
      </div>
      <div
        v-else-if="submitted && result"
        role="status"
        class="note"
        :class="{ retry: !result.correct }"
      >
        <b>{{ verdict(submitted) }} · {{ states[p.state] }} {{ p.force }} N</b>
        <p>{{ result.feedback }}</p>
        <button v-if="other" @click="twin">比较相同速度下的两次读数</button>
        <button v-else @click="mask">隐藏读数再预测</button>
      </div>
      <div v-else class="note" role="status">
        <b>{{ p.phase }} · {{ states[p.state] }}</b>
        <p>{{ explain(s) }}</p>
        <small
          >N − mg = ma，向上为正。虚线表示重力大小，秤的形变为放大示意。</small
        >
      </div>
    </aside>
  </section>
</template>
<style scoped>
.lift-bench {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr) clamp(356px, 30vw, 540px);
  gap: clamp(8px, 1.2vh, 16px) 12px;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.lift-bench :deep(*) {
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

.scene :deep(.lift-rig) {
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

.choices {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.45em;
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
  white-space: nowrap;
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

.wide .duo :deep(.lift-rig) {
  max-height: 37vh;
}

.wide.enlarged .duo :deep(.lift-rig) {
  max-height: 52vh;
}

@media (max-height: 780px) {
  .wide {
    gap: 0.37em;
  }

  .wide .duo :deep(.lift-rig) {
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
  .lift-bench {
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

.timeline button {
  padding-inline: 0.55em;
}

@media (max-height: 780px) {
  .wide .duo :deep(.lift-rig) {
    max-height: 31vh;
  }
}
</style>
