<script setup lang="ts">
import type { Mission } from './missions';
import type { RotationRoute } from './rotation';
import type { Progress } from './task';

import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue';

import { downloadLesson } from '../workshop/lesson-log';
import { packing } from './kits';
import { missions } from './missions';
import {
  assignments,
  itinerary,
  maxMinutes,
  maxStops,
  maxTeams,
  rotationHash,
  shortage,
  stationStock,
} from './rotation';
import {
  previewDraft,
  readDraft,
  restoreDraft,
  rotationDraft,
} from './rotation-draft';
import { groupReport } from './rotation-report';
import { copyTask, labels } from './task';
import { rotationSheet } from './worksheet';

const props = defineProps<{ state: RotationRoute }>();
const { editing, team } = props.state;
const plan = ref({ ...props.state.plan, stops: [...props.state.plan.stops] });
const stops = computed(() => plan.value.stops);
const order = computed(() => stops.value.map((m) => m.slug));
const hash = computed(() => rotationHash(plan.value));
const link = ref('');
const copied = ref(false);
const stock = defineModel<Record<string, string>>('stock', { required: true });
const needs = computed(() =>
  stationStock(plan.value).map((item) => ({
    ...item,
    missing: shortage(item.total, stock.value[item.name]),
  })),
);
const missing = computed(() => needs.value.filter((item) => item.missing));
const unchecked = computed(
  () => needs.value.filter((item) => item.missing === undefined).length,
);
const visits = ref(team ? itinerary(plan.value, team) : []);
const activeDraft = shallowRef<Map<string, Progress>>();
const draftStatus = ref('');
const picking = ref(false);
const preview = computed(() =>
  team && activeDraft.value
    ? previewDraft(plan.value, team, activeDraft.value)
    : undefined,
);
function exportDraft() {
  if (!team) {
    return;
  }
  const raw = rotationDraft(plan.value, team);
  if (!raw) {
    draftStatus.value = '本组还没有可保存的读数或作答。';
    return;
  }
  downloadLesson('第' + team + '组-轮换进度.json', raw, 'application/json');
  draftStatus.value =
    '已生成进度文件。下次打开相同的轮换链接，选择本组后导入即可续做。';
}
async function selectDraft(input: HTMLInputElement) {
  const file = input.files?.[0];
  input.value = '';
  if (!file || !team || picking.value) {
    return;
  }
  activeDraft.value = undefined;
  draftStatus.value = '';
  picking.value = true;
  try {
    activeDraft.value = await readDraft(plan.value, team, file);
    if (!activeDraft.value) {
      draftStatus.value =
        '无法读取，请核对轮换安排、组号和文件。仅接受本组导出的轮换进度 JSON，最大 256 KB。';
    }
  } finally {
    picking.value = false;
  }
}
function applyDraft() {
  if (!team || !activeDraft.value) {
    return;
  }
  const count = restoreDraft(plan.value, team, activeDraft.value);
  if (count === undefined) {
    draftStatus.value =
      '浏览器未能保存进度，原有记录保留。请检查本地存储是否可用。';
    return;
  }
  activeDraft.value = undefined;
  visits.value = itinerary(plan.value, team);
  bundleStatus.value = '';
  draftStatus.value =
    '已补入 ' + count + ' 项，原有记录保留。选择下方站点继续实验。';
}
const finished = computed(
  () => visits.value.filter((v) => v.count === v.task.urls.length).length,
);
const bundleStatus = ref('');
function saveGroup() {
  if (!team) {
    return;
  }
  const text = groupReport(plan.value, team, location.href);
  if (!text) {
    bundleStatus.value =
      '当前标签页没有完整的测量记录。请回到实验台查看进度，存储受限时可逐站下载。';
    return;
  }
  downloadLesson('第' + team + '组-轮换报告.txt', text, 'text/plain');
  bundleStatus.value =
    '已生成 ' +
    finished.value +
    ' 站的合并报告，请自行交给老师。补测后可以重新下载。';
}
const round = ref(1);
const stations = computed(() => assignments(plan.value, round.value));
const limit = computed(() => Math.ceil(plan.value.groups / stops.value.length));

function toggle(m: Mission) {
  const index = order.value.indexOf(m.slug);
  if (index < 0) {
    if (stops.value.length < maxStops) {
      stops.value.push(m);
    }
  } else if (stops.value.length > 2) {
    stops.value.splice(index, 1);
  }
}
function move(index: number) {
  const [m] = stops.value.splice(index, 1);
  if (m) {
    stops.value.splice(index - 1, 0, m);
  }
}
watch(hash, () => {
  link.value = '';
  copied.value = false;
});
async function share() {
  const url = new URL(hash.value, location.href);
  url.search = '';
  link.value = url.href;
  copied.value = false;
  const ok = await copyTask(url.href);
  if (link.value === url.href) {
    copied.value = ok;
  }
}
function download() {
  downloadLesson(
    '分站轮换表与器材核对单.html',
    rotationSheet(plan.value, stock.value, location.href),
    'text/html',
  );
}

