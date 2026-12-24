<script setup lang="ts">
import type { Mission, Work } from './model';

import { computed, onDeactivated, ref, watch } from 'vue';

import { useIntervalFn } from '@vueuse/core';

import { numberText } from '../course/topic';
import { plants, randomCells } from './cases';
import { equilibrium } from './model';

const props = defineProps<{
  readonly: boolean;
  reveal: boolean;
  task: Mission;
}>();
const w = defineModel<Work>({ required: true });
const mixed = computed(() => equilibrium(props.task.scene, w.value));
const phase = ref(0);
const { pause, resume, isActive } = useIntervalFn(
  () => {
    phase.value++;
    if (phase.value >= 100) {
      pause();
    }
  },
  45,
  { immediate: false },
);
function play() {
  if (isActive.value) {
    pause();
    return;
  }
  if (phase.value >= 100) {
    phase.value = 0;
  }
  resume();
}
onDeactivated(pause);
watch([() => w.value.a, () => w.value.b], () => {
  pause();
  phase.value = 0;
});
const fraction = computed(() =>
  props.readonly ? Number(props.reveal) : phase.value / 100,
);
const b = computed(
  () => mixed.value.b + (mixed.value.target - mixed.value.b) * fraction.value,
);
const a = computed(() => mixed.value.total - b.value);
const rates = computed(() => {
  const difference = mixed.value.k * a.value - b.value;
  if (Math.abs(difference) < 1e-7) {
    return '正逆速率相等';
  }
  return difference > 0 ? '正反应较快 →' : '← 逆反应较快';
});
const progress = computed(() => b.value / mixed.value.total);
const cells = Array.from({ length: 16 }, (_, i) => i);
const shades = ['var(--accent)', 'var(--orange)', 'var(--blue)'];
function toggle(i: number) {
  if (props.readonly) {
    return;
  }
  const marks = w.value.marks;
  if (marks.includes(i)) {
    w.value.marks = marks.filter((n) => n !== i);
  } else {
    w.value.marks = [...marks.slice(-3), i];
  }
}
function dense() {
  w.value.marks = [...cells]
    .sort(
      (i, j) =>
        plants(j, w.value.version).length - plants(i, w.value.version).length,
    )
    .slice(0, 4);
}
</script>
<template>
  <div v-if="task.kind === 'field'" class="meadow">
    <div class="grid">
      <button
        v-for="i in cells"
        :key="i"
        class="cell"
        :aria-label="`样方 ${i + 1}`"
        :aria-pressed="w.marks.includes(i)"
        @click="toggle(i)"
      >
        <small>{{ i + 1 }}</small>
        <svg viewBox="0 0 134 66" aria-hidden="true">
          <g
            v-for="(species, k) in plants(i, w.version)"
            :key="k"
            :transform="`translate(${18 + (k % 5) * 24 + ((k * i) % 7)},${
              18 + Math.floor(k / 5) * 31 + ((i + k) % 5)
            })`"
            :fill="shades[task.scene === 'population' ? 0 : species]"
          >
            <g v-if="task.scene === 'population' || species === 0">
              <ellipse rx="4" ry="10" transform="rotate(-35) translate(0 -3)" />
              <ellipse rx="4" ry="9" transform="rotate(42) translate(2 -3)" />
            </g>
            <path
              v-else-if="species === 1"
              d="M0 -10L3 -4L10 -4L5 1L7 9L0 5L-7 9L-5 1L-10 -4L-3 -4Z"
            />
            <g v-else>
              <circle r="8" />
              <circle r="3" fill="white" />
            </g>
          </g>
        </svg>
      </button>
    </div>
    <div class="legend">
      <b>样地 {{ w.version + 1 }} · 每格 1 m²</b>
      <p v-if="task.scene === 'population'">
        本次只调查一种草本。每个双叶图案表示一株。
      </p>
      <p v-else>绿色双叶、橙色星形、蓝色圆环各代表一种草本。一个图案是一株。</p>
      <b>已选 {{ w.marks.length }} / 4 格</b>
      <button @click="w.marks = randomCells()">随机抽四格</button>
      <button @click="dense">只挑最密处</button>
      <button @click="w.marks = []">清除选择</button>
    </div>
  </div>
  <div v-else class="reaction">
    <svg
      viewBox="0 0 840 324"
      aria-label="可逆反应的两种成分比例及正逆反应速率"
    >
      <rect width="840" height="324" rx="18" fill="var(--paper)" />
      <text x="36" y="39" font-weight="bold">A ⇌ B · K = {{ mixed.k }}</text>
      <text x="809" y="39" text-anchor="end">
        总浓度 {{ numberText(mixed.total) }} mol/L
      </text>
      <rect
        x="33"
        y="64"
        width="350"
        height="207"
        rx="12"
        fill="var(--ivory)"
        stroke="var(--line)"
        stroke-width="2"
      />
      <g
        v-for="i in 80"
        :key="i"
        :transform="`translate(${54 + ((i - 1) % 10) * 34},${
          85 + Math.floor((i - 1) / 10) * 24
        })`"
      >
        <circle
          r="8.3"
          :fill="
            (i * 37) % 80 < Math.round(progress * 80)
              ? 'var(--orange)'
              : 'var(--accent)'
          "
        />
      </g>
      <text x="36" y="304" fill="var(--accent)">A {{ numberText(a) }}</text>
      <text x="200" y="304" fill="var(--orange)">B {{ numberText(b) }}</text>
      <text x="440" y="86">正反应相对速率</text>
      <rect x="440" y="101" width="353" height="26" rx="9" fill="var(--line)" />
      <rect
        x="440"
        y="101"
        :width="
          (353 * a * mixed.k) /
          Math.max(mixed.k * mixed.a, mixed.b, mixed.target)
        "
        height="26"
        rx="9"
        fill="var(--accent)"
      />
      <text x="440" y="172">逆反应相对速率</text>
      <rect x="440" y="187" width="353" height="26" rx="9" fill="var(--line)" />
      <rect
        x="440"
        y="187"
        :width="(353 * b) / Math.max(mixed.k * mixed.a, mixed.b, mixed.target)"
        height="26"
        rx="9"
        fill="var(--orange)"
      />
      <text x="440" y="262">反应商 Q = {{ numberText(b / a) }}</text>
      <text x="440" y="301">{{ rates }}</text>
    </svg>
    <div class="playback">
      <button @click="play">{{ isActive ? '暂停推演' : '播放推演' }}</button>
      <label
        >趋近平衡
        <input
          v-model.number="phase"
          @input="pause()"
          aria-label="平衡进度"
          type="range"
          min="0"
          max="100"
        />
        {{ Math.round(fraction * 100) }}%</label
      >
    </div>
    <p v-if="readonly">
      {{ reveal ? '平衡状态' : '初始状态' }} · 圆点表示组分占比
    </p>
    <p v-else>
      拖动进度查看浓度变化。进度表示已完成的净转化比例，圆点表示组分占比。采用一级可逆反应示意模型，横向条带按同一尺度显示。
    </p>
  </div>
</template>
<style scoped>
.meadow {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 26%;
  gap: 18px;
  align-items: center;
}

.grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 5px;
}

.grid .cell {
  position: relative;
  padding: 4px 0;
  background: var(--paper);
  border: 2px solid transparent;
}

.cell[aria-pressed='true'] {
  background: var(--mint);
  border-color: var(--accent);
}

.cell small {
  position: absolute;
  top: 1px;
  left: 3px;
  font-size: 0.73em;
}

.legend,
.reaction {
  display: grid;
  gap: 12px;
}

.playback {
  display: flex;
  gap: 1em;
  align-items: center;
}

.playback label {
  flex: 1;
}

.playback button {
  padding: 0.35em 0.7em;
  font-size: 0.93em;
}

text {
  font-size: 21px;
}

text:not([fill]) {
  fill: currentcolor;
}

@media (max-width: 1120px) {
  .legend {
    gap: 6px;
    font-size: 14px;
  }

  .meadow {
    gap: 9px;
  }
}
</style>
