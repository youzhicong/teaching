<script setup lang="ts">
import type { Film } from './film';

import { computed, onBeforeUnmount, ref, watch } from 'vue';

import { Icon } from '@iconify/vue';

import { icons } from '../icons';
import { activities } from '../lessons';
import { segmentAt, segmentLength } from './film';
import { practiceIndex, practiceLink, useFilmProgress } from './progress';
import Quiz from './quiz.vue';

const props = defineProps<{ film: Film; films: Film[]; route?: string }>();
const video = ref<HTMLVideoElement>();
const active = ref(0);
const step = ref(false);
const practising = ref(false);
const reviewKey = ref(0);
const { clear, save, summary, temporary } = useFilmProgress(props.films);
const progress = computed(() => summary(props.film));
const search = ref('');
const category = ref('全部');
const filters = computed(() => {
  const stages = [...new Set(props.films.map((row) => row.stage))];
  return ['全部', ...(stages.length > 1 ? stages : []), '待订正'];
});
const catalog = computed(() =>
  props.films.map((film) => ({ ...film, progress: summary(film) })),
);
const missedCount = computed(() =>
  catalog.value.reduce((sum, row) => sum + row.progress.missed.length, 0),
);
const visible = computed(() => {
  const key = search.value.trim();
  return catalog.value.filter((row) => {
    if (category.value === '待订正' && !row.progress.missed.length) {
      return false;
    }
    return (
      [row.stage, '全部', '待订正'].includes(category.value) &&
      [row.title, row.author, ...row.shots.map((shot) => shot.line)].some(
        (text) => text.includes(key),
      )
    );
  });
});
function filmLink(row: (typeof catalog.value)[number]) {
  const first = row.progress.missed[0];
  if (category.value === '待订正' && first !== undefined) {
    return practiceLink(row.scene, first);
  }
  return '#cinema/' + row.scene;
}
const halted = ref(false);
const playing = ref(false);
const error = ref(false);
const rate = ref(1);
const notice = ref('');
const muted = ref(false);
const volume = ref<number>();
const quiet = computed(() => muted.value || volume.value === 0);
let lastVolume = 1;
const current = computed(() => props.film.shots[active.value]);
const soundLabel = computed(() =>
  props.film.narration ? '普通话旁白 · 选段导读' : '配乐版 · 暂无旁白',
);
const activity = computed(() => activities[props.film.scene]);
const source = computed(() => `/cinema/${props.film.scene}.mp4?v=voice1`);
const bufferedSource = ref('');
const preparing = ref(false);
let pending: number | undefined;
let skipped = false;
let request: AbortController | undefined;
let resume = false;

function releaseClip() {
  request?.abort();
  request = undefined;
  if (bufferedSource.value) {
    URL.revokeObjectURL(bufferedSource.value);
    bufferedSource.value = '';
  }
  preparing.value = false;
  resume = false;
}

// 部分网络未提供字节范围，浏览器会把非零跳转静默改回第 0 秒。
// 只在用户需要跳转时读取当前短片，等本地视频就绪后再定位。
async function bufferClip(el: HTMLVideoElement) {
  const task = new AbortController();
  request = task;
  preparing.value = true;
  resume = !el.paused && !halted.value;
  el.pause();
  try {
    const response = await fetch(source.value, { signal: task.signal });
    if (!response.ok) {
      throw new Error('无法读取短片');
    }
    const clip = await response.blob();
    if (!task.signal.aborted) {
      bufferedSource.value = URL.createObjectURL(clip);
    }
  } catch {
    if (!task.signal.aborted) {
      preparing.value = false;
      resume = false;
      error.value = true;
    }
  } finally {
    if (request === task) {
      request = undefined;
    }
  }
}

function seek(el: HTMLVideoElement, time: number) {
  pending = time;
  if (error.value || preparing.value) {
    return;
  }
  if (el.readyState < 1) {
    el.load();
    return;
  }
  const ranges = el.seekable;
  if (!bufferedSource.value && ranges && Number.isFinite(el.duration)) {
    const end = ranges.length ? ranges.end(ranges.length - 1) : 0;
    if (time > end || (end === 0 && el.currentTime > 0)) {
      void bufferClip(el);
      return;
    }
  }
  el.currentTime = time;
  pending = undefined;
}