const duration = plan.value.minutes * 60;
const remaining = ref(duration);
const timer = ref<number>();
const running = computed(() => timer.value !== undefined);
const clock = computed(() =>
  [Math.floor(remaining.value / 60), remaining.value % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':'),
);
function pause() {
  window.clearInterval(timer.value);
  timer.value = undefined;
}
function start() {
  if (!remaining.value || running.value) {
    return;
  }
  const end = Date.now() + remaining.value * 1000;
  timer.value = window.setInterval(() => {
    remaining.value = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    if (!remaining.value) {
      pause();
    }
  }, 250);
}
function reset() {
  pause();
  remaining.value = duration;
}
watch(round, reset);
onBeforeUnmount(pause);
</script>
<template>
  <section class="rotation">
    <div class="mast">
      <div>
        <small
          >{{ editing ? '教师备课' : '分站轮换' }} / {{ plan.groups }} 组 ·
          {{ stops.length }} 站 · 共
          {{ stops.length * plan.minutes }} 分钟</small
        >
        <h1 v-if="editing">安排分站轮换</h1>
        <h1 v-else-if="team">第 {{ team }} 组 · 我的实验路线</h1>
        <h1 v-else>分站轮换表</h1>
      </div>
      <div class="actions" v-if="!team">
        <button @click="share" class="share">复制全班链接</button>
        <button @click="download" class="print">下载轮换表和器材单</button>
        <a :href="editing ? hash : `${hash}/edit`" class="primary">{{
          editing ? '查看全班轮换表 →' : '调整安排'
        }}</a>
      </div>
      <a v-else :href="hash">← 全班轮换表</a>
    </div>
    <label v-if="link" class="share-box"
      >{{ copied ? '已复制全班链接' : '请手动复制链接' }} ·
      只包含站点顺序、组数和时长
      <input
        readonly
        :value="link"
        aria-label="全班轮换链接"
        @focus="($event.target as HTMLInputElement).select()"
    /></label>

    <template v-if="editing">
      <div class="panel">
        <div class="row">
          <h2>选 2 至 {{ maxStops }} 站</h2>
          <label
            >全班
            <select aria-label="全班组数" v-model="plan.groups">
              <option v-for="n in maxTeams" :key="n" :value="n">
                {{ n }} 组
              </option>
            </select></label
          >
          <label
            >每轮
            <select aria-label="每轮分钟" v-model="plan.minutes">
              <option v-for="n in maxMinutes" :key="n" :value="n">
                {{ n }} 分钟
              </option>
            </select></label
          >
        </div>
        <div class="choices">
          <button
            v-for="m in missions"
            :key="m.slug"
            :data-task="m.slug"
            :aria-pressed="order.includes(m.slug)"
            :disabled="
              order.includes(m.slug)
                ? stops.length === 2
                : stops.length >= maxStops
            "
            @click="toggle(m)"
          >
            <span>{{ labels[order.indexOf(m.slug)] || '＋' }}</span>{{ m.name }}
          </button>
        </div>
        <p>
          按选择顺序排站，每轮前进一站。总时长不含转场，复制链接可保留当前安排。
        </p>
      </div>
      <div class="cards">
        <article v-for="(m, i) in stops" :key="m.slug">
          <div class="row">
            <b>{{ labels[i] }} 站</b>
            <button v-if="i" :aria-label="`前移${m.name}`" @click="move(i)">
              前移
            </button>
            <button
              :disabled="stops.length <= 2"
              :aria-label="`移除${m.name}`"
              @click="toggle(m)"
            >
              移除
            </button>
          </div>
          <h2>{{ m.name }}</h2>
          <p>{{ packing(m.scene).join('、') }}</p>
        </article>
      </div>
      <details class="panel">
        <summary>
          核对器材 · 共 {{ needs.length }} 种 · 缺 {{ missing.length }} 种 ·
          {{ unchecked }} 种待核对
        </summary>
        <p>
          每站按最多
          {{ limit }}
          组固定摆放，成组器材按套计。已有数量仅用于本页和下载的清单，留空表示待核对。
        </p>
        <div class="scroll">
          <table>
            <thead>
              <tr>
                <th>模拟器材</th>
                <th v-for="(_, i) in stops" :key="i">{{ labels[i] }} 站</th>
                <th>共需</th>
                <th>已有</th>
                <th>缺少</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in needs"
                :key="item.name"
                :class="{ short: item.missing }"
              >
                <th scope="row">{{ item.name }}</th>
                <td v-for="(n, i) in item.perStop" :key="i">{{ n || '—' }}</td>
                <td>
                  <b>{{ item.total }}</b>
                </td>
                <td>
                  <input
                    :aria-label="`已有${item.name}`"
                    type="text"
                    inputmode="numeric"
                    pattern="[0-9]{1,4}"
                    maxlength="4"
                    v-model="stock[item.name]"
                  />
                </td>
                <td>
                  {{
                    item.missing ?? (stock[item.name] ? '请填整数' : '待核对')
                  }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>
    </template>
    <template v-else-if="team">
      <div class="panel">
        <h2>已完成测量 {{ finished }} / {{ stops.length }} 站</h2>
        <progress
          :max="stops.length"
          :value="finished"
          aria-label="已完成站数"
        ></progress>
        <p>
          每轮
          {{ plan.minutes }}
          分钟。请在同一标签页换站。合并文件包含已完成测量的各站记录、预测和结论，请自行提交给老师。
        </p>
        <div class="row">
          <button
            class="primary bundle"
            :disabled="!finished"
            @click="saveGroup"
          >
            下载小组合并报告 · {{ finished }} 站
          </button>
          <span v-if="finished < stops.length"
            >还有 {{ stops.length - finished }} 站未完成测量</span
          >
        </div>
        <p role="status" v-if="bundleStatus">{{ bundleStatus }}</p>
        <details class="transfer">
          <summary>换设备或下次续做 · 保存与恢复进度</summary>
          <p>
            关闭标签页前保存到自己的设备。进度文件含本组各站的读数、预测和结论，包括没做完的站。交作业请用上方合并报告。
          </p>
          <div class="actions">
            <button
              class="export-draft"
              @click="exportDraft"
              :disabled="picking"
            >
              下载轮换进度
            </button>
            <label
              >导入进度
              <input
                type="file"
                accept=".json,application/json"
                aria-label="导入轮换进度"
                :disabled="picking"
                @change="selectDraft($event.target as HTMLInputElement)"
            /></label>
          </div>
          <div v-if="preview" class="review-draft">
            <b>第 {{ team }} 组 · 待补 {{ preview.total }} 项</b>
            <div v-for="change in preview.changes" :key="change.name">
              {{ change.name }} · 补入 {{ change.added }} 项
              <span v-if="change.kept">
                · {{ change.kept }} 项文字有差异，保留本页内容</span
              >
            </div>
            <small>只补空白项。不同班级使用同一安排时，请核对文件来源。</small>
            <div class="actions">
              <button
                class="primary apply-draft"
                :disabled="!preview.total"
                @click="applyDraft"
              >
                确认补入
              </button>
              <button @click="activeDraft = undefined">取消</button>
            </div>
          </div>
          <p role="status" v-if="draftStatus">{{ draftStatus }}</p>
        </details>
      </div>
      <div class="cards">
        <article v-for="v in visits" :key="v.round">
          <div class="row">
            <b>第 {{ v.round }} 轮 · {{ labels[v.index] }} 站</b
            ><small>已测 {{ v.count }} / {{ v.task.urls.length }}</small>
          </div>
          <h2>{{ v.mission.name }}</h2>
          <p>{{ v.task.question }}</p>
          <small v-if="v.count === v.task.urls.length">{{
            v.progress?.explanation.trim() ? '已写结论' : '已测完，待补充结论'
          }}</small>
          <a class="primary" :href="v.hash"
            >{{ v.count ? '继续或查看记录' : '进入实验' }} →</a
          >
        </article>
      </div>
    </template>
    <template v-else>
      <div class="panel">
        <div class="row">
          <h2>学生选组进入</h2>
          <small>每组一台设备，按老师分配的组号进入</small>
        </div>
        <div class="teams">
          <a v-for="n in plan.groups" :key="n" :href="rotationHash(plan, n)"
            >第 {{ n }} 组</a
          >
        </div>
      </div>
      <div class="panel">
        <div class="row">
          <h2>教师投屏 · 第 {{ round }} / {{ stops.length }} 轮</h2>
          <strong role="timer">{{ clock }}</strong>
          <button
            class="primary timer"
            @click="running ? pause() : start()"
            :disabled="!remaining"
          >
            {{ running ? '暂停' : '开始计时' }}
          </button>
          <button @click="reset">复位</button>
          <button @click="round--" :disabled="running || round === 1">
            上一轮
          </button>
          <button
            @click="round++"
            :disabled="running || round === stops.length"
            class="next-round"
          >
            下一轮
          </button>
        </div>
        <progress
          :value="remaining"
          :max="duration"
          aria-label="本轮剩余时间"
        ></progress>
        <p v-if="remaining">
          每轮 {{ plan.minutes }} 分钟。倒计时仅在本页显示，换轮后重新开始计时。
        </p>
        <p v-else role="status">
          {{
            round === stops.length
              ? '所有轮次结束，请各组回到轮换表，下载小组合并报告。'
              : '本轮时间到，请确认本站记录并准备换站。'
          }}
        </p>
      </div>
      <div class="cards">
        <article v-for="s in stations" :key="s.mission.slug">
          <div class="row">
            <img :src="`/models/${s.mission.scene}.webp`" alt="" />
            <h2>{{ labels[s.index] }} 站 · {{ s.mission.name }}</h2>
          </div>
          <strong>{{
            s.teams.length ? `第 ${s.teams.join('、')} 组` : '本轮空闲'
          }}</strong>
          <p>{{ s.mission.question }}</p>
        </article>
      </div>
    </template>
  </section>
</template>
<style scoped>
.rotation,
.cards,
.panel,
article,
.share-box,
.choices {
  display: grid;
  gap: 14px;
  min-width: 0;
}

.rotation {
  margin-top: 20px;
  overflow-wrap: anywhere;
}

.mast,
.row,
.teams,
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.mast,
.row {
  justify-content: space-between;
}

.row > :first-child {
  margin-right: auto;
}

.panel,
article,
.share-box {
  padding: 18px;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

.panel,
article {
  align-content: start;
}

h1,
h2,
p {
  margin: 0;
}

h1 {
  font-family: STZhongsong, serif;
  font-size: clamp(24px, 3vw, 35px);
}

h2 {
  font-size: 18px;
}

small,
p {
  color: var(--muted);
}

small {
  font-size: 14px;
}

button,
input,
select,
a {
  min-width: 0;
  padding: 8px 12px;
  font: inherit;
  color: var(--ink);
  text-align: center;
  text-decoration: none;
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

a:hover,
button:hover,
select:hover {
  border-color: var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.55;
}

.primary,
button[aria-pressed='true'] {
  color: var(--ivory);
  background: var(--accent);
  border-color: var(--accent);
}

.choices {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 168px), 1fr));
  gap: 8px;
}

