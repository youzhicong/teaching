<script setup lang="ts">
import type { Experiment } from './experiment';

import { computed } from 'vue';

import NumberControl from './number-control.vue';
import {
  describeModel,
  directionLabels,
  measuredSection,
  moveModel,
} from './observation';
import Stage from './stage.vue';

const props = defineProps<{ initial: Experiment; task: number }>();
const model = defineModel<Experiment>({ required: true });
const section = computed(() => measuredSection(model.value));
const info = computed(() => describeModel(model.value));
const setting = computed(() =>
  model.value.geometry ? model.value.position : model.value.right.distance,
);
function adjust(value: number) {
  model.value = moveModel(model.value, value);
}
function distance(side: number, value: number) {
  if (side === 1) {
    adjust(value);
  } else if (!props.task) {
    patch({ left: { ...model.value.left, distance: value } });
  }
}
function patch(next: Partial<Experiment>) {
  model.value = { ...model.value, ...next };
}
function changeDirection(direction: Experiment['direction']) {
  patch({ direction, split: false });
}
</script>
<template>
  <section class="experiment-board">
    <div class="scene">
      <Stage
        :geometry="model.geometry"
        :section="section"
        :position="model.position"
        :extras="{
          open: model.open,
          labels: model.labels,
          split: model.split,
          sphere: model.sphere,
          trace: 1,
        }"
        :left="model.left"
        :right="model.right"
        :arrows="model.arrows"
        :yaw="model.yaw"
        :pitch="model.pitch"
        :zoom="model.zoom"
        @rotate="(yaw, pitch) => patch({ yaw, pitch })"
        @scale="
          (delta) =>
            patch({ zoom: Math.max(0.62, Math.min(1.55, model.zoom + delta)) })
        "
        @move="adjust"
        @distance="distance"
      />
      <strong class="shape">{{ info.label }}</strong>
      <button type="button" class="restore" @click="model = initial">
        还原题目
      </button>
      <div class="hint">
        {{ model.geometry ? '拖橙色面切割' : '拖右侧钩码换位置' }} ·
        拖空白处旋转
      </div>
    </div>
    <div class="tools">
      <div class="readings">
        <b>{{ info.setting }}</b><span>{{ info.result }}</span>
      </div>
      <div class="track">
        <input
          type="range"
          :aria-label="model.geometry ? '移动截面' : '移动右侧钩码'"
          :min="model.geometry ? -92 : 1"
          :max="model.geometry ? 92 : 6"
          :value="setting"
          @input="adjust(($event.target as HTMLInputElement).valueAsNumber)"
        />
        <NumberControl
          :label="model.geometry ? '输入实验偏移' : '输入右侧格数'"
          :value="setting"
          :unit="model.geometry ? '%' : '格'"
          :min="model.geometry ? -92 : 1"
          :max="model.geometry ? 92 : 6"
          @change="adjust"
        />
      </div>
      <div class="options" v-if="model.geometry">
        <template v-if="!task">
          <button
            type="button"
            v-for="(label, d) in directionLabels"
            :key="d"
            :aria-pressed="model.direction === d"
            @click="changeDirection(d)"
          >
            {{ label }}
          </button>
        </template>
        <button type="button" @click="adjust(0)">回中心</button>
        <button
          type="button"
          :aria-pressed="model.open"
          @click="patch({ open: !model.open, sphere: false, split: false })"
        >
          {{ model.open ? '合起来' : '分开看' }}
        </button>
      </div>
      <div class="options" v-else>
        <span v-if="task">左侧固定 · 每格 1 cm</span>
        <label v-else
          >左侧
          <NumberControl
            label="输入左侧格数"
            unit="格"
            :value="model.left.distance"
            :min="1"
            :max="6"
            @change="distance(0, $event)"
        /></label>
        <button
          type="button"
          :aria-pressed="model.arrows"
          @click="patch({ arrows: !model.arrows })"
        >
          受力标记
        </button>
      </div>
    </div>
  </section>
</template>
<style scoped>
.experiment-board {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

.scene {
  position: relative;
  flex: 1;
  min-height: clamp(250px, 39dvh, 460px);
  background-color: rgb(250 248 239);
  background-image:
    linear-gradient(rgb(13 94 87/7%) 1px, transparent 1px),
    linear-gradient(90deg, rgb(13 94 87/7%) 1px, transparent 1px),
    radial-gradient(ellipse at center, rgb(255 255 255), rgb(232 244 235/60%));
  background-size:
    20px 20px,
    20px 20px,
    auto;
}

.shape,
.restore,
.hint {
  position: absolute;
  top: 12px;
  padding: 7px 11px;
  font-size: 13px;
  line-height: 1.3;
  color: var(--ink);
  background: rgb(255 255 255/93%);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

.shape {
  left: 12px;
  pointer-events: none;
}

.shape::before {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 6px;
  content: '';
  background: var(--amber);
  border-radius: 50%;
}

.restore {
  right: 12px;
  color: var(--accent);
}

.hint {
  top: auto;
  bottom: 8px;
  left: 50%;
  padding: 4px 10px;
  font-size: 12px;
  white-space: nowrap;
  pointer-events: none;
  transform: translateX(-50%);
}

.tools {
  display: grid;
  gap: 10px;
  padding: 15px;
}

.readings,
.track,
.options,
.options label {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
}

.readings {
  flex-wrap: wrap;
}

.readings span {
  color: var(--accent);
}

.track input {
  flex: 1;
  min-width: 0;
  height: 28px;
  accent-color: var(--accent);
  cursor: pointer;
}

.options button {
  flex: auto;
  min-height: 34px;
  padding: 4px 6px;
  white-space: nowrap;
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.options button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

@media (max-width: 550px) {
  .tools {
    gap: 6px;
    padding: 10px;
  }

  .readings,
  .options {
    gap: 4px;
    font-size: 12px;
  }

  .options {
    flex-wrap: wrap;
  }

  .options button {
    padding: 4px;
  }

  .scene {
    min-height: clamp(232px, 34dvh, 325px);
  }
}
</style>
