<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import { computed, onMounted, ref, watch } from 'vue';

import { publishedLessons } from '@/api/teaching/public';
import { Icon } from '@iconify/vue';
import { useEventListener, useStorage } from '@vueuse/core';

import { filmFor, hasFilm, playlist } from './cinema/film';
import FilmPlayer from './cinema/player.vue';
import Classroom from './classroom.vue';
import { matches, themeOf } from './course/catalog';
import CourseFilter from './course/filter.vue';
import { compareLessons, stageOptions } from './course/order';
import DiyLab from './guide/lab.vue';
import { icons, subjects } from './icons';
import { activities } from './lessons';
import Viewer from './viewer.vue';
import Podium from './workshop/podium.vue';
import Workshop from './workshop/workshop.vue';

const formulas: Record<string, string> = {
  water: 'H₂O',
  pendulum: 'T',
  dna: 'DNA',
};
const lessons = ref<Lesson[]>([]);
const portal =
  import.meta.env.MODE === 'classroom'
    ? { href: '/high-school.html', icon: icons.apps, label: '高中课堂' }
    : { href: '/teaching/lesson', icon: icons.admin, label: '管理后台' };
const loading = ref(true);
const failed = ref(false);
const query = ref('');
const theme = ref('');
const mode = ref('');
const stage = ref('全部学段');
const subject = ref('全部');
const nav = ref('实验大厅');
const pages = ['实验大厅', '我的收藏', '浏览记录'];
const favorites = useStorage<string[]>('ganxue-stars', []);
const historyList = useStorage<string[]>('ganxue-visited', []);
const selected = ref(location.hash.slice(1));
const films = computed(() => playlist(lessons.value));
const film = computed(() => filmFor(selected.value, films.value));
const diy = computed(
  () => /^diy(?:\/|$)/.test(selected.value) && !loading.value && !failed.value,
);
const current = computed(() =>
  lessons.value.find((row) => row.scene === selected.value),
);
const slide = ref(0);
const exploring = ref(false);
const inWorkshop = computed(() => Boolean(current.value && !exploring.value));
const special = computed(() =>
  ['lever', 'slice'].includes(current.value?.scene ?? ''),
);
const featured = computed(() => lessons.value.slice(0, 3));
const hero = computed(() => featured.value[slide.value]);
const sourceList = computed(() => {
  let source = lessons.value;
  if (nav.value === '我的收藏') {
    source = source.filter((item) => favorites.value.includes(item.scene));
  }
  if (nav.value === '浏览记录') {
    source = historyList.value.flatMap((id) =>
      source.filter((item) => item.scene === id),
    );
  }
  return source.filter(
    (item) =>
      (stage.value === '全部学段' || stage.value === item.stage) &&
      [item.subject, item.book, item.title, item.summary, themeOf(item.scene)]
        .join(' ')
        .toLowerCase()
        .includes(query.value.trim().toLowerCase()),
  );
});
const bySubject = computed(() =>
  sourceList.value.filter(
    (item) => subject.value === '全部' || item.subject === subject.value,
  ),
);
const filtered = computed(() =>
  bySubject.value.filter((item) =>
    matches(item.scene, theme.value, mode.value),
  ),
);
async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const list = await publishedLessons();
    lessons.value = [...list].sort(compareLessons);
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}
function star(id: string) {
  favorites.value = favorites.value.includes(id)
    ? favorites.value.filter((k) => k !== id)
    : [id, ...favorites.value];
}
function go(page: string) {
  nav.value = page;
  subject.value = '全部';
  stage.value = '全部学段';
  query.value = '';
  theme.value = '';
  mode.value = '';
  if (location.hash) {
    history.pushState(null, '', location.pathname);
    selected.value = '';
  }
  window.scrollTo(0, 0);
}
function backToList() {
  history.pushState(null, '', location.pathname);
  selected.value = '';
}
function change(n: number) {
  slide.value =
    (slide.value + n + featured.value.length) % featured.value.length;
}
watch([current, film], ([lesson, movie]) => {
  exploring.value = false;
  const scene = lesson?.scene ?? movie?.scene;
  if (scene) {
    historyList.value = [
      scene,
      ...historyList.value.filter((k) => k !== scene),
    ].slice(0, lessons.value.length);
  }
  if (movie) {
    return;
  }
  document.title = lesson
    ? lesson.title + ' · 赣学实验室'
    : '赣学实验室 · 江西初高中 3D 教学';
  window.scrollTo(0, 0);
});
useEventListener(window, 'hashchange', () => {
  selected.value = location.hash.slice(1);
});
onMounted(load);
</script>
<template>
  <FilmPlayer v-if="film" :film="film" :films="films" :route="selected" />
  <DiyLab v-else-if="diy" :lessons="lessons" :route="selected" />
  <Workshop
    v-else-if="special && current"
    :key="current.scene"
    :lesson="current"
    :favorite="favorites.includes(current.scene)"
    @back="backToList"
    @star="star(current.scene)"
  />
  <KeepAlive v-else-if="current" :max="1">
    <Podium
      v-if="!exploring"
      :key="current.scene"
      :lesson="current"
      @back="backToList"
      @practice="exploring = true"
    />
  </KeepAlive>
  <header v-if="!inWorkshop && !diy && !film">
    <div class="wrap bar">
      <button class="brand" @click="go('实验大厅')">
        <img src="/lab.svg" alt="" />赣学实验室
      </button>
      <nav>
        <a href="#diy" class="diy-link">DIY 实验室</a>
        <a v-if="films.length" href="#cinema" class="diy-link">语文放映室</a>
        <button
          v-for="page in pages"
          :key="page"
          :class="{ active: nav === page }"
          @click="go(page)"
        >
          {{ page }}
        </button>
      </nav>
      <div v-if="!current" class="search">
        <Icon :icon="icons.search" /><input
          v-model="query"
          type="search"
          aria-label="搜索实验"
          placeholder="搜索实验、学科或知识点"
        />
      </div>
      <a class="admin" :href="portal.href" target="_blank" rel="noopener">
        <Icon :icon="portal.icon" />{{ portal.label }}
      </a>
    </div>
  </header>
  <main v-if="!inWorkshop && !diy && !film" class="wrap">
    <div v-if="loading" class="empty">正在加载实验…</div>
    <div v-else-if="failed" class="empty">
      暂时无法连接课例库 <button @click="load">重新加载</button>
    </div>
    <template v-else-if="current">
      <section class="back">
        <button @click="backToList()">
          <Icon :icon="icons.left" />返回{{ nav }}
        </button>
        <button @click="exploring = false">回到讲台</button>
        <a v-if="hasFilm(current.scene)" :href="`#cinema/${current.scene}`"
          >看语文短片</a
        >
        <button @click="star(current.scene)">
          <Icon
            :icon="
              favorites.includes(current.scene) ? icons.saved : icons.heart
            "
          />{{ favorites.includes(current.scene) ? '已收藏' : '收藏实验' }}
        </button>
      </section>
      <Classroom :key="current.scene" :lesson="current" />
    </template>
    <template v-else>
      <section
        v-if="
          hero &&
          nav === '实验大厅' &&
          !query &&
          subject === '全部' &&
          stage === '全部学段' &&
          !theme &&
          !mode
        "
        class="hero"
      >
        <div class="orbits" aria-hidden="true">
          <div class="orbit one"></div>
          <div class="orbit two"></div>
          <div class="orbit three"></div>
          <em>{{ formulas[hero.scene] }}</em>
          <img
            v-if="hero.scene === 'pendulum'"
            class="rig"
            src="/models/pendulum.webp"
            alt=""
          />
          <Viewer
            v-else
            :scene="hero.scene"
            :value="activities[hero.scene]?.initial ?? 0"
            hero
          />
        </div>
        <div class="copy">
          <div class="eyebrow">
            <span><Icon :icon="icons.sparkle" />精选实验</span
            >{{ hero.stage }} · {{ hero.subject }}
          </div>
          <h1>{{ hero.title }}</h1>
          <p>{{ hero.summary }}</p>
          <a :href="`#${hero.scene}`" class="primary"
            ><Icon :icon="icons.play" />进入实验</a
          >
        </div>
        <div class="dots">
          <button
            v-for="(h, i) in featured"
            :key="h.scene"
            :aria-label="h.title"
            :class="{ chosen: slide === i }"
            @click="slide = i"
          ></button>
        </div>
        <div class="arrows">
          <button aria-label="上一个实验" @click="change(-1)">
            <Icon :icon="icons.previous" /></button
          ><button aria-label="下一个实验" @click="change(1)">
            <Icon :icon="icons.next" />
          </button>
        </div>
      </section>
      <section class="heading">
        <h2>{{ nav === '实验大厅' ? '学科实验室' : nav }}</h2>
        <div class="segment">
          <button
            v-for="s in stageOptions"
            :key="s"
            :class="{ on: stage === s }"
            @click="stage = s"
          >
            {{ s }}
          </button>
        </div>
      </section>
      <section class="subjects">
        <button
          v-for="(icon, name) in subjects"
          :key="name"
          :data-subject="name"
          :aria-label="name"
          :class="{ on: name === subject }"
          @click="subject = name"
        >
          <Icon :icon="icon" />{{ name }}
          <small>{{
            name === '全部'
              ? sourceList.length
              : sourceList.filter((row) => row.subject === name).length
          }}</small>
        </button>
      </section>
      <a
        v-if="subject === '语文' && filtered.some((row) => hasFilm(row.scene))"
        class="film-banner"
        :href="`#cinema/${filtered.find((row) => hasFilm(row.scene))?.scene}`"
      >
        <Icon :icon="icons.play" /> 语文放映室
        <span>每篇 30 秒 · 分镜导读 · 边看边练</span>
        <Icon :icon="icons.right" />
      </a>
      <CourseFilter
        v-model:theme="theme"
        v-model:mode="mode"
        :items="bySubject"
        :count="filtered.length"
      />
      <section v-if="filtered.length" class="cards">
        <article
          v-for="item in filtered"
          :key="item.scene"
          :data-subject="item.subject"
        >
          <a :href="`#${item.scene}`">
            <div class="preview">
              <img
                :src="`/models/${item.scene}.webp`"
                :alt="item.title"
                loading="lazy"
              />
              <span class="stamp">{{ item.stage }} · {{ item.subject }}</span>
            </div>
            <div class="info">
              <b>{{ item.title }}</b><small>{{ item.book }}</small
              ><Icon :icon="icons.right" />
            </div>
          </a>
          <a
            v-if="hasFilm(item.scene)"
            class="film-shortcut"
            :href="`#cinema/${item.scene}`"
            :aria-label="`观看短片 ${item.title}`"
          >
            <Icon :icon="icons.play" />看短片
          </a>
          <button
            class="heart"
            :class="{ liked: favorites.includes(item.scene) }"
            :aria-label="
              (favorites.includes(item.scene) ? '取消收藏' : '收藏') +
              item.title
            "
            @click="star(item.scene)"
          >
            <Icon
              :icon="favorites.includes(item.scene) ? icons.saved : icons.heart"
            />
          </button>
        </article>
      </section>
      <div v-else class="empty">
        {{
          nav === '实验大厅'
            ? '暂无符合条件的实验'
            : '这里暂时没有符合条件的课例'
        }}
        <button @click="go('实验大厅')">查看全部实验</button>
      </div>
      <footer>
        赣学实验室 · 江西初高中教学示范 / 教材版本以学校实际用书为准
      </footer>
    </template>
  </main>
