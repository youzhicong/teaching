<script setup lang="ts">
import type { Supply } from './kits';

import { ref } from 'vue';

import { describeItem } from './inventory';
import ItemIcon from './item-icon.vue';

const props = defineProps<{ chosen: string[]; items: Supply[] }>();
const emit = defineEmits<{ pick: [name: string] }>();
const order = ref([...props.items]);
const selected = ref('');
const held = ref('');
const over = ref('');
let start: undefined | { x: number; y: number };
function down(event: PointerEvent, item: string) {
  if (event.button !== 0 || !props.chosen.includes(item)) {
    return;
  }
  const el = event.currentTarget as HTMLButtonElement;
  el.setPointerCapture(event.pointerId);
  start = { x: event.clientX, y: event.clientY };
  held.value = item;
}
function move(event: PointerEvent) {
  if (
    !start ||
    Math.hypot(start.x - event.clientX, start.y - event.clientY) < 6
  ) {
    return;
  }
  const el = document
    .elementFromPoint(event.clientX, event.clientY)
    ?.closest<HTMLElement>('[data-piece]');
  over.value = el?.dataset.piece ?? '';
}
function clear() {
  held.value = '';
  over.value = '';
  start = undefined;
}
function swap(a: string, b: string) {
  const i = order.value.findIndex((it) => it.name === a);
  const j = order.value.findIndex((it) => it.name === b);
  const left = order.value[i];
  const right = order.value[j];
  if (left && right) {
    order.value[i] = right;
    order.value[j] = left;
  }
}
function up() {
  if (held.value && over.value && held.value !== over.value) {
    swap(held.value, over.value);
  }
  clear();
}
function shift(item: string, step: number) {
  const i = order.value.findIndex((it) => it.name === item);
  const target = order.value[i + step];
  if (target) {
    swap(item, target.name);
  }
}
function inspect(item: string) {
  selected.value = item;
  if (!props.chosen.includes(item)) {
    emit('pick', item);
  }
}
</script>
<template>
  <div class="tray">
    <p>
      点虚线位置添加器材，点已放好的器材查看用途。可拖动换位，排布不改变模拟结果。
    </p>
    <div class="slots">
      <button
        v-for="item in order"
        :key="item.name"
        :data-piece="item.name"
        :class="{
          placed: chosen.includes(item.name),
          active: over === item.name || selected === item.name,
        }"
        :aria-label="(chosen.includes(item.name) ? '查看' : '添加') + item.name"
        @pointerdown="down($event, item.name)"
        @pointermove="move"
        @pointerup="up"
        @pointercancel="clear"
        @click="inspect(item.name)"
        @keydown.left.prevent="shift(item.name, -1)"
        @keydown.right.prevent="shift(item.name, 1)"
      >
        <ItemIcon :name="item.name" /><span
          >{{ item.name }}<b v-if="item.count > 1"> × {{ item.count }}</b></span
        >
      </button>
    </div>
    <div v-if="selected" class="description">
      <p>
        <b>{{ selected }}</b> · {{ describeItem(selected).hint }}
      </p>
      <button @click="emit('pick', selected)">
        {{ chosen.includes(selected) ? '取下' : '放上' }}
      </button>
    </div>
  </div>
</template>
<style scoped>
.tray {
  padding: 14px;
  background: linear-gradient(145deg, var(--wash), var(--mint));
  font-size: 14px;
}
.tray p {
  color: var(--muted);
  margin: 0;
}
.slots {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 112px), 1fr));
  gap: 10px;
  margin: 14px 0;
  align-content: center;
  min-height: 240px;
}
.tray button {
  font: inherit;
  color: var(--ink);
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
  cursor: pointer;
}
.slots button {
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 6px;
  min-height: 108px;
  user-select: none;
  padding: 8px 4px;
}
.slots button:not(.placed) {
  background: transparent;
  border: 1px dashed var(--muted);
}
.slots button:not(.placed) svg {
  opacity: 0.35;
  filter: grayscale(1);
}
.slots button.placed {
  touch-action: none;
  cursor: grab;
  box-shadow: 0 3px 5px rgb(18 66 58/9%);
}
.slots button.active,
.slots button:hover {
  outline: 2px solid var(--accent);
}
.slots svg {
  width: clamp(44px, 4.6vw, 68px);
  height: auto;
}
.slots b,
.description b {
  color: var(--accent);
}
.description {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.description button {
  padding: 6px 10px;
  white-space: nowrap;
}
@media (max-width: 650px) {
  .slots {
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
  }
  .slots button {
    min-height: 86px;
    font-size: 13px;
  }
}
</style>
