<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import { computed, ref, watch } from 'vue';

import { readPlan } from './experiment';
import { kit } from './kits';
import Rig from './rig.vue';
import Station from './station.vue';
import { trials } from './trials';
import Wiring from './wiring.vue';

const props = defineProps<{ lessons: Lesson[]; route: string }>();
const search = ref('');
const subject = ref('');
const shelf = ref(false);
const picked = ref<string[]>([]);
const courses = computed(() =>
  props.lessons.filter(
    (l) => l.stage === '高中' && Object.hasOwn(trials, l.scene),
  ),
);
const subjects = computed(() => [
  ...new Set(courses.value.map((l) => l.subject)),
]);
const plan = computed(() => readPlan(props.route));
const lesson = computed(() =>
  courses.value.find((l) => l.scene === plan.value?.scene),
);
const filtered = computed(() =>
  courses.value.filter((l) => !subject.value || subject.value === l.subject),
);
const equipment = computed(() => [
  ...new Set(filtered.value.flatMap((l) => kit(l.scene))),
]);
const results = computed(() =>
  filtered.value.filter((l) => {
    const items = kit(l.scene);
    return (
      picked.value.every((item) => items.includes(item)) &&
      [l.title, l.subject, ...items]
        .join(' ')
        .toLowerCase()
        .includes(search.value.trim().toLowerCase())
    );
  }),
);
function toggle(item: string) {
  if (picked.value.includes(item)) {
    picked.value = picked.value.filter((i) => i !== item);
  } else {
    picked.value.push(item);
  }
}
function choose(s: string) {
  subject.value = s;
  picked.value = [];
}
watch(
  () => props.route,
  () => {
    window.scrollTo(0, 0);
  },
  { immediate: true },
);
</script>
<template>
  <div class="diy">
    <div class="frame">
      <div class="top">
        <a :href="route === 'diy' ? '#' : '#diy'" class="diy-back"
          >← {{ route === 'diy' ? '实验大厅' : '换实验' }}</a
        >
        <strong>DIY 实验室</strong>
        <a v-if="lesson" :href="`#${lesson.scene}`" class="link"
          >进入原课例 ↗</a
        >
        <a v-if="!route.startsWith('diy/rig')" class="action" href="#diy/rig"
          >力学自由搭建</a
        >
        <a v-if="route !== 'diy/wiring'" class="action" href="#diy/wiring"
          >自由接线</a
        >
      </div>
      <Wiring v-if="route === 'diy/wiring'" />
      <Rig
        v-else-if="route.split('/')[1] === 'rig'"
        :key="route"
        :route="route"
      />
      <Station
        v-else-if="lesson"
        :key="route"
        :lesson="lesson"
        :point="plan?.point"
        :picked="picked"
      />
      <div v-else class="catalog">
        <div class="intro">
          <div>
            <small>高中 · {{ courses.length }} 节课</small>
            <h1>这节课，想做什么实验？</h1>
            <p>
              从课例配器材，或用手边的器材找实验。可调条件，记录两组结果，分享给学生。
            </p>
          </div>
          <input
            v-model="search"
            type="search"
            placeholder="搜课名或器材，如摆球、光源"
            aria-label="搜索课名或器材"
          />
        </div>
        <div class="diy-filters">
          <button
            v-for="s in ['', ...subjects]"
            :key="s"
            :aria-pressed="s === subject"
            @click="choose(s)"
          >
            {{ s || '全部' }}
          </button>
          <button class="open" :aria-expanded="shelf" @click="shelf = !shelf">
            {{ shelf ? '收起器材库' : '按器材找实验' }}
            {{ picked.length || '' }}
          </button>
        </div>
        <div v-if="shelf || picked.length" class="inventory">
          <div class="row">
            <b>已有器材 · 同时包含所选项</b
            ><button v-if="picked.length" @click="picked = []">全部清除</button>
          </div>
          <div class="list">
            <button
              v-for="item in shelf ? equipment : picked"
              :key="item"
              :aria-pressed="picked.includes(item)"
              @click="toggle(item)"
            >
              {{ picked.includes(item) ? '✓ ' : '＋ ' }}{{ item }}
            </button>
          </div>
        </div>
        <div class="row">
          <strong>{{ results.length }} 个可选方案</strong
          ><a href="#diy/wiring" class="link">电路自由搭建 →</a>
        </div>
        <div class="diy-cards">
          <a v-for="l in results" :key="l.scene" :href="`#diy/${l.scene}`">
            <img :src="`/models/${l.scene}.webp`" loading="lazy" alt="" />
            <div>
              <small
                >{{ l.subject }} · {{ kit(l.scene).length }} 件器材或材料</small
              >
              <h2>{{ l.title }}</h2>
              <p>{{ kit(l.scene).join(' · ') }}</p>
            </div>
          </a>
        </div>
        <p v-if="!results.length">
          没有同时满足这些条件的实验。<button
            @click="
              choose('');
              search = '';
            "
          >
            清空筛选
          </button>
        </p>
      </div>
    </div>
  </div>
