<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { ComponentPublicInstance } from 'vue';

import type { Trial } from './lesson-log';

import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';

import { downloadLesson } from './lesson-log';
import PictureCanvas from './picture-canvas.vue';
import { pictureReport } from './picture-report';
import RecordPictures from './record-pictures.vue';

const props = defineProps<{
  active: number;
  groups: { group: string; slot: number }[];
  images: string[];
  lesson: Lesson;
  trials: Trial[];
}>();
const emit = defineEmits<{ count: [value: number] }>();

const colors = [
  { name: '红笔', value: 'rgb(221 57 45)' },
  { name: '蓝笔', value: 'rgb(24 106 218)' },
  { name: '黄笔', value: 'rgb(255 193 45)' },
] as const;

function blank() {
  return { src: '', group: '', note: '', ready: false, marked: false };
}
const frames = reactive([blank(), blank()]);
const selected = ref(0);
const single = ref(false);
const concealed = ref(false);
const color = ref<string>(colors[0].value);
const remove = ref<number>();
const alert = ref('');
const picker = ref<HTMLInputElement>();
const busy = ref(false);
const sheets = new Map<number, InstanceType<typeof PictureCanvas>>();
const count = computed(() => frames.filter((frame) => frame.src).length);
watch(count, (n) => emit('count', n));
const loaded = computed(
  () =>
    !busy.value &&
    count.value > 0 &&
    frames.every((frame) => !frame.src || frame.ready),
);
const current = computed(() => frames[selected.value]);
const defaultQuestion = ['化学', '物理', '生物'].includes(props.lesson.subject)
  ? '现象有什么不同？哪一步操作能解释这个差异？'
  : '两组的结论有何不同？请在图中圈出支持你判断的证据。';
