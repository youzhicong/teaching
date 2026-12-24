<script setup lang="ts">
import type { Region } from './bench-snapshot';

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { useElementSize } from '@vueuse/core';

import { cropPixels, whole } from './bench-snapshot';
const props = defineProps<{ initial: Region; src: string }>();
const emit = defineEmits<{ cancel: []; confirm: [box: Region] }>();
const corners = ['nw', 'ne', 'se', 'sw'] as const;
type Mode = 'move' | 'new' | (typeof corners)[number];
interface Drag {
  id: number;
  mode: Mode;
  start: { x: number; y: number };
  before: Region;
}
const dialog = ref<HTMLDialogElement>();
const stage = ref<HTMLDivElement>();
const image = ref<HTMLImageElement>();
const { width, height } = useElementSize(stage);
const size = ref({ width: 0, height: 0 });
const ready = computed(() => size.value.width > 0 && size.value.height > 0);
const failed = ref(false);
const box = ref<Region>({ ...whole });
const redraw = ref(false);
const drag = ref<Drag>();
const dimensions = computed(() => {
  if (!ready.value) {
    return '框选截图';
  }
  const area = cropPixels(box.value, size.value.width, size.value.height);
  return area.width + ' × ' + area.height + ' px';
});

// 工具条放在图片之外。选区使用原图的归一化坐标，切换全屏时保持相同范围。
const frameStyle = computed(() => {
  if (!ready.value) {
    return { width: '0px', height: '0px' };
  }
  const scale = Math.min(
    width.value / size.value.width,
    height.value / size.value.height,
  );
  return {
    width: size.value.width * scale + 'px',
    height: size.value.height * scale + 'px',
  };
});
const boxStyle = computed(() => ({
  left: box.value.x * 100 + '%',
  top: box.value.y * 100 + '%',
  width: box.value.width * 100 + '%',
  height: box.value.height * 100 + '%',
}));

