<script setup lang="ts">
import type { Displacement } from './displacement';
import type { LabNote } from './notebook';

import { computed, ref, watch } from 'vue';

import { lifted } from '../cylinder/model';
import {
  checkDisplacement,
  cylinderReading,
  displacementFromLesson,
  displacementLink,
  displacementParts,
  emptyScale,
  initialAttempt,
  masses,
  parseDisplacement,
  readScale,
  specimenCount,
  specimenOf,
} from './displacement';
import DisplacementBoard from './displacement-board.vue';
import ItemIcon from './item-icon.vue';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const setup = ref(parseDisplacement(props.route));
const scale = ref(emptyScale());
const attempt = ref(initialAttempt());
const stage = ref(0);
const shareBox = ref('');
const copied = ref(false);
const history = ref<LabNote[]>([]);
const link = computed(() => displacementLink(setup.value));
const missing = computed(() =>
  displacementParts.filter((p) => !setup.value.parts.includes(p)),
);
const balance = computed(() => readScale(setup.value, scale.value));
const level = computed(() =>
  cylinderReading(setup.value, attempt.value.bottom, attempt.value.bubbles),
);
const sample = computed(() => specimenOf(setup.value));
const evaluation = computed(() =>
  checkDisplacement(setup.value, scale.value, attempt.value),
);
const saved = computed(() => history.value[0]?.url === link.value);
const guide = computed(() => {
  const a = attempt.value;
  const s = scale.value;
  if (missing.value.length) {
    return '还需装上' + missing.value.join('、') + '。';
  }
  if (stage.value === 0) {
    if (!s.loaded) {
      if (s.rider) {
        return '游码归零后再调节平衡螺母。';
      }
      if (s.trim) {
        return s.trim < 0
          ? '左盘下沉。向右调平衡螺母，让指针居中。'
          : '右盘下沉。向左调平衡螺母，让指针居中。';
      }
      return '空盘已调平。放上干燥样品，先试较重的砝码。';
    }
    if (!balance.value.balanced) {
      return balance.value.difference > 0
        ? '右盘偏重，移回游码或换轻砝码。'
        : '左盘偏重。增加砝码或向右移动游码。';
    }
    if (Number(a.mass) === sample.value.mass) {
      return '称量正确，点击“转入量筒”测量样品体积。';
    }
    return a.mass
      ? evaluation.value.hint
      : '天平已平衡。读出砝码质量与游码示值之和。';
  }
  if (stage.value === 1) {
    return a.first && Number(a.first) !== setup.value.water
      ? '初读有误，请平视凹液面最低处。'
      : '样品尚未入水，先记下量筒初读。';
  }
  if (level.value.immersed && level.value.within && !a.bubbles && !a.final) {
    return '样品已完全浸没。先读出终读，再求排水体积与密度。';
  }
  return evaluation.value.hint;
});
function reset(next: Displacement) {
  setup.value = next;
  scale.value = emptyScale();
  attempt.value = initialAttempt();
  stage.value = 0;
  shareBox.value = '';
  copied.value = false;
}
watch(
  () => props.route,
  (r) => reset(parseDisplacement(r)),
);
function changeWater(water: number) {
  if (water === setup.value.water) {
    return;
  }
  setup.value = { ...setup.value, water };
  attempt.value = { ...initialAttempt(), mass: attempt.value.mass };
  if (stage.value) {
    stage.value = 1;
  }
  shareBox.value = '';
  copied.value = false;
}
function toggle(part: string) {
  const selected = setup.value.parts;
  const parts = displacementParts.filter((p) =>
    p === part ? !selected.includes(p) : selected.includes(p),
  );
  reset({ ...setup.value, parts });
}
function setRider(value: number) {
  scale.value.rider = Math.min(value, (200 - balance.value.total) * 5);
  attempt.value.mass = '';
}
function place(index: number) {
  const existing = scale.value.placed;
  scale.value.placed = existing.includes(index)
    ? existing.filter((i) => i !== index)
    : [...existing, index];
  attempt.value.mass = '';
}
function lower(bottom: number) {
  if (stage.value !== 2) {
    return;
  }
  attempt.value.bottom = bottom;
  clearReadings();
}
function clearReadings() {
  attempt.value.final = '';
  attempt.value.volume = '';
  attempt.value.density = '';
}
function record() {
  const row = evaluation.value.note;
  if (!row || saved.value || stage.value !== 2) {
    return;
  }
  history.value = [row, ...history.value].slice(0, 20);
  emit('note', row);
}
async function share() {
  const address = new URL(link.value, location.href).href;
  shareBox.value = address;
  copied.value = false;
  try {
    await navigator.clipboard.writeText(address);
    copied.value = address === shareBox.value;
  } catch {
    // 地址仍可手动复制。
  }
}
// 备课草稿独立于当前待测样品，避免打开设置即看到称量答案。
const draft = ref({ mass: 60, volume: 15 });
function settings() {
  const url = displacementFromLesson(
    'density',
    draft.value.mass,
    draft.value.volume,
  );
  if (url) {
    reset({
      ...parseDisplacement(url.slice(1)),
      water: setup.value.water,
      parts: setup.value.parts,
    });
  }
}
</script>
<template>
  <section class="displacement">
    <header>
      <div>
        <h1>排水测密度</h1>
        <p>称干样、读水位，换一份水后再测一次。测得的密度会变吗？</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制链接' : '复制搭建链接' }}
      </button>
    </header>
    <input
      v-if="shareBox"
      readonly
      :value="shareBox"
      aria-label="排水测密度链接"
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="parts">
      <button
        v-for="part in displacementParts"
        :key="part"
        :aria-pressed="setup.parts.includes(part)"
        @click="toggle(part)"
      >
        <ItemIcon :name="part" />{{ part }}
      </button>
      <button
        v-if="missing.length"
        class="primary complete"
        @click="reset({ ...setup, parts: [...displacementParts] })"
      >
        补齐 {{ missing.length }} 件
      </button>
    </div>
    <div class="bench">
      <article>
        <div class="steps">
          <span
            v-for="(name, i) in ['调平称量', '记下初读', '浸没求密度']"
            :key="i"
            :aria-current="stage === i ? 'step' : undefined"
            >{{ i + 1 }} · {{ name }}</span
          >
        </div>
        <div v-if="missing.length" class="missing">
          <ItemIcon v-for="part in missing" :key="part" :name="part" />
        </div>
        <div v-else class="board">
          <DisplacementBoard
            :setup="setup"
            :scale="scale"
            :attempt="attempt"
            :measuring="stage > 0"
            :immersing="stage === 2"
            @bottom="lower"
            @rider="setRider"
          />
        </div>
        <p role="status" class="message">{{ guide }}</p>
        <div v-if="!missing.length" class="actions">
          <template v-if="!stage">
            <label
              >游码
              <input
                aria-label="游码"
                type="range"
                min="0"
                :max="Math.min(25, (200 - balance.total) * 5)"
                :value="scale.rider"
                @input="
                  setRider(($event.target as HTMLInputElement).valueAsNumber)
                "
            /></label>
            <button :disabled="!scale.rider" @click="setRider(0)">
              游码归零
            </button>
            <span>每格 0.2 g</span>
          </template>
          <template v-else>
            <span>已称量 {{ attempt.mass }} g</span>
            <span v-if="stage === 2">初读 {{ attempt.first }} mL</span>
            <button @click="reset(setup)">重新称量</button>
            <button
              v-if="stage === 2"
              :disabled="setup.water >= 30"
              @click="changeWater(setup.water + 1)"
            >
              加水重测
            </button>
          </template>
        </div>
      </article>
      <aside>
        <h2>样品 {{ setup.specimen }}</h2>
        <div class="options">
          <button
            v-for="id in [550, 934, 1110]"
            :key="id"
            :aria-pressed="setup.specimen === id"
            @click="reset({ ...setup, specimen: id })"
          >
            {{ id }}
          </button>
          <button
            @click="
              reset({
                ...setup,
                specimen: (setup.specimen % specimenCount) + 1,
              })
            "
          >
            换样品
          </button>
        </div>
        <label
          >初始水量
          <input
            type="range"
            aria-label="初始水量"
            min="15"
            max="30"
            :value="setup.water"
            @input="
              changeWater(($event.target as HTMLInputElement).valueAsNumber)
            "
        /></label>
        <div class="options">
          <button
            v-for="water in [15, 20, 25, 30]"
            :key="water"
            :aria-pressed="setup.water === water"
            @click="changeWater(water)"
          >
            {{ water }} mL
          </button>
        </div>
        <template v-if="!missing.length">
          <template v-if="!stage">
            <h2>空盘调零</h2>
            <div class="options">
              <button
                class="trim-left"
                :disabled="scale.loaded || !!scale.rider || scale.trim <= -5"
                @click="scale.trim--"
              >
                向左调
              </button>
              <button
                class="trim-right"
                :disabled="scale.loaded || !!scale.rider || scale.trim >= 5"
                @click="scale.trim++"
              >
                向右调
              </button>
              <button
                class="zero"
                :disabled="scale.loaded || !!scale.rider || !scale.trim"
                @click="scale.trim = 0"
              >
                自动调平
              </button>
            </div>
            <div class="options">
              <button
                class="load primary"
                :disabled="scale.loaded || !!scale.trim || !!scale.rider"
                @click="scale.loaded = true"
              >
                样品放左盘
              </button>
              <button @click="reset(setup)">清盘重试</button>
            </div>
            <h2>用镊子选砝码</h2>
            <div class="options">
              <button
                v-for="(m, i) in masses"
                :key="i"
                class="weight"
                :aria-pressed="scale.placed.includes(i)"
                :disabled="
                  !scale.loaded ||
                  (!scale.placed.includes(i) &&
                    balance.total + m + scale.rider / 5 > 200)
                "
                @click="place(i)"
              >
                {{ scale.placed.includes(i) ? '取下' : '放入' }} {{ m }} g
              </button>
            </div>
            <label
              >称量结果
              <input
                aria-label="称量结果"
                type="number"
                min="0"
                step="0.2"
                v-model="attempt.mass"
                :disabled="!balance.balanced"
              />
              g</label
            >
            <button
              class="transfer primary"
              :disabled="
                !balance.balanced || Number(attempt.mass) !== sample.mass
              "
              @click="stage = 1"
            >
              转入量筒
            </button>
          </template>
          <template v-else-if="stage === 1">
            <h2>样品入水前</h2>
            <label
              >量筒初读
              <input
                type="number"
                aria-label="量筒初读"
                v-model="attempt.first"
              />
              mL</label
            >
            <button
              class="start primary"
              :disabled="Number(attempt.first) !== setup.water"
              @click="stage = 2"
            >
              记下初读
            </button>
          </template>
          <template v-else>
            <label
              >下放样品
              <input
                type="range"
                min="0"
                :max="lifted - 1"
                step="0.5"
                aria-label="下放样品"
                :value="lifted - attempt.bottom"
                @input="
                  lower(
                    lifted - ($event.target as HTMLInputElement).valueAsNumber,
                  )
                "
            /></label>
            <div class="options">
              <button @click="lower(lifted)">提出</button>
              <button @click="lower(setup.water - sample.volume / 4)">
                部分浸入
              </button>
              <button class="immerse" @click="lower(1)">完全浸没</button>
              <button
                class="bubbles"
                :aria-pressed="attempt.bubbles"
                @click="
                  attempt.bubbles = !attempt.bubbles;
                  clearReadings();
                "
              >
                {{ attempt.bubbles ? '排除气泡' : '模拟附着气泡' }}
              </button>
            </div>
            <label
              >量筒终读
              <input
                aria-label="量筒终读"
                type="number"
                v-model="attempt.final"
              />
              mL</label
            >
            <label
              >排水体积
              <input
                aria-label="排水体积"
                type="number"
                v-model="attempt.volume"
              />
              cm³</label
            >
            <label
              >样品密度
              <input
                aria-label="样品密度"
                type="number"
                step="0.01"
                v-model="attempt.density"
              />
              g/cm³</label
            >
            <button
              class="record primary"
              :disabled="!evaluation.note || saved"
              @click="record"
            >
              {{ saved ? '已记录' : '记录本次' }}
            </button>
          </template>
        </template>
      </aside>
    </div>
    <details>
      <summary>备课设置 · 自定义样品参数</summary>
      <p>
        设置一份新样品并装入后重新称量。链接只携带装置、样品编号和起始水量。样品不溶于水，忽略细绳体积。模拟气泡完全入水时多排开
        2 mL 水。
      </p>
      <label
        >新样品质量 {{ draft.mass }} g
        <input
          aria-label="指定质量"
          type="range"
          min="20"
          max="150"
          v-model.number="draft.mass"
      /></label>
      <label
        >新样品体积 {{ draft.volume }} cm³
        <input
          aria-label="指定体积"
          type="range"
          min="5"
          max="20"
          v-model.number="draft.volume"
      /></label>
      <button class="prepare" @click="settings">装入新样品</button>
    </details>
    <section class="history" v-if="history.length">
      <h2>测量记录</h2>
      <div v-for="(row, i) in history" :key="i" class="item">
        <div>
          <p>{{ row.condition }}</p>
          <b>{{ row.result }}</b>
        </div>
        <button @click="reset(parseDisplacement(row.url.slice(1)))">
          复现
        </button>
      </div>
    </section>
  </section>
