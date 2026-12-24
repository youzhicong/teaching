<script setup lang="ts">
import type { Entry } from './model';

import { computed, ref, watch } from 'vue';

import Apparatus from './apparatus.vue';
import { answers, evaluate, evidence, title, view } from './model';

const props = defineProps<{
  entries: Entry[];
  masked: boolean;
  paused: boolean;
  selected: number[];
}>();
const emit = defineEmits<{
  choose: [index: number];
  clear: [];
  restore: [entry: Entry];
}>();
const modes = {
  original: '原始操作',
  direct: '同时直视',
  filter: '同时滤光',
};
const mode = ref<keyof typeof modes>('original');
const enlarged = ref(false);
const clearing = ref(false);
const tabs = ref<HTMLElement>();
const pair = computed(() =>
  props.selected.flatMap((i) => {
    const row = props.entries[i];
    if (!row) {
      return [];
    }
    // 联动时只切换观察窗，原始证据、判定和恢复操作都以提交时的记录为准。
    const frame = { ...row };
    if (mode.value !== 'original') {
      frame.inserted = true;
      frame.glass = mode.value === 'filter' ? 100 : 0;
    }
    return [{ i, row, frame, result: props.masked ? null : evaluate(row) }];
  }),
);
watch(
  [tabs, () => props.selected],
  ([list, selected]) => {
    clearing.value = false;
    if (!selected.length) {
      enlarged.value = false;
      mode.value = 'original';
      return;
    }
    if (list && list.scrollWidth > list.clientWidth) {
      list.children[selected.at(-1) ?? 0]?.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
      });
    }
  },
  { flush: 'post' },
);
function glassLabel(percent: number) {
  if (percent === 0) {
    return '直视';
  }
  return percent === 100 ? '钴玻璃滤光' : '镜位 ' + percent + '%';
}
</script>
<template>
  <section class="flame-pair" :class="{ enlarged }">
    <div class="row toolbar">
      <b>分组对照</b>
      <div ref="tabs" class="row tabs">
        <button
          v-for="(row, i) in entries"
          :key="i"
          :aria-pressed="selected.includes(i)"
          @click="emit('choose', i)"
        >
          {{ i + 1 }} · {{ row.group }}
        </button>
      </div>
      <template v-if="pair.length">
        <div class="row modes" role="group" aria-label="同步观察">
          <button
            v-for="(name, key) in modes"
            :key="key"
            :aria-pressed="mode === key"
            @click="mode = key"
          >
            {{ name }}
          </button>
        </div>
        <button :aria-pressed="enlarged" @click="enlarged = !enlarged">
          {{ enlarged ? '显示作答' : '放大焰色' }}
        </button>
      </template>
      <button @click="clearing = !clearing">
        {{ clearing ? '取消' : '清空焰色记录' }}
      </button>
      <button v-if="clearing" class="retry" @click="emit('clear')">
        确认清空
      </button>
    </div>
    <p v-if="!pair.length" class="empty">从上方选择一条或两条实验记录。</p>
    <template v-else>
      <div data-experiment-snapshot class="columns stage">
        <section v-for="{ i, row, frame } in pair" :key="i">
          <div class="row caption">
            <b>{{ i + 1 }} · {{ row.group }}</b>
            <strong>{{ title(row) }}</strong>
            <strong v-if="frame.dirty && !masked" class="retry"
              >铂丝残钠</strong
            >
            <span>
              {{ frame.loaded ? '已蘸样' : '未蘸样' }} ·
              {{ frame.inserted ? '入焰' : '离焰' }} ·
              {{ glassLabel(frame.glass) }}
            </span>
          </div>
          <div class="window">
            <Apparatus
              v-bind="view(frame)"
              :inserted="frame.inserted"
              :glass="frame.glass"
              :paused="paused"
              readonly
            />
          </div>
        </section>
      </div>
      <p class="hint">
        {{ modes[mode] }} · 切换视角只改变画面，判断仍以提交时的观察记录为准。
      </p>
      <div v-if="!enlarged" class="columns replies">
        <section v-for="{ i, row, result } in pair" :key="i">
          <div class="row reply">
            <b>{{ row.group }} · {{ answers[row.answer] }}</b>
            <button @click="emit('restore', row)">恢复条件</button>
          </div>
          <p>{{ evidence(row) }}</p>
          <p v-if="row.reason" class="reason">理由 · {{ row.reason }}</p>
          <div
            v-if="result"
            class="feedback"
            :class="{ retry: !result.correct }"
          >
            <b>{{ result.correct ? '符合证据' : '建议复测' }}</b>
            {{ result.feedback }}
          </div>
        </section>
      </div>
    </template>
  </section>
</template>
<style scoped>
.flame-pair {
  display: flex;
  flex-direction: column;
  gap: 0.55em;
  min-width: 0;
  height: 100%;
  min-height: 0;
  padding: 0.7em 0.9em;
  overflow: auto;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

.flame-pair,
.flame-pair * {
  box-sizing: border-box;
}

.row {
  display: flex;
  gap: 0.48em;
  align-items: center;
}

.toolbar {
  flex: none;
  white-space: nowrap;
}

.tabs {
  flex: 1;
  min-width: 0;
  overflow: auto;
}

button {
  flex: none;
  padding: 0.33em 0.59em;
  font: inherit;
  font-weight: 600;
  color: var(--ink);
  white-space: nowrap;
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button:hover,
button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

.modes {
  gap: 0;
}

.modes button {
  border-radius: 0;
}

.modes button:first-child {
  border-radius: var(--small) 0 0 var(--small);
}

.modes button:last-child {
  border-radius: 0 var(--small) var(--small) 0;
}

.modes button[aria-pressed='true'] {
  color: var(--ivory);
  background: var(--accent);
}

.columns {
  display: flex;
  flex: none;
  gap: 1.2em;
}

.columns section {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.34em;
  min-width: 0;
  overflow-wrap: anywhere;
}

.caption b,
.reply b {
  color: var(--accent);
}

.caption strong,
.caption span {
  flex: none;
}

.caption span,
.reply button {
  margin-left: auto;
}

.window {
  display: flex;
  justify-content: center;
  overflow: hidden;
  border-radius: var(--small);
}

.window :deep(.flame-apparatus) {
  width: 100%;
  height: auto;
  max-height: 36vh;
}

.enlarged .window :deep(.flame-apparatus) {
  flex: none;
  width: 140%;
  max-height: 60vh;
}

p {
  margin: 0;
}

.hint,
.empty {
  color: var(--muted);
  text-align: center;
}

.empty {
  margin: auto;
}

.replies {
  padding-top: 0.5em;
  border-top: 1px solid var(--line);
}

.reason {
  white-space: pre-wrap;
}

.feedback {
  padding: 0.45em 0.7em;
  color: var(--accent);
  background: var(--mint);
  border-radius: var(--small);
}

.feedback b {
  margin-right: 0.5em;
}

.retry {
  color: color-mix(in srgb, darkorange 36%, var(--ink));
  background: color-mix(in srgb, var(--gold) 32%, var(--ivory));
}
</style>