function limit(n: number, min: number, max = 1) {
  return Math.min(max, Math.max(min, n));
}
function fit(region: Region): Region {
  const w = limit(region.width, Math.min(1, 32 / size.value.width));
  const h = limit(region.height, Math.min(1, 32 / size.value.height));
  return {
    x: limit(region.x, 0, 1 - w),
    y: limit(region.y, 0, 1 - h),
    width: w,
    height: h,
  };
}
function preset(region: Region) {
  redraw.value = false;
  box.value = fit(region);
  stage.value?.focus();
}
function loaded(event: Event) {
  const img = event.target as HTMLImageElement;
  size.value = { width: img.naturalWidth, height: img.naturalHeight };
  preset(props.initial);
}
function point(event: PointerEvent) {
  const rect = image.value?.getBoundingClientRect();
  if (!rect?.width || !rect.height) {
    return;
  }
  return {
    x: (event.clientX - rect.left) / rect.width,
    y: (event.clientY - rect.top) / rect.height,
  };
}
function begin(event: PointerEvent, mode: Mode) {
  if (!ready.value || drag.value || event.button !== 0) {
    return;
  }
  const start = point(event);
  if (!start) {
    return;
  }
  stage.value?.focus();
  stage.value?.setPointerCapture(event.pointerId);
  drag.value = {
    id: event.pointerId,
    mode: redraw.value ? 'new' : mode,
    before: { ...box.value },
    start,
  };
}
function trace(event: PointerEvent) {
  const state = drag.value;
  const end = point(event);
  if (!state || event.pointerId !== state.id || !end) {
    return;
  }
  const { mode, before, start } = state;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (mode === 'move') {
    box.value = fit({ ...before, x: before.x + dx, y: before.y + dy });
    return;
  }
  if (mode === 'new') {
    const x = limit(end.x, 0);
    const y = limit(end.y, 0);
    if (
      Math.abs(dx) * size.value.width < 4 &&
      Math.abs(dy) * size.value.height < 4
    ) {
      box.value = before;
      return;
    }
    box.value = fit({
      x: Math.min(x, start.x),
      y: Math.min(y, start.y),
      width: Math.abs(x - start.x),
      height: Math.abs(y - start.y),
    });
    return;
  }
  // 按下手柄时可能偏离角点，始终用相对位移，固定对角。
  const west = mode.endsWith('w');
  const north = mode.startsWith('n');
  const right = before.x + before.width;
  const bottom = before.y + before.height;
  const w = limit(
    before.width + (west ? -dx : dx),
    Math.min(1, 32 / size.value.width),
    west ? right : 1 - before.x,
  );
  const h = limit(
    before.height + (north ? -dy : dy),
    Math.min(1, 32 / size.value.height),
    north ? bottom : 1 - before.y,
  );
  box.value = {
    x: west ? right - w : before.x,
    y: north ? bottom - h : before.y,
    width: w,
    height: h,
  };
}
function finish(event: PointerEvent) {
  if (!drag.value || drag.value.id !== event.pointerId) {
    return;
  }
  if (event.type === 'pointerup') {
    trace(event);
    redraw.value = false;
  } else {
    box.value = drag.value.before;
  }
  drag.value = undefined;
}
function confirm() {
  if (ready.value && !drag.value) {
    emit('confirm', fit(box.value));
  }
}
function keydown(event: KeyboardEvent) {
  if (event.isComposing || (event.repeat && event.key === 'Enter')) {
    return;
  }
  if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault();
    confirm();
    return;
  }
  if (!ready.value || drag.value || !event.key.startsWith('Arrow')) {
    return;
  }
  event.preventDefault();
  const step = event.shiftKey ? 10 : 1;
  const offset = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1;
  const delta = step * offset;
  if (['ArrowLeft', 'ArrowRight'].includes(event.key)) {
    box.value = fit({
      ...box.value,
      x: box.value.x + delta / size.value.width,
    });
  } else {
    box.value = fit({
      ...box.value,
      y: box.value.y + delta / size.value.height,
    });
  }
}
watch(
  () => props.src,
  () => {
    drag.value = undefined;
    failed.value = false;
    size.value = { width: 0, height: 0 };
  },
);
onMounted(() => {
  dialog.value?.showModal();
  stage.value?.focus();
});
onBeforeUnmount(() => dialog.value?.close());
</script>
<template>
  <dialog
    ref="dialog"
    class="capture-region"
    aria-label="框选课堂画面"
    @cancel.prevent="emit('cancel')"
    @keydown.stop="keydown"
    @paste.stop.prevent
  >
    <div
      ref="stage"
      class="crop-stage"
      tabindex="-1"
      @pointermove="trace"
      @pointerup="finish"
      @pointercancel="finish"
      @lostpointercapture="finish"
    >
      <div
        v-if="!failed"
        class="crop-frame"
        :style="frameStyle"
        :class="{ redraw }"
      >
        <img
          ref="image"
          :src="src"
          class="crop-image"
          draggable="false"
          alt="当前课堂画面"
          @load="loaded"
          @error="failed = true"
          @pointerdown.prevent="begin($event, 'new')"
        />
        <div
          v-if="ready"
          class="crop-box"
          :style="boxStyle"
          @pointerdown.prevent="begin($event, 'move')"
        >
          <i
            v-for="corner in corners"
            :key="corner"
            :data-corner="corner"
            @pointerdown.stop.prevent="begin($event, corner)"
          ></i>
        </div>
      </div>
      <p v-if="failed" role="alert">无法读取画面，请取消后重新截图。</p>
      <p v-else-if="!ready" role="status">正在读取课堂画面…</p>
    </div>
    <footer>
      <div class="instructions">
        <b>{{ dimensions }}</b>
        <span>{{
          redraw ? '在图片任意位置拖出新框' : '拖框移动 · 拉角缩放 · 方向键微调'
        }}</span>
      </div>
      <button :disabled="!ready" @click="preset(props.initial)">
        推荐区域
      </button>
      <button :disabled="!ready" @click="preset(whole)">整张</button>
      <button
        :disabled="!ready"
        :aria-pressed="redraw"
        @click="redraw = !redraw"
      >
        重新框选
      </button>
      <button class="cancel" aria-label="取消截图" @click="emit('cancel')">
        取消截图 <kbd>Esc</kbd>
      </button>
      <button
        class="accept"
        aria-label="加入讲评"
        :disabled="!ready || !!drag"
        @click="confirm"
      >
        加入讲评 <kbd>Enter</kbd>
      </button>
    </footer>
  </dialog>