</template>
<style scoped>
.diy {
  --ink: rgb(20 52 52);
  --accent: rgb(0 104 90);
  --muted: rgb(74 101 99);
  --line: rgb(206 222 215);
  --ivory: rgb(255 255 252);
  --mint: rgb(220 243 232);
  --gold: rgb(255 192 82);
  --wash: rgb(240 245 239);
  --round: 20px;
  --small: 10px;
  --corner: 14px;
  --paper: var(--ivory);
  min-height: 100dvh;
  background: var(--wash);
  color: var(--ink);
  line-height: 1.55;
  font-size: 16px;
  font-variant-numeric: tabular-nums;
}
.frame {
  width: min(1460px, 94%);
  margin: auto;
  padding: 18px 0 50px;
}
.top,
.intro,
.diy-filters,
.list,
.row {
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
}
.top {
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line);
}
.top strong {
  font-size: clamp(18px, 2vw, 23px);
  margin-right: auto;
}
.diy a,
.diy button,
.diy input {
  font: inherit;
  color: inherit;
  text-decoration: none;
  border: 1px solid var(--line);
  background: var(--ivory);
  border-radius: var(--small);
  padding: 8px 15px;
  cursor: pointer;
}
.diy a:hover,
.diy button:hover {
  border-color: var(--accent);
  color: var(--accent);
}
.diy a.link {
  border: none;
  color: var(--accent);
  background: none;
  padding: 6px 0;
  font-weight: 700;
}
.diy a.action,
.diy button[aria-pressed='true'],
.diy button[aria-expanded='true'] {
  background: var(--accent);
  color: var(--ivory);
  border-color: var(--accent);
}
.intro,
.row {
  justify-content: space-between;
  margin: 22px 0 14px;
}
.intro h1 {
  font-size: clamp(25px, 3vw, 37px);
  margin: 4px 0;
  font-family: STZhongsong, serif;
}
.intro input {
  width: min(100%, 345px);
  padding: 14px;
  cursor: text;
}
.catalog small {
  color: var(--accent);
  font-size: 14px;
  font-weight: 700;
}
.catalog p {
  color: var(--muted);
  font-size: 15px;
}
.diy-filters .open {
  margin-left: auto;
  font-weight: 700;
  color: var(--accent);
  border-color: var(--accent);
}
.inventory {
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: var(--corner);
  margin-top: 12px;
  background: var(--ivory);
}
.inventory .row {
  margin: 0 0 12px;
}
.list {
  max-height: 205px;
  overflow: auto;
}
.list button {
  font-size: 14px;
  padding: 5px 10px;
}
.diy-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 355px), 1fr));
  gap: 15px;
}
.diy-cards a {
  padding: 16px;
  display: grid;
  grid-template-columns: 26% 1fr;
  align-items: center;
  gap: 12px;
  border-radius: var(--corner);
  justify-content: start;
}
.diy-cards a:hover {
  box-shadow: 0 5px 15px rgb(22 71 58 / 7%);
}
.diy-cards img {
  width: 100%;
  aspect-ratio: 1;
  object-fit: contain;
}
.diy-cards h2 {
  font-size: 18px;
  line-height: 1.45;
  margin: 4px 0;
}
.diy-cards p {
  font-size: 14px;
}
@media (max-width: 650px) {
  .top,
  .diy-filters {
    gap: 6px;
  }
  .top a,
  .diy-filters button {
    font-size: 14px;
    padding: 8px 10px;
  }
  .top a.link {
    order: 4;
  }
  .intro input {
    width: 100%;
  }
}
</style>