</template>
<style>
:root {
  --blue: rgb(41 98 239);
  --ink: rgb(22 33 60);
  --sub: rgb(91 106 133);
  --edge: rgb(225 231 242);
  --paper: white;
  --mist: rgb(240 245 255);
  --wide: 22px;
  --corner: 15px;
  --mini: 9px;

  font-family: 'Microsoft YaHei', 'PingFang SC', system-ui, sans-serif;
  color: var(--ink);
  background: rgb(246 248 252);
}

* {
  box-sizing: border-box;
}

body,
h1,
h2,
p {
  margin: 0;
}

button,
input,
a {
  padding: 0;
  font: inherit;
  color: inherit;
  text-decoration: none;
  background: none;
  border: 0;
}

button,
a {
  justify-content: center;
  cursor: pointer;
}

button:hover,
a:hover {
  color: var(--blue);
}

button,
a,
.bar,
.brand,
nav,
.search,
.heading,
.segment,
.eyebrow,
.eyebrow span,
.arrows,
.dots,
.back {
  display: flex;
  gap: 8px;
  align-items: center;
}

.wrap {
  width: min(1280px, 90%);
  margin: auto;
}

.diy-link {
  padding: 8px 12px;
  font-weight: 700;
  color: var(--blue);
  white-space: nowrap;
  background: var(--mist);
  border-radius: var(--mini);
}

