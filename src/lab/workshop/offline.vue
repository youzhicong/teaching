<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import { computed, ref } from 'vue';

import { useEventListener } from '@vueuse/core';

import { filmFor, playlist } from '../cinema/film';
import FilmPlayer from '../cinema/player.vue';
import { matches, themeOf } from '../course/catalog';
import CourseFilter from '../course/filter.vue';
import { compareLessons, stageOptions } from '../course/order';
import DiyLab from '../guide/lab.vue';
import { plans } from './inquiry';
import Podium from './podium.vue';
import SeniorNotes from './senior-notes.vue';
import SeniorPicks from './senior-picks.vue';
import Workshop from './workshop.vue';

type LocalLesson = Lesson & { preview: string };
const props = defineProps<{ live?: LocalLesson[] }>();
const catalog: LocalLesson[] =
  props.live ??
  JSON.parse(document.querySelector('#lesson-list')?.textContent ?? '[]');
const senior = catalog.length > 0 && catalog.every((l) => l.stage === '高中');
const route = ref(location.hash.slice(1));
const manifest = senior ? catalog : [...catalog].sort(compareLessons);
const films = computed(() => (props.live && senior ? playlist(manifest) : []));
const film = computed(() => filmFor(route.value, films.value));
const recent = ref('');
const explore = ref(senior && location.hash.endsWith('/explore'));
function sceneFromHash() {
  return location.hash.slice(1).split('/')[0];
}
function launch(scene: string, investigate = false) {
  current.value = manifest.find((l) => l.scene === scene);
  if (senior && current.value) {
    explore.value = investigate;
    location.hash = scene + (investigate ? '/explore' : '');
  }
}
const current = ref<LocalLesson | undefined>(
  !senior && manifest.length === 2
    ? manifest.find((row) => row.scene === 'lever')
    : manifest.find((row) => row.scene === sceneFromHash()),
);
if (senior) {
  useEventListener(window, 'hashchange', () => {
    route.value = location.hash.slice(1);
    const scene = sceneFromHash();
    explore.value = location.hash.endsWith('/explore');
    if (current.value?.scene !== scene) {
      recent.value = current.value?.scene ?? recent.value;
      current.value = manifest.find((l) => l.scene === scene);
    }
  });
}
function library() {
  recent.value = current.value?.scene ?? '';
  current.value = undefined;
  if (location.hash) {
    location.hash = '';
  }
}
const subject = ref('全部');
const subjects = [
  '全部',
  '数学',
  '物理',
  '化学',
  '生物',
  '语文',
  '历史',
  '政治',
];
const stage = ref('');
const query = ref('');
const mode = ref('');
const theme = ref('');
const bySubject = computed(() =>
  manifest.filter(
    (row) =>
      (subject.value === '全部' || row.subject === subject.value) &&
      (!stage.value || row.stage === stage.value) &&
      [row.title, row.summary, row.book, themeOf(row.scene), row.subject]
        .join(' ')
        .toLowerCase()
        .includes(query.value.trim().toLowerCase()),
  ),
);
const filtered = computed(() =>
  bySubject.value.filter((row) => matches(row.scene, theme.value, mode.value)),
);
const saved = ref(new Set<string>());
function star(id: string) {
  if (saved.value.has(id)) {
    saved.value.delete(id);
  } else {
    saved.value.add(id);
  }
}
</script>
<template>
  <FilmPlayer v-if="film" :film="film" :films="films" :route="route" />
  <DiyLab
    v-else-if="live && senior && /^diy(?:\/|$)/.test(route)"
    :route="route"
    :lessons="manifest"
  />
  <Podium
    v-else-if="current && plans[current.scene]"
    :key="current.scene + (explore ? '/explore' : '')"
    :start-investigation="explore"
    :lesson="current"
    offline
    @back="library"
  />
  <Workshop
    v-else-if="current"
    :key="current.scene + (explore ? '/explore' : '')"
    :start-investigation="explore"
    :lesson="current"
    :favorite="saved.has(current.scene)"
    @back="library"
    @star="star(current.scene)"
  />
  <main v-else class="library">
    <div class="mast">
      <h1>{{ senior ? '赣学实验室 · 高中' : '赣学实验室' }}</h1>
      <a v-if="live && senior" href="#diy" class="diy-link">DIY 实验室</a>
      <a v-if="films.length" href="#cinema" class="diy-link">语文放映室</a>
      <span
        >{{ live ? '互动课堂' : '离线互动课堂' }} ·
        {{ manifest.length }} 节课</span
      >
      <a v-if="live" href="/">初高中实验大厅</a>
      <a
        v-else-if="senior"
        href="./随堂练习/高中目录.html"
        target="_blank"
        rel="noopener"
        >打印高中学习单</a
      >
    </div>
    <div v-if="senior || manifest.length > 2" class="filters">
      <button
        v-for="name in subjects"
        :key="name"
        :aria-pressed="subject === name"
        @click="subject = name"
      >
        {{ name }}
      </button>
      <input
        v-if="senior"
        class="senior-search"
        v-model="query"
        type="search"
        placeholder="搜索标题、教材或知识点"
        aria-label="搜索实验"
      />
    </div>
    <template v-if="senior || manifest.length > 2">
      <div v-if="!senior" class="filters">
        <button
          v-for="name in stageOptions"
          :key="name"
          :aria-pressed="(stage || '全部学段') === name"
          @click="stage = name === '全部学段' ? '' : name"
        >
          {{ name }}
        </button>
        <input
          v-model="query"
          type="search"
          placeholder="搜索标题、教材或知识点"
          aria-label="搜索实验"
        />
      </div>
      <CourseFilter
        v-model:theme="theme"
        v-model:mode="mode"
        :items="bySubject"
        :count="filtered.length"
      />
      <p v-if="!filtered.length">没有符合条件的课例，请切换学段或清除条件。</p>
      <SeniorPicks
        v-if="senior && !query && !theme && !mode"
        :lessons="filtered"
        @open="launch"
      />
    </template>
    <SeniorNotes v-if="senior" :lessons="manifest" :recent="recent" />
    <div class="lessons">
      <button
        class="lesson"
        v-for="row in filtered"
        :key="row.scene"
        @click="launch(row.scene)"
      >
        <img loading="lazy" :src="row.preview" alt="" />
        <span>
          <small
            >{{ row.subject }} · {{ row.stage }}
            {{ saved.has(row.scene) ? '♥ 已收藏' : '' }}</small
          >
          <strong>{{ row.title }}</strong>
          <i>{{ row.book }}</i>
        </span>
      </button>
    </div>
  </main>
