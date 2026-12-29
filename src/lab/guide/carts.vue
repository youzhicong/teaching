<script setup lang="ts">
import type { Carts } from './carts';
import type { LabNote } from './notebook';

import { computed, onBeforeUnmount, ref } from 'vue';

import { shown } from '../course/topic';
import {
  cartModel,
  cartNote,
  cartParts,
  cartSetup,
  cartsLink,
  fillCart,
  parseCarts,
  toggleCart,
} from './carts';
import CartsBoard from './carts-board.vue';
import ItemIcon from './item-icon.vue';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const setup = ref(parseCarts(props.route));
const model = computed(() => cartModel(setup.value));
const time = ref(0);
const now = computed(() => model.value.at(time.value));
const running = ref(false);
const slow = ref(true);
const stopOnContact = ref(true);
const logs = ref<ReturnType<typeof cartNote>[]>([]);
const link = ref('');
const copied = ref(false);
const saved = computed(() => logs.value[0]?.url === cartsLink(setup.value));
const presets = [
  { label: '等质量交换速度', state: cartSetup() },
  { label: '粘扣合车', state: { ...toggleCart(cartSetup(), '粘扣'), a: 2 } },
  { label: '轻车撞重车', state: { ...cartSetup(), a: 0.5, b: 2, e: 0.8 } },
];
const inputs = [
  { key: 'a', label: '甲车质量', min: 0.5, max: 4, step: 0.5, unit: 'kg' },
  { key: 'b', label: '乙车质量', min: 0.5, max: 4, step: 0.5, unit: 'kg' },
  { key: 'speed', label: '甲车初速度', min: 0, max: 8, step: 0.5, unit: 'm/s' },
  { key: 'e', label: '恢复系数', min: 0, max: 1, step: 0.05, unit: '' },
  { key: 'gap', label: '车头间距', min: 0.5, max: 1.5, step: 0.1, unit: 'm' },
] as const;
const readyToRecord = computed(() => now.value.post && !saved.value);
const end = computed(() => model.value.moving && time.value >= model.value.end);
const message = computed(() => {
  const r = model.value;
  if (!r.ready) {
    return '还需装上' + r.missing.join('、') + '。';
  }
  if (!r.moving) {
    return '甲车初速度为零，两车均静止。调高初速度再发车。';
  }
  if (!now.value.post) {
    return '甲车向右开，乙车静止。预测甲车碰后会前进、停下还是反弹？';
  }
  if (r.e === 0) {
    return '两车碰后同速，系统损失的动能转化为内能、形变能等。';
  }
  if (r.va < 0) {
    return '甲车反弹，速度取负值。把两车各自的动量相加，检查总动量。';
  }
  if (Math.abs(r.va) < 1e-9) {
    return '碰后甲车静止，观察乙车的速度与甲车初速度有何关系。';
  }
  return '乙车在前，甲车在后。用两车分离速率除以接近速率，核对恢复系数。';
});
const comparison = computed(() => {
  const [recent, earlier] = logs.value;
  if (!recent || !earlier) {
    return '';
  }
  const a = parseCarts(earlier.url.slice(1));
  const b = parseCarts(recent.url.slice(1));
  const x = cartModel(a);
  const y = cartModel(b);
  const changes = [
    [a.a, b.a, '甲车质量'],
    [a.b, b.b, '乙车质量'],
    [a.speed, b.speed, '初速度'],
    [x.e, y.e, '恢复系数'],
    [a.gap, b.gap, '车头间距'],
  ].filter(([p, q]) => p !== q);
  if (!changes.length) {
    return '两次碰撞条件相同，可调整一项再发车。';
  }
  if (changes.length > 1) {
    return '多项条件同时改变，建议一次只改一项。';
  }
  return (
    '只改变了' +
    changes[0]?.[2] +
    '。乙车碰后速度由 ' +
    shown(x.vb, 'm/s') +
    ' 变为 ' +
    shown(y.vb, 'm/s') +
    '，动能损失由 ' +
    shown(x.loss, 'J') +
    ' 变为 ' +
    shown(y.loss, 'J') +
    '。'
  );
});
let frame = 0;
function pause() {
  running.value = false;
  cancelAnimationFrame(frame);
}
function seek(t: number) {
  pause();
  time.value = model.value.at(t).time;
}
function adjust(patch: Partial<Carts>) {
  seek(0);
  setup.value = { ...setup.value, ...patch };
  link.value = '';
  copied.value = false;
}
function run() {
  if (running.value) {
    pause();
    return;
  }
  if (!model.value.moving) {
    return;
  }
  if (end.value) {
    seek(0);
  }
  let last = performance.now();
  running.value = true;
  function tick(t: number) {
    const delta = (Math.max(0, t - last) / 1000) * (slow.value ? 0.125 : 1);
    last = t;
    const target = time.value + delta;
    const m = model.value;
    if (stopOnContact.value && time.value < m.touch && target >= m.touch) {
      seek(m.touch);
    } else if (target >= m.end) {
      seek(m.end);
    } else {
      time.value = target;
      frame = requestAnimationFrame(tick);
    }
  }
  frame = requestAnimationFrame(tick);
}
onBeforeUnmount(pause);
const action = computed(() => {
  if (running.value) {
    return '暂停';
  }
  if (end.value) {
    return '重新发车';
  }
  return time.value ? '继续' : '发车';
});
function record() {
  if (!readyToRecord.value) {
    return;
  }
  pause();
  const row = cartNote(setup.value);
  logs.value.unshift(row);
  emit('note', row);
}
async function share() {
  const url = new URL(cartsLink(setup.value), location.href).href;
  link.value = url;
  try {
    await navigator.clipboard.writeText(url);
    copied.value = link.value === url;
  } catch {
    copied.value = false;
  }
}
</script>
<template>
  <section class="cars">
    <header>
      <div>
        <h1>双车碰撞台</h1>
        <p>换一对碰撞头，看看两辆车怎样交换动量。</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制链接' : '复制搭建链接' }}
      </button>
    </header>
    <input
      v-if="link"
      :value="link"
      aria-label="碰撞搭建链接"
      readonly
      @focus="($event.target as HTMLInputElement).select()"
    />
    <div class="parts">
      <button
        v-for="p in cartParts"
        :key="p"
        :aria-pressed="setup.parts.includes(p)"
        @click="adjust(toggleCart(setup, p))"
      >
        <ItemIcon :name="p" />{{ p
        }}<small
          v-if="['小车', '粘扣', '碰撞头', '遮光片', '光电门'].includes(p)"
          >×2</small
        >
      </button>
      <button
        v-if="setup.parts.length < cartParts.length - 1"
        @click="adjust(fillCart(setup))"
      >
        一键配齐
      </button>
    </div>
    <div class="layout">
      <article>
        <CartsBoard
          :setup="setup"
          :time="time"
          :running="running"
          @gap="adjust({ gap: $event })"
        />
        <div class="controls">
          <div class="row">
            <button class="play" :disabled="!model.moving" @click="run">
              {{ action }}
            </button>
            <button @click="seek(0)">回到起点</button>
            <button :disabled="!model.moving" @click="seek(model.touch)">
              定格碰后
            </button>
            <label><input type="checkbox" v-model="slow" /> ⅛ 倍慢放</label>
            <label
              ><input type="checkbox" v-model="stopOnContact" /> 碰后暂停</label
            >
          </div>
          <input
            type="range"
            min="0"
            :max="model.end"
            step="any"
            :value="time"
            :disabled="!model.moving"
            aria-label="回放时间"
            @input="seek(($event.target as HTMLInputElement).valueAsNumber)"
          />
          <p class="hint" role="status">{{ message }}</p>
          <div v-if="model.ready" class="data">
            <table>
              <caption>
                系统读数 · 向右为正
              </caption>
              <thead>
                <tr>
                  <th>物理量</th>
                  <th>碰前</th>
                  <th>碰后</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in [
                    {
                      label: '甲速度 (m/s)',
                      before: setup.speed,
                      after: model.va,
                    },
                    { label: '乙速度 (m/s)', before: 0, after: model.vb },
                    {
                      label: '总动量 (kg·m/s)',
                      before: model.momentum,
                      after: model.momentumAfter,
                    },
                    {
                      label: '总动能 (J)',
                      before: model.energy,
                      after: model.energyAfter,
                    },
                  ]"
                  :key="row.label"
                >
                  <th>{{ row.label }}</th>
                  <td>{{ shown(row.before, '') }}</td>
                  <td>{{ now.post ? shown(row.after, '') : '—' }}</td>
                </tr>
              </tbody>
            </table>
            <div class="row summary">
              <strong v-if="now.post"
                >动能损失 {{ shown(model.loss, 'J') }}</strong
              >
              <span v-else>到达碰撞点后可记录</span>
              <button class="record" :disabled="!readyToRecord" @click="record">
                {{ saved ? '已记录' : '记录本次' }}
              </button>
            </div>
          </div>
        </div>
      </article>
      <aside>
        <h2>搭建示例</h2>
        <div class="row">
          <button v-for="p in presets" :key="p.label" @click="adjust(p.state)">
            {{ p.label }}
          </button>
        </div>
        <p>暂停后拖动甲车可以调间距。选择粘扣时，两车碰后粘在一起。</p>
        <label v-for="field in inputs" :key="field.key"
          >{{ field.label }}
          <b>{{
            shown(field.key === 'e' ? model.e : setup[field.key], field.unit)
          }}</b>
          <input
            type="range"
            :aria-label="field.label"
            :min="field.min"
            :max="field.max"
            :step="field.step"
            :value="field.key === 'e' ? model.e : setup[field.key]"
            :disabled="
              (field.key === 'e' && !setup.parts.includes('碰撞头')) ||
              (['a', 'b'].includes(field.key) &&
                !setup.parts.includes('砝码组'))
            "
            @input="
              adjust({
                [field.key]: ($event.target as HTMLInputElement).valueAsNumber,
              })
            "
          />
        </label>
        <p v-if="!setup.parts.includes('砝码组')">
          未装砝码组时，两车按标准配置各 1 kg。装上砝码组后可以改配重。
        </p>
        <p v-if="model.sensors">
          遮光片宽 5 cm，A、B
          两门分别锁定甲车碰前、乙车碰后的首次挡光时间。用片宽除以时间，核对速率。
        </p>
        <p v-else>
          装上光电门、遮光片和数字计时器可读出挡光时间。表格显示模型计算值。
        </p>
      </aside>
    </div>
    <details>
      <summary>碰撞模型与读数说明</summary>
      <p>
        水平轨道，一维瞬时正碰，忽略摩擦与外力冲量。乙车初始静止，恢复系数等于分离速率与接近速率之比。总动量
        p = m₁v₁ + m₂v₂，总动能 E = (m₁v₁² + m₂v₂²) / 2。
      </p>
      <p>
        电子秤显示发车前的称量结果。时间轴到任一车触及挡块前结束，不模拟二次碰撞。
      </p>
    </details>
    <section class="history" v-if="logs.length">
      <h2>对照记录 · {{ logs.length }} 组</h2>
      <p v-if="comparison">{{ comparison }}</p>
      <button
        v-for="(row, i) in logs"
        :key="i"
        @click="adjust(parseCarts(row.url.slice(1)))"
      >
        {{ row.condition }}<br />{{ row.result }} · 复现
      </button>
    </section>
  </section>
