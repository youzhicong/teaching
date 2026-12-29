<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import { computed, ref, watch } from 'vue';

import { readPlan } from './experiment';
import { describeItem, searchKit, sections } from './inventory';
import ItemIcon from './item-icon.vue';
import { kit, packing } from './kits';
import { lightFromShelf, lightLink } from './light';
import LightBench from './light.vue';
import Mixing from './mixing.vue';
import { fromShelf, mixtureLink } from './mixture';
import Rig from './rig.vue';
import Station from './station.vue';
import Wiring from './wiring.vue';

const props = defineProps<{ lessons: Lesson[]; route: string }>();
const search = ref('');
const subject = ref('');
const shelf = ref(props.route === 'diy/equipment');
const stage = ref('');
const category = ref('');
const filterItem = ref('');
const stock = ref(false);
const focus = ref('');
const picked = ref<string[]>([]);
const light = computed(() => lightFromShelf(picked.value));
const lightHref = computed(() =>
  light.value ? lightLink(light.value) : '#diy/light',
);
const beaker = computed(() => fromShelf(picked.value));
const mixHref = computed(() =>
  beaker.value ? mixtureLink(beaker.value) : '#diy/mix',
);
const courses = computed(() =>
  props.lessons.filter((l) => kit(l.scene).length > 0),
);
const stages = computed(() => [...new Set(courses.value.map((l) => l.stage))]);
const subjects = computed(() => [
  ...new Set(courses.value.map((l) => l.subject)),
]);
const plan = computed(() => readPlan(props.route));
const lesson = computed(() =>
  courses.value.find((l) => l.scene === plan.value?.scene),
);
const filtered = computed(() =>
  courses.value.filter(
    (l) =>
      (!stage.value || stage.value === l.stage) &&
      (!subject.value || subject.value === l.subject),
  ),
);
const equipment = computed(() => [
  ...new Set(filtered.value.flatMap((l) => kit(l.scene))),
]);
const catalogue = computed(() => equipment.value.map(describeItem));
const available = computed(() =>
  sections.filter((c) => catalogue.value.some((item) => item.category === c)),
);
const list = computed(() =>
  catalogue.value.filter(
    (item) =>
      (!category.value || category.value === item.category) &&
      item.search.includes(filterItem.value.trim().toLowerCase()),
  ),
);
const candidates = computed(() => {
  const key = search.value.trim().toLowerCase();
  return filtered.value
    .filter(
      (l) =>
        [l.title, l.subject, l.stage].join(' ').toLowerCase().includes(key) ||
        searchKit(l.scene, key),
    )
    .map((lesson) => {
      const items = kit(lesson.scene);
      const missing = items.filter((item) => !picked.value.includes(item));
      return {
        lesson,
        missing,
        matched: items.length - missing.length,
        total: items.length,
      };
    });
});
const results = computed(() => {
  if (!picked.value.length) {
    return candidates.value;
  }
  const matches = candidates.value.filter((l) =>
    stock.value ? l.matched > 0 : l.matched === picked.value.length,
  );
  return matches.sort(
    (a, b) => a.missing.length - b.missing.length || b.matched - a.matched,
  );
});
const ready = computed(
  () => results.value.filter((l) => !l.missing.length).length,
);
function showShelf() {
  shelf.value = !shelf.value;
  if (shelf.value && props.route === 'diy') {
    location.hash = 'diy/equipment';
  } else if (!shelf.value && props.route === 'diy/equipment') {
    location.hash = 'diy';
  }
}
function toggle(item: string) {
  focus.value = item;
  if (picked.value.includes(item)) {
    picked.value = picked.value.filter((i) => i !== item);
  } else {
    picked.value.push(item);
  }
}
function choose(s: string) {
  subject.value = s;
  category.value = '';
  filterItem.value = '';
  focus.value = '';
}
watch(
  () => props.route,
  () => {
    if (props.route === 'diy/equipment') {
      shelf.value = true;
    }
    window.scrollTo(0, 0);
  },
  { immediate: true },
);
</script>
<template>
  <div class="diy">
    <div class="frame">
      <div class="top">
        <a
          :href="['diy', 'diy/equipment'].includes(route) ? '#' : '#diy'"
          class="diy-back"
          >←
          {{
            ['diy', 'diy/equipment'].includes(route) ? '实验大厅' : '换实验'
          }}</a
        >
        <strong>DIY 实验室</strong>
        <a
          v-if="!['diy', 'diy/equipment'].includes(route)"
          class="action"
          href="#diy/equipment"
          >器材库</a
        >
        <a v-if="lesson" :href="`#${lesson.scene}`" class="link"
          >进入原课例 ↗</a
        >
        <a
          v-if="route.split('/')[1] !== 'light'"
          class="action"
          :href="lightHref"
          >光路自由搭建</a
        >
        <a v-if="!route.startsWith('diy/mix')" class="action" :href="mixHref"
          >烧杯自由实验</a
        >
        <a v-if="!route.startsWith('diy/rig')" class="action" href="#diy/rig"
          >力学自由搭建</a
        >
        <a
          v-if="!route.startsWith('diy/wiring')"
          class="action"
          href="#diy/wiring"
          >自由接线</a
        >
      </div>
      <Wiring
        v-if="route.split('/')[1] === 'wiring'"
        :key="route"
        :route="route"
      />
      <LightBench
        v-else-if="route.split('/')[1] === 'light'"
        :key="route"
        :route="route"
      />
      <Mixing
        v-else-if="route.split('/')[1] === 'mix'"
        :key="route"
        :route="route"
      />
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
            <small>{{ stages.join(' · ') }} · {{ courses.length }} 节课</small>
            <h1>这节课，想做什么实验？</h1>
            <p>
              从课例配器材，或用手边的器材找实验。选中透镜或烧杯，还能直接带到实验台。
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
          <select
            v-if="stages.length > 1"
            v-model="stage"
            aria-label="学段"
            @change="choose(subject)"
          >
            <option value="">全部学段</option>
            <option v-for="s in stages" :key="s">{{ s }}</option>
          </select>
          <button
            v-for="s in ['', ...subjects]"
            :key="s"
            :aria-pressed="s === subject"
            @click="choose(s)"
          >
            {{ s || '全部' }}
          </button>
          <button class="open" :aria-expanded="shelf" @click="showShelf">
            {{ shelf ? '收起器材库' : '按器材找实验' }} ·
            {{ equipment.length }} 种
          </button>
        </div>
        <div v-if="shelf || picked.length" class="inventory">
          <div class="row">
            <b
              >器材与材料 · 已选 {{ picked.length }} 种<span v-if="shelf">
                · 显示 {{ list.length }} 种</span
              ></b
            >
            <input
              v-if="shelf"
              v-model="filterItem"
              type="search"
              placeholder="搜器材，如天平、滴定管"
              aria-label="在器材库中搜索"
            />
            <button
              v-if="picked.length"
              @click="
                picked = [];
                focus = '';
              "
            >
              全部清除
            </button>
          </div>
          <div v-if="shelf" class="categories">
            <button
              v-for="c in ['', ...available]"
              :key="c"
              :aria-pressed="category === c"
              @click="category = c"
            >
              {{ c || '全部器材' }}
            </button>
          </div>
          <div v-if="shelf" :key="category + filterItem" class="shelf">
            <button
              v-for="item in list"
              :key="item.name"
              :title="item.hint"
              :aria-pressed="picked.includes(item.name)"
              @click="toggle(item.name)"
            >
              <ItemIcon :name="item.name" />
              <span
                >{{ picked.includes(item.name) ? '✓ ' : ''
                }}{{ item.name }}</span
              >
            </button>
            <p v-if="!list.length">没有匹配的器材，请换一个名称或分类。</p>
          </div>
          <p class="hint" v-if="shelf && focus">
            <b>{{ focus }}</b> · {{ describeItem(focus).hint }}
          </p>
          <template v-if="picked.length">
            <div class="list">
              <button v-for="item in picked" :key="item" @click="toggle(item)">
                {{ item }} ×
              </button>
            </div>
            <div v-if="beaker" class="mix-option">
              <span
                >烧杯可搭配
                {{ beaker.tools.join('、') || '水、食盐、酸碱样品等' }}</span
              >
              <a class="link" :href="mixHref">带入烧杯实验台 →</a>
            </div>
            <div v-if="light" class="mix-option">
              <span>试着换一片透镜，看看光屏能不能接到清晰的像。</span>
              <a class="link" :href="lightHref">带入光学实验台 →</a>
            </div>
            <div class="categories">
              <button :aria-pressed="!stock" @click="stock = false">
                同时用到所选器材</button
              ><button :aria-pressed="stock" @click="stock = true">
                按现有器材推荐
              </button>
              <small>已配齐 {{ ready }} 个方案 · 按每种一组用量计算</small>
            </div>
          </template>
        </div>
        <div class="row">
          <strong>{{ results.length }} 个可选方案</strong
          ><a href="#diy/light" class="link">试试凸透镜与凹透镜 →</a>
        </div>
        <div class="diy-cards">
          <a
            v-for="{ lesson: l, missing, total } in results"
            :key="l.scene"
            :href="`#diy/${l.scene}`"
          >
            <img :src="`/models/${l.scene}.webp`" loading="lazy" alt="" />
            <div>
              <small
                >{{ l.stage }} · {{ l.subject }} ·
                {{ total }} 种器材或材料</small
              >
              <h2>{{ l.title }}</h2>
              <p v-if="!picked.length">{{ packing(l.scene).join(' · ') }}</p>
              <p v-else-if="missing.length">
                还缺 {{ missing.length }} 种 · {{ missing.join('、') }}
              </p>
              <b v-else>器材已配齐 · 开始实验</b>
            </div>
          </a>
        </div>
        <p v-if="!results.length">
          没有同时满足这些条件的课例。<button
            @click="
              choose('');
              picked = [];
              stage = '';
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
.diy select,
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
.inventory .row input {
  width: min(100%, 290px);
  font-size: 15px;
  cursor: text;
}
.categories {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  margin: 10px 0;
}
.categories button {
  font-size: 14px;
  padding: 6px 11px;
}
.shelf {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
  max-height: 290px;
  gap: 8px;
  overflow: auto;
  padding: 4px;
}
.shelf button {
  position: relative;
  display: grid;
  place-items: center;
  align-content: center;
  font-size: 14px;
  padding: 8px 4px;
  gap: 4px;
  min-height: 84px;
}
.shelf button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--mint);
}
.shelf p {
  grid-column: 1/-1;
}
.inventory .hint {
  margin: 12px 0;
  padding: 10px;
  background: var(--wash);
  border-radius: var(--small);
}
.inventory .list {
  margin-top: 10px;
}
.mix-option {
  margin-top: 12px;
  padding: 8px 14px;
  border-radius: var(--small);
  background: var(--mint);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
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
