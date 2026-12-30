<script setup lang="ts">
import type { Eye } from '../flask/model';
import type { LabNote } from './notebook';
import type { DosingAction, Volumetric } from './volumetric';

import { computed, ref, watch } from 'vue';

import { drop, fixed, prepare, sight } from '../flask/model';
import ItemIcon from './item-icon.vue';
import { copyTask } from './task';
import {
  amountAxis,
  atNeck,
  checkVolumetric,
  dose,
  parseVolumetric,
  readVolumetric,
  volumeAxis,
  volumetricLink,
  volumetricParts,
} from './volumetric';
import VolumetricBoard from './volumetric-board.vue';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const setup = ref(parseVolumetric(props.route));
const flask = ref(prepare());
const eyes: Eye[] = [-1, 0, 1];
const answer = ref<number | string>('');
const saved = ref(false);
const history = ref<LabNote[]>([]);
const shareBox = ref('');
const copied = ref(false);
const missing = computed(() =>
  volumetricParts.filter((p) => !setup.value.parts.includes(p)),
);
const neck = computed(() => atNeck(flask.value));
const result = computed(() => readVolumetric(setup.value, flask.value));
const evaluation = computed(() =>
  checkVolumetric(setup.value, flask.value, answer.value),
);
const stages = ['转移', '洗涤', '加水', '定容', '摇匀', '核算'];
const stage = computed(() => {
  const f = flask.value;
  if (neck.value) {
    if (f.mixed) {
      return 5;
    }
    return result.value.drops < 0 ? 3 : 4;
  }
  return ['full', 'film', 'empty'].indexOf(f.cup);
});
function reset(patch: Partial<Volumetric> = {}) {
  setup.value = { ...setup.value, ...patch };
  flask.value = prepare();
  answer.value = '';
  saved.value = false;
  shareBox.value = '';
  copied.value = false;
}
watch(
  () => props.route,
  (r) => reset(parseVolumetric(r)),
);
function toggle(part: string) {
  const selected = setup.value.parts;
  reset({
    parts: volumetricParts.filter((p) =>
      p === part ? !selected.includes(p) : selected.includes(p),
    ),
  });
}
function act(action: DosingAction) {
  const next = dose(flask.value, action);
  if (next === flask.value) {
    return;
  }
  flask.value = next;
  if (action.kind !== 'eye') {
    answer.value = '';
    saved.value = false;
  }
}
function setEye(eye: Eye) {
  act({ kind: 'eye', eye });
}
function record() {
  const row = evaluation.value.note;
  if (!row || saved.value) {
    return;
  }
  emit('note', row);
  saved.value = true;
  history.value = [
    row,
    ...history.value.filter((r) => r.url !== row.url),
  ].slice(0, 12);
}
async function share() {
  const address = new URL(volumetricLink(setup.value), location.href);
  address.search = '';
  shareBox.value = address.href;
  copied.value = false;
  copied.value =
    (await copyTask(address.href)) && shareBox.value === address.href;
}
</script>
<template>
  <section class="volumetric">
    <header>
      <div>
        <h1>容量瓶定容台</h1>
        <p>固定溶质的物质的量，换三只容量瓶比较浓度。</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制链接' : '复制搭建链接' }}
      </button>
    </header>
    <input
      v-if="shareBox"
      :value="shareBox"
      aria-label="容量瓶定容台链接"
      readonly
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="parts">
      <button
        v-for="p in volumetricParts"
        :key="p"
        :aria-pressed="setup.parts.includes(p)"
        @click="toggle(p)"
      >
        <ItemIcon :name="p" />{{ p }}
      </button>
      <button
        v-if="missing.length"
        class="primary complete"
        @click="reset({ parts: [...volumetricParts] })"
      >
        补齐 {{ missing.length }} 件
      </button>
    </div>
    <div class="bench">
      <article>
        <p v-if="missing.length" class="message">
          还缺 {{ missing.join('、') }}。补齐后再开始实验。
        </p>
        <template v-else>
          <div class="steps">
            <span
              v-for="(label, i) in stages"
              :key="label"
              :aria-current="i === stage ? 'step' : undefined"
              >{{ i + 1 }} {{ label }}</span
            >
          </div>
          <VolumetricBoard :setup="setup" :flask="flask" @eye="setEye" />
          <p class="message" role="status">{{ evaluation.hint }}</p>
          <div class="actions">
            <template v-if="!neck">
              <button
                class="transfer"
                :disabled="!!flask.volume"
                @click="act({ kind: 'transfer' })"
              >
                引流转移
              </button>
              <button
                class="wash"
                :disabled="flask.cup !== 'film'"
                @click="act({ kind: 'wash' })"
              >
                洗涤并合并洗液
              </button>
              <button
                class="fill"
                :disabled="!flask.volume"
                @click="act({ kind: 'fill' })"
              >
                加水至刻线附近
              </button>
            </template>
            <template v-else-if="!flask.removed">
              <button
                v-for="eye in eyes"
                :key="eye"
                :aria-pressed="flask.eye === eye"
                @click="setEye(eye)"
              >
                {{ sight(eye) }}
              </button>
              <button
                class="align"
                :disabled="!result.canAlign"
                @click="act({ kind: 'align' })"
              >
                按当前视线对线
              </button>
              <button
                class="drop"
                :disabled="result.drops >= 1 / drop"
                @click="act({ kind: 'drop' })"
              >
                加一滴 {{ drop }} mL
              </button>
              <button
                class="mix"
                :disabled="flask.mixed"
                @click="act({ kind: 'mix' })"
              >
                塞紧摇匀
              </button>
              <button
                v-if="flask.mixed && result.drops > 0 && !flask.eye"
                class="remove"
                @click="act({ kind: 'remove' })"
              >
                模拟吸回刻线
              </button>
            </template>
            <button class="reset" @click="reset()">重新配制</button>
          </div>
          <div v-if="result.ready" class="actions">
            <label
              >物质的量浓度
              <input
                v-model="answer"
                aria-label="物质的量浓度"
                inputmode="decimal"
                type="number"
                min="0"
                step="any"
                :disabled="saved"
              />mol/L
            </label>
            <button
              class="primary record"
              :disabled="!evaluation.note || saved"
              @click="record"
            >
              {{ saved ? '已记录' : '记录本次' }}
            </button>
          </div>
          <p v-else-if="flask.mixed && !flask.eye" class="error">
            模拟实测 · 瓶中 {{ fixed(result.amount, 5) }} mmol ÷
            {{ fixed(result.volume) }} mL ≈
            {{ fixed(result.concentration, 6) }} mol/L，浓度{{ result.bias }}。
          </p>
        </template>
      </article>
      <aside>
        <h2>配制条件</h2>
        <label
          >溶质 <b>{{ setup.amount }} mmol</b>
          <input
            aria-label="溶质物质的量"
            type="range"
            :min="amountAxis[2]"
            :max="amountAxis[3]"
            :step="amountAxis[5] ?? 1"
            :value="setup.amount"
            @input="
              reset({
                amount: ($event.target as HTMLInputElement).valueAsNumber,
              })
            "
          />
        </label>
        <label
          >定容至 <b>{{ setup.volume }} mL</b>
          <input
            aria-label="定容体积"
            type="range"
            :min="volumeAxis[2]"
            :max="volumeAxis[3]"
            :step="volumeAxis[5]"
            :value="setup.volume"
            @input="
              reset({
                volume: ($event.target as HTMLInputElement).valueAsNumber,
              })
            "
          />
        </label>
        <div class="sizes">
          <button
            v-for="v in [50, 100, 250, 500]"
            :key="v"
            :aria-pressed="v === setup.volume"
            @click="reset({ volume: v })"
          >
            {{ v }} mL
          </button>
        </div>
        <p>
          改变条件会换一份样液。滑块按课例模拟连续多种规格，实物以瓶上标称容量为准。
        </p>
        <h2>误差探究</h2>
        <p>
          试着跳过洗涤，或拖动眼睛后再对线。摇匀后平视检查，判断浓度偏高还是偏低。
        </p>
        <p>
          模型从已称量、溶解并冷却的样液开始。颜色用于示意混匀，挂液按投料的 2%
          演示，视差已放大。链接只带器材与配制条件。
        </p>
      </aside>
    </div>
    <section v-if="history.length" class="history">
      <h2>配制记录</h2>
      <button
        v-for="row in history"
        :key="row.url"
        @click="reset(parseVolumetric(row.url.slice(1)))"
      >
        {{ row.condition }} · {{ row.result }} · 复现
      </button>
    </section>
  </section>