.choices button {
  text-align: left;
}

.choices span {
  display: inline-block;
  width: 1.5em;
  margin-right: 8px;
  font-weight: 700;
  color: var(--accent);
  text-align: center;
  background: var(--mint);
  border-radius: var(--small);
}

.cards {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
}

article {
  grid-template-rows: auto auto 1fr;
}

article img {
  width: 68px;
  height: 54px;
  object-fit: contain;
}

article b {
  padding: 4px 12px;
  color: var(--accent);
  background: var(--mint);
  border-radius: var(--small);
}

strong {
  font-size: clamp(22px, 3vw, 32px);
  font-variant-numeric: tabular-nums;
  color: var(--accent);
}

progress {
  width: 100%;
  accent-color: var(--accent);
}

summary {
  font-weight: 700;
  color: var(--accent);
  cursor: pointer;
}

details p {
  margin: 12px 0;
}

.transfer,
.transfer label {
  min-width: 0;
  max-width: 100%;
}

.transfer input {
  box-sizing: border-box;
  max-width: 100%;
}

.review-draft {
  display: grid;
  gap: 8px;
  padding: 12px;
  margin-top: 12px;
  background: var(--mint);
  border-radius: var(--small);
}

.scroll {
  overflow-x: auto;
}

table {
  width: 100%;
  white-space: nowrap;
  border-collapse: collapse;
}

th,
td {
  padding: 6px;
  text-align: center;
  border-bottom: 1px solid var(--line);
}

th:first-child {
  text-align: left;
}

.short {
  background: var(--mint);
}

td input {
  width: 5em;
  cursor: text;
}

.share-box input {
  width: 100%;
  text-align: left;
  cursor: text;
}

@media (max-width: 680px) {
  .panel,
  article {
    padding: 12px;
  }

  .choices {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .choices button {
    padding: 8px 4px;
    font-size: 14px;
  }

  .choices span {
    margin-right: 3px;
  }

  .actions > * {
    flex: 1 1 auto;
    font-size: 14px;
  }
}
</style>
