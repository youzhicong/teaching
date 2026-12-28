<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Operation } from '../burette/model';

import { computed, onBeforeUnmount, ref } from 'vue';

import Burette from '../burette/bench.vue';
import { dropSize, limit, ml, operate, prepare, read } from '../burette/model';
import Optics from '../optics/bench.vue';
import {
  cm,
  explain,
  initialRail,
  limits,
  masks,
  observe,
  place,
  stands,
} from '../optics/model';

defineProps<{ lesson: Lesson }>();
const rail = ref(initialRail());
const image = computed(() => observe(rail.value));
const state = ref(prepare());
const result = computed(() => read(state.value));
const flowing = ref(false);
let flow = 0;
function stop() {
  clearInterval(flow);
  flowing.value = false;
}
function apply(op: Operation) {
  state.value = operate(state.value, op);
  if (result.value.end >= limit) {
    stop();
  }
}
function pour() {
  if (flowing.value || result.value.end >= limit) {
    return;
  }
  flowing.value = true;
  apply({ kind: 'dose', amount: dropSize });
  if (flowing.value) {
    flow = window.setInterval(() => {
      apply({ kind: 'dose', amount: dropSize });
    }, 150);
  }
}
onBeforeUnmount(stop);
</script>
<template>
  <div class="hands">
    <template v-if="lesson.scene === 'lens'">
      <div class="scene">
        <Optics active :rail="rail" @edit="rail = $event" />
      </div>
      <div class="adjust">
        <h2>移动光源、透镜与光屏</h2>
        <label v-for="(label, key) in stands" :key="key"
          >{{ label }} · {{ cm(rail[key]) }}
          <input
            :aria-label="label"
            type="range"
            :min="limits(rail, key)[0]"
            :max="limits(rail, key)[1]"
            step="0.5"
            :value="rail[key]"
            @input="
              rail = place(
                rail,
                key,
                ($event.target as HTMLInputElement).valueAsNumber,
              )
            "
        /></label>
        <label
          >焦距<select v-model.number="rail.f">
            <option v-for="f in [5, 10, 12, 15, 20]" :key="f" :value="f">
              {{ f }} cm
            </option>
          </select></label
        >
        <label
          >挡板<select v-model="rail.mask">
            <option v-for="(mask, key) in masks" :key="key" :value="key">
              {{ mask }}
            </option>
          </select></label
        >
        <p>物距 {{ cm(image.u) }} · 光屏到透镜 {{ cm(image.s) }}</p>
        <b>{{ image.state }} · {{ image.nature }}</b>
        <p>{{ explain(rail) }}</p>
        <button @click="rail = initialRail()">重置光具座</button>
      </div>
    </template>
    <template v-else>
      <div class="scene">
        <Burette
          active
          show
          :state="state"
          :running="flowing"
          @open="pour"
          @pause="stop"
          @shake="apply({ kind: 'shake' })"
        />
      </div>
      <div class="adjust">
        <h2>滴定管与锥形瓶</h2>
        <p>按住模拟活塞或用下方按钮控制液滴，比较滴定管读数和实际入瓶量。</p>
        <button
          @click="
            stop();
            state = prepare();
          "
        >
          重新装液
        </button>
        <button
          @click="
            stop();
            state = prepare(2);
          "
        >
          设置尖端气泡
        </button>
        <button
          @click="
            stop();
            apply({ kind: 'purge' });
          "
          :disabled="!state.air"
        >
          排气并重置
        </button>
        <button
          @click="
            stop();
            apply({ kind: 'near' });
          "
          :disabled="state.passed >= state.acid - 50"
        >
          接近等量点
        </button>
        <button
          v-for="q in [dropSize, 25, 100]"
          :key="q"
          @click="
            stop();
            apply({ kind: 'dose', amount: q });
          "
          :disabled="result.end + q > limit"
        >
          加 {{ ml(q) }}
        </button>
        <button :aria-pressed="state.auto" @click="apply({ kind: 'auto' })">
          {{ state.auto ? '关闭自动混匀' : '自动混匀' }}
        </button>
        <button :disabled="!result.pending" @click="apply({ kind: 'shake' })">
          摇匀
        </button>
        <p>初读 {{ ml(state.initial) }} · 终读 {{ ml(result.end) }}</p>
        <p>读数差 {{ ml(state.passed) }} · 实际入瓶 {{ ml(result.actual) }}</p>
        <b
          >{{ result.status }} · {{ result.color }}
          <span v-if="result.ph !== undefined">
            · pH {{ result.ph.toFixed(2) }}</span
          ></b
        >
      </div>
    </template>
  </div>
</template>
<style scoped>
.hands {
  display: grid;
  grid-template-columns: 1fr 355px;
  gap: 14px;
  padding: 12px;
  height: calc(100% - 70px);
}
.scene {
  position: relative;
  overflow: hidden;
  background: var(--wash);
  border-radius: var(--round);
}
.adjust {
  padding: 18px;
  background: var(--ivory);
  border-radius: var(--round);
  overflow: auto;
}
.adjust label,
.adjust input {
  display: block;
  width: 100%;
  accent-color: var(--accent);
}
.adjust label,
.adjust p {
  margin: 15px 0;
}
.adjust h2 {
  font-size: 21px;
}
.adjust b {
  color: var(--accent);
}
.adjust select,
.adjust button {
  display: inline-block;
  padding: 7px 9px;
  margin: 4px;
  font: inherit;
  color: var(--ink);
  background: var(--mint);
  border-radius: var(--small);
  border: 1px solid var(--line);
  cursor: pointer;
}
.adjust button:disabled {
  opacity: 0.45;
}
</style>
