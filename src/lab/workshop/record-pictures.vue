<script setup lang="ts">
import type { Trial } from './lesson-log';

import { computed, onBeforeUnmount, onDeactivated, ref, watch } from 'vue';

import { dataURLtoBlob } from '../../utils/file/base64Conver';

const props = defineProps<{
  images: string[];
  remaining: number;
  trials: Trial[];
}>();
const emit = defineEmits<{ add: [files: File[], groups: string[]] }>();
const dialog = ref<HTMLDialogElement>();
const showing = ref(false);
const selected = ref<number[]>([]);
const error = ref('');
const limit = computed(() => Math.min(2, Math.max(0, props.remaining)));

// 记录和图片共用下标。跳过缺失图片的记录，不将本地暂存中的任意地址加载为图片。
const options = computed(() =>
  props.trials
    .flatMap((trial, index) => {
      const image = props.images[index];
      if (
        !trial ||
        typeof image !== 'string' ||
        !/^data:image\/(?:png|webp);base64,[\d+/A-Za-z]+={0,2}$/.test(image) ||
        (image.length - image.indexOf(',') - 1) % 4 !== 0
      ) {
        return [];
      }
      return [{ index, image, group: trial.group, question: trial.question }];
    })
    .reverse(),
);

function open() {
  if (limit.value && options.value.length && dialog.value) {
    selected.value = [];
    error.value = '';
    showing.value = true;
    dialog.value.showModal();
  }
}
function close() {
  dialog.value?.close();
  showing.value = false;
}
onBeforeUnmount(close);
onDeactivated(close);
watch(limit, (n) => {
  if (!n) {
    close();
  } else {
    selected.value = selected.value.slice(0, n);
  }
});
function toggle(index: number) {
  error.value = '';
  if (selected.value.includes(index)) {
    selected.value = selected.value.filter((i) => i !== index);
  } else if (selected.value.length < limit.value) {
    selected.value.push(index);
  }
}
function add() {
  if (!selected.value.length || selected.value.length > limit.value) {
    return;
  }
  const files: File[] = [];
  const groups: string[] = [];
  try {
    for (const index of selected.value) {
      const entry = options.value.find((item) => item.index === index);
      if (!entry) {
        error.value = '记录已经变化，请重新选图。';
        return;
      }
      const blob = dataURLtoBlob(entry.image);
      const ext = blob.type === 'image/png' ? 'png' : 'webp';
      files.push(
        new File([blob], `实验${index + 1}.${ext}`, { type: blob.type }),
      );
      groups.push(entry.group);
    }
  } catch {
    error.value = '图片读取失败，请选择其他记录。';
    return;
  }
  close();
  emit('add', files, groups);
}
</script>
<template>
  <div v-if="options.length">
    <button
      type="button"
      :disabled="!limit"
      aria-haspopup="dialog"
      @click="open"
    >
      记录选图
    </button>
    <dialog
      ref="dialog"
      aria-label="从实验记录选图"
      @close="showing = false"
      @paste.stop
    >
      <h3>从本课实验记录选图</h3>
      <p>
        按选择顺序加入讲评，只带入实验画面和组名。还可选
        {{ limit - selected.length }} 张。
      </p>
      <div v-if="showing" class="gallery">
        <button
          v-for="item in options"
          :key="item.index"
          type="button"
          class="option"
          :aria-pressed="selected.includes(item.index)"
          :disabled="selected.length >= limit && !selected.includes(item.index)"
          @click="toggle(item.index)"
        >
          <img :src="item.image" loading="lazy" alt="" />
          <b>实验 {{ item.index + 1 }} · {{ item.group }}</b>
          <span>{{ item.question }}</span>
          <i v-if="selected.includes(item.index)">{{
            selected.indexOf(item.index) + 1
          }}</i>
        </button>
      </div>
      <div class="actions">
        <strong role="status">{{ error }}</strong>
        <button type="button" @click="close">取消</button>
        <button
          class="confirm"
          type="button"
          :disabled="!selected.length"
          @click="add"
        >
          加入讲评
        </button>
      </div>
    </dialog>
  </div>
</template>
<style scoped>
button {
  padding: 0.48em 0.82em;
  font: inherit;
  font-weight: 600;
  color: var(--ink);
  white-space: nowrap;
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button:disabled {
  cursor: default;
  opacity: 0.5;
}

button:hover:enabled,
button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

dialog {
  position: fixed;
  inset: 0;
  width: min(90vw, 62em);
  padding: 1.25em;
  margin: auto;
  color: var(--ink);
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

dialog::backdrop {
  background: rgb(15 38 37 / 50%);
}

h3,
p {
  margin: 0;
}

h3 {
  font-size: 1.32em;
}

p {
  margin: 0.5em 0 1em;
  color: var(--muted);
}

.gallery {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.8em;
  max-height: 56vh;
  overflow: auto;
}

.option {
  position: relative;
  display: grid;
  gap: 0.35em;
  padding: 0.5em;
  text-align: left;
  border-width: 2px;
}

.option img {
  display: block;
  width: 100%;
  aspect-ratio: 16/9;
  object-fit: contain;
  background: var(--sheet);
  border-radius: var(--small);
}

.option span,
.option b {
  overflow: hidden;
  text-overflow: ellipsis;
}

.option span {
  font-size: 0.94em;
  font-weight: 400;
  color: var(--muted);
}

.option i {
  position: absolute;
  top: 0.7em;
  right: 0.7em;
  display: grid;
  place-items: center;
  width: 1.9em;
  height: 1.9em;
  font-style: normal;
  color: var(--ink);
  background: var(--gold);
  border-radius: 50%;
}

.actions {
  display: flex;
  gap: 0.75em;
  align-items: center;
  margin-top: 1em;
}

strong {
  flex: 1;
  color: var(--coral);
}

.confirm {
  color: var(--ivory);
  background: var(--accent);
}
</style>