</template>
<style scoped>
.displacement {
  padding: 18px 0;
  font-variant-numeric: tabular-nums;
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

p {
  font-size: 15px;
  color: var(--muted);
}

header,
.parts,
.steps,
.actions,
.options,
.item,
label,
button {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

header,
.item {
  justify-content: space-between;
}

.parts {
  margin: 14px 0;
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

button,
summary {
  cursor: pointer;
}

button[aria-pressed='true'],
button:enabled:hover {
  background: var(--mint);
  border-color: var(--accent);
}

button.primary {
  justify-content: center;
  font-weight: 700;
  color: var(--ivory);
  background: var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.55;
}

input[type='range'] {
  flex: 1;
  min-width: 100px;
  accent-color: var(--accent);
}

input[type='number'] {
  width: 96px;
}

input[readonly] {
  width: 100%;
}

.bench {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(340px, 30%);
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
.steps,
.actions,
.message {
  padding: 14px;
}

aside,
.history {
  display: grid;
  gap: 12px;
}

.steps {
  justify-content: space-between;
  font-size: 15px;
  color: var(--muted);
}

.steps span[aria-current='step'] {
  font-weight: 700;
  color: var(--accent);
}

.actions label {
  flex: 1;
}

.message,
.missing {
  background: var(--mint);
}

.missing {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  justify-content: center;
  padding: 45px 0;
}

details,
.history {
  margin-top: 14px;
}

details label,
details p {
  margin-top: 10px;
}

.board {
  overflow: auto;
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

  .steps {
    gap: 6px;
    padding: 8px;
    font-size: 13px;
  }

  .board :deep(.apparatus) {
    min-width: 540px;
  }
}
</style>
