<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Control } from './design';
import type { SavedDesign } from './designs';

import { computed, ref, watch } from 'vue';

import { downloadLesson } from '../workshop/lesson-log';
import {
  appendValue,
  bounds,
  changeVariable,
  controls,
  designFor,
  designPreview,
  spread,
} from './design';
import { designLimit, designsKey, readDesigns, snapshot } from './designs';
import { searchKit } from './inventory';
import { packing } from './kits';
import { missions } from './missions';
import { benchTitles, noteKey } from './notebook';
import { copyTask, labels, questionLimit, taskAddress } from './task';
import { worksheet } from './worksheet';

const props = defineProps<{ lessons: Lesson[]; scene?: string }>();
const initial =
  props.lessons.find((l) => l.scene === props.scene) ??
  props.lessons.find((l) => l.scene === 'titration') ??
  props.lessons[0];
const search = ref('');
const filtered = computed(() => {
  const key = search.value.trim().toLowerCase();
  return props.lessons.filter(
    (l) =>
      [l.stage, l.subject, l.title].join('').toLowerCase().includes(key) ||
      searchKit(l.scene, key),
  );
});
const form = ref(initial ? designFor(initial.scene) : undefined);
const lesson = computed(() =>
  props.lessons.find((l) => l.scene === form.value?.scene),
);
const settings = computed(() => form.value && controls(form.value));
const mission = computed(() =>
  missions.find((row) => row.scene === lesson.value?.scene),
);
const preview = computed(() => form.value && designPreview(form.value));
const link = computed(() => {
  const task = preview.value?.task;
  return task ? taskAddress(task, location.href) : '';
});
const title = computed(() => {
  const first = preview.value?.task?.urls[0];
  if (first && form.value?.handsOn) {
    return (
      benchTitles[noteKey(first) as keyof typeof benchTitles] ??
      lesson.value?.title
    );
  }
  return lesson.value?.title;
});
const shared = ref('');
const copied = ref(false);
const warning = ref('');
const plans = ref<SavedDesign[]>([]);
const name = ref('');
const plansMessage = ref('');
const removing = ref('');
const visiblePlans = computed(() =>
  plans.value.filter((plan) =>
    props.lessons.some((l) => l.scene === plan.draft.scene),
  ),
);
function loadPlans() {
  try {
    plans.value = readDesigns(localStorage.getItem(designsKey) ?? '[]');
    return true;
  } catch {
    plansMessage.value =
      '当前浏览器无法读取本机任务，可复制学生链接或下载实验单。';
    return false;
  }
}
loadPlans();
function persist(next: SavedDesign[], message: string) {
  try {
    localStorage.setItem(designsKey, JSON.stringify(next));
    plans.value = next;
    plansMessage.value = message;
    name.value = '';
    removing.value = '';
  } catch {
    plansMessage.value = '本机保存失败，请复制链接或下载实验单。';
  }
}
function save() {
  const label = name.value.trim();
  if (!label || !form.value || !link.value || !loadPlans()) {
    return;
  }
  if (plans.value.some((p) => p.name === label)) {
    plansMessage.value = '本机已有同名任务，请换一个名称。';
    return;
  }
  if (plans.value.length >= designLimit) {
    plansMessage.value = '本机任务已满，请先删除不再使用的任务。';
    return;
  }
  persist(
    [{ name: label, draft: snapshot(form.value) }, ...plans.value],
    '已保存「' + label + '」，可从本机任务继续编辑。',
  );
}
function usePlan(plan: SavedDesign) {
  form.value = snapshot(plan.draft);
  search.value = '';
  name.value = '';
  removing.value = '';
  plansMessage.value = '已载入「' + plan.name + '」。修改后可另存一份。';
}
function remove(plan: SavedDesign) {
  if (loadPlans()) {
    persist(
      plans.value.filter((p) => p.name !== plan.name),
      '已从本机删除「' + plan.name + '」。',
    );
  }
}
watch(link, () => {
  shared.value = '';
  copied.value = false;
});
watch(
  form,
  () => {
    warning.value = '';
  },
  { deep: true },
);
function select(scene: string, handsOn = true) {
  if (props.lessons.some((l) => l.scene === scene)) {
    form.value = designFor(scene, handsOn);
    search.value = '';
  }
}
function switchVariable(change: Control) {
  if (form.value && form.value.change !== change) {
    form.value = changeVariable(form.value, change);
  }
}
function addGroup() {
  const d = form.value;
  if (!d) {
    return;
  }
  const old = d.values.length;
  appendValue(d);
  if (old === d.values.length) {
    warning.value = '当前范围内没有合适的新刻度，请先调整实验条件。';
  }
}
function redistribute() {
  const d = form.value;
  const spec = settings.value;
  if (!d || !spec) {
    return;
  }
  const values = spread(
    spec.variable,
    d.values.length,
    Number(d.values[0]),
    Number(d.values.at(-1)),
  );
  if (values.length !== d.values.length) {
    warning.value = '首尾之间没有足够的刻度，请扩大两端间距。';
    return;
  }
  d.values = values;
}
async function share() {
  const url = link.value;
  if (!url) {
    return;
  }
  shared.value = url;
  copied.value = (await copyTask(url)) && shared.value === url;
}
function print() {
  const task = preview.value?.task;
  if (task && lesson.value && title.value) {
    downloadLesson(
      title.value + '-空白实验单.html',
      worksheet(lesson.value.scene, title.value, task, location.href),
      'text/html',
    );
  }
}
</script>
<template>
  <main class="designer" v-if="form && lesson && settings && preview">
    <header>
      <div>
        <small>DIY 实验室 / 课堂备课</small>
        <h1>设计课堂任务</h1>
        <p>选择课例，改变一个条件。学生打开链接即可逐组实验。</p>
      </div>
      <button class="reset" @click="select(form.scene, form.handsOn)">
        恢复本课示例
      </button>
    </header>
    <section class="setup">
      <details class="plans" v-if="visiblePlans.length">
        <summary>本机任务 · {{ visiblePlans.length }} 份</summary>
        <div class="tools" v-for="plan in visiblePlans" :key="plan.name">
          <button class="use-plan" @click="usePlan(plan)">
            {{ plan.name }} · {{ plan.draft.values.length }} 组
          </button>
          <template v-if="removing === plan.name">
            <button @click="remove(plan)">确认删除</button>
            <button @click="removing = ''">取消</button>
          </template>
          <button
            v-else
            :aria-label="`删除任务${plan.name}`"
            @click="removing = plan.name"
          >
            删除
          </button>
        </div>
      </details>
      <h2>01 选课与器材</h2>
      <div class="tools">
        <input
          v-model="search"
          type="search"
          aria-label="搜索设计课例"
          placeholder="搜课名、学科或器材"
        />
        <select
          :value="form.scene"
          aria-label="任务课例"
          @change="select(($event.target as HTMLSelectElement).value)"
        >
          <option
            v-if="!filtered.includes(lesson)"
            :value="form.scene"
            disabled
          >
            从搜索结果中选课
          </option>
          <option v-for="l in filtered" :key="l.scene" :value="l.scene">
            {{ l.stage }} · {{ l.subject }} · {{ l.title }}
          </option>
        </select>
      </div>
      <div v-if="search" class="tools">
        <p v-if="!filtered.length" role="status">
          找不到相符的课例，当前选择保留。
        </p>
        <button
          v-for="l in filtered.slice(0, 3)"
          :key="l.scene"
          class="hit"
          @click="select(l.scene)"
        >
          {{ l.title }}
        </button>
      </div>
      <article>
        <img :src="`/models/${lesson.scene}.webp`" alt="" />
        <div>
          <strong>{{ lesson.title }}</strong>
          <p>{{ packing(lesson.scene).join(' · ') }}</p>
        </div>
      </article>
      <div class="tools" v-if="mission">
        <button
          :aria-pressed="form.handsOn"
          @click="!form.handsOn && select(form.scene, true)"
        >
          仪器实操
        </button>
        <button
          :aria-pressed="!form.handsOn"
          @click="form.handsOn && select(form.scene, false)"
        >
          课例模拟
        </button>
        <small>切换模式将重置条件与问题</small>
      </div>
      <h2>02 安排对照组</h2>
      <div class="tools" v-if="settings.y">
        <span>改变</span>
        <button
          :aria-pressed="form.change === 'x'"
          @click="switchVariable('x')"
        >
          {{ settings.x[0] }}
        </button>
        <button
          :aria-pressed="form.change === 'y'"
          @click="switchVariable('y')"
        >
          {{ settings.y[0] }}
        </button>
        <small>换变量会重设各组条件和问题</small>
      </div>
      <div v-if="settings.constant" class="fixed">
        <label
          >固定{{ settings.constant[0] }}
          <input
            aria-label="固定条件"
            type="number"
            :value="form.fixed"
            :min="settings.constant[2]"
            :max="settings.constant[3]"
            :step="settings.constant[5] ?? 1"
            @input="form.fixed = ($event.target as HTMLInputElement).value"
          />
          {{ settings.constant[1] }}
        </label>
        <small>{{ bounds(settings.constant) }}</small>
      </div>
      <p v-if="!settings.model.options">
        {{ settings.variable[0] }} · {{ bounds(settings.variable) }}
      </p>
      <div class="groups">
        <div v-for="(_, i) in form.values" :key="i">
          <label
            ><b>{{ labels[i] }}</b>
            <select
              v-if="settings.model.options"
              v-model="form.values[i]"
              :aria-label="`${labels[i]} 组条件`"
            >
              <option
                v-for="(option, j) in settings.model.options"
                :key="j"
                :value="String(j)"
              >
                {{ option }}
              </option>
            </select>
            <input
              v-else
              type="number"
              :aria-label="`${labels[i]} 组条件`"
              :value="form.values[i]"
              :min="settings.variable[2]"
              :max="settings.variable[3]"
              :step="settings.variable[5] ?? 1"
              @input="
                form.values[i] = ($event.target as HTMLInputElement).value
              "
            />
          </label>
          <button
            v-if="form.values.length > 2"
            :aria-label="`移除 ${labels[i]} 组`"
            @click="form.values.splice(i, 1)"
          >
            ×
          </button>
        </div>
      </div>
      <div class="tools">
        <button
          v-if="form.values.length < settings.limit"
          class="append"
          @click="addGroup"
        >
          ＋ 添加一组
        </button>
        <button
          v-if="form.values.length > 2 && !settings.model.options"
          class="spread"
          @click="redistribute"
        >
          按首尾刻度均分
        </button>
        <button class="reverse" @click="form.values.reverse()">倒序</button>
      </div>
      <p v-if="warning" role="alert">{{ warning }}</p>
      <h2><label for="design-question">03 探究问题</label></h2>
      <textarea
        v-model="form.question"
        rows="3"
        id="design-question"
        :maxlength="questionLimit"
        placeholder="想让学生观察什么、解释什么？"
      ></textarea>
      <small
        >问题将随链接公开，请勿填写个人信息。{{ form.question.length }} /
        {{ questionLimit }}</small
      >
    </section>
    <aside>
      <small>学生任务预览 / {{ form.values.length }} 组</small>
      <h2>{{ title }}</h2>
      <p v-if="preview.error" role="alert">{{ preview.error }}</p>
      <template v-else-if="preview.task">
        <p class="problem">
          {{ preview.task.question || '比较各组条件，记录你的发现。' }}
        </p>
        <ol>
          <li v-for="(condition, i) in preview.conditions" :key="i">
            <b>{{ labels[i] }}</b><span>{{ condition }}</span>
          </li>
        </ol>
        <p v-if="preview.lines?.length">
          完成后可绘图 · {{ preview.lines[0]?.x }} 与 {{ preview.lines[0]?.y }}
        </p>
        <p v-else>完成后可对照观察结果，写下解释并下载报告。</p>
      </template>
      <div class="tools">
        <button class="primary" :disabled="!link" @click="share">
          {{ copied ? '已复制学生链接' : '复制学生链接' }}
        </button>
        <a v-if="link" :href="link" target="_blank" rel="noopener"
          >试做任务 ↗</a
        >
        <button class="sheet" :disabled="!link" @click="print">
          下载空白实验单
        </button>
      </div>
      <label v-if="shared" class="share">
        <span>{{
          copied ? '链接仅含条件和问题' : '请选中下方地址手动复制'
        }}</span>
        <input
          readonly
          :value="shared"
          aria-label="学生任务地址"
          @focus="($event.target as HTMLInputElement).select()"
        />
      </label>
      <small
        >空白实验单可在浏览器中打开并打印。学生完成后可自行下载报告。</small
      >
      <form class="tools save-plan" @submit.prevent="save">
        <input
          v-model="name"
          maxlength="36"
          aria-label="本机任务名称"
          placeholder="任务名称，仅本机可见"
        />
        <button :disabled="!name.trim() || !link">保存到本机</button>
      </form>
      <p role="status" v-if="plansMessage">{{ plansMessage }}</p>
      <small
        >最多保留
        {{ designLimit }}
        份。任务保存在此浏览器，共用设备上的其他人也可查看。</small
      >
    </aside>
  </main>
  <p v-else role="alert">
    当前没有可设计任务的课例。<a href="#diy">返回实验室</a>
  </p>
