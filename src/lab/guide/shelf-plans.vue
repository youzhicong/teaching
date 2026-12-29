<script setup lang="ts">
import type { ShelfPlan } from './shelf';

import { computed, ref, watch } from 'vue';

import { parsePlans, shelfLink } from './shelf';

const props = defineProps<{ available: Set<string>; picked: string[] }>();
const emit = defineEmits<{ load: [items: string[]] }>();
const name = ref('');
const link = ref('');
const status = ref('');
const storageKey = 'ganxue-diy-plans-1';
const plans = ref<ShelfPlan[]>([]);
try {
  plans.value = parsePlans(localStorage.getItem(storageKey) ?? '[]');
} catch {
  status.value = '本机未开放存储，仍可复制清单链接。';
}
const visible = computed(() =>
  plans.value.filter((p) => p.items.every((item) => props.available.has(item))),
);
watch(
  () => props.picked,
  () => {
    name.value = '';
    status.value = '';
    link.value = '';
  },
  { deep: true },
);
function persist(next: ShelfPlan[], message: string) {
  plans.value = next;
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
    status.value = message;
  } catch {
    status.value = '本机无法保存，离开前可复制清单链接。';
  }
}
function save() {
  const title = name.value.trim();
  if (!title || !props.picked.length) {
    return;
  }
  if (plans.value.some((p) => p.name === title)) {
    status.value = '已有同名清单，请换个名称。';
    return;
  }
  persist(
    [{ name: title, items: [...props.picked] }, ...plans.value],
    '已在本机保存「' + title + '」。',
  );
  name.value = '';
}
async function share() {
  const url = new URL(location.href);
  url.hash = shelfLink(props.picked);
  link.value = url.href;
  status.value = '';
  try {
    await navigator.clipboard.writeText(url.href);
    if (link.value === url.href) {
      status.value = '已复制器材清单链接。';
    }
  } catch {
    if (link.value === url.href) {
      status.value = '请手动复制清单链接。';
    }
  }
}
</script>
<template>
  <div v-if="visible.length || picked.length" class="plans">
    <form v-if="picked.length" @submit.prevent="save">
      <input
        v-model="name"
        type="text"
        maxlength="40"
        aria-label="清单名称"
        placeholder="清单名，如周三斜面实验"
      />
      <button :disabled="!name.trim()">保存到本机</button>
      <button type="button" @click="share">复制器材清单链接</button>
    </form>
    <div v-if="visible.length" class="sets">
      <b>我的清单</b>
      <div v-for="plan in visible" :key="plan.name" class="pair">
        <button
          :title="plan.items.join('、')"
          @click="emit('load', plan.items)"
        >
          {{ plan.name }} · {{ plan.items.length }} 种
        </button>
        <button
          :aria-label="`删除清单${plan.name}`"
          @click="
            persist(
              plans.filter((p) => p !== plan),
              `已删除「${plan.name}」。`,
            )
          "
        >
          ×
        </button>
      </div>
    </div>
    <p v-if="status" role="status">{{ status }}</p>
    <input
      v-if="link"
      class="address"
      :value="link"
      aria-label="器材清单链接"
      readonly
      @focus="($event.target as HTMLInputElement).select()"
    />
  </div>
</template>
<style scoped>
form,
.sets,
.pair {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  font-size: 14px;
}

form,
.sets {
  margin: 12px 0;
}

input,
button {
  min-width: 0;
  max-width: 100%;
  padding: 8px 12px;
  font: inherit;
  color: var(--ink);
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button {
  cursor: pointer;
}

button:disabled {
  cursor: default;
  opacity: 0.55;
}

button:enabled:hover {
  border-color: var(--accent);
}

.pair {
  flex-wrap: nowrap;
  gap: 0;
  max-width: 100%;
}

.pair button {
  overflow-wrap: anywhere;
  background: var(--wash);
}

.pair button:first-child {
  border-radius: var(--small) 0 0 var(--small);
}

.pair button:last-child {
  flex: none;
  border-radius: 0 var(--small) var(--small) 0;
}

p {
  margin: 6px 0;
  color: var(--accent);
}

.address {
  width: 100%;
}
</style>
