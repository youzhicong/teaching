<script setup lang="ts">
import type { Film } from './film';

import { computed, onBeforeUnmount, ref, watch } from 'vue';

import { Icon } from '@iconify/vue';

import { icons } from '../icons';
import { activities } from '../lessons';
import { segmentAt, segmentLength } from './film';

const props = defineProps<{ film: Film; films: Film[] }>();
const video = ref<HTMLVideoElement>();
const active = ref(0);
const step = ref(false);
const halted = ref(false);
const playing = ref(false);
const error = ref(false);
const rate = ref(1);
const notice = ref('');
const speaking = ref(false);
const current = computed(() => props.film.shots[active.value]);
const activity = computed(() => activities[props.film.scene]);
const source = computed(() => '/cinema/' + props.film.scene + '.mp4');
const speechSupported =
  typeof window.speechSynthesis !== 'undefined' &&
  typeof SpeechSynthesisUtterance !== 'undefined';
let speech: SpeechSynthesisUtterance | undefined;
let pending: number | undefined;
let skipped = false;

function silent() {
  if (speech) {
    speech.onend = null;
    speech.onerror = null;
    speech = undefined;
    window.speechSynthesis.cancel();
  }
  speaking.value = false;
}
function read() {
  const was = speaking.value;
  silent();
  if (was || !current.value || !speechSupported) {
    return;
  }
  video.value?.pause();
  notice.value = '';
  const line = new SpeechSynthesisUtterance(
    current.value.line + '。' + current.value.comment,
  );
  line.lang = 'zh-CN';
  line.onend = () => {
    speaking.value = false;
    speech = undefined;
  };
  line.onerror = () => {
    speech = undefined;
    speaking.value = false;
    notice.value = '此设备没有可用的中文朗读，请看字幕。';
  };
  speech = line;
  speaking.value = true;
  window.speechSynthesis.speak(line);
}
function sync() {
  const el = video.value;
  if (!el || el.seeking || halted.value) {
    return;
  }
  const next = segmentAt(el.currentTime);
  if (step.value && playing.value && !skipped && next > active.value) {
    // 保留本段最后几帧，继续时准确进入下一段。
    const boundary = (active.value + 1) * segmentLength;
    halted.value = true;
    el.pause();
    el.currentTime = boundary - 0.12;
    return;
  }
  active.value = next;
}
function onSeek() {
  const el = video.value;
  if (!el) {
    return;
  }
  skipped = true;
  const target = (active.value + 1) * segmentLength - 0.12;
  if (!halted.value || Math.abs(el.currentTime - target) > 0.04) {
    halted.value = false;
    active.value = segmentAt(el.currentTime);
  }
  silent();
}
function onPlay() {
  playing.value = true;
  silent();
  notice.value = '';
  if (halted.value) {
    halted.value = false;
    jump(active.value + 1);
  }
}
function metadata() {
  if (video.value) {
    video.value.playbackRate = rate.value;
    if (pending !== undefined) {
      video.value.currentTime = pending;
      pending = undefined;
    }
  }
}
function jump(index: number) {
  const el = video.value;
  if (!el || !props.film.shots[index]) {
    return;
  }
  silent();
  active.value = index;
  halted.value = false;
  const time = index * segmentLength;
  if (el.readyState < 1) {
    pending = time;
    el.load();
  } else {
    el.currentTime = time;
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
  error.value = false;
  notice.value = '';
  active.value = 0;
  halted.value = false;
  pending = undefined;
  video.value?.load();
}
watch(
  () => props.film.scene,
  () => {
    silent();
    pending = undefined;
    active.value = 0;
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
  silent();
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
        <span>{{ film.author }} · {{ film.stage }}语文</span>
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
            :aria-label="`${film.title}动画短片，含字幕和器乐配乐`"
            :poster="`/cinema/${film.scene}.webp`"
            :src="source"
            @loadedmetadata="metadata"
            @timeupdate="sync"
            @seeking="onSeek"
            @seeked="skipped = false"
            @play="onPlay"
            @pause="playing = false"
            @ended="playing = false"
            @error="
              error = true;
              playing = false;
            "
          ></video>
          <div class="controls">
            <button class="play" @click="play" :disabled="error">
              <Icon :icon="playing ? icons.pause : icons.play" />
              <template v-if="halted">继续下一段</template>
              <template v-else>{{ playing ? '暂停' : '播放' }}</template>
            </button>
            <button class="repeat" @click="jump(active)" :disabled="error">
              <Icon :icon="icons.reset" />回到段首
            </button>
            <label><input type="checkbox" v-model="step" />分段停顿</label>
            <select
              aria-label="播放速度"
              v-model.number="rate"
              @change="metadata"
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
          <p v-else-if="notice" role="status" class="hint">{{ notice }}</p>
        </div>
        <div class="chapters">
          <div class="index-title">
            <h2>分镜导读</h2>
            <span>00:30</span>
          </div>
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
        </div>
      </div>
      <div class="notes" v-if="current">
        <span
          >{{ film.adapted ? '情境转述' : '原文选句' }} ·
          {{ current.name }}</span
        >
        <p>{{ current.comment }}</p>
        <button v-if="speechSupported" :aria-pressed="speaking" @click="read">
          {{ speaking ? '停止朗读' : '朗读本段' }}
        </button>
      </div>
      <div class="index-title library-title">
        <h2>选片 · {{ films.length }} 篇</h2>
        <span>每篇 3 段 · 含字幕</span>
      </div>
      <div class="film-list">
        <a
          v-for="row in films"
          :key="row.scene"
          :href="`#cinema/${row.scene}`"
          :aria-current="film.scene === row.scene ? 'page' : undefined"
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
              >{{ row.stage }} · {{ row.author }}</span
            >
          </div>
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
  --title: STZhongsong, 'Songti SC', SimSun, serif;
  background: var(--mist);
  color: var(--charcoal);
  font-size: 16px;
  line-height: 1.5;
  min-height: 100dvh;
}
.sheet {
  width: min(94%, 1440px);
  margin: auto;
  padding: 0 0 48px;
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
  align-items: center;
  gap: 8px;
}
.cinema a,
.cinema button {
  font: inherit;
  text-decoration: none;
  color: inherit;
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
  font:
    normal 22px KaiTi,
    serif;
  background: var(--seal);
  color: var(--card);
  padding: 3px 6px;
  letter-spacing: 0;
  border-radius: 4px;
}
.heading-row {
  margin: 21px 0 15px;
  gap: 16px;
}
.heading-row span,
.index-title span,
.film-list span {
  color: var(--soft);
  font-size: 14px;
}
h1,
h2 {
  font: 700 24px var(--title);
  margin: 0;
}
h1 {
  font-size: clamp(27px, 2.5vw, 40px);
}
.heading-row a,
.notes button {
  margin-left: auto;
  border: 1px solid var(--line);
  border-radius: var(--small);
  background: var(--card);
  padding: 7px 15px;
  font-size: 15px;
  white-space: nowrap;
}
.screen {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(295px, 27%);
  align-items: start;
  gap: 20px;
}
.projector {
  overflow: hidden;
  border-radius: var(--edge);
  background: var(--charcoal);
  color: var(--card);
}
video {
  display: block;
  width: 100%;
  aspect-ratio: 16/9;
  background: black;
}
.controls {
  padding: 12px 16px;
  gap: 20px;
  flex-wrap: wrap;
  font-variant-numeric: tabular-nums;
}
.controls label {
  margin-left: auto;
  cursor: pointer;
}
.controls input {
  width: 18px;
  height: 18px;
  accent-color: var(--seal);
}
.controls select {
  background: var(--charcoal);
  color: inherit;
  padding: 5px;
  border: 1px solid var(--soft);
  border-radius: 6px;
  font: inherit;
}
.controls button:enabled:hover {
  color: var(--gilt);
}
.controls .play {
  padding: 7px 16px;
  color: var(--charcoal);
  background: var(--gilt);
  border-radius: var(--small);
  font-weight: bold;
}
.controls .play:enabled:hover {
  color: var(--seal);
}
.hint {
  margin: 0 16px 15px;
  color: var(--gilt);
}
.chapters {
  border: 1px solid var(--line);
  background: var(--card);
  padding: 20px;
  border-radius: var(--edge);
  display: grid;
  gap: 10px;
}
.index-title {
  padding-bottom: 7px;
}
.chapter {
  display: grid !important;
  justify-content: stretch;
  text-align: left;
  gap: 5px;
  padding: 13px 14px;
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
  background: var(--jade);
  border-color: var(--jade);
  color: var(--card);
}
.chapter[aria-current] span,
.chapter[aria-current]:enabled:hover {
  color: var(--gilt);
}
.question {
  font-size: 16px;
  margin: 8px 0 0;
  line-height: 1.7;
}
.question b {
  display: block;
  color: var(--seal);
  margin-bottom: 3px;
}
.notes {
  padding: 14px 0 16px;
  margin-top: 10px;
  border-bottom: 1px solid var(--line);
  gap: 16px;
}
.notes span {
  color: var(--seal);
  font-weight: 700;
  white-space: nowrap;
}
.notes p {
  font-size: 18px;
  margin: 0;
}
.library-title {
  margin: 24px 0 10px;
}
.film-list {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 17px;
}
.film-list a {
  display: block;
  background: var(--card);
  border-radius: var(--edge);
  overflow: hidden;
  border: 1px solid var(--line);
}
.film-list a[aria-current] {
  outline: 2px solid var(--jade);
  outline-offset: 2px;
}
.film-list img {
  width: 100%;
  height: auto;
  display: block;
}
.film-list div {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 6px;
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
  .notes p {
    width: 100%;
    font-size: 16px;
    order: 3;
  }
  .chapter {
    padding: 9px;
  }
  h2 {
    font-size: 20px;
  }
}
</style>
