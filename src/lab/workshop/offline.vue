<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import { ref } from 'vue';

import Workshop from './workshop.vue';

const lessons: Lesson[] = [
  {
    lessonId: 15,
    scene: 'slice',
    title: '正方体截面与外接球',
    subject: '数学',
    stage: '高中',
    book: '高中数学 · 立体几何',
    summary: '让切面从一个角穿过中心，猜猜会出现哪些图形。',
    published: true,
  },
  {
    lessonId: 5,
    scene: 'lever',
    title: '杠杆的平衡条件',
    subject: '物理',
    stage: '初中',
    book: '沪粤版 · 八年级下册',
    summary: '移动钩码，试着让杠杆两端保持平衡。',
    published: true,
  },
];
const current = ref<Lesson | undefined>(lessons[1]);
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
  <Workshop
    v-if="current"
    :key="current.scene"
    :lesson="current"
    :favorite="saved.has(current.scene)"
    @back="current = undefined"
    @star="star(current.scene)"
  />
  <main v-else class="library">
    <h1>赣学实验室 · 互动课堂</h1>
    <button v-for="row in lessons" :key="row.scene" @click="current = row">
      <small
        >{{ row.subject }} · {{ row.stage }}
        {{ saved.has(row.scene) ? '♥ 已收藏' : '' }}</small
      >
      <strong>{{ row.title }} →</strong>
      <span>{{ row.summary }}</span>
    </button>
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
  width: min(90%, 720px);
  padding: 10vh 0;
  margin: auto;
  color: rgb(21 52 47);
}

.library button {
  flex-direction: column;
  align-items: start;
  width: 100%;
  padding: 32px;
  margin: 24px 0;
  text-align: left;
  background: white;
  border-radius: 18px;
}

.library button:hover {
  background: rgb(221 237 224);
}

.library strong {
  font-size: 24px;
}

.library small {
  color: rgb(4 107 90);
}
</style>