header {
  background: white;
  border-bottom: 1px solid var(--edge);
}

.bar {
  gap: clamp(16px, 3vw, 54px);
  height: 78px;
}

.brand {
  font-size: 23px;
  font-weight: 800;
  letter-spacing: -0.8px;
  white-space: nowrap;
}

.brand img {
  width: 39px;
}

nav {
  gap: clamp(18px, 2.4vw, 40px);
  height: 100%;
  margin-right: auto;
}

nav button {
  position: relative;
  height: 100%;
  font-size: 16px;
  color: var(--sub);
  white-space: nowrap;
}

.active {
  font-weight: 700;
  color: var(--blue);
}

.active::after {
  position: absolute;
  bottom: 0;
  width: 32px;
  height: 3px;
  content: '';
  background: currentcolor;
  border-radius: var(--mini);
}

.search {
  width: 260px;
  height: 40px;
  padding: 0 16px;
  font-size: 18px;
  color: var(--sub);
  background: rgb(244 246 250);
  border-radius: 32px;
}

.search input {
  width: 100%;
  min-width: 0;
  font-size: 14px;
  outline: none;
}

.search:focus-within {
  box-shadow: 0 0 0 2px var(--blue);
}

.admin {
  font-size: 14px;
  color: var(--sub);
  white-space: nowrap;
}

