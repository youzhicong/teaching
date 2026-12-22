<script setup lang="ts">
import type { Action, Batch, Reading } from './model';

import { computed, ref, watch } from 'vue';

import { actionText, maxWater, salt } from './model';
const props = defineProps<{ batch: Batch; start?: Batch; tray: Reading }>();
const emit = defineEmits<{
  act: [Action];
  mark: [number, number?, number?];
  move: [number];
  remember: [];
  reset: [];
}>();
const dose = ref(25);
const reduction = ref(5);
const answer = ref<number | undefined>(props.batch.answer);
const recovery = ref<number | undefined>(props.batch.recovery);
const purity = ref<number | undefined>(props.batch.purity);
const room = computed(() => maxWater - props.tray.water / 100);
const last = computed(() => props.batch.steps[props.batch.cursor - 1]);
function valid(value: number, limit: number) {
  return Number.isInteger(value) && value >= 1 && value <= limit;
}
watch(
  () => props.batch,
  (b) => {
    answer.value = b.answer;
    recovery.value = b.recovery;
    purity.value = b.purity;
    if (!b.cursor) {
      dose.value = 25;
      reduction.value = 5;
    } else {
      dose.value = Math.min(25, room.value);
      reduction.value = Math.min(5, props.tray.water / 100);
    }
  },
);
</script>
<template>
  <div class="salt-controls">
    <div class="salt-row">
      <b
        >第 {{ batch.cursor }} 步 ·
        {{ last ? actionText(last) : '称取粗盐' }}</b
      >
      <button :disabled="!start && !batch.cursor" @click="emit('remember')">
        {{ start ? `取消起点 · ${start.cursor}` : '设为全班起点' }}
      </button>
      <button :disabled="!batch.cursor" @click="emit('move', batch.cursor - 1)">
        上一步
      </button>
      <button
        :disabled="batch.cursor === batch.steps.length"
        @click="emit('move', batch.cursor + 1)"
      >
        下一步
      </button>
      <button @click="emit('reset')">重新取样</button>
    </div>
    <div v-if="tray.stage === 'mix'" class="salt-row">
      <form @submit.prevent="emit('act', { kind: 'add', grams: dose })">
        <label
          >水量<input
            v-model.number="dose"
            type="number"
            aria-label="加水质量"
            min="1"
            :max="room"
            :disabled="!room"
            required
          />g</label
        >
        <button
          type="submit"
          class="salt-action"
          :disabled="!valid(dose, room)"
        >
          加水
        </button>
      </form>
      <button
        :disabled="
          !tray.water || tray.dissolved >= Math.min(tray.capacity, salt)
        "
        @click="emit('act', { kind: 'stir' })"
      >
        搅拌
      </button>
      <button
        :disabled="
          !tray.water || tray.dissolved >= Math.min(tray.capacity, salt)
        "
        @click="emit('act', { kind: 'rest' })"
      >
        静置至平衡
      </button>
      <button
        class="salt-action"
        :disabled="!tray.water"
        @click="emit('act', { kind: 'filter' })"
      >
        正常过滤
      </button>
      <button
        class="risk"
        :disabled="!tray.water"
        @click="emit('act', { kind: 'tear' })"
      >
        破纸过滤
      </button>
      <button
        class="risk"
        :disabled="!tray.water"
        @click="emit('act', { kind: 'dish' })"
      >
        跳过过滤
      </button>
    </div>
    <div v-else-if="tray.stage === 'filter'" class="salt-row">
      <b>{{ tray.torn ? '破损滤纸' : '完整滤纸' }}</b>
      <button v-if="tray.torn" @click="emit('act', { kind: 'filter' })">
        换纸重滤
      </button>
      <button
        v-else
        :disabled="room < 5"
        @click="emit('act', { kind: 'rinse' })"
      >
        用 5 g 水洗涤滤渣
      </button>
      <button class="salt-action" @click="emit('act', { kind: 'dish' })">
        移入蒸发皿
      </button>
    </div>
    <form
      v-else-if="!tray.done"
      class="salt-row"
      @submit.prevent="emit('act', { kind: 'evaporate', grams: reduction })"
    >
      <b>剩余水 {{ tray.water / 100 }} g</b>
      <label
        >蒸发<input
          v-model.number="reduction"
          type="number"
          aria-label="蒸发水量"
          min="1"
          :max="tray.water / 100"
          required
        />g</label
      >
      <button
        class="salt-action"
        type="submit"
        :disabled="!valid(reduction, tray.water / 100)"
      >
        模拟蒸发
      </button>
      <button
        type="button"
        @click="emit('act', { kind: 'evaporate', grams: tray.water / 100 })"
      >
        除尽余水
      </button>
    </form>
    <form
      v-else
      class="salt-row"
      @submit.prevent="
        answer !== undefined && emit('mark', answer, recovery, purity)
      "
    >
      <label
        >干样中的盐<input
          type="number"
          aria-label="干样中食盐质量"
          v-model.number="answer"
          min="0"
          max="100"
          step="0.01"
          required
          placeholder="填数值"
        />g</label
      >
      <label
        >回收率<input
          v-model.number="recovery"
          type="number"
          aria-label="食盐回收率"
          step="0.1"
          min="0"
          max="100"
          placeholder="选填"
          title="按百分数填写，保留一位小数"
        />%</label
      >
      <label
        >纯度<input
          v-model.number="purity"
          type="number"
          aria-label="干样纯度"
          step="0.1"
          min="0"
          max="100"
          placeholder="选填"
          title="按百分数填写，保留一位小数"
        />%</label
      >
      <button
        class="salt-action"
        type="submit"
        :disabled="
          !Number.isFinite(answer) ||
          (answer === batch.answer &&
            recovery === batch.recovery &&
            purity === batch.purity)
        "
      >
        核对答案
      </button>
    </form>
  </div>
</template>
<style scoped>
.salt-controls {
  display: grid;
  gap: 9px;
  padding: 12px 16px;
}

.salt-row,
form,
label {
  display: flex;
  gap: 8px;
  align-items: center;
  white-space: nowrap;
}

.salt-row {
  justify-content: center;
}

b {
  flex: 1;
  color: var(--accent);
}

label {
  font-weight: 600;
}

button,
input {
  padding: 7px 11px;
  font: inherit;
  font-weight: 600;
  color: var(--ink);
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

button {
  cursor: pointer;
}

button.salt-action {
  color: var(--ivory);
  background: var(--accent);
}

button.risk {
  color: rgb(141 58 24);
  background: rgb(255 238 219);
}

button:hover:enabled {
  box-shadow: 0 0 0 2px var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.46;
}

input {
  width: 5.6em;
  color: var(--accent);
}

@media (max-width: 1350px), (max-height: 775px) {
  .salt-controls {
    gap: 6px;
    padding: 8px 11px;
  }

  .salt-row,
  form,
  label {
    gap: 6px;
  }

  button,
  input {
    padding: 5px 8px;
  }
}

@media (max-width: 1130px) {
  .salt-controls {
    font-size: 14px;
  }

  .salt-row,
  form,
  label {
    gap: 4px;
  }

  button,
  input {
    padding: 5px;
  }

  input {
    width: 4.8em;
  }
}
</style>