</template>
<style scoped>
.cars {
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
}

p {
  font-size: 15px;
  color: var(--muted);
}

header,
.parts,
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

header,
.summary {
  justify-content: space-between;
}

.parts {
  margin: 16px 0;
}

button {
  padding: 8px 11px;
  font-size: 15px;
  color: inherit;
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button:disabled {
  cursor: default;
  opacity: 0.55;
}

button:enabled:hover {
  border-color: var(--accent);
}

button[aria-pressed='true'] {
  background: var(--mint);
  border-color: var(--accent);
}

.parts button {
  display: flex;
  gap: 4px;
  align-items: center;
}

.parts :deep(.item-icon) {
  width: 28px;
  height: 28px;
}

.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(300px, 28%);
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
.controls,
.history,
details {
  display: grid;
  gap: 12px;
  padding: 16px;
}

summary {
  cursor: pointer;
}

input {
  accent-color: var(--accent);
}

input[readonly],
input[type='range'] {
  display: block;
  width: 100%;
  margin: 7px 0;
}

label b {
  float: right;
  color: var(--accent);
}

.play,
.record {
  font-weight: 700;
  color: var(--ivory);
  background: var(--accent);
}

.hint {
  padding: 10px;
  color: var(--ink);
  background: var(--mint);
  border-radius: var(--small);
}

.data table {
  width: 100%;
  border-collapse: collapse;
}

caption {
  font-weight: 700;
  color: var(--accent);
  text-align: left;
}

th,
td {
  padding: 5px;
  text-align: right;
  border-bottom: 1px solid var(--line);
}

th:first-child {
  text-align: left;
}

.summary {
  margin-top: 10px;
}

.history,
details {
  margin-top: 15px;
}

.history button {
  text-align: left;
}

@media (max-width: 920px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 560px) {
  .parts button {
    padding: 6px;
    font-size: 14px;
  }

  .parts :deep(.item-icon) {
    width: 21px;
    height: 21px;
  }

  .controls {
    padding: 9px;
  }

  .data table {
    font-size: 14px;
  }
}
</style>
