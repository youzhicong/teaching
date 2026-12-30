<script setup lang="ts">
import type { LabNote } from './notebook';

import { computed, onBeforeUnmount, ref, watch } from 'vue';

import { useListening } from '../acoustics/audio';
import DopplerBoard from './doppler-board.vue';
import ElectronBoard from './electron-board.vue';
import EquipotentialBoard from './equipotential-board.vue';
import { snap } from './experiment';
import { fields } from './field-optics';
import GratingBoard from './grating-board.vue';
import ItemIcon from './item-icon.vue';
import MagpathBoard from './magpath-board.vue';
import { benchTitles, noteKey, pairLink } from './notebook';
import { toneSetup } from './oscillation';
import PhotoelectricBoard from './photoelectric-board.vue';
import {
  alignClocks,
  checkPhysics,
  compareSetups,
  isWave,
  parsePhysics,
  physicsCondition,
  physicsFromLesson,
  physicsLink,
  physicsProgress,
  validPhysicsLink,
} from './physics-bench';
import ResonanceBoard from './resonance-board.vue';
import SlitBoard from './slit-board.vue';
import { copyTask, labels, taskLink } from './task';
import WaveBoard from './wave-board.vue';

const props = defineProps<{ conditions?: string[]; route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const sharedTime = ref(false);
const setup = ref(parsePhysics(props.route));
const boards = {
  'field-probe': EquipotentialBoard,
  deflector: ElectronBoard,
  'proton-orbit': MagpathBoard,
  'grating-screen': GratingBoard,
  'slit-screen': SlitBoard,
  phototube: PhotoelectricBoard,
  'wave-rope': WaveBoard,
  resonator: ResonanceBoard,
  'sound-cart': DopplerBoard,
};
const missing = computed(() =>
  setup.value.kit.filter((name) => !setup.value.parts.includes(name)),
);
const doppler = computed(() => setup.value.key === 'sound-cart');
const staticLoad = computed(
  () => setup.value.key === 'resonator' && !setup.value.a,
);
const readout = computed(() =>
  staticLoad.value ? '静态响应比' : setup.value.lesson.output,
);
const periodic = computed(() => isWave(setup.value));
const secondAxis = computed(() => setup.value.meta.change === 'y');
const category = computed(() => {
  if (periodic.value) {
    return '振动与波';
  }
  return fields.some((f) => f.key === setup.value.key)
    ? '电场与磁场'
    : '衍射与光电';
});
const steps = computed(() => {
  if (!periodic.value) {
    return 20;
  }
  return doppler.value ? 48 : 16;
});
const fraction = ref(0);
const running = ref(false);
const speed = ref(1);
const answer = ref('');
const saved = ref(false);
const history = ref<LabNote[]>([]);
const shareBox = ref('');
const copied = ref(false);
const { listen, channel, unavailable, stop } = useListening();
const result = computed(() => checkPhysics(setup.value, answer.value));
const done = computed(
  () => fraction.value === 1 && !running.value && !missing.value.length,
);

const currentUrl = computed(() => physicsLink(setup.value));
// 两组任务打开时就显示另一组，切换当前组时仍只记录当前装置。
function pairedReference() {
  const pair = props.conditions;
  if (pair?.length !== 2 || !pair.includes(currentUrl.value)) {
    return '';
  }
  return pair.find((url) => url !== currentUrl.value) ?? '';
}
const referenceUrl = ref(pairedReference());
const reference = computed(() => {
  const url = referenceUrl.value;
  if (noteKey(url) === setup.value.key && validPhysicsLink(url)) {
    return parsePhysics(url.slice(1));
  }
  return undefined;
});
const clocks = computed(
  () => reference.value && alignClocks(setup.value, reference.value),
);
const sync = computed(() => sharedTime.value && !!clocks.value);
function phase(side: 'current' | 'reference') {
  if (!sync.value || !clocks.value) {
    return fraction.value;
  }
  return Math.min(1, clocks.value[side] * fraction.value);
}
const currentFrame = computed(() => phase('current'));
const referenceFrame = computed(() => phase('reference'));
const progress = computed(() =>
  physicsProgress(setup.value, currentFrame.value),
);
function setReference(url: string) {
  sharedTime.value = false;
  copied.value = false;
  shareBox.value = '';
  referenceUrl.value = url;
}
function syncChange() {
  seek(0);
  sharedTime.value = !sharedTime.value;
}
const referenceOptions = computed(() =>
  (props.conditions ?? [])
    .map((url, i) => ({ url, label: labels[i] }))
    .filter(
      ({ url }) =>
        noteKey(url) === setup.value.key &&
        validPhysicsLink(url) &&
        url !== currentUrl.value,
    ),
);
const comparison = computed(
  () => reference.value && compareSetups(reference.value, setup.value),
);
const replayPair = computed(() => {
  if (!comparison.value?.changes.length) {
    return '';
  }
  return pairLink([currentUrl.value, referenceUrl.value]);
});
const cutoffTask = taskLink(
  [480, 490, 500, 600, 700, 800].map((frequency) =>
    physicsFromLesson('photoelectric', frequency, 2),
  ),
  '先在 480 和 490 THz 观察光电子能否逸出。只选逸出区作图，用直线估算逸出功和截止频率。',
);
const playText = computed(() => {
  if (running.value) {
    return '暂停';
  }
  if (staticLoad.value) {
    return '读取静态位移';
  }
  if (done.value) {
    return '重新观察';
  }
  return fraction.value ? '继续' : '开始观察';
});
let frame = 0;
function pause() {
  cancelAnimationFrame(frame);
  running.value = false;
}
function seek(value: number) {
  pause();
  fraction.value = Math.min(1, Math.max(0, value));
}
function advance() {
  seek((Math.floor(fraction.value * steps.value + 1e-8) + 1) / steps.value);
}
function play() {
  if (running.value) {
    pause();
    return;
  }
  if (staticLoad.value) {
    seek(1);
    return;
  }
  if (done.value) {
    seek(0);
  }
  running.value = true;
  let last = performance.now();
  // 每段用统一的回放时长，表头按装置的实际周期换算。暂停与步进共用一个时间轴。
  function tick(now: number) {
    fraction.value = Math.min(
      1,
      fraction.value + (Math.max(0, now - last) * speed.value) / 6000,
    );
    last = now;
    if (fraction.value >= 1) {
      pause();
      return;
    }
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
}
function reset() {
  seek(0);
  stop();
  answer.value = '';
  saved.value = false;
  shareBox.value = '';
  copied.value = false;
}
function restore(route: string) {
  reset();
  setup.value = parsePhysics(route);
}
watch(
  () => props.route,
  (route) => {
    history.value = [];
    restore(route);
    setReference(pairedReference());
  },
);
onBeforeUnmount(pause);
function toggle(name: string) {
  reset();
  const s = setup.value;
  s.parts = s.kit.filter((part) => s.parts.includes(part) !== (part === name));
}
function change(i: number, n: number) {
  reset();
  const s = setup.value;
  if (i === 0) {
    s.a = snap(s.lesson.x, n);
  } else {
    s.b = snap(s.lesson.y, n);
  }
}
function record() {
  const row = result.value.note;
  if (!done.value || saved.value || !row) {
    return;
  }
  saved.value = true;
  history.value = [
    row,
    ...history.value.filter((r) => r.url !== row.url),
  ].slice(0, 16);
  emit('note', row);
}
async function share(hash: string) {
  const url = new URL(hash, location.href);
  url.search = '';
  shareBox.value = url.href;
  copied.value = false;
  if ((await copyTask(url.href)) && shareBox.value === url.href) {
    copied.value = true;
  }
}
</script>
<template>
  <section
    class="physics-bench"
    :class="[setup.key, { oscillation: periodic }]"
  >
    <header>
      <div>
        <small>{{ category }} · {{ setup.meta.model }}</small>
        <h1>{{ benchTitles[setup.key] }}</h1>
      </div>
      <button @click="share(currentUrl)">复制装置链接</button>
    </header>
    <label v-if="shareBox"
      >{{ copied ? '已复制' : '请手动复制'
      }}<input
        aria-label="装置分享链接"
        :value="shareBox"
        readonly
        @focus="($event.target as HTMLInputElement).select()"
    /></label>
    <div class="stage" :class="{ dual: comparison }">
      <div class="panel">
        <p>{{ setup.meta.observe }}</p>
        <a
          v-if="setup.key === 'phototube' && conditions?.length !== 6"
          :href="cutoffTask"
          class="cutoff-link"
          >进阶探究 · 换到 2 eV 材料，分六次测截止频率 ↗</a
        >
        <div v-if="missing.length" class="missing">
          <h2>还需装上{{ missing.join('、') }}</h2>
          <button
            @click="
              reset();
              setup.parts = [...setup.kit];
            "
          >
            补齐器材
          </button>
        </div>
        <template v-else>
          <div class="actions reference-controls">
            <button
              class="pin-reference"
              :aria-pressed="!!reference"
              @click="setReference(reference ? '' : currentUrl)"
            >
              {{ reference ? '关闭对照' : '同屏对照 · 固定当前装置' }}
            </button>
            <button
              v-for="opt in referenceOptions"
              :key="opt.url"
              :aria-pressed="referenceUrl === opt.url"
              class="use-group"
              @click="setReference(referenceUrl === opt.url ? '' : opt.url)"
            >
              对照 {{ opt.label }} 组
            </button>
            <button
              v-if="clocks"
              class="same-time"
              :aria-pressed="sync"
              @click="syncChange"
            >
              {{ sync ? '切回相同进度' : '按同一时刻回放' }}
            </button>
            <button
              v-if="replayPair"
              class="share-pair"
              @click="share(replayPair)"
            >
              复制同屏链接
            </button>
            <a v-if="replayPair && conditions?.length !== 2" :href="replayPair"
              >用这两组布置探究 ↗</a
            >
          </div>
          <div v-if="comparison" class="clue">
            <strong>{{ comparison.clue }}</strong>
            <small
              >{{
                sync
                  ? '两台从零时刻同步，先到终点的装置停在末帧。'
                  : '两台按相同进度回放。'
              }}调参和记录只作用于当前装置。</small
            >
          </div>
          <div class="viewports">
            <div v-if="reference" class="reference" :key="referenceUrl">
              <div class="caption">
                <b>参考装置</b><span>{{ physicsCondition(referenceUrl) }}</span>
                <small
                  >{{ physicsProgress(reference, referenceFrame)
                  }}{{
                    sync && referenceFrame === 1 && !done ? ' · 已到末帧' : ''
                  }}</small
                >
              </div>
              <component
                :is="boards[reference.key]"
                :a="reference.a"
                :b="reference.b"
                :fraction="referenceFrame"
              />
            </div>
            <div class="current" key="current">
              <div v-if="reference" class="caption">
                <b>当前装置</b><span>{{ physicsCondition(currentUrl) }}</span>
                <small
                  >{{ progress
                  }}{{
                    sync && currentFrame === 1 && !done ? ' · 已到末帧' : ''
                  }}</small
                >
              </div>
              <component
                :is="boards[setup.key]"
                :a="setup.a"
                :b="setup.b"
                :fraction="currentFrame"
              />
            </div>
          </div>
          <p v-if="done && comparison" class="difference">
            {{ readout }} · 参考 {{ comparison.left }} {{ setup.lesson.unit }} ·
            当前 {{ comparison.right }} {{ setup.lesson.unit }} ·
            <b
              >当前减参考 {{ comparison.difference }} {{ setup.lesson.unit }}</b
            >
          </p>
          <div class="actions" v-if="doppler">
            <button
              v-for="(label, i) in ['声源原音', '接收音']"
              :key="label"
              class="listen"
              :aria-pressed="channel === label"
              @click="listen(toneSetup(setup, !!i), 'actual', label)"
            >
              {{ channel === label ? '停止' : '试听' }}{{ label }}
            </button>
            <small v-if="unavailable" role="status"
              >当前设备无法播放，仍可对比波面和频率计。</small
            >
            <small v-else>轻声试听，音高按实际频率播放。</small>
          </div>
          <div class="actions">
            <button
              class="primary play"
              :disabled="staticLoad && done"
              @click="play"
            >
              {{ playText }}
            </button>
            <template v-if="!staticLoad">
              <button :disabled="done" @click="advance">
                {{ periodic && !sync ? '前进 ¼ 周期' : '前进一格' }}
              </button>
              <button class="advance" :disabled="done" @click="seek(1)">
                到末帧
              </button>
              <select v-model="speed" aria-label="回放速度">
                <option v-for="v in [0.25, 0.5, 1, 2]" :key="v" :value="v">
                  {{ v }} 倍回放
                </option>
              </select>
            </template>
            <button @click="reset">复位</button>
          </div>
          <label v-if="!staticLoad" class="progress"
            >{{ sync ? '同步进度' : '回放进度' }}
            <input
              type="range"
              min="0"
              :max="steps * 25"
              step="1"
              aria-label="回放进度"
              :value="Math.round(fraction * steps * 25)"
              @input="
                seek(
                  Number(($event.target as HTMLInputElement).value) /
                    (steps * 25),
                )
              "
            />
            <b>{{ sync ? `${Math.round(fraction * 100)}%` : progress }}</b>
          </label>
          <form @submit.prevent="record" class="measure">
            <label
              ><span>{{ readout }} {{ setup.lesson.unit }}</span>
              <input
                :disabled="!done || saved"
                v-model="answer"
                :aria-label="readout"
                inputmode="decimal"
                autocomplete="off"
                :placeholder="`保留 ${setup.meta.digits} 位小数`"
              />
            </label>
            <button
              class="record primary"
              :disabled="!done || !result.note || saved"
            >
              {{ saved ? '已记录' : '核对并记录' }}
            </button>
            <p role="status" v-if="done">
              {{ saved ? result.note?.result : result.hint }}
            </p>
            <p v-else-if="staticLoad">
              驱动频率为零，读取恒力作用下的静态位移。
            </p>
            <p v-else>播放到末帧后填入读数。可暂停、逐步观察或拖动时间轴。</p>
            <p v-if="saved">{{ setup.meta.next }}</p>
          </form>
        </template>
      </div>
      <aside class="panel">
        <h2>实验条件</h2>
        <div class="actions">
          <button
            v-for="(value, i) in setup.meta.presets"
            :key="value"
            :aria-pressed="(secondAxis ? setup.b : setup.a) === value"
            @click="change(secondAxis ? 1 : 0, value)"
          >
            {{ setup.meta.names[i] }}
          </button>
        </div>
        <label
          v-for="(axis, i) in [setup.lesson.x, setup.lesson.y]"
          :key="axis[0]"
        >
          <span
            >{{ axis[0] }}
            <b>{{ i ? setup.b : setup.a }} {{ axis[1] }}</b></span
          >
          <input
            :aria-label="axis[0]"
            type="range"
            :min="axis[2]"
            :max="axis[3]"
            :step="axis[5] ?? 1"
            :value="i ? setup.b : setup.a"
            @input="
              change(i, Number(($event.target as HTMLInputElement).value))
            "
          />
        </label>
        <h2>器材架 · {{ setup.parts.length }} / {{ setup.kit.length }}</h2>
        <div class="parts">
          <button
            v-for="name in setup.kit"
            :key="name"
            :aria-pressed="setup.parts.includes(name)"
            @click="toggle(name)"
          >
            <ItemIcon :name="name" />{{ name }}
          </button>
        </div>
        <small>点选器材可装卸。调整条件后，请重新观察。</small>
        <template v-if="history.length"
          ><h2>本台记录</h2>
          <button
            v-for="r in history"
            :key="r.url"
            class="recall"
            @click="restore(r.url.slice(1))"
          >
            {{ r.condition }} · {{ r.result }} ↺
          </button></template
        >
      </aside>
    </div>
  </section>
</template>
<style scoped>
.physics-bench,
.panel,
label,
.missing {
  display: grid;
  gap: 12px;
  align-content: start;
  min-width: 0;
}

.physics-bench {
  margin-top: 18px;
}

.panel,
.missing {
  padding: 16px;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

.stage {
  display: grid;
  grid-template-columns: minmax(0, 2.3fr) minmax(254px, 1fr);
  gap: 14px;
}

h1,
h2,
p {
  margin: 0;
}

h1 {
  font-family: STZhongsong, serif;
  font-size: clamp(24px, 3vw, 32px);
}

h2 {
  font-size: 18px;
}

header,
.actions,
.parts,
.measure,
.progress {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

header,
.progress {
  justify-content: space-between;
}

label {
  gap: 6px;
}

.progress b {
  font-variant-numeric: tabular-nums;
}

aside input[type='range'] {
  min-height: 28px;
}

button,
select {
  min-height: 40px;
}

small,
p {
  color: var(--muted);
}

button,
input,
select {
  min-width: 0;
  max-width: 100%;
  padding: 8px 12px;
  font: inherit;
  color: var(--ink);
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

input[type='range'] {
  width: 100%;
  padding: 0;
  accent-color: var(--accent);
}

.progress input {
  flex: 1 1 112px;
}

button,
select,
input[type='range'] {
  cursor: pointer;
}

button:disabled,
select:disabled,
input:disabled {
  cursor: default;
  opacity: 0.55;
}

.parts button {
  display: grid;
  flex: 1 0 82px;
  justify-items: center;
  font-size: 14px;
}

.parts svg {
  width: 32px;
  height: 32px;
}

button[aria-pressed='true'],
.measure,
.missing {
  background: var(--mint);
}

button[aria-pressed='true'],
button:hover {
  border-color: var(--accent);
}

.measure {
  align-items: flex-end;
  padding: 14px;
  border-radius: var(--small);
}

.measure label {
  flex: 1 0 116px;
  max-width: 100%;
}

.measure p {
  flex-basis: 100%;
}

.primary {
  color: var(--ivory);
  background: var(--accent);
}

.recall {
  font-size: 14px;
  text-align: left;
}

aside b {
  float: right;
  color: var(--accent);
}

.viewports {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}

.dual .viewports {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 390px), 1fr));
}

.reference,
.current {
  min-width: 0;
}

.caption,
.clue,
.difference {
  display: flex;
  flex-wrap: wrap;
  gap: 5px 12px;
  align-items: center;
  padding: 8px 12px;
  background: var(--wash);
  border-radius: var(--small);
}

.caption {
  margin-bottom: 8px;
}

.current .caption,
.difference {
  background: var(--mint);
}

.cutoff-link,
.reference-controls a,
.difference b {
  color: var(--accent);
}

.caption small {
  margin-left: auto;
}

@media (max-width: 1200px) {
  .stage.dual {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 860px) {
  .stage {
    grid-template-columns: minmax(0, 1fr);
  }

  .panel {
    padding: 10px;
  }
}
</style>
