<script setup lang="ts">
import type { LabNote } from './notebook';
import type { Task } from './task';

import { computed, nextTick, onMounted, ref, watch } from 'vue';

import { downloadLesson } from '../workshop/lesson-log';
import { noteCondition } from './notebook';
import { plotLines } from './plot';
import Plot from './plot.vue';
import { reportText } from './reports';
import {
  copyTask,
  draftLimit,
  freshProgress,
  labels,
  restoreProgress,
  saveProgress,
  taskAddress,
} from './task';

const props = defineProps<{
  active: number;
  scope?: string;
  task: Task;
  team?: number;
  title: string;
}>();
const emit = defineEmits<{ choose: [slot: number] }>();
const initial = restoreProgress(props.task, props.scope);
function teamProgress(saved?: ReturnType<typeof freshProgress>) {
  const p = saved ?? freshProgress(props.task);
  if (props.team) {
    p.team = String(props.team);
  }
  return p;
}
const progress = ref(teamProgress(initial));
const saved = ref<boolean>();
const restarting = ref(false);
const panel = ref<HTMLElement>();
const bench = ref<HTMLElement>();
const notice = ref('');
const plotting = ref(false);
const copied = ref(false);
const shareBox = ref('');
async function share() {
  shareBox.value = taskAddress(props.task, location.href);
  copied.value = await copyTask(shareBox.value);
}
const total = computed(() => props.task.urls.length);
const conditions = computed(() => props.task.urls.map(noteCondition));
const count = computed(() => progress.value.results.filter(Boolean).length);
const complete = computed(() => count.value === total.value);
const lines = computed(() => {
  if (!complete.value) {
    return [];
  }
  return plotLines(props.task.urls).filter(
    (l) => l.points.length === total.value,
  );
});
const next = computed(() => {
  for (let step = 1; step <= total.value; step++) {
    const i = (props.active + step) % total.value;
    if (!progress.value.results[i]) {
      return i;
    }
  }
  return -1;
});
onMounted(() => {
  if (initial) {
    saved.value = true;
    if (initial.active !== props.active) {
      emit('choose', initial.active);
    }
  }
});
watch(
  () => props.active,
  (index) => {
    progress.value.active = index;
  },
);
watch(
  progress,
  () => {
    saved.value = saveProgress(props.task, progress.value, props.scope);
  },
  { deep: true },
);