</template>
<style>
* {
  box-sizing: border-box;
}

body,
h1,
h2,
p {
  margin: 0;
}

body {
  font-family: 'Microsoft YaHei', 'PingFang SC', system-ui, sans-serif;
  background: rgb(246 244 234);
}

button {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: center;
  padding: 0;
  font: inherit;
  color: inherit;
  cursor: pointer;
  background: none;
  border: none;
}

.library {
  --ink: rgb(18 51 49);
  --green: rgb(5 107 96);
  --paper: rgb(255 254 249);
  --edge: rgb(33 79 68 / 14%);
  --faint: rgb(221 239 229);
  --small: 12px;

  width: min(94%, 1690px);
  padding: clamp(20px, 3.4vh, 46px) 0;
  margin: auto;
  color: var(--ink);
}

.mast,
.filters,
.lesson {
  display: flex;
  gap: 16px;
  align-items: center;
}

.mast h1 {
  font:
    700 clamp(28px, 2.2vw, 42px) STZhongsong,
    serif;
}

.mast {
  flex-wrap: wrap;
}

.mast a {
  margin-left: auto;
  font-weight: 700;
  color: var(--green);
}

.mast a.diy-link {
  padding: 9px 17px;
  margin-left: 0;
  color: var(--paper);
  text-decoration: none;
  background: var(--green);
  border-radius: var(--small);
}

.mast span {
  padding: 6px 12px;
  font-weight: 600;
  color: var(--green);
  background: var(--faint);
  border-radius: var(--small);
}

.filters {
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 20px;
}

.filters input {
  padding: 10px 16px;
  font: inherit;
  background: var(--paper);
  border: 1px solid var(--edge);
  border-radius: var(--small);
}

.filters .senior-search {
  flex: 1;
  min-width: 185px;
  max-width: 430px;
  margin-left: auto;
}

.filters button {
  padding: 8px 1.3em;
  font-size: clamp(16px, 1.16vw, 22px);
  border-radius: var(--small);
}

.filters button[aria-pressed='true'] {
  color: white;
  background: var(--green);
}

.lessons {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(10px, 1.1vw, 21px);
  margin-top: 22px;
}

.library .lesson {
  position: relative;
  gap: 12px;
  justify-content: start;
  padding: clamp(10px, 1vw, 18px);
  text-align: left;
  background: var(--paper);
  border: 1px solid var(--edge);
  border-radius: 16px;
  box-shadow: 0 4px 10px rgb(31 57 47 / 4%);
}

.library .lesson:hover {
  border-color: var(--green);
  box-shadow: 0 5px 22px rgb(31 57 47 / 12%);
}

.library .lesson img {
  width: 27%;
  height: clamp(82px, 6.5vw, 112px);
  object-fit: contain;
}

.library .lesson span {
  display: grid;
  gap: 0.35em;
}

.library .lesson strong {
  font-size: clamp(16px, 1.2vw, 22px);
}

.library small {
  font-weight: 600;
  color: var(--green);
}

.library i {
  font-size: clamp(12px, 0.92vw, 16px);
  font-style: normal;
  color: rgb(85 103 98);
}

@media (max-width: 1120px) {
  .library .lesson img {
    width: 21%;
  }

  .library .lesson {
    gap: 7px;
  }
}

@media (max-width: 820px) {
  .lessons {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .mast,
  .filters {
    gap: 8px;
  }

  .mast h1 {
    flex-basis: 100%;
  }

  .filters button {
    padding: 8px 12px;
  }
}

@media (max-width: 560px) {
  .lessons {
    grid-template-columns: minmax(0, 1fr);
  }

  .mast a.diy-link {
    flex: 1;
    padding: 9px 6px;
    text-align: center;
  }

  .mast span {
    flex-basis: 100%;
  }

  .filters .senior-search {
    flex-basis: 100%;
    max-width: none;
  }
}
</style>