</template>
<style scoped>
.capture-region {
  --shade: rgb(5 24 30 / 65%);
  --edge: rgb(89 241 205);

  position: fixed;
  inset: 0;
  z-index: 1000;
  box-sizing: border-box;
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  width: 100%;
  max-width: none;
  height: 100%;
  max-height: none;
  padding: 0;
  margin: 0;
  overflow: hidden;
  font: inherit;
  font-size: clamp(15px, 1.06vw, 20px);
  color: var(--ink);
  background: rgb(12 32 38);
  border: 0;
}

.crop-stage {
  display: grid;
  place-items: center;
  min-width: 0;
  min-height: 0;
  padding: 14px;
  overflow: hidden;
  color: var(--ivory);
  touch-action: none;
  user-select: none;
  outline: none;
}

.crop-frame {
  position: relative;
  overflow: clip;
  overflow-clip-margin: 11px;
}

.crop-image {
  display: block;
  width: 100%;
  height: 100%;
  cursor: crosshair;
}

.crop-box {
  position: absolute;
  cursor: move;
  outline: 2px solid var(--edge);
  box-shadow: 0 0 0 150vmax var(--shade);
}

.crop-box i {
  position: absolute;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
}

.crop-box i::after {
  width: 11px;
  height: 11px;
  content: '';
  background: var(--ivory);
  border: 2px solid var(--accent);
  border-radius: 50%;
  box-shadow: 0 1px 3px var(--shade);
}

.crop-box i:hover::after {
  background: var(--edge);
}

[data-corner^='n'] {
  top: -12px;
}

[data-corner^='s'] {
  bottom: -12px;
}

[data-corner$='w'] {
  left: -12px;
}

[data-corner$='e'] {
  right: -12px;
}

[data-corner='ne'],
[data-corner='sw'] {
  cursor: nesw-resize;
}

[data-corner='nw'],
[data-corner='se'] {
  cursor: nwse-resize;
}

.redraw .crop-box {
  pointer-events: none;
}

footer {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6em;
  align-items: center;
  justify-content: center;
  padding: 0.75em 1.3em;
  background: var(--ivory);
}

.instructions {
  display: grid;
  gap: 0.1em;
  min-width: 14em;
  margin-right: 1.1em;
}

.instructions b {
  font-variant-numeric: tabular-nums;
  color: var(--accent);
}

.instructions span {
  font-size: 0.9em;
  color: var(--muted);
}

button {
  display: inline-flex;
  gap: 0.5em;
  align-items: center;
  padding: 0.58em 0.9em;
  font: inherit;
  font-weight: 600;
  color: inherit;
  white-space: nowrap;
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button:hover:enabled,
button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.5;
}

.cancel {
  margin-left: 0.8em;
}

.accept {
  color: var(--ivory);
  background: var(--accent);
  border-color: var(--accent);
}

.accept:hover:enabled {
  color: var(--ivory);
  background: var(--ink);
}

kbd {
  padding: 0 0.4em;
  font: inherit;
  font-size: 0.8em;
  border: 1px solid currentcolor;
  border-radius: 0.35em;
  opacity: 0.8;
}

@media (max-width: 1020px) {
  footer {
    gap: 0.4em;
    padding-inline: 0.7em;
  }

  .cancel,
  .instructions {
    margin: 0;
  }

  button {
    padding-inline: 0.65em;
  }
}
</style>