.admin svg {
  font-size: 19px;
}

.hero {
  position: relative;
  display: flex;
  align-items: center;
  min-height: 318px;
  margin-top: 28px;
  overflow: hidden;
  color: white;
  background:
    radial-gradient(
      ellipse 48% 115% at 76% 53%,
      rgb(39 112 225),
      transparent 86%
    ),
    linear-gradient(112deg, rgb(14 31 80), rgb(22 56 143) 63%, rgb(10 35 107));
  border-radius: var(--wide);
  isolation: isolate;
}

.hero::before {
  position: absolute;
  inset: 0;
  content: '';
  background-image:
    radial-gradient(white 0.8px, transparent 1px),
    radial-gradient(white 1px, transparent 1.2px);
  background-size:
    83px 71px,
    139px 153px;
  opacity: 0.43;
  mask-image: linear-gradient(90deg, transparent 19%, black);
}

.copy {
  z-index: 1;
  width: 52%;
  padding: 36px 0 44px 5%;
}

.eyebrow {
  gap: 15px;
  font-size: 15px;
  color: rgb(205 222 255);
}

.eyebrow span {
  padding: 5px 12px;
  font-size: 14px;
  font-weight: 600;
  color: rgb(178 228 255);
  background: rgb(96 169 255 / 16%);
  border: 1px solid rgb(147 204 255 / 30%);
  border-radius: 30px;
}

.hero h1 {
  margin: 15px 0 10px;
  font-size: clamp(34px, 3.16vw, 48px);
  line-height: 1.3;
}

.hero p {
  font-size: 16px;
  line-height: 1.8;
  color: rgb(204 221 253);
}

.primary {
  width: 145px;
  height: 45px;
  margin-top: 25px;
  font-weight: 700;
  color: rgb(31 81 208);
  background: white;
  border-radius: var(--mini);
  box-shadow: 0 5px 16px rgb(6 25 89 / 15%);
}

.primary svg {
  font-size: 22px;
}

.primary:hover {
  background: var(--mist);
}

.orbits .rig {
  position: absolute;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.orbits {
  position: absolute;
  right: 3%;
  width: 49%;
  height: 100%;
  pointer-events: none;
}

.orbit,
.orbits em {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%) rotate(-16deg);
}

.orbit {
  width: 86%;
  height: 59%;
  border: 1px solid rgb(154 218 255 / 55%);
  border-radius: 50%;
  box-shadow: inset 0 0 21px rgb(136 215 255 / 6%);
}

.orbit::after,
.orbit::before {
  position: absolute;
  top: 50%;
  left: 0;
  width: 7px;
  height: 7px;
  content: '';
  background: white;
  border-radius: 50%;
  box-shadow: 0 0 10px 3px deepskyblue;
}

.orbit::before {
  left: 100%;
  width: 4px;
  height: 4px;
}

.two {
  width: 79%;
  height: 64%;
  border-color: rgb(171 221 255 / 29%);
  transform: translate(-50%, -50%) rotate(23deg);
}

.three {
  width: 105%;
  height: 87%;
  border-style: dashed;
  opacity: 0.4;
}

.orbits em {
  top: 13%;
  left: 76%;
  font: 600 40px Georgia;
  color: rgb(201 231 255 / 55%);
  transform: rotate(9deg);
}

.arrows {
  position: absolute;
  right: 24px;
  bottom: 21px;
}

