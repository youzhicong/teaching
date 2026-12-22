<script setup lang="ts">
import type { Inquiry } from './inquiry';

import { computed } from 'vue';

import { activities, period } from '../lessons';
import { choicesFor, initialInquiry, setValue } from './inquiry';
import NumberControl from './number-control.vue';

const s = defineModel<Inquiry>({ required: true });
const running = defineModel<boolean>('running', { required: true });
const scene = s.value.scene;
const activity = activities[scene]!;
const sequence = ['cliff', 'council', 'green', 'peach', 'print'].includes(
  scene,
);
const choices = computed(() => choicesFor(s.value));
const molecular = ['methane', 'water'].includes(scene);
const hydrogens = scene === 'water' ? 2 : 4;
const unit: Record<string, string> = {
  square: '格',
  dna: '对',
  pendulum: 'm',
  cone: 'cm',
};
const additional: Record<string, [string, number, number, number, string]> = {
  square: ['直角边 b', 1, 5, 1, '格'],
  cone: ['底面半径', 1, 3, 0.5, 'cm'],
  pendulum: ['质量', 50, 500, 10, 'g'],
};
const extra = additional[scene];
const complete = computed(() => s.value.elapsed >= period(s.value.value) * 5);
function change(n: number) {
  running.value = false;
  setValue(s.value, n);
}
function adjust(n: number) {
  running.value = false;
  s.value.second = n;
  if (scene === 'pendulum') {
    s.value.elapsed = 0;
  }
  if (scene === 'cone') {
    s.value.pick = 0;
  }
}
function toggle() {
  if (complete.value) {
    s.value.elapsed = 0;
  }
  running.value = !running.value;
}
function restart() {
  running.value = false;
  s.value = initialInquiry(scene);
}
function textChange(e: Event) {
  s.value.text = [...(e.target as HTMLInputElement).value].slice(0, 6).join('');
  change(0);
  s.value.answer = -1;
}
function add() {
  for (let i = 0; i < hydrogens; i++) {
    if (!(s.value.second & (1 << i))) {
      s.value.second |= 1 << i;
      break;
    }
  }
}
function next() {
  const count = scene === 'cell' ? 5 : s.value.value;
  s.value.pick = (s.value.pick + 1) % count;
  s.value.answer = -1;
}
</script>
<template>
  <div class="controls">
    <div class="row">
      <b>{{ activity.control }}</b>
      <template v-if="sequence">
        <button
          v-for="n in activity.max + 1"
          :key="n"
          :aria-pressed="s.value === n - 1"
          :disabled="scene === 'print' && n > 1 && [...s.text].length !== 6"
          @click="change(n - 1)"
        >
          {{ activity.value(n - 1) }}
        </button>
      </template>
      <template v-else>
        <input
          type="range"
          :min="activity.min"
          :max="activity.max"
          :step="activity.step"
          :aria-label="activity.control"
          :value="s.value"
          @input="change(($event.target as HTMLInputElement).valueAsNumber)"
        />
        <NumberControl
          :label="`输入${activity.control}`"
          :min="activity.min"
          :max="activity.max"
          :step="activity.step"
          :value="s.value"
          :unit="unit[scene] ?? '%'"
          @change="change"
        />
        <template v-if="extra">
          <b>{{ extra[0] }}</b>
          <NumberControl
            :label="extra[0]"
            :min="extra[1]"
            :max="extra[2]"
            :step="extra[3]"
            :unit="extra[4]"
            :value="s.second"
            @change="adjust"
          />
        </template>
      </template>
      <button @click="restart">重置</button>
    </div>
    <div class="row options">
      <template v-if="molecular">
        <b>氢原子</b>
        <button
          class="main"
          :disabled="s.second === (1 << hydrogens) - 1"
          @click="add"
        >
          装入一个
        </button>
        <button @click="s.second = 0">全部取下</button>
        <button @click="s.second = (1 << hydrogens) - 1">完整结构</button>
        <button @click="s.yaw += Math.PI / 2">转动 90°</button>
        <button
          @click="
            s.yaw = 0;
            s.pitch = 0;
          "
        >
          正视
        </button>
      </template>
      <template v-else-if="scene === 'pendulum'">
        <b>初角</b>
        <NumberControl
          label="初角"
          :value="Math.abs(s.angle)"
          :min="1"
          :max="10"
          unit="°"
          @change="
            running = false;
            s.angle = $event;
            s.elapsed = 0;
          "
        />
        <button class="main" @click="toggle">
          {{ running ? '暂停摆动' : '释放摆球' }}
        </button>
        <button
          @click="
            running = false;
            s.elapsed = 0;
          "
        >
          计时归零
        </button>
        <span>小角度近似 · g = 9.8 m/s²</span>
      </template>
      <template v-else-if="scene === 'cone'">
        <button class="main" :disabled="s.pick === 3" @click="s.pick++">
          倒入一杯
        </button>
        <button :disabled="!s.pick" @click="s.pick = 0">清空圆柱</button>
        <b>已倒 {{ s.pick }} 杯</b><span>圆锥与圆柱等底等高</span>
      </template>
      <template v-else-if="scene === 'square'">
        <b>拼图</b>
        <button
          v-for="(label, i) in ['两直角边', '斜边', '并排对照']"
          :key="label"
          :aria-pressed="i === s.pick"
          @click="s.pick = i"
        >
          {{ label }}
        </button>
        <span>每格边长为 1</span>
      </template>
      <template v-else-if="scene === 'bridge'">
        <button :aria-pressed="!s.second" @click="s.second = 0">敞肩拱</button>
        <button :aria-pressed="!!s.second" @click="s.second = 1">
          实肩对照
        </button>
        <button @click="change(25)">低水位</button>
        <button @click="change(90)">高水位</button>
      </template>
      <template v-else-if="scene === 'council'">
        <b>举手票数</b>
        <template v-for="(name, i) in ['长椅', '活动', '共享']" :key="i">
          <span>{{ name }}</span><NumberControl
            :label="`${name}票数`"
            :min="0"
            :max="999"
            :value="s.votes[i] ?? 0"
            unit="票"
            @change="s.votes[i] = $event"
          />
        </template>
      </template>
      <template v-else-if="scene === 'print'">
        <b>六字短句</b>
        <input
          aria-label="排印内容"
          type="text"
          maxlength="6"
          :value="s.text"
          @input="textChange"
        />
        <span>{{ [...s.text].length }} / 6</span>
        <button
          class="main"
          :disabled="[...s.text].length !== 6"
          @click="change((s.value + 1) % 4)"
        >
          {{ s.value === 3 ? '重新拣字' : '下一步' }}
        </button>
        <span>{{ activity.result(s.value) }}</span>
      </template>
      <template v-else>
        <button v-if="['dna', 'cell'].includes(scene)" @click="next">
          下一处
        </button>
        <b v-else>{{ scene === 'green' ? '投放到' : '配原句' }}</b>
        <button
          v-for="(option, i) in choices"
          :key="option"
          :aria-pressed="s.answer === i"
          @click="s.answer = i"
        >
          {{ option }}
        </button>
      </template>
    </div>
  </div>
