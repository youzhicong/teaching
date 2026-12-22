<script setup lang="ts">
import type { Board, Goal } from './board';

import { faultBoard, goals, layout, removeWire, wireName } from './board';

const props = defineProps<{ board: Board; canUndo: boolean; scene: string }>();
const emit = defineEmits<{
  edit: [b: Board];
  goal: [goal: Goal];
  remember: [];
  restore: [];
  slide: [value: number];
  undo: [];
}>();
const cutting = defineModel<boolean>('cutting');
const showCurrent = defineModel<boolean>('showCurrent');
const highlight = defineModel<number>('highlight', { required: true });
function preset(e: Event) {
  const menu = e.target as HTMLSelectElement;
  const b = props.board;
  switch (menu.value) {
    case 'clear':
      emit('edit', { ...b, wires: [], closed: false });
      break;
    case 'example':
      emit('edit', {
        ...b,
        wires: layout(b.goal, props.scene).wires,
        closed: false,
      });
      break;
    case 'restore':
      emit('restore');
      break;
    case 'save':
      emit('remember');
      break;
    default:
      emit('edit', faultBoard(b, Number(menu.value)));
  }
  cutting.value = false;
  menu.value = '';
}
</script>
<template>
  <div class="circuit-controls">
    <div class="wire-row">
      <select
        aria-label="接线任务"
        :value="board.goal"
        @change="
          emit('goal', ($event.target as HTMLSelectElement).value as Goal)
        "
      >
        <option v-for="(goal, key) in goals" :key="key" :value="key">
          {{ goal[0] }}
        </option>
      </select>
      <select aria-label="布置电路" @change="preset">
        <option disabled value="" selected>布置电路</option>
        <option value="clear">从空台接线</option>
        <option value="example">参考接法</option>
        <optgroup label="设置故障">
          <option value="0">断开一根导线</option>
          <option value="1">短接甲灯</option>
          <option value="2">电流表反接</option>
          <option value="3">电压表串联</option>
        </optgroup>
        <optgroup label="分组任务">
          <option value="save">设为起点</option>
          <option value="restore">恢复起点</option>
        </optgroup>
      </select>
      <button
        class="empty-desk"
        @click="
          cutting = false;
          emit('edit', { ...board, wires: [], closed: false });
        "
      >
        空台接线
      </button>
      <button @click="emit('undo')" :disabled="!canUndo">撤销</button>
      <button
        :aria-pressed="cutting"
        @click="
          cutting = !cutting;
          highlight = -1;
        "
      >
        {{ cutting ? '结束拆线' : '拆线' }}
      </button>
      <button :aria-pressed="showCurrent" @click="showCurrent = !showCurrent">
        {{ showCurrent ? '隐藏电流' : '看电流' }}
      </button>
      <button
        class="knife"
        @click="emit('edit', { ...board, closed: !board.closed })"
      >
        {{ board.closed ? '断开开关' : '闭合开关' }}
      </button>
    </div>
    <div class="wire-row" v-if="cutting">
      <select aria-label="选择导线" v-model.number="highlight">
        <option :value="-1">选择要拆除的导线</option>
        <option v-for="(line, i) in board.wires" :value="i" :key="i">
          {{ i + 1 }} · {{ wireName(line) }}
        </option>
      </select>
      <button
        :disabled="highlight < 0"
        @click="emit('edit', removeWire(board, highlight))"
      >
        拆除所选
      </button>
    </div>
    <div class="wire-row" v-else>
      <label
        >电源<select
          aria-label="电源电压"
          :value="board.volts"
          @change="
            emit('edit', {
              ...board,
              volts: Number(($event.target as HTMLSelectElement).value),
            })
          "
        >
          <option v-for="v in [1.5, 3, 4.5, 6]" :key="v" :value="v">
            {{ v }} V
          </option>
        </select></label
      >
      <label
        >乙灯<select
          aria-label="乙灯电阻"
          :value="board.second"
          @change="
            emit('edit', {
              ...board,
              second: Number(($event.target as HTMLSelectElement).value),
              closed: false,
            })
          "
        >
          <option v-for="r in [5, 10, 15, 20, 30]" :key="r" :value="r">
            {{ r }} Ω
          </option>
        </select></label
      >
      <b>滑片</b
      ><input
        type="range"
        aria-label="变阻器阻值"
        min="1"
        max="40"
        step="1"
        :value="board.rheostat"
        @input="
          emit('slide', ($event.target as HTMLInputElement).valueAsNumber)
        "
      />
      <output>{{ board.rheostat }} Ω</output>
    </div>
  </div>
</template>
<style scoped>
.circuit-controls {
  display: grid;
  gap: 7px;
  padding: clamp(9px, 1.3vh, 16px) 14px;
}

.wire-row,
label {
  display: flex;
  gap: 9px;
  align-items: center;
  white-space: nowrap;
}

.wire-row {
  justify-content: space-between;
}

button,
select {
  padding: 7px 10px;
  font: inherit;
  font-weight: 600;
  color: var(--ink);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

select {
  flex: 1;
  min-width: 0;
}

button[aria-pressed='true'],
button:hover:enabled,
select:hover {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

button:disabled {
  cursor: default;
  opacity: 0.45;
}

button.knife {
  color: var(--ivory);
  background: var(--accent);
}

input {
  flex: 1;
  min-width: 40px;
  accent-color: var(--accent);
}

output {
  width: 3.1em;
  font-weight: 700;
  color: var(--accent);
}

@media (max-width: 1270px), (max-height: 775px) {
  .circuit-controls {
    gap: 6px;
    padding: 8px 11px;
  }

  .wire-row,
  label {
    gap: 6px;
  }

  button,
  select {
    padding: 5px 7px;
  }
}

@media (max-width: 1110px) {
  .empty-desk {
    display: none;
  }

  .wire-row {
    font-size: 14px;
  }

  .wire-row select {
    max-width: 155px;
  }
}
</style>