.arrows button {
  width: 34px;
  height: 34px;
  font-size: 21px;
  background: rgb(255 255 255 / 12%);
  border: 1px solid rgb(255 255 255 / 28%);
  border-radius: 50%;
}

.arrows button:hover {
  color: white;
  background: rgb(255 255 255 / 30%);
}

.dots {
  position: absolute;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
}

.dots button {
  width: 7px;
  height: 17px;
  color: white;
}

.dots button::after {
  width: 100%;
  height: 6px;
  content: '';
  background: white;
  border-radius: 8px;
  opacity: 0.45;
}

.dots .chosen {
  width: 24px;
}

.dots .chosen::after {
  opacity: 1;
}

.heading,
.back {
  justify-content: space-between;
  margin: 30px 0 19px;
}

h2 {
  font-size: 25px;
}

.segment {
  gap: 0;
  padding: 4px;
  background: rgb(232 237 246);
  border-radius: 11px;
}

.segment button {
  padding: 7px 19px;
  font-size: 14px;
  color: var(--sub);
  border-radius: 8px;
}

.segment .on {
  font-weight: 600;
  color: var(--blue);
  background: white;
  box-shadow: 0 2px 5px rgb(26 49 92 / 9%);
}

.subjects,
.cards {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 14px;
}

[data-subject] {
  --tone: var(--blue);
  --tint: rgb(221 235 255);
}

[data-subject='物理'] {
  --tone: rgb(122 77 224);
  --tint: rgb(233 227 255);
}

[data-subject='化学'] {
  --tone: rgb(0 158 159);
  --tint: rgb(212 244 242);
}

[data-subject='语文'] {
  --tone: rgb(225 120 42);
  --tint: rgb(255 233 209);
}

[data-subject='政治'] {
  --tone: rgb(220 72 98);
  --tint: rgb(252 223 230);
}

[data-subject='历史'] {
  --tone: rgb(166 105 55);
  --tint: rgb(247 231 207);
}

[data-subject='生物'] {
  --tone: rgb(40 157 94);
  --tint: rgb(216 244 229);
}

.subjects button {
  gap: 7px;
  height: 63px;
  font-size: 16px;
  font-weight: 600;
  background: white;
  border: 1px solid var(--edge);
  border-radius: 13px;
}

.subjects small {
  font-size: 0.85em;
  opacity: 0.82;
}

.subjects svg {
  font-size: 25px;
  color: var(--tone);
}

.subjects button:hover {
  color: var(--tone);
  border-color: var(--tone);
}

.subjects button.on {
  color: white;
  background: var(--tone);
  border-color: var(--tone);
  box-shadow: 0 5px 15px color-mix(in srgb, var(--tone) 20%, transparent);
}

.subjects .on svg {
  color: white;
}

.cards {
  grid-template-columns: repeat(4, 1fr);
  gap: 22px;
  margin: 24px 0;
}

article {
  position: relative;
  overflow: hidden;
  background: white;
  border: 1px solid rgb(226 231 243 / 80%);
  border-radius: var(--corner);
  box-shadow: 0 3px 14px rgb(27 57 104 / 5%);
  transition: transform 0.2s;
}

article:hover {
  transform: translateY(-4px);
}

article a {
  display: block;
}

.preview {
  position: relative;
  display: grid;
  place-items: center;
  aspect-ratio: 1.72;
  background: radial-gradient(ellipse at 50% 39%, white, var(--tint));
}

.preview img {
  position: absolute;
  width: 100%;
  height: 100%;
  object-fit: contain;
  filter: drop-shadow(0 11px 6px rgb(28 58 108 / 15%));
}

.stamp,
.heart {
  position: absolute;
  top: 14px;
  left: 14px;
  padding: 5px 9px;
  font-size: 12px;
  font-weight: 600;
  color: var(--tone);
  background: rgb(255 255 255 / 84%);
  border-radius: 7px;
}

.film-banner,
article .film-shortcut {
  display: flex;
  font-weight: 700;
  color: var(--paper);
  background: rgb(27 79 75);
  border-radius: var(--mini);
}

.film-banner {
  flex-wrap: wrap;
  justify-content: start;
  padding: 14px 16px;
  margin: 16px 0;
}

.film-banner span {
  margin-left: auto;
  font-size: 14px;
  font-weight: 400;
}

article .film-shortcut {
  position: absolute;
  top: 48px;
  right: 12px;
  gap: 4px;
  padding: 6px 9px;
  font-size: 13px;
}

