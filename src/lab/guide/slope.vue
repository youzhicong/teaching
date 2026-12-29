<script setup lang="ts">
import type { LabNote } from './notebook';
import type { Slope, SlopePart } from './slope';

import { computed, onBeforeUnmount, ref } from 'vue';

import { shown } from '../course/topic';
import { downloadLesson } from '../workshop/lesson-log';
import ItemIcon from './item-icon.vue';
import {
  describeSlope,
  parseSlope,
  slopeCondition,
  slopeLink,
  slopeModel,
  slopeParts,
  slopeSetup,
  surfaces,
} from './slope';
import SlopeBoard from './slope-board.vue';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const setup = ref(parseSlope(props.route));
const model = computed(() => slopeModel(setup.value));
const elapsed = ref(0);
const sample = computed(() => model.value.at(elapsed.value));
const running = ref(false);
const tried = ref(false);
const slow = ref(true);
const forces = ref(false);
const finished = computed(
  () => tried.value && elapsed.value >= model.value.duration,
);
const records = ref<Slope[]>([]);
const saved = computed(
  () =>
    records.value[0] && slopeLink(records.value[0]) === slopeLink(setup.value),
);
const shareBox = ref('');
const copied = ref(false);
const presets = [
  { label: '光滑下滑', setup: slopeSetup() },
  { label: '静摩擦', setup: { ...slopeSetup(20), surface: 1 } },
  {
    label: '向上牵引',
    setup: { ...slopeSetup(20), surface: 1, pull: 16, start: 20 },
  },
];
const sliders = [
  { key: 'angle', label: '倾角', unit: '°', min: 0, max: 85, step: 1 },
  { key: 'mass', label: '质量', unit: 'kg', min: 1, max: 10, step: 0.5 },
  { key: 'start', label: '起点', unit: 'cm', min: 10, max: 110, step: 5 },
  { key: 'pull', label: '向上恒拉力', unit: 'N', min: 0, max: 20, step: 0.5 },
] as const;
function has(name: SlopePart) {
  return setup.value.parts.includes(name);
}
const missing = computed(() => slopeParts.filter((name) => !has(name)));
const status = computed(() => {
  const m = model.value;
  if (!m.ready) {
    return '先放上斜面和滑块，两件齐了就能释放。';
  }
  if (!tried.value) {
    return '由静止释放。猜一猜，滑块会往哪边走，还是留在原位？';
  }
  if (m.held) {
    if (Math.abs(m.drive) < 1e-10) {
      return '沿斜面合力为零，无需摩擦力就能保持静止。';
    }
    return '静摩擦力恰好抵消了沿面的拉力与重力分量之差。逐度调大倾角，再试一次。';
  }
  if (finished.value) {
    return '已到挡块，读数保留在接触前一刻。改变一项条件再释放，对比两次运动。';
  }
  return '摩擦力与相对滑动方向相反。读数按模拟时间计算，慢放只改变播放速度。';
});
let frame = 0;
function pause() {
  cancelAnimationFrame(frame);
  running.value = false;
}
function reset() {
  pause();
  elapsed.value = 0;
  tried.value = false;
}
function adjust(patch: Partial<Slope>) {
  reset();
  shareBox.value = '';
  copied.value = false;
  setup.value = { ...setup.value, ...patch };
}
function toggle(name: SlopePart) {
  const parts = slopeParts.filter((item) =>
    item === name ? !has(item) : has(item),
  );
  adjust({ parts });
}
function release() {
  if (running.value) {
    pause();
    return;
  }
  if (!model.value.ready) {
    return;
  }
  if (finished.value) {
    reset();
  }
  tried.value = true;
  if (model.value.held) {
    return;
  }
  running.value = true;
  let last = performance.now();
  function step(now: number) {
    const delta = Math.max(0, now - last) / 1000;
    last = now;
    elapsed.value = Math.min(
      model.value.duration,
      elapsed.value + delta * (slow.value ? 0.25 : 1),
    );
    if (finished.value) {
      pause();
    } else {
      frame = requestAnimationFrame(step);
    }
  }
  frame = requestAnimationFrame(step);
}
const playText = computed(() => {
  if (running.value) {
    return '暂停';
  }
  if (finished.value) {
    return '再次释放';
  }
  return tried.value ? '继续' : '释放滑块';
});
onBeforeUnmount(pause);
function record() {
  if (!finished.value || saved.value) {
    return;
  }
  records.value.unshift(setup.value);
  const s = setup.value;
  const m = model.value;
  emit('note', {
    url: slopeLink(s),
    condition: slopeCondition(s, m),
    result: [
      m.state,
      '沿面加速度 ' + shown(m.acceleration, 'm/s²') + '（向上为正）',
      '末速 ' + shown(m.endSpeed, 'm/s'),
      !m.held && has('秒表') ? '用时 ' + shown(m.duration, 's') : '',
    ]
      .filter(Boolean)
      .join(' · '),
  });
  records.value = records.value.slice(0, 20);
}
const comparison = computed(() => {
  const [b, a] = records.value;
  if (!a || !b) {
    return '';
  }
  const first = slopeModel(a);
  const next = slopeModel(b);
  const variables = [
    [a.angle, b.angle, '倾角'],
    [a.mass, b.mass, '质量'],
    [a.start, b.start, '起点'],
    [a.surface, b.surface, '接触面'],
    [first.tension, next.tension, '实际拉力'],
  ].filter(([before, after]) => before !== after);
  if (variables.length !== 1) {
    return '最近两次实验请只改变一个条件，便于判断原因。';
  }
  return (
    '只改变了' +
    variables[0]?.[2] +
    '。沿面加速度从 ' +
    shown(first.acceleration, 'm/s²') +
    ' 变为 ' +
    shown(next.acceleration, 'm/s²') +
    '，向上为正。'
  );
});
function address(s: Slope) {
  const url = new URL(location.href);
  url.hash = slopeLink(s);
  return url.href;
}
async function share() {
  copied.value = false;
  const url = address(setup.value);
  shareBox.value = url;
  try {
    await navigator.clipboard.writeText(url);
    copied.value = shareBox.value === url;
  } catch {
    // 始终保留手动复制入口。
  }
}
function download() {
  const lines = records.value.toReversed().map((row, i) => {
    const m = slopeModel(row);
    return [
      '第 ' + (i + 1) + ' 次实验',
      describeSlope(row),
      '沿面加速度 ' +
        shown(m.acceleration, 'm/s²') +
        ' · 末速 ' +
        shown(m.endSpeed, 'm/s'),
      address(row),
    ].join('\n');
  });
  downloadLesson(
    '斜面实验记录.txt',
    ['斜面实验 · 静止释放 · 向上为正', ...lines, comparison.value].join('\n\n'),
    'text/plain',
  );
}
</script>
<template>
  <section class="slope">
    <header>
      <div>
        <h1>斜面实验台</h1>
        <p>改变坡度和接触面，找出滑块恰好开始运动的条件。</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制链接' : '复制搭建链接' }}
      </button>
    </header>
    <input
      v-if="shareBox"
      aria-label="斜面搭建链接"
      readonly
      :value="shareBox"
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="parts">
      <button
        v-for="item in slopeParts"
        :key="item"
        :aria-pressed="has(item)"
        @click="toggle(item)"
      >
        <ItemIcon :name="item" />{{ item }}
      </button>
      <button v-if="missing.length" @click="adjust({ parts: [...slopeParts] })">
        补齐 {{ missing.length }} 件
      </button>
    </div>
    <div class="workspace">
      <article>
        <SlopeBoard
          :setup="setup"
          :time="elapsed"
          :forces="forces"
          :running="running"
          @adjust="adjust"
        />
        <div class="actions">
          <button class="release" :disabled="!model.ready" @click="release">
            {{ playText }}
          </button>
          <button @click="reset">回到起点</button>
          <label><input v-model="slow" type="checkbox" /> ¼ 倍慢放</label>
          <label><input v-model="forces" type="checkbox" /> 受力图</label>
          <button :disabled="!finished || !!saved" @click="record">
            {{ saved ? '已记录' : '记录本次' }}
          </button>
        </div>
        <p v-if="forces && model.ready" class="legend">
          <b>重力</b><b>支持力</b><b>拉力</b><b>摩擦力</b>
          同次实验按力的大小画箭头，零力不显示。
        </p>
        <div class="reading" role="status">
          <b v-if="tried">{{ model.state }}</b>
          {{ status }}
        </div>
        <div v-if="model.ready" class="values">
          <span
            >重力沿面分量<b>{{ shown(model.downhill, 'N') }}</b></span
          >
          <span
            >支持力<b>{{ shown(model.normal, 'N') }}</b></span
          >
          <span
            >最大静摩擦力<b>{{ shown(model.limit, 'N') }}</b></span
          >
          <template v-if="tried">
            <span
              >{{ model.held ? '静' : '滑动' }}摩擦力大小<b>{{
                shown(Math.abs(model.friction), 'N')
              }}</b></span
            >
            <span
              >瞬时速率<b>{{ shown(sample.speed, 'm/s') }}</b></span
            >
            <span
              >摩擦生热<b>{{ shown(sample.heat, 'J') }}</b></span
            >
          </template>
        </div>
      </article>
      <aside>
        <h2>搭建示例</h2>
        <div class="choices">
          <button
            v-for="preset in presets"
            :key="preset.label"
            @click="adjust(preset.setup)"
          >
            {{ preset.label }}
          </button>
        </div>
        <h2>接触面</h2>
        <div class="choices">
          <button
            v-for="(face, index) in surfaces"
            :key="face.name"
            :aria-pressed="setup.surface === index"
            @click="adjust({ surface: index })"
          >
            {{ face.name }}
          </button>
        </div>
        <p>
          静摩擦因数 {{ model.face.hold }} · 动摩擦因数 {{ model.face.slide }}
        </p>
        <div v-for="s in sliders" :key="s.key" class="tune">
          <label
            >{{ s.label }}
            <b v-if="s.key === 'pull' && !model.connected">需细绳和测力计</b>
            <b v-else>{{ shown(setup[s.key], s.unit) }}</b>
            <input
              type="range"
              :aria-label="s.label"
              :min="s.min"
              :max="s.max"
              :step="s.step"
              :disabled="s.key === 'pull' && !model.connected"
              :value="setup[s.key]"
              @input="
                adjust({
                  [s.key]: ($event.target as HTMLInputElement).valueAsNumber,
                })
              "
            />
          </label>
        </div>
        <p>拖金色旋钮调坡度，拖滑块定起点。改变条件会回到起点。</p>
      </aside>
    </div>
    <details>
      <summary>怎样判断物体会不会滑动？</summary>
      <p>
        重力沿面分量为 mg sinθ，支持力为 mg
        cosθ。拉力和沿面重力分量之差的绝对值不超过最大静摩擦力时，滑块保持静止。
      </p>
      <p>
        采用示例摩擦因数，g 取 9.8
        m/s²。细绳沿面向上恒力牵引，测力计用表盘显示拉力。模拟忽略空气阻力和滑块翻倒。刻度尺、秒表和量角器可单独取下，设定值与理论值仍保留。
      </p>
    </details>
    <section v-if="records.length" class="history">
      <header>
        <h2>对照记录 · 最近 20 次</h2>
        <button @click="download">下载记录</button>
      </header>
      <p v-if="comparison">{{ comparison }}</p>
      <button v-for="(row, i) in records" :key="i" @click="adjust(row)">
        {{ describeSlope(row) }} · 复现
      </button>
    </section>
  </section>
