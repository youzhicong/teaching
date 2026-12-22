<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import { computed, watch } from 'vue';

import { themeOf } from './catalog';

const props = defineProps<{ count: number; items: Lesson[] }>();
const theme = defineModel<string>('theme', { required: true });
const mode = defineModel<string>('mode', { required: true });
const themes = computed(() => [
  ...new Set(props.items.map((row) => themeOf(row.scene))),
]);
const modes = ['全部类型', '变量探究', '材料研判', '专项操作'];
watch(themes, () => {
  if (!themes.value.includes(theme.value)) {
    theme.value = '';
  }
});
</script>
<template>
  <div class="course-filter">
    <select v-model="theme" aria-label="课标主题">
      <option value="">全部主题</option>
      <option v-for="name in themes" :key="name" :value="name">
        {{ name }}
      </option>
    </select>
    <div class="modes">
      <button
        v-for="(name, i) in modes"
        :key="name"
        :aria-pressed="mode === (i ? name : '')"
        @click="mode = i ? name : ''"
      >
        {{ name }}
      </button>
    </div>
    <span
      >找到 <strong>{{ count }}</strong> 节课</span
    >
    <button
      v-if="mode || theme"
      class="clear"
      @click="
        mode = '';
        theme = '';
      "
    >
      清除条件
    </button>
  </div>
</template>
<style scoped>
.course-filter,
.modes {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

.course-filter {
  --action: var(--green, var(--blue));

  gap: 15px;
  margin: 18px 0 8px;
  font-size: 15px;
  color: var(--ink);
}

select {
  max-width: 100%;
  padding: 8px;
  font: inherit;
  color: inherit;
  cursor: pointer;
  background: var(--paper);
  border: 1px solid var(--edge);
  border-radius: 10px;
}

.course-filter button {
  padding: 7px 10px;
  font: inherit;
  color: inherit;
  cursor: pointer;
  background: none;
  border: none;
  border-radius: 9px;
}

.course-filter button[aria-pressed='true'],
.course-filter button:hover {
  font-weight: 700;
  color: var(--action);
  background: color-mix(in srgb, var(--action) 10%, white);
}

.course-filter span {
  margin-left: auto;
}

strong,
.course-filter .clear {
  color: var(--action);
}
</style>