function syncSound() {
  const el = video.value;
  if (!el) {
    return;
  }
  muted.value = el.muted;
  volume.value = el.volume;
  if (el.volume > 0) {
    lastVolume = el.volume;
  }
}
function setMuted(value: boolean) {
  const el = video.value;
  if (!el) {
    return;
  }
  // 原生控件可以只把音量拖到零，不改变 muted。
  if (!value && el.volume === 0) {
    el.volume = lastVolume;
  }
  el.muted = value;
  syncSound();
}
function listenAgain() {
  setMuted(false);
  replay();
}
function sync() {
  const el = video.value;
  if (!el || el.seeking || halted.value || pending !== undefined) {
    return;
  }
  const next = segmentAt(el.currentTime);
  if (
    (step.value || practising.value) &&
    playing.value &&
    !skipped &&
    next > active.value
  ) {
    // 保留本段最后几帧，继续时准确进入下一段。
    const boundary = (active.value + 1) * segmentLength;
    halted.value = true;
    el.pause();
    seek(el, boundary - 0.12);
    return;
  }
  active.value = next;
}
function onSeek() {
  const el = video.value;
  if (!el || pending !== undefined) {
    return;
  }
  skipped = true;
  const target = (active.value + 1) * segmentLength - 0.12;
  if (!halted.value || Math.abs(el.currentTime - target) > 0.04) {
    halted.value = false;
    active.value = segmentAt(el.currentTime);
  }
}
function onPlay() {
  if (preparing.value) {
    video.value?.pause();
    resume = true;
    return;
  }
  playing.value = true;
  notice.value = '';
  if (halted.value) {
    halted.value = false;
    jump(active.value + 1);
  }
}
function updateRate() {
  if (video.value) {
    video.value.playbackRate = rate.value;
  }
}
function metadata() {
  const el = video.value;
  if (!el || request) {
    return;
  }
  preparing.value = false;
  updateRate();
  if (volume.value !== undefined && el.volume !== volume.value) {
    el.volume = volume.value;
  }
  syncSound();
  if (pending !== undefined) {
    seek(el, pending);
  }
  if (resume && !preparing.value) {
    resume = false;
    if (el.paused) {
      void play();
    }
  }
}
function jump(index: number) {
  const el = video.value;
  if (!el || !props.film.shots[index]) {
    return;
  }
  active.value = index;
  halted.value = false;
  seek(el, index * segmentLength);
}
function focusQuestion(index: number) {
  resume = false;
  video.value?.pause();
  jump(index);
}
function submit(choice: number) {
  resume = false;
  video.value?.pause();
  save(props.film, active.value, choice);
}
function replay() {
  jump(active.value);
  if (preparing.value) {
    resume = true;
  } else if (video.value?.paused && !error.value) {
    void play();
  }
}
async function play() {
  const el = video.value;
  if (!el) {
    return;
  }
  if (!el.paused) {
    el.pause();
    return;
  }
  try {
    await el.play();
  } catch {
    notice.value = '请使用画面上的播放键，或下载视频观看。';
  }
}
function retry() {
  releaseClip();
  error.value = false;
  notice.value = '';
  halted.value = false;
  pending = active.value * segmentLength;
  video.value?.load();
}
function revisit(route: string) {
  const index = practiceIndex(route, props.film);
  if (index >= 0) {
    practising.value = true;
    reviewKey.value++;
    focusQuestion(index);
  }
  window.scrollTo(0, 0);
}
watch(
  [() => props.film.scene, () => props.route],
  ([scene, route], [previous]) => {
    if (previous === scene) {
      revisit(route ?? '');
      return;
    }
    releaseClip();
    const index = practiceIndex(route ?? '', props.film);
    if (index >= 0) {
      practising.value = true;
    }
    active.value = Math.max(0, index);
    pending = index > 0 ? index * segmentLength : undefined;
    playing.value = false;
    halted.value = false;
    skipped = false;
    error.value = false;
    notice.value = '';
    document.title = props.film.title + ' · 语文放映室';
    window.scrollTo(0, 0);
  },
  { immediate: true },
);
onBeforeUnmount(() => {
  releaseClip();
  video.value?.pause();
});
</script>
<template>
  <div class="cinema">
    <div class="sheet">
      <div class="masthead">
        <a href="#" class="home"><Icon :icon="icons.left" />实验大厅</a>
        <div class="identity"><i>赣</i>语文放映室</div>
        <a :href="`#${film.scene}`" class="return"
          >进入互动课堂 <Icon :icon="icons.right"
        /></a>
      </div>
      <div class="heading-row">
        <h1>{{ film.title }}</h1>
        <span aria-live="polite">
          {{ film.author }} · {{ film.stage }}语文 · {{ soundLabel
          }}{{ quiet ? '（已静音）' : '' }}
        </span>
        <a :href="source" :download="`${film.title}.mp4`" class="download"
          >下载 MP4</a
        >
      </div>
      <div class="screen">
        <div class="projector">
          <video
            ref="video"
            :key="film.scene"
            controls
            playsinline
            preload="metadata"
            :aria-label="`${film.title}动画短片，${soundLabel}，含字幕`"
            :poster="`/cinema/${film.scene}.webp`"
            :muted="muted"
            :src="bufferedSource || source"
            @loadedmetadata="metadata"
            @volumechange="syncSound"
            @timeupdate="sync"
            @seeking="onSeek"
            @seeked="skipped = false"
            @play="onPlay"
            @pause="playing = false"
            @ended="playing = false"
            @error="
              error = true;
              playing = false;
              preparing = false;
            "
          ></video>
          <div class="controls">
            <button class="play" @click="play" :disabled="error || preparing">
              <Icon :icon="playing ? icons.pause : icons.play" />
              <template v-if="halted">继续下一段</template>
              <template v-else>{{ playing ? '暂停' : '播放' }}</template>
            </button>
            <button class="sound" @click="setMuted(!quiet)" :disabled="error">
              {{ quiet ? '恢复声音' : '静音' }}
            </button>
            <button class="repeat" @click="jump(active)" :disabled="error">
              <Icon :icon="icons.reset" />回到段首
            </button>
            <span v-if="practising" class="auto-stop">每段自动暂停</span>
            <label v-else
              ><input type="checkbox" v-model="step" />分段停顿</label
            >
            <select
              aria-label="播放速度"
              v-model.number="rate"
              @change="updateRate"
            >
              <option v-for="n in [0.75, 1, 1.25, 1.5]" :key="n" :value="n">
                {{ n }}×
              </option>
            </select>
          </div>
          <p v-if="error" role="alert" class="hint">
            视频暂时无法加载，可以先看右侧分镜和下方讲解。<button
              @click="retry"
            >
              重新加载
            </button>
          </p>
          <p v-else-if="preparing" role="status" class="hint">
            正在载入本篇短片，稍后自动定位到所选分镜…
          </p>
          <p v-else-if="notice" role="status" class="hint">{{ notice }}</p>
        </div>
        <div class="chapters">
          <div class="modes">
            <button :aria-pressed="!practising" @click="practising = false">
              分镜导读
            </button>
            <button
              class="practice-mode"
              :aria-pressed="practising"
              @click="practising = true"
            >
              边看边练 · {{ progress.correct }}/{{ film.shots.length }}
            </button>
          </div>
          <Quiz
            v-if="practising"
            :key="reviewKey"
            :film="film"
            :index="active"
            :progress="progress"
            :temporary="temporary"
            @answer="submit"
            @clear="clear(film)"
            @jump="focusQuestion"
            @replay="replay"
          />
          <template v-else>
            <button
              v-for="(shot, i) in film.shots"
              :key="shot.name"
              class="chapter"
              :aria-current="active === i ? 'step' : undefined"
              @click="jump(i)"
            >
              <span
                ><b>{{ shot.name }}</b
                >00:{{ i }}0</span
              >
              <strong>{{ shot.line }}</strong>
            </button>
            <p v-if="activity" class="question">
              <b>想一想</b>{{ activity.question }}
            </p>
          </template>
        </div>
      </div>
      <div class="notes" v-if="current">
        <span
          >{{ film.adapted ? '情境转述' : '原文选句' }} ·
          {{ current.name }}</span
        >
        <div class="guide">
          <p>{{ current.comment }}</p>
          <p v-if="film.narration" class="transcript">
            <b>本段旁白</b>{{ film.narration[active] }}
          </p>
        </div>
        <button v-if="film.narration" :disabled="error" @click="listenAgain">
          重听本段
        </button>
      </div>
      <div class="index-title library-title">
        <h2>选片 · {{ visible.length }} 篇</h2>
        <div class="filters">
          <button
            v-for="item in filters"
            :key="item"
            :aria-pressed="category === item"
            @click="category = item"
          >
            {{ item
            }}<template v-if="item === '待订正'">
              · {{ missedCount }} 题</template
            >
          </button>
        </div>
        <input
          type="search"
          aria-label="搜索篇名、作者或原句"
          placeholder="搜索篇名、作者或原句"
          v-model="search"
        />
      </div>
      <p v-if="!visible.length" role="status" class="no-films">
        {{
          category === '待订正' && !missedCount
            ? '目前没有待订正的题。'
            : '没有匹配的短片。'
        }}
        <button
          @click="
            category = '全部';
            search = '';
          "
        >
          查看全部
        </button>
      </p>
      <div class="film-list">
        <a
          v-for="row in visible"
          :key="row.scene"
          :href="filmLink(row)"
          :aria-current="film.scene === row.scene ? 'page' : undefined"
          @click="filmLink(row).slice(1) === route && revisit(route)"
        >
          <img
            :src="`/cinema/${row.scene}.webp`"
            loading="lazy"
            alt=""
            width="720"
            height="405"
          />
          <div>
            <b>{{ row.title }}</b><span
              >{{ row.stage }} · {{ row.author }} ·
              {{ row.narration ? '有旁白' : '配乐版' }}</span
            >
          </div>
          <p v-if="row.progress.attempted" class="score">
            答对 {{ row.progress.correct }}/{{ row.shots.length }}
            <b v-if="row.progress.missed.length"
              >待订正 {{ row.progress.missed.length }} 题</b
            >
          </p>
        </a>
      </div>
    </div>
  </div>