</template>
<style scoped>
.slope {
  --force-gravity: rgb(178 50 24);
  --force-normal: rgb(28 79 177);
  --force-pull: rgb(7 107 75);
  --force-friction: rgb(119 48 156);

  padding: 16px 0;
  font-variant-numeric: tabular-nums;
}

.legend {
  padding: 0 16px 10px;
  font-size: 14px;
}

.legend b {
  margin-right: 10px;
  color: var(--force-gravity);
}

.legend b:nth-child(2) {
  color: var(--force-normal);
}

.legend b:nth-child(3) {
  color: var(--force-pull);
}

.legend b:nth-child(4) {
  color: var(--force-friction);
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
.parts,
.actions,
.choices,
button {
  display: flex;
  gap: 8px;
  align-items: center;
}

header,
.parts,
.actions,
.choices {
  flex-wrap: wrap;
}

header {
  justify-content: space-between;
}

.parts {
  margin: 18px 0;
}

button {
  padding: 8px 12px;
  font-size: 15px;
  color: inherit;
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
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
  opacity: 0.6;
}

.release {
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
.history,
details {
  padding: 16px;
}

aside,
.history {
  display: grid;
  gap: 12px;
}

.actions,
.reading,
.values {
  padding: 12px 16px;
}

.reading {
  background: var(--mint);
}

.reading b {
  margin-right: 8px;
}

.values {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  font-size: 14px;
  color: var(--muted);
}

.values b {
  display: block;
  font-size: 17px;
  color: var(--ink);
}

.tune b {
  float: right;
  color: var(--accent);
}

input {
  accent-color: var(--accent);
}

input[type='range'],
input[readonly] {
  width: 100%;
  margin: 8px 0 0;
}

.choices button {
  padding: 8px;
  font-size: 14px;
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

  .values {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
