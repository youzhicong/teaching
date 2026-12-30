<script setup lang="ts">
import type { Report } from './reports';

import { computed, ref } from 'vue';

import { downloadLesson } from '../workshop/lesson-log';
import { readRotation } from './rotation';
import { receipt } from './rotation-report';
import { labels } from './task';
import { receiptSheet, reviewSheet } from './worksheet';

const props = defineProps<{
  reports: Report[];
  title: (url: string) => string;
}>();
const emit = defineEmits<{ locate: [row: Report] }>();
const selected = ref('');
const onlyMissing = ref(false);
const options = computed(() => {
  const hashes = new Set(props.reports.map((row) => row.rotation));
  return [...hashes].flatMap((hash) => {
    if (!hash) {
      return [];
    }
    const plan = readRotation(hash.slice(1))?.plan;
    if (!plan) {
      return [];
    }
    const title =
      plan.groups +
      ' 组 · ' +
      plan.minutes +
      ' 分钟 · ' +
      plan.stops.map((m) => m.name).join(' / ');
    return [{ hash, plan, title }];
  });
});
const current = computed(
  () =>
    options.value.find((p) => p.hash === selected.value) ?? options.value[0],
);
const grid = computed(
  () => current.value && receipt(current.value.plan, props.reports),
);
const teams = computed(
  () =>
    grid.value?.teams.filter(
      (t) => !onlyMissing.value || t.received < t.slots.length,
    ) ?? [],
);
function print() {
  if (current.value) {
    downloadLesson(
      '轮换收交表.html',
      receiptSheet(current.value.plan, props.reports),
      'text/html',
    );
  }
}
function feedback(team: string) {
  const rows = props.reports.filter(
    (row) => row.rotation === current.value?.hash && row.team === team,
  );
  if (rows.length) {
    downloadLesson(
      '第' + team + '组-分站反馈.html',
      reviewSheet(rows, props.title),
      'text/html',
    );
  }
}
</script>
<template>
  <section v-if="current && grid" class="receipt" aria-label="轮换收交表">
    <div class="header">
      <h2>轮换收交表</h2>
      <button class="print-receipt" @click="print">下载收交表</button>
    </div>
    <select
      v-if="options.length > 1"
      aria-label="轮换方案"
      :value="current.hash"
      @change="selected = ($event.target as HTMLSelectElement).value"
    >
      <option v-for="o in options" :key="o.hash" :value="o.hash">
        {{ o.title }}
      </option>
    </select>
    <p v-else>{{ current.title }}</p>
    <div class="totals">
      <b>已收 {{ grid.received }} / {{ grid.total }} 站次</b
      ><span>交齐 {{ grid.complete }} 组</span
      ><span>已阅 {{ grid.checked }} 份</span
      ><span>多份待核 {{ grid.duplicates }} 处</span>
      <label><input v-model="onlyMissing" type="checkbox" />只看未交齐</label>
    </div>
    <div class="scroll" v-if="teams.length">
      <table>
        <thead>
          <tr>
            <th>小组</th>
            <th v-for="(m, i) in current.plan.stops" :key="m.slug">
              {{ labels[i] }} · {{ m.name }}
            </th>
            <th>反馈</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="t in teams" :key="t.team">
            <th scope="row">第 {{ t.team }} 组</th>
            <td v-for="slot in t.slots" :key="slot.key">
              <span v-if="!slot.rows.length" class="empty">未交</span>
              <b v-if="slot.rows.length > 1">多份待核</b>
              <button
                v-for="row in slot.rows"
                :key="row.id"
                :class="{ checked: row.checked }"
                :aria-label="`查看第${t.team}组${labels[slot.index]}站报告${
                  row.id
                }`"
                @click="emit('locate', row)"
              >
                {{ row.checked ? '已阅' : '待阅'
                }}<template v-if="slot.rows.length > 1">
                  · {{ row.id }}</template
                >
              </button>
            </td>
            <td>
              <button
                :disabled="
                  !t.received || t.slots.some((slot) => slot.rows.length > 1)
                "
                @click="feedback(t.team)"
                class="team-feedback"
              >
                下载本组
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-else>本方案各组都已交齐。</p>
    <p>
      点击“待阅”或“已阅”可定位报告。只统计本方案已导入的合并报告，单站 TXT
      仍可在下方批阅。多份待核时请先移除旧版本，再下载本组反馈。不同班级使用同一方案时请分开导入。
    </p>
  </section>
</template>
<style scoped>
.receipt {
  display: grid;
  gap: 12px;
  min-width: 0;
  padding: 16px;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

h2,
p {
  margin: 0;
}

p {
  font-size: 14px;
  color: var(--muted);
}

.header,
.totals {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 16px;
  align-items: center;
}

.header h2,
.totals b {
  margin-right: auto;
}

.totals {
  padding: 10px;
  background: var(--mint);
  border-radius: var(--small);
}

.scroll {
  max-height: 55vh;
  overflow-x: auto;
}

table {
  width: 100%;
  text-align: center;
  white-space: nowrap;
  border-spacing: 0;
}

th,
td {
  padding: 7px;
  border-bottom: 1px solid var(--line);
}

th {
  background: var(--ivory);
}

thead th {
  position: sticky;
  top: 0;
  z-index: 2;
}

tbody th {
  position: sticky;
  left: 0;
}

button,
select {
  min-width: 0;
  max-width: 100%;
  padding: 6px 12px;
  font: inherit;
  color: var(--ink);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button:hover {
  border-color: var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.5;
}

button.checked {
  color: var(--accent);
  background: var(--mint);
}

td b,
.empty {
  display: block;
  font-size: 14px;
  color: var(--muted);
}
</style>