const question = ref(defaultQuestion);
function bind(i: number, el: ComponentPublicInstance | Element | null) {
  if (el) {
    sheets.set(i, el as InstanceType<typeof PictureCanvas>);
  } else {
    sheets.delete(i);
  }
}
function select(i: number) {
  if (selected.value !== i) {
    remove.value = undefined;
    selected.value = i;
  }
}
function reset(i: number) {
  const frame = frames[i];
  if (!frame) {
    return;
  }
  if (frame.src) {
    URL.revokeObjectURL(frame.src);
  }
  frames[i] = blank();
  const other = 1 - i;
  select(frames[other]?.src ? other : 0);
  remove.value = undefined;
  single.value = false;
  alert.value = '';
}
function ready(i: number, ok: boolean) {
  const frame = frames[i];
  if (ok && frame) {
    frame.ready = true;
    return;
  }
  reset(i);
  alert.value = '无法读取这张图片，请重新截图。';
}
function label(i: number) {
  const active = props.groups.findIndex((g) => g.slot === props.active);
  const names = props.groups.map((g) => g.group.trim());
  const first = names[active];
  const other = frames[1 - i]?.group;
  if (first && first !== other) {
    return first;
  }
  return names.find((n) => n && n !== other) || '第 ' + (i + 1) + ' 组';
}
async function receive(files: File[], names: string[] = []) {
  if (!files.length) {
    return;
  }
  if (busy.value) {
    alert.value = '正在读取上一张图，请稍后再贴。';
    return;
  }
  const open = [selected.value, 1 - selected.value].filter(
    (i) => !frames[i]?.src,
  );
  if (files.length > open.length) {
    alert.value = '最多同时讲评两张图。请先移除旧图，再粘贴新图。';
    return;
  }
  if (
    files.some(
      (f) => !['image/jpeg', 'image/png', 'image/webp'].includes(f.type),
    )
  ) {
    alert.value = '请使用 PNG、JPG 或 WebP 图片。';
    return;
  }
  if (files.some((f) => f.size > 12 * 1024 * 1024)) {
    alert.value = '单张图请控制在 12 MB 以内，可只截图关键区域。';
    return;
  }
  alert.value = '';
  busy.value = true;
  const urls: string[] = [];
  try {
    for (const file of files) {
      const url = URL.createObjectURL(file);
      urls.push(url);
      const image = new Image();
      image.src = url;
      await image.decode();
      if (closed) {
        return;
      }
    }
    urls.forEach((src, index) => {
      const i = open[index];
      if (i === undefined) {
        return;
      }
      frames[i] = { ...blank(), src, group: names[index]?.trim() || label(i) };
      select(i);
    });
    urls.length = 0;
    single.value = false;
    remove.value = undefined;
  } catch {
    alert.value = '无法读取这张图片，请重新截图或选择其他文件。';
  } finally {
    for (const url of urls) {
      URL.revokeObjectURL(url);
    }
    busy.value = false;
  }
}
function choose(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = [...(input.files ?? [])];
  input.value = '';
  void receive(files);
}
function save() {
  if (!loaded.value) {
    return;
  }
  try {
    const notes = frames.flatMap((frame, i) =>
      frame.src
        ? [
            {
              group: frame.group.trim() || '第 ' + (i + 1) + ' 组',
              note: frame.note.trim(),
              image: sheets.get(i)?.exportImage() ?? '',
            },
          ]
        : [],
    );
    if (notes.some((note) => !note.image)) {
      alert.value = '图片尚未就绪，请稍后再导出。';
      return;
    }
    downloadLesson(
      props.lesson.title + '-截图讲评.html',
      pictureReport(props.lesson, question.value.trim(), notes),
      'text/html',
    );
  } catch {
    alert.value = '导出失败，请稍后再试。';
  }
}
let closed = false;
onBeforeUnmount(() => {
  closed = true;
  for (const frame of frames) {
    if (frame.src) {
      URL.revokeObjectURL(frame.src);
    }
  }
});
defineExpose({ receive });
</script>
<template>
  <section class="picture-review" aria-label="截图讲评">
    <header>
      <h2>截图讲评</h2>
      <label
        >课堂提问<input
          v-model="question"
          maxlength="150"
          aria-label="讲评提问"
          :placeholder="defaultQuestion"
      /></label>
      <RecordPictures
        :trials="trials"
        :images="images"
        :remaining="busy ? 0 : 2 - count"
        @add="receive"
      />
      <button :disabled="busy || count >= 2" @click="picker?.click()">
        选图片
      </button>
      <input
        ref="picker"
        type="file"
        hidden
        multiple
        accept="image/png,image/jpeg,image/webp"
        aria-label="选择讲评图片"
        @change="choose"
      />
      <button class="primary" :disabled="!loaded" @click="save">
        导出讲评
      </button>
    </header>
    <div v-if="!count" class="blank">
      <svg viewBox="0 0 360 153" aria-hidden="true">
        <g transform="rotate(-9 141 80)">
          <rect
            x="56"
            y="19"
            width="159"
            height="110"
            rx="10"
            fill="var(--mint)"
            stroke="var(--accent)"
            stroke-width="2"
          />
          <path
            d="M72 102 Q93 48 119 79 T168 57"
            stroke="var(--accent)"
            stroke-width="4"
            fill="none"
          />
          <circle
            cx="119"
            cy="79"
            r="6"
            fill="var(--gold)"
            stroke="var(--accent)"
            stroke-width="2"
          />
        </g>
        <g transform="rotate(6 218 84)">
          <rect
            x="143"
            y="25"
            width="161"
            height="113"
            rx="10"
            fill="var(--ivory)"
            stroke="var(--accent)"
            stroke-width="2.5"
          />
          <path
            d="M162 48 H252 M162 65 H281 M162 82 H229 M162 107 H255"
            stroke="var(--line)"
            stroke-linecap="round"
            stroke-width="6"
          />
          <path
            d="M196 68 Q247 42 257 66 T196 90 Q158 71 223 51"
            stroke="var(--coral)"
            stroke-width="4"
            stroke-linecap="round"
            fill="none"
          />
        </g>
        <path
          d="M305 20 l6 -12 M317 31 l14 -5 M318 43 l12 3"
          stroke="var(--gold)"
          stroke-width="5"
          stroke-linecap="round"
        />
      </svg>
      <h3>把两组的观察放在一起看</h3>
      <p>返回课堂，点「框选截图」，按 <kbd>Enter</kbd> 加入讲评</p>
      <p>
        也可用 <kbd>Win + Shift + S</kbd> 截图，按
        <kbd>Ctrl + V</kbd> 粘贴。第二张会自动并排。
      </p>
      <button class="primary" :disabled="busy" @click="picker?.click()">
        选择本地图片
      </button>
    </div>
    <template v-else>
      <nav aria-label="图片批注">
        <b>画笔</b>
        <button
          v-for="pen in colors"
          :key="pen.name"
          :aria-pressed="color === pen.value"
          :aria-label="pen.name"
          @click="color = pen.value"
        >
          <i :style="{ background: pen.value }"></i>{{ pen.name }}
        </button>
        <button
          :disabled="!current?.marked"
          @click="sheets.get(selected)?.undo()"
        >
          撤销
        </button>
        <button
          :disabled="!current?.marked"
          @click="sheets.get(selected)?.clear()"
        >
          清除笔迹
        </button>
        <span class="spacer"></span>
        <button v-if="count === 2 && single" @click="select(1 - selected)">
          切换图片
        </button>
        <button
          v-if="count === 2"
          :aria-pressed="single"
          @click="single = !single"
        >
          {{ single ? '并排看' : '放大选中图' }}
        </button>
        <button :aria-pressed="concealed" @click="concealed = !concealed">
          {{ concealed ? '揭晓解释' : '隐藏解释' }}
        </button>
      </nav>
      <div class="columns" :class="{ two: count === 2 && !single }">
        <template v-for="(frame, i) in frames" :key="i">
          <article
            v-if="frame.src"
            v-show="!single || selected === i"
            :class="{ active: selected === i }"
            @pointerdown="select(i)"
            @focusin="select(i)"
          >
            <div class="meta">
              <b>{{ i === 0 ? 'A' : 'B' }}</b>
              <input
                v-model="frame.group"
                :aria-label="`图${i + 1}的组名`"
                maxlength="26"
                placeholder="填写组名或实验条件"
              />
              <span v-if="remove !== i" class="spacer">{{
                selected === i ? '当前批注' : '点图批注'
              }}</span>
              <template v-if="remove === i">
                <button @click="remove = undefined">取消</button>
                <button class="danger" @click="reset(i)">确认移除</button>
              </template>
              <button v-else :disabled="busy" @click="remove = i">移除</button>
            </div>
            <div class="sheet">
              <PictureCanvas
                :ref="(el) => bind(i, el)"
                :src="frame.src"
                :color="color"
                :draw="frame.ready"
                @ready="ready(i, $event)"
                @changed="frame.marked = $event"
              />
            </div>
            <label v-if="!concealed">
              学生解释
              <textarea
                v-model="frame.note"
                rows="2"
                maxlength="300"
                :aria-label="`图${i + 1}的学生解释`"
                placeholder="写下观察、判断依据或需要纠正的操作…"
              ></textarea>
            </label>
            <p v-else class="hidden-note">解释已隐藏，请先看图讨论。</p>
          </article>
        </template>
      </div>
    </template>
    <footer role="status">
      <strong v-if="alert">{{ alert }}</strong>
      <span v-else-if="busy">正在读取图片…</span>
      <span v-else-if="count === 1"
        >返回课堂继续实验，框选或粘贴第二张图。</span
      >
      <span v-else-if="count === 2"
        >在图上拖动画线。导出包含两组图片、批注和解释。</span
      >
      <span v-else>支持 PNG、JPG、WebP，单张不超过 12 MB。</span>
      <span>图片仅在本机使用，离开本课前请导出。</span>
    </footer>
  </section>