</template>
<style scoped>
.designer {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
  gap: 18px;
  align-items: start;
  padding: 22px 0;
}

.plans summary {
  font-weight: 700;
  color: var(--accent);
  cursor: pointer;
}

.use-plan {
  flex: 1;
  text-align: left;
}

.save-plan {
  padding-top: 14px;
  border-top: 1px solid var(--line);
}

.save-plan input {
  flex: 1 1 180px;
}

header,
.tools,
.fixed,
label,
.groups > div,
article,
li {
  display: flex;
  gap: 8px;
  align-items: center;
}

header,
.tools,
.fixed {
  flex-wrap: wrap;
}

header {
  grid-column: 1/-1;
  justify-content: space-between;
}

h1 {
  margin: 2px 0;
  font-family: STZhongsong, serif;
  font-size: clamp(24px, 3vw, 34px);
}

h2 {
  margin: 22px 0 8px;
  font-size: 19px;
  font-weight: 700;
}

h2:first-child,
aside h2 {
  margin-top: 4px;
}

p,
small {
  margin: 4px 0;
  color: var(--muted);
}

small {
  display: block;
  font-size: 14px;
}

header small,
aside > small:first-child {
  font-weight: 700;
  color: var(--accent);
}

section,
aside {
  min-width: 0;
  padding: clamp(14px, 2vw, 25px);
  overflow-wrap: anywhere;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

article {
  gap: 12px;
  padding: 12px;
  background: var(--wash);
  border-radius: var(--small);
}

article img {
  width: 64px;
  aspect-ratio: 1;
  object-fit: contain;
}

article p {
  font-size: 14px;
}

.tools,
.fixed {
  margin: 10px 0;
}

button,
a,
select,
input,
textarea {
  box-sizing: border-box;
  min-width: 0;
  max-width: 100%;
  padding: 8px 12px;
  font: inherit;
  color: inherit;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button,
a {
  text-decoration: none;
  cursor: pointer;
}

button:disabled {
  cursor: default;
  opacity: 0.48;
}

button:enabled:hover,
a:hover {
  border-color: var(--accent);
}

.primary,
button[aria-pressed='true'] {
  font-weight: 700;
  color: var(--ivory);
  background: var(--accent);
  border-color: var(--accent);
}

input[type='search'] {
  flex: 1 1 155px;
}

.tools select {
  flex: 2 1 240px;
}

.fixed input {
  width: 104px;
}

.groups {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 172px), 1fr));
  gap: 8px;
  margin: 12px 0;
}