function jump(target?: HTMLElement) {
  void nextTick(() => {
    target?.focus({ preventScroll: true });
    target?.scrollIntoView?.({ block: 'start' });
  });
}
function choose(index: number, goToBench = true) {
  if (index < 0 || index >= total.value) {
    return;
  }
  notice.value = '';
  restarting.value = false;
  emit('choose', index);
  jump(goToBench ? bench.value : panel.value);
}
function replay(url: string) {
  plotting.value = false;
  choose(props.task.urls.indexOf(url));
}
function record(row: LabNote) {
  jump(panel.value);
  if (props.task.urls[props.active] !== row.url) {
    notice.value =
      '这次改变了指定条件，已单独记入实验本。点“还原本组”后再记录。';
    return;
  }
  progress.value.results[props.active] = row.result;
  notice.value = '';
}
defineExpose({ record });
function restart() {
  progress.value = teamProgress();
  plotting.value = false;
  choose(0, false);
}
function download() {
  if (!complete.value) {
    return;
  }
  const team = progress.value.team ?? '';
  const group = team ? '-第' + team + '小组' : '';
  downloadLesson(
    props.title + group + '-对照探究.txt',
    reportText(props.title, props.task, progress.value, team, location.href),
    'text/plain',
  );
}
</script>
<template>
  <section
    ref="panel"
    class="comparison"
    aria-label="对照探究任务"
    tabindex="-1"
  >
    <header>
      <h2>{{ title }} · {{ total }} 组探究</h2>
      <button @click="choose(active)">还原本组</button>
      <button class="copy-task" @click="share">
        {{ copied ? '已复制任务链接' : '复制任务链接' }}
      </button>
      <button
        v-if="lines.length"
        :aria-expanded="plotting"
        class="plot-pair"
        @click="plotting = !plotting"
      >
        {{ plotting ? '收起关系图' : '绘制实验数据' }}
      </button>
      <button :disabled="!complete" @click="download">下载对照报告</button>
    </header>
    <label v-if="shareBox" class="share-task"
      >只分享问题和实验条件
      <input
        :value="shareBox"
        aria-label="课堂任务链接"
        readonly
        @focus="($event.target as HTMLInputElement).select()"
      />
    </label>
    <p v-if="task.question" class="prompt">{{ task.question }}</p>
    <p v-if="notice" role="alert">{{ notice }}</p>
    <div class="progress">
      <progress :value="count" :max="total" aria-label="已完成组数"></progress>
      <b>已记录 {{ count }} / {{ total }} 组</b>
      <p v-if="complete" role="status">
        已全部记录。填好小组和结论后，下载 TXT 报告交给老师。
      </p>
      <button
        v-else-if="progress.results[active] && next >= 0"
        class="next"
        @click="choose(next)"
      >
        继续 {{ labels[next] }} 组 →
      </button>
      <button v-else class="to-bench" @click="jump(bench)">
        去做 {{ labels[active] }} 组 ↓
      </button>
    </div>
    <label
      >我的预测<input
        v-model="progress.prediction"
        aria-label="我的预测"
        maxlength="300"
        placeholder="改变了什么？你认为会发生什么？"
    /></label>
    <div class="pair" :class="{ many: total > 2 }">
      <button
        v-for="(condition, i) in conditions"
        :key="task.urls[i]"
        :aria-pressed="i === active"
        @click="i === active ? jump(bench) : choose(i)"
      >
        <b
          >{{ labels[i] }} 组 ·
          {{ i === active ? '当前实验' : '切换到这组' }}</b
        >
        <span>{{ condition }}</span>
        <strong>{{ progress.results[i] || '等待在下方实验台记录' }}</strong>
      </button>
    </div>
    <Plot
      v-if="plotting && lines.length"
      :lines="lines"
      :title="() => title"
      @open="replay"
    />
    <p v-if="complete && !lines.length">
      本次条件无法绘制覆盖全部组的单变量图。请对照各组现象和读数写下发现。
    </p>
    <div class="progress save-state">
      <p v-if="saved === false" role="alert">
        浏览器无法保存进度，请在离开前下载报告。
      </p>
      <p v-else-if="saved">
        进度已保存在当前标签页，最多保留最近 {{ draftLimit }} 个任务。
      </p>
      <p v-else>刷新后可接着做，关掉标签页前请下载报告。</p>
      <template v-if="restarting">
        <p>清除本次作答和进度？实验本里的记录会保留。</p>
        <button class="clear-task" @click="restart">确认重做</button>
        <button @click="restarting = false">取消</button>
      </template>
      <button
        v-else-if="count || progress.prediction || progress.explanation"
        class="restart"
        @click="restarting = true"
      >
        重新做题
      </button>
    </div>
    <div v-if="complete" class="progress">
      <label
        >实验小组
        <select
          aria-label="实验小组"
          :disabled="!!team"
          :value="progress.team ?? ''"
          @change="progress.team = ($event.target as HTMLSelectElement).value"
        >
          <option value="">选填组号</option>
          <option v-for="n in 99" :key="n" :value="String(n)">
            第 {{ n }} 小组
          </option>
        </select>
      </label>
      <button class="download" @click="download">下载对照报告 TXT</button>
      <p v-if="team">
        轮换任务已带入组号。可单独下载，或回到“我的轮换表”合并下载后自行提交。
      </p>
      <p v-else>
        组号只写入本页进度和下载的报告。请自行发送文件，课堂不会自动提交。
      </p>
    </div>
    <label v-if="complete"
      >解释与结论<input
        v-model="progress.explanation"
        aria-label="解释与结论"
        maxlength="500"
        placeholder="用各组实验数据解释你的发现"
    /></label>
  </section>
  <div
    ref="bench"
    class="experiment-nav"
    tabindex="-1"
    role="group"
    aria-label="本组指定条件"
  >
    <b>{{ labels[active] }} 组</b>
    <span>{{ conditions[active] }}</span>
    <button @click="jump(panel)">返回任务 ↑</button>
  </div>
</template>
<style scoped>
.comparison {
  display: grid;
  gap: 10px;
  padding: 16px;
  margin-top: 14px;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

.prompt {
  padding: 10px 14px;
  font-size: 17px;
  font-weight: 700;
  color: var(--ink);
  overflow-wrap: anywhere;
  background: var(--mint);
  border-radius: var(--small);
}

.experiment-nav,
.progress,
header,
label {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

progress {
  width: min(140px, 24vw);
  height: 10px;
  accent-color: var(--accent);
}

.save-state p {
  font-size: 14px;
}

.save-state button {
  padding: 4px 9px;
  font-size: 14px;
}

.experiment-nav {
  padding: 10px 0;
  scroll-margin-top: 8px;
}

.experiment-nav span {
  flex: 1;
  min-width: min(130px, 100%);
  overflow-wrap: anywhere;
}

.download,
.next,
.to-bench {
  color: var(--ivory);
  background: var(--accent);
}

h2 {
  margin: 0 auto 0 0;
  font-size: 20px;
  font-weight: 700;
}

p {
  margin: 0;
  font-size: 15px;
  color: var(--muted);
}

.pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

button,
select,
input {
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
  opacity: 0.55;
}

button:enabled:hover {
  border-color: var(--accent);
}

input {
  flex: 1;
  min-width: 0;
}

.pair button {
  display: grid;
  gap: 4px;
  align-content: start;
  font-size: 15px;
  text-align: left;
  overflow-wrap: anywhere;
}

.pair button[aria-pressed='true'] {
  background: var(--mint);
  border-color: var(--accent);
}

b {
  color: var(--accent);
}

span {
  color: var(--muted);
}

@media (min-width: 970px) {
  .pair.many {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 600px) {
  .comparison {
    padding: 10px;
  }

  .pair {
    grid-template-columns: minmax(0, 1fr);
  }

  label {
    display: grid;
  }
}
</style>