</template>
<style scoped>
.picture-review {
  --coral: rgb(191 59 31);
  --sheet: rgb(236 242 237);

  display: flex;
  flex-direction: column;
  gap: 0.75em;
  max-width: 2048px;
  height: calc(100% - clamp(66px, 8.2vh, 88px));
  margin: auto;
}

.picture-review :deep(*) {
  box-sizing: border-box;
}

header,
nav,
.meta,
footer,
label,
button {
  display: flex;
  gap: 0.65em;
  align-items: center;
}

header,
nav,
article,
.blank {
  padding: 0.7em 0.95em;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

header,
nav,
footer {
  flex: none;
}

h2,
h3,
p {
  margin: 0;
}

h2 {
  margin-right: 0.45em;
  font:
    700 1.3em STZhongsong,
    SimSun,
    serif;
  color: var(--accent);
}

label,
button {
  font-weight: 600;
  white-space: nowrap;
}

header label,
input:not([type='file']),
textarea,
.spacer {
  flex: 1;
  min-width: 0;
}

button,
input,
textarea {
  padding: 0.48em 0.82em;
  font: inherit;
  color: inherit;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button {
  justify-content: center;
  font-weight: 600;
  cursor: pointer;
}

input,
textarea {
  background: var(--sheet);
}

textarea {
  font-weight: 400;
  line-height: 1.4;
  resize: none;
}

button:hover:enabled,
button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

button.primary {
  color: var(--ivory);
  background: var(--accent);
  border-color: var(--accent);
}

button.primary:hover:enabled {
  color: var(--ivory);
  background: var(--ink);
}

button.danger,
footer strong {
  color: var(--coral);
}

button:disabled {
  cursor: default;
  opacity: 0.48;
}

button i {
  display: block;
  width: 0.92em;
  height: 0.92em;
  border-radius: 50%;
}

.blank {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 1em;
  align-items: center;
  justify-content: center;
  min-height: 0;
  background:
    radial-gradient(circle, var(--line) 1px, transparent 1px) 0 0 / 22px 22px,
    var(--ivory);
}

.blank svg {
  width: min(24em, 45%);
  max-height: 32%;
}

.blank h3 {
  font-size: 1.65em;
}

.blank p {
  font-size: 1.06em;
}

kbd {
  padding: 0.15em 0.55em;
  font: inherit;
  font-weight: 700;
  color: var(--accent);
  background: var(--mint);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.blank button {
  padding: 0.6em 1.5em;
  margin-top: 0.5em;
}

nav {
  padding-block: 0.48em;
}

nav b {
  margin-right: 0.28em;
}

nav button,
.meta button {
  padding: 0.35em 0.65em;
}

.columns {
  display: grid;
  flex: 1;
  grid-template-rows: minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr);
  gap: 0.85em;
  min-height: 0;
}

.columns.two {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

article {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  gap: 0.66em;
  padding: 0.72em;
  border: 2px solid var(--line);
}

article.active {
  border-color: var(--accent);
}

.meta b {
  padding: 0.34em 0.7em;
  color: var(--gold);
  background: var(--ink);
  border-radius: var(--small);
}

.meta input {
  max-width: 20em;
  padding: 0.35em 0.65em;
  font-weight: 600;
}

.meta .spacer {
  color: var(--muted);
  text-align: right;
  white-space: nowrap;
}

.active .spacer {
  font-weight: 600;
  color: var(--accent);
}

.sheet {
  min-height: 0;
  overflow: hidden;
  background: var(--sheet);
  border-radius: var(--small);
}

.hidden-note {
  padding: 0.45em;
  color: var(--muted);
  text-align: center;
}

footer {
  justify-content: space-between;
  padding: 0 0.35em;
  font-size: 0.94em;
  color: var(--muted);
}

@media (max-height: 775px) {
  .picture-review {
    gap: 0.5em;
  }

  header,
  nav,
  article {
    padding: 0.52em 0.74em;
  }

  article {
    gap: 0.45em;
  }
}

@media (max-height: 690px) {
  .picture-review {
    height: calc(100% - 54px);
  }
}

@media (max-width: 1140px) {
  header,
  nav,
  .meta,
  label,
  button {
    gap: 0.38em;
  }

  nav button,
  .meta button {
    padding-inline: 0.49em;
  }

  .meta input {
    max-width: 12em;
  }

  .meta .spacer {
    font-size: 0.9em;
  }
}
</style>