</template>
<style scoped>
.volumetric {
  padding: 18px 0;
  font-variant-numeric: tabular-nums;
}

header,
.parts,
.actions,
.steps,
.sizes,
button,
label {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

header,
.steps {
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
.steps {
  font-size: 15px;
  color: var(--muted);
}

.parts {
  margin: 14px 0;
}

.bench {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(330px, 30%);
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
.history {
  display: grid;
  gap: 12px;
}

.history {
  margin-top: 14px;
}

.steps,
.actions,
.message,
.error,
.history,
aside {
  padding: 14px;
}

.steps span[aria-current='step'] {
  font-weight: 700;
  color: var(--accent);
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

button.primary {
  font-weight: 700;
  color: var(--ivory);
  background: var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.5;
}

input[type='range'] {
  flex: 1;
  min-width: 110px;
  accent-color: var(--accent);
}

input[type='number'] {
  width: 124px;
}

input[readonly] {
  width: 100%;
}

.message,
.error {
  color: var(--ink);
  background: var(--mint);
}

@media (max-width: 950px) {
  .bench {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 620px) {
  .parts button {
    padding: 6px;
    font-size: 14px;
  }

  .parts :deep(.item-icon) {
    width: 24px;
    height: 24px;
  }

  .steps,
  .actions {
    gap: 6px;
    padding: 8px;
  }

  .steps {
    font-size: 13px;
  }
}
</style>