</template>
<style scoped>
.controls {
  display: grid;
  gap: 10px;
  padding: 13px 18px;
}

.row {
  display: flex;
  gap: clamp(5px, 0.8vw, 18px);
  align-items: center;
  justify-content: space-between;
  white-space: nowrap;
}

.options {
  justify-content: center;
  padding: 8px 12px;
  background: var(--mint);
  border-radius: var(--small);
}

.row button {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  min-width: 0;
  max-width: 16em;
  padding: 7px 8px;
  font: inherit;
  font-weight: 600;
  color: var(--ink);
  text-align: center;
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.row button:disabled {
  cursor: default;
  opacity: 0.56;
}

.row button:hover:enabled {
  border-color: var(--accent);
  box-shadow: 0 3px 6px var(--line);
}

.row button:last-child:not(:first-child) {
  max-width: 12em;
}

.row:first-child button:last-child {
  max-width: 5em;
}

.row button.main,
.row button[aria-pressed='true'] {
  color: white;
  background: var(--accent);
  border-color: var(--accent);
}

.row input[type='range'] {
  flex: 1;
  min-width: 0;
  accent-color: var(--accent);
}

.row input[type='text'] {
  width: 10em;
  padding: 6px 9px;
  letter-spacing: 0.25em;
  background: white;
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.row span {
  font-size: 0.92em;
  color: var(--muted);
}

@media (max-width: 1200px), (max-height: 790px) {
  .controls {
    gap: 7px;
    padding: 9px 12px;
  }

  .row {
    gap: 7px;
  }

  .row button {
    padding: 6px 5px;
  }

  .options {
    padding: 5px 8px;
  }

  .row :deep(.numeric input) {
    width: 56px;
  }
}

@media (max-width: 1080px) {
  .row {
    gap: 4px;
    font-size: 14px;
  }

  .row button {
    padding: 5px 3px;
  }
}
</style>