.film-banner:hover,
article .film-shortcut:hover {
  color: white;
  background: rgb(19 99 89);
}

.heart {
  right: 14px;
  left: auto;
  width: 31px;
  height: 31px;
  padding: 0;
  font-size: 18px;
  color: var(--sub);
  border-radius: 50%;
}

.liked,
.heart:hover {
  color: rgb(231 56 95);
}

.info {
  position: relative;
  padding: 17px 18px 18px;
}

.info b {
  display: block;
  margin-right: 22px;
  font-size: 17px;
  line-height: 1.5;
}

.info small {
  display: block;
  margin-top: 6px;
  font-size: 13px;
  color: var(--sub);
}

.info svg {
  position: absolute;
  top: 20px;
  right: 16px;
  color: var(--sub);
}

footer,
.empty {
  padding: 34px 0 45px;
  font-size: 14px;
  color: var(--sub);
  text-align: center;
}

.empty button {
  display: inline;
  color: var(--blue);
}

@media (max-width: 1200px) {
  .wrap {
    width: 94%;
  }

  .search {
    width: 190px;
  }

  .bar {
    gap: 18px;
  }

  .cards {
    grid-template-columns: repeat(3, 1fr);
  }

  .subjects {
    gap: 8px;
  }

  .subjects button {
    gap: 6px;
  }

  .hero p {
    font-size: 14px;
  }
}

@media (max-width: 1000px) {
  .bar {
    flex-wrap: wrap;
    gap: 12px;
    height: auto;
    padding-top: 14px;
  }

  .brand {
    font-size: 19px;
  }

  .brand img {
    width: 33px;
  }

  .admin {
    margin-left: auto;
  }

  .search {
    margin-left: auto;
  }

  .bar nav {
    gap: 8px;
    justify-content: space-around;
    order: 5;
    width: 100%;
    height: 44px;
  }

  .subjects {
    grid-template-columns: repeat(4, 1fr);
  }

  .cards {
    grid-template-columns: repeat(2, 1fr);
    gap: 14px;
  }

  .subjects button {
    height: 51px;
  }

  .hero {
    min-height: 285px;
  }

  .copy {
    padding-left: 4%;
  }

  .hero h1 {
    font-size: 28px;
  }
}

@media (max-width: 600px) {
  .wrap {
    width: 92%;
  }

  .bar {
    gap: 9px;
  }

  .bar nav {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 4px 8px;
    height: auto;
  }

  .bar nav a {
    grid-column: span 3;
  }

  .bar nav button {
    grid-column: span 2;
    height: 40px;
    font-size: 14px;
  }

  .search {
    order: 4;
    width: 100%;
  }

  .hero {
    align-items: start;
    min-height: 388px;
    margin-top: 16px;
  }

  .copy {
    width: 100%;
    padding: 22px;
  }

  .hero h1 {
    margin: 10px 0 5px;
    font-size: 27px;
  }

  .hero p {
    line-height: 1.6;
  }

  .orbits {
    top: auto;
    right: 0;
    bottom: 26px;
    width: 100%;
    height: 52%;
  }

  .orbits em {
    font-size: 22px;
  }

  .primary {
    position: absolute;
    bottom: 15px;
    left: 17px;
    width: 110px;
    height: 36px;
    margin: 0;
    font-size: 14px;
  }

  .arrows {
    right: 17px;
    bottom: 15px;
  }

  .dots {
    bottom: 23px;
  }

  .heading {
    margin: 20px 0 14px;
  }

  .heading h2 {
    font-size: 19px;
  }

  .segment button {
    padding: 6px 10px;
    font-size: 13px;
  }

  .subjects button {
    height: 45px;
    font-size: 14px;
  }

  .subjects svg {
    font-size: 20px;
  }

  .cards {
    gap: 10px;
    margin-top: 15px;
  }

  .preview {
    aspect-ratio: 1.2;
  }

  .preview img {
    top: 8%;
  }

  .stamp,
  .heart {
    top: 6px;
    left: 6px;
    padding: 3px 5px;
    font-size: 10px;
  }

  .heart {
    right: 6px;
    left: auto;
    width: 23px;
    height: 23px;
    padding: 0;
    font-size: 14px;
  }

  .info {
    padding: 11px;
  }

  .info b {
    margin: 0;
    font-size: 14px;
  }

  .info svg {
    display: none;
  }

  .info small {
    font-size: 11px;
  }

  .back {
    margin: 16px 0;
    font-size: 14px;
  }
}
</style>