</template>
<style scoped>
.cinema {
  --charcoal: rgb(23 44 46);
  --soft: rgb(84 102 99);
  --gilt: rgb(230 191 127);
  --mist: rgb(245 244 237);
  --card: rgb(255 254 249);
  --line: rgb(214 218 207);
  --seal: rgb(159 60 41);
  --jade: rgb(27 91 82);
  --edge: 16px;
  --small: 9px;
  --title: stzhongsong, 'Songti SC', simsun, serif;

  min-height: 100dvh;
  font-size: 16px;
  line-height: 1.5;
  color: var(--charcoal);
  background: var(--mist);
}

.sheet {
  width: min(94%, 1440px);
  padding: 0 0 48px;
  margin: auto;
}

.cinema a,
.cinema button,
.cinema label,
.identity,
.index-title,
.masthead,
.heading-row,
.controls,
.notes {
  display: flex;
  gap: 8px;
  align-items: center;
}

.cinema a,
.cinema button {
  font: inherit;
  color: inherit;
  text-decoration: none;
}

.cinema button:enabled:hover,
.cinema a:hover {
  color: var(--seal);
}

.masthead,
.index-title {
  justify-content: space-between;
}

.masthead {
  padding: 17px 0;
  border-bottom: 1px solid var(--line);
}

