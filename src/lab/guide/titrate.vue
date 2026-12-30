<script setup lang="ts">
import type { LabNote } from './notebook';
import type { Titrate } from './titrate';

import { computed, ref, watch } from 'vue';

import { dropSize, ml, operate, read } from '../burette/model';
import ItemIcon from './item-icon.vue';
import { copyTask } from './task';
import {
  baseLimit,
  checkTitration,
  freshTitration,
  parseTitrate,
  titrateLink,
  titrateNote,
  titrateParts,
} from './titrate';
import TitrateBoard from './titrate-board.vue';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const setup = ref(parseTitrate(props.route));
const state = ref(freshTitration(setup.value));
const initial = ref('');
const end = ref('');
const volume = ref('');
const link = ref('');
const copied = ref(false);
const history = ref<LabNote[]>([]);
const saved = ref(false);
const missing = computed(() =>
  titrateParts.filter((p) => !setup.value.parts.includes(p)),
);
const current = computed(() => read(state.value));
const ready = computed(
  () =>
    !missing.value.length &&
    Number(initial.value) === state.value.initial / 100,
);
const remaining = computed(() => setup.value.target - state.value.passed);
const doseEnabled = computed(
  () => ready.value && !current.value.pending && state.value.passed < baseLimit,
);
const feedback = computed(() =>
  checkTitration(state.value, initial.value, end.value, volume.value),
);
const canRecord = computed(
  () => ready.value && !feedback.value && !saved.value,
);
const guide = computed(() => {
  if (missing.value.length) {
    return '缺少' + missing.value.join('、') + '。';
  }
  if (!ready.value || current.value.pending) {
    return feedback.value;
  }
  if (remaining.value > 0 && !end.value) {
    return remaining.value === dropSize
      ? '还差一滴。点击旋塞，观察局部颜色。'
      : '可快进到目标前一滴，再逐滴观察。';
  }
  if (feedback.value) {
    return feedback.value;
  }
  if (current.value.equal) {
    return '恰好等量时酚酞仍无色。记录后再加一滴，观察 pH 的变化。';
  }
  return current.value.tint
    ? '混匀后仍显粉红。已到酚酞变色区或更高，碱已有剩余。'
    : '混匀后无色。比较等量点前后的 pH，判断酸是否有剩余。';
});
function reset(next: Titrate) {
  setup.value = next;
  state.value = freshTitration(next);
  initial.value = '';
  end.value = '';
  volume.value = '';
  link.value = '';
  copied.value = false;
  saved.value = false;
}
watch(
  () => props.route,
  (route) => reset(parseTitrate(route)),
);
function toggle(part: string) {
  const parts = titrateParts.filter(
    (name) => setup.value.parts.includes(name) !== (part === name),
  );
  reset({ ...setup.value, parts });
}
function dose(amount: number, fast = false) {
  if (
    !doseEnabled.value ||
    amount <= 0 ||
    state.value.passed + amount > baseLimit
  ) {
    return;
  }
  let next = operate(state.value, { kind: 'dose', amount });
  if (fast) {
    next = operate(next, { kind: 'shake' });
  }
  state.value = next;
  end.value = '';
  volume.value = '';
  saved.value = false;
}
function shake() {
  state.value = operate(state.value, { kind: 'shake' });
}
function record() {
  if (!canRecord.value) {
    return;
  }
  const row = titrateNote(state.value);
  if (row) {
    history.value = [row, ...history.value].slice(0, 20);
    emit('note', row);
    saved.value = true;
  }
}
async function share() {
  const address = new URL(titrateLink(setup.value), location.href);
  address.search = '';
  link.value = address.href;
  copied.value = false;
  copied.value = (await copyTask(address.href)) && link.value === address.href;
}
</script>
<template>
  <section class="titrate">
    <header>
      <div>
        <h1>酸碱滴定台</h1>
        <p>等量点前后只差一滴，酚酞颜色与 pH 怎么变？</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制链接' : '复制搭建链接' }}
      </button>
    </header>
    <input
      v-if="link"
      aria-label="酸碱滴定台链接"
      readonly
      :value="link"
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="parts">
      <button
        v-for="part in titrateParts"
        :key="part"
        :aria-pressed="setup.parts.includes(part)"
        @click="toggle(part)"
      >
        <ItemIcon :name="part" />{{ part }}
      </button>
      <button
        v-if="missing.length"
        class="complete"
        @click="reset({ ...setup, parts: [...titrateParts] })"
      >
        补齐 {{ missing.length }} 种
      </button>
    </div>
    <div class="bench">
      <article>
        <div class="bar">
          <b>酸液 {{ ml(setup.acid) }}</b
          ><b>碱液目标 {{ ml(setup.target) }}</b>
        </div>
        <div v-if="missing.length" class="parts">
          <ItemIcon v-for="part in missing" :key="part" :name="part" />
        </div>
        <TitrateBoard
          v-else
          :state="state"
          :can-drop="doseEnabled"
          @drop="dose(dropSize)"
          @shake="shake"
        />
        <p role="status" class="message">{{ guide }}</p>
        <template v-if="!missing.length">
          <label
            >初读 / mL
            <input
              v-model="initial"
              aria-label="滴定管初读"
              type="text"
              inputmode="decimal"
              placeholder="读刻度"
              :readonly="!!state.passed"
            />
          </label>
          <div class="actions">
            <button
              class="near"
              :disabled="!doseEnabled || remaining <= dropSize"
              @click="dose(remaining - dropSize, true)"
            >
              快进到目标前一滴
            </button>
            <button
              class="drop"
              :disabled="!doseEnabled"
              @click="dose(dropSize)"
            >
              滴一滴
            </button>
            <button class="shake" :disabled="!current.pending" @click="shake">
              摇匀
            </button>
            <button class="retry" @click="reset(setup)">换新样</button>
          </div>
          <p>
            模拟每滴
            {{ ml(dropSize) }}，快进时自动混匀。可在任意用量停下，混匀后记一笔。
          </p>
          <p v-if="remaining < 0" role="alert">
            已超过目标量，当前读数可另存。换新样可重做本组。
          </p>
          <div class="actions">
            <label
              >终读 / mL<input
                v-model="end"
                aria-label="滴定管终读"
                type="text"
                inputmode="decimal"
                :disabled="!ready || !!current.pending"
            /></label>
            <label
              >用量 / mL<input
                v-model="volume"
                aria-label="碱液用量"
                type="text"
                inputmode="decimal"
                :disabled="!ready || !!current.pending"
            /></label>
            <button class="record" :disabled="!canRecord" @click="record">
              {{ saved ? '已记录' : '记录本次' }}
            </button>
          </div>
        </template>
      </article>
      <aside>
        <h2>换一组条件</h2>
        <p>调整参数或器材会换新样，请先保存读数。</p>
        <label
          >酸液体积 <b>{{ ml(setup.acid) }}</b>
          <input
            type="range"
            min="1000"
            max="3000"
            step="50"
            :value="setup.acid"
            :aria-valuetext="ml(setup.acid)"
            aria-label="酸液体积"
            @input="
              reset({
                ...setup,
                acid: ($event.target as HTMLInputElement).valueAsNumber,
              })
            "
          />
        </label>
        <label
          >碱液目标 <b>{{ ml(setup.target) }}</b>
          <input
            type="range"
            min="0"
            :max="baseLimit"
            :step="dropSize"
            :value="setup.target"
            :aria-valuetext="ml(setup.target)"
            aria-label="目标碱液体积"
            @input="
              reset({
                ...setup,
                target: ($event.target as HTMLInputElement).valueAsNumber,
              })
            "
          />
        </label>
        <div class="actions">
          <button
            v-for="(title, i) in ['少一滴', '等量', '多一滴']"
            :key="title"
            :aria-pressed="setup.target === setup.acid + (i - 1) * dropSize"
            @click="
              reset({ ...setup, target: setup.acid + (i - 1) * dropSize })
            "
          >
            {{ title }}
          </button>
        </div>
        <h2>辨认终点</h2>
        <p>
          等量点由反应物的量决定。指示剂终点看混匀后首次保持的浅粉色，二者可能有偏差。局部粉红时先摇匀。
        </p>
        <p>
          课堂模型采用 25 ℃、浓度均为 0.100 mol/L 的一元强酸和一元强碱，等量点取
          pH 7。颜色深浅仅作示意，省略变色持续时间。
        </p>
      </aside>
    </div>
    <section v-if="history.length" class="history">
      <h2>本次滴定记录</h2>
      <div v-for="(row, i) in history" :key="i" class="bar">
        <div>
          <b>{{ row.condition }}</b>
          <p>{{ row.result }}</p>
        </div>
        <button @click="reset(parseTitrate(row.url.slice(1)))">复现条件</button>
      </div>
    </section>
  </section>
</template>
<style scoped>
.titrate {
  padding: 16px 0;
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
button,
.bar,
label {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

header,
.bar,
aside label {
  justify-content: space-between;
}

.parts {
  margin: 14px 0;
}

button,
input:not([type='range']) {
  padding: 8px 12px;
  font: inherit;
  color: inherit;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button {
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
.drop:enabled,
.shake:enabled {
  background: var(--mint);
  border-color: var(--accent);
}

button.record,
.complete {
  color: var(--ivory);
  background: var(--accent);
}

.bench {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(300px, 28%);
  gap: 16px;
  align-items: start;
}

article,
aside,
.history {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  min-width: 0;
  padding: 16px;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

.message {
  padding: 10px;
  color: var(--ink);
  background: var(--wash);
  border-radius: var(--small);
}

input {
  width: 100%;
  accent-color: var(--accent);
}

input[type='text'] {
  width: 96px;
}

.history {
  margin-top: 16px;
}

@media (max-width: 960px) {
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