.groups > div {
  padding: 6px;
  background: var(--wash);
  border-radius: var(--small);
}

.groups input,
.groups select {
  flex: 1;
  width: 100%;
  padding: 8px;
}

.groups button {
  padding: 5px 10px;
  font-size: 20px;
  background: transparent;
  border: none;
}

.groups label {
  flex: 1;
  min-width: 0;
}

b {
  flex: none;
  width: 28px;
  font-weight: 700;
  line-height: 28px;
  color: var(--accent);
  text-align: center;
  background: var(--mint);
  border-radius: 50%;
}

textarea,
.share input {
  display: block;
  width: 100%;
}

.share {
  display: grid;
  margin: 14px 0;
}

.problem,
[role='alert'] {
  padding: 12px;
  font-weight: 700;
  color: var(--ink);
  background: var(--mint);
  border-left: 4px solid var(--accent);
}

[role='alert'] {
  background: var(--wash);
  border-color: var(--gold);
}

ol {
  padding: 0;
  margin: 10px 0;
}

li {
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
}

@media (min-width: 901px) and (min-height: 790px) {
  aside {
    position: sticky;
    top: 14px;
  }
}

@media (max-width: 900px) {
  .designer {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 480px) {
  .fixed label {
    flex-wrap: wrap;
  }

  .groups {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
