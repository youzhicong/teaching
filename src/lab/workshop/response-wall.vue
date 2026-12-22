<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';

const props = defineProps<{
  active: number;
  cards: { group: string; prediction: string; slot: number; thought: string }[];
  filled: number;
  history: string[];
  topic: string;
}>();
defineEmits<{ close: []; pick: [slot: number]; revisit: [question: string] }>();
const masked = defineModel<boolean>('masked', { required: true });
const grid = ref<HTMLElement>();
watch(
  () => props.active,
  async () => {
    await nextTick();
    grid.value
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView({ block: 'nearest' });
  },
);
</script>
<template>
  <section class="wall" aria-label="全班猜想">
    <div class="topline">
      <h2>全班猜想</h2>
      <b aria-live="polite">{{ filled }} / {{ cards.length }} 组已回答</b>
      <button :aria-pressed="masked" @click="masked = !masked">
        {{ masked ? '展示猜想' : '盖住卡片' }}
      </button>
      <button class="return" @click="$emit('close')">回到实验台 →</button>
    </div>
    <div class="topic">
      <select
        v-if="history.some((q) => q !== topic)"
        aria-label="回看问题"
        value=""
        @change="$emit('revisit', ($event.target as HTMLSelectElement).value)"
      >
        <option disabled value="">回看问题</option>
        <option
          v-for="q in history.filter((q) => q !== topic)"
          :key="q"
          :value="q"
        >
          {{ q }}
        </option>
      </select>
      <h3>{{ topic }}</h3>
    </div>
    <div
      ref="grid"
      class="cards"
      :class="{ dense: cards.length > 6, two: cards.length <= 4 }"
    >
      <button
        v-for="c in cards"
        :key="c.slot"
        :class="{ answered: c.prediction }"
        :aria-pressed="c.slot === active"
        :aria-label="`选择${c.group}`"
        @click="$emit('pick', c.slot)"
      >
        <span>
          <b>{{ c.group }}</b>
          <small v-if="c.slot === active">当前组</small>
          <small v-else-if="c.thought">已观察</small>
        </span>
        <strong v-if="c.prediction">{{
          masked ? '已作答' : c.prediction
        }}</strong>
        <em v-else>等待发言</em>
      </button>
    </div>
    <div class="hint">
      点击小组切换发言人 · 在右侧输入猜想，按 Enter 轮到下一组
    </div>
  </section>
</template>
<style scoped>
.wall {
  display: flex;
  flex-direction: column;
  gap: clamp(12px, 2.5vh, 26px);
  min-width: 0;
  min-height: 0;
  padding: clamp(16px, 1.6vw, 34px);
  color: var(--ivory);
  background: linear-gradient(120deg, var(--ink), rgb(30 81 73));
  border-radius: var(--round);
}

.topline,
.cards span {
  display: flex;
  gap: 12px;
  align-items: center;
}

h2,
h3 {
  margin: 0;
}

.topline b {
  margin-right: auto;
  color: var(--gold);
}

button,
select {
  padding: 8px 12px;
  font: inherit;
  color: inherit;
  cursor: pointer;
  background: transparent;
  border: 1px solid rgb(255 255 255 / 36%);
  border-radius: var(--small);
}

button:hover,
button:focus-visible {
  border-color: var(--gold);
}

.return {
  font-weight: 700;
  color: var(--ink);
  background: var(--gold);
}

.topic {
  flex-shrink: 0;
  max-height: 24%;
  overflow: auto;
}

h3 {
  font-size: clamp(21px, 1.82vw, 34px);
  line-height: 1.5;
  overflow-wrap: anywhere;
}

select {
  float: right;
  width: 7.6em;
  margin: 2px 0 4px 18px;
  color: var(--ink);
  background: var(--ivory);
}

.cards {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-auto-rows: minmax(122px, auto);
  gap: 14px;
  padding: 3px;
  overflow: auto;
}

.dense {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  grid-auto-rows: minmax(102px, auto);
  gap: 9px;
}

.two {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.cards button {
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: stretch;
  padding: clamp(12px, 1.1vw, 22px);
  text-align: left;
  overflow-wrap: anywhere;
  background: rgb(255 255 255 / 6%);
  border: 2px dashed rgb(255 255 255 / 30%);
}

.cards button.answered {
  color: var(--ink);
  background: var(--ivory);
  border-style: solid;
}

.cards button:hover,
.cards button[aria-pressed='true'] {
  border: 2px solid var(--gold);
  box-shadow: 0 0 0 2px var(--gold);
}

.cards span {
  justify-content: space-between;
  font-weight: 700;
}

small {
  padding: 3px 7px;
  font-size: 0.8em;
  color: var(--ink);
  white-space: nowrap;
  background: var(--mint);
  border-radius: var(--small);
}

[aria-pressed='true'] small {
  background: var(--gold);
}

strong,
em {
  margin: auto 0;
}

.hint {
  text-align: center;
}

em,
.hint {
  font-style: normal;
  color: var(--mint);
  opacity: 0.84;
}

strong {
  font-size: 1.42em;
  white-space: pre-wrap;
}

.dense strong {
  font-size: 1.16em;
}

@media (max-width: 1140px) {
  .dense {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .topline {
    gap: 7px;
  }

  h2 {
    font-size: 1.2em;
  }
}
</style>