.identity {
  font: 700 21px var(--title);
  letter-spacing: 0.14em;
}

.identity i {
  padding: 3px 6px;
  font:
    normal 22px KaiTi,
    serif;
  color: var(--card);
  letter-spacing: 0;
  background: var(--seal);
  border-radius: 4px;
}

.heading-row {
  gap: 16px;
  margin: 21px 0 15px;
}

.heading-row span,
.index-title span,
.film-list span {
  font-size: 14px;
  color: var(--soft);
}

h1,
h2 {
  margin: 0;
  font: 700 24px var(--title);
}

h1 {
  font-size: clamp(27px, 2.5vw, 40px);
}

.heading-row a,
.notes button {
  padding: 7px 15px;
  margin-left: auto;
  font-size: 15px;
  white-space: nowrap;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.screen {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(295px, 27%);
  gap: 20px;
  align-items: start;
}

.projector {
  overflow: hidden;
  color: var(--card);
  background: var(--charcoal);
  border-radius: var(--edge);
}

video {
  display: block;
  width: 100%;
  aspect-ratio: 16/9;
  background: black;
}

.controls {
  flex-wrap: wrap;
  gap: 20px;
  padding: 12px 16px;
  font-variant-numeric: tabular-nums;
}

.auto-stop {
  font-size: 14px;
  color: var(--gilt);
}

.controls label,
.auto-stop {
  margin-left: auto;
  cursor: pointer;
}

.controls input {
  width: 18px;
  height: 18px;
  accent-color: var(--seal);
}

.controls select {
  padding: 5px;
  font: inherit;
  color: inherit;
  background: var(--charcoal);
  border: 1px solid var(--soft);
  border-radius: 6px;
}

.controls button:enabled:hover {
  color: var(--gilt);
}

.controls .sound {
  min-height: 36px;
  padding: 4px 8px;
  border: 1px solid var(--soft);
  border-radius: var(--small);
}

.controls .play {
  padding: 7px 16px;
  font-weight: bold;
  color: var(--charcoal);
  background: var(--gilt);
  border-radius: var(--small);
}

.controls .play:enabled:hover {
  color: var(--seal);
}

.hint {
  margin: 0 16px 15px;
  color: var(--gilt);
}

.chapters {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  min-width: 0;
  padding: 20px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--edge);
}

.modes,
.filters,
.no-films {
  display: flex;
  gap: 6px;
  align-items: center;
}

.modes {
  padding: 4px;
  background: var(--mist);
  border-radius: var(--small);
}

.modes button {
  flex: 1;
  padding: 8px 0;
  font-size: 15px;
  border-radius: var(--small);
}

.modes button[aria-pressed='true'] {
  font-weight: 700;
  color: var(--jade);
  background: var(--card);
  box-shadow: 0 1px 4px var(--line);
}

.index-title {
  padding-bottom: 7px;
}

.chapter {
  display: grid !important;
  gap: 5px;
  justify-content: stretch;
  padding: 13px 14px;
  text-align: left;
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.chapter span {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  color: var(--soft);
}

.chapter strong {
  font: 600 clamp(16px, 1.27vw, 21px)/1.52 var(--title);
}

.chapter[aria-current] {
  color: var(--card);
  background: var(--jade);
  border-color: var(--jade);
}

.chapter[aria-current] span,
.chapter[aria-current]:enabled:hover {
  color: var(--gilt);
}

.question {
  margin: 8px 0 0;
  font-size: 16px;
  line-height: 1.7;
}

.question b {
  display: block;
  margin-bottom: 3px;
  color: var(--seal);
}

.notes {
  gap: 16px;
  padding: 14px 0 16px;
  margin-top: 10px;
  border-bottom: 1px solid var(--line);
}

.notes span {
  font-weight: 700;
  color: var(--seal);
  white-space: nowrap;
}

.notes p {
  margin: 0;
  font-size: 18px;
}

.notes .transcript {
  margin-top: 6px;
  font-size: 16px;
  color: var(--soft);
}

.transcript b {
  margin-right: 8px;
  color: var(--jade);
}

.library-title {
  flex-wrap: wrap;
  gap: 12px;
  margin: 24px 0 10px;
}

.filters {
  flex-wrap: wrap;
  margin-right: auto;
}

.filters button,
.no-films button,
.library-title input {
  padding: 7px 12px;
  font-size: 15px;
  color: var(--jade);
  border-radius: var(--small);
}

.filters button[aria-pressed='true'] {
  color: var(--card);
  background: var(--jade);
}

.filters button[aria-pressed='true']:enabled:hover {
  color: var(--gilt);
}

.library-title input {
  max-width: 100%;
  font-family: inherit;
  background: var(--card);
  border: 1px solid var(--line);
}

.no-films {
  justify-content: center;
  padding-block: 24px;
}

.score {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: space-between;
  padding: 0 12px 12px;
  margin: 0;
  font-size: 14px;
  color: var(--jade);
}

.score b {
  color: var(--seal);
}

.film-list {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 17px;
}

.film-list a {
  display: block;
  overflow: hidden;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--edge);
}

.film-list a[aria-current] {
  outline: 2px solid var(--jade);
  outline-offset: 2px;
}

.film-list img {
  display: block;
  width: 100%;
  height: auto;
}

.film-list div {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: baseline;
  justify-content: space-between;
  padding: 12px;
}

@media (max-width: 980px) {
  .screen {
    grid-template-columns: 1fr;
    gap: 14px;
  }

  .chapters {
    grid-template-columns: repeat(3, 1fr);
    padding: 14px;
  }

  .chapters .index-title,
  .chapters .modes,
  .chapters :deep(.quiz),
  .question {
    grid-column: 1/-1;
  }

  .film-list {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 680px) {
  .chapters {
    grid-template-columns: 1fr;
    gap: 7px;
    padding: 10px;
  }

  .controls {
    gap: 10px;
    padding: 10px;
    font-size: 14px;
  }

  .controls .play {
    padding: 6px 9px;
  }

  .controls .repeat {
    display: none;
  }

  .library-title input {
    width: 100%;
  }

  .masthead,
  .heading-row,
  .index-title,
  .notes {
    flex-wrap: wrap;
    gap: 6px;
  }

  .identity {
    font-size: 16px;
    letter-spacing: 0;
  }

  .identity i {
    display: none;
  }

  .masthead {
    font-size: 14px;
  }

  .masthead a {
    gap: 0;
  }

  .heading-row {
    margin: 14px 0;
  }

  .heading-row span {
    order: 3;
    width: 100%;
  }

  .film-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .film-list span {
    font-size: 12px;
  }

  .film-list div {
    display: grid;
  }

  .guide {
    order: 3;
    width: 100%;
  }

  .notes p {
    font-size: 16px;
  }

  .chapter {
    padding: 9px;
  }

  h2 {
    font-size: 20px;
  }
}
</style>
