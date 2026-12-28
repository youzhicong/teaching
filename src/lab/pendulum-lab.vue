<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Activity } from './lessons';
import type { mountPendulum, Sample, Settings } from './pendulum';

import {
  computed,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  shallowRef,
} from 'vue';

import { Icon } from '@iconify/vue';

import { icons } from './icons';

defineProps<{ activity: Activity; lesson: Lesson }>();
const settings = reactive<Settings>({
  a: { angle: 20, length: 1, mass: 100 },
  b: { angle: 20, length: 0.6, mass: 100 },
  compare: false,
  damping: 0,
  forces: false,
  gravity: 9.8,
  paused: false,
  slow: false,
  trail: true,
});
const groups = computed(() =>
  settings.compare ? [settings.a, settings.b] : [settings.a],
);
const controls = [
  {
    key: 'length',
    label: '摆长',
    min: 0.25,
    max: 1.5,
    step: 0.05,
    unit: 'm',
    digits: 2,
  },
  {
    key: 'mass',
    label: '质量',
    min: 50,
    max: 500,
    step: 10,
    unit: 'g',
    digits: 0,
  },
  {
    key: 'angle',
    label: '初角',
    min: -30,
    max: 30,
    step: 0.1,
    unit: '°',
    digits: 1,
  },
] as const;
const environment = [
  {
    key: 'gravity',
    label: '重力加速度',
    min: 1.6,
    max: 25,
    step: 0.1,
    unit: 'm/s²',
    digits: 1,
  },
  {
    key: 'damping',
    label: '阻尼',
    min: 0,
    max: 0.5,
    step: 0.01,
    unit: 's⁻¹',
    digits: 2,
  },
] as const;
const names = ['A', 'B'];
const host = ref<HTMLElement>();
const stage = ref<HTMLElement>();
const hint = ref('正在准备实验台…');
const answer = ref(-1);
let engine: Awaited<ReturnType<typeof mountPendulum>> | undefined;
const current = shallowRef<Sample>({ time: 0, angles: [], periods: [] });
const history: Sample[] = [];
const span = 8;
const start = computed(() => Math.max(0, current.value.time - span));
const curves = computed(() =>
  current.value.angles.map((_, i) =>
    history
      .map(
        ({ time, angles }) =>
          `${((time - start.value) * 100).toFixed(1)},${(32 - (angles[i] ?? 0)).toFixed(2)}`,
      )
      .join(' '),
  ),
);
function record(sample: Sample) {
  if (!sample.time) {
    history.length = 0;
  } else if (sample.time - current.value.time < 1 / 40) {
    return;
  }
  history.push(sample);
  while (history[0] && history[0].time < sample.time - span) {
    history.shift();
  }
  current.value = sample;
}
function drag(index: number, angle: number, released: boolean) {
  const setup = index === 0 ? settings.a : settings.b;
  setup.angle = angle;
  hint.value = released
    ? ''
    : `${names[index]} 组 · ${angle.toFixed(1)}° · 松手释放`;
  if (released) {
    settings.paused = false;
  }
}
onMounted(async () => {
  try {
    const { mountPendulum } = await import('./pendulum');
    if (!host.value) {
      return;
    }
    const mounted = await mountPendulum(host.value, settings, record, drag);
    if (!host.value) {
      mounted.dispose();
      return;
    }
    engine = mounted;
    hint.value = '';
  } catch {
    hint.value = '实验台加载失败，请检查浏览器是否支持 WebGL 并刷新。';
  }
});
onBeforeUnmount(() => engine?.dispose());
function release() {
  settings.paused = false;
  engine?.restart();
}
function compare(enabled: boolean) {
  settings.compare = enabled;
  engine?.home();
  release();
}
function preset(changeMass: boolean) {
  settings.a = { angle: 10, length: 1, mass: 100 };
  settings.b = {
    angle: 10,
    length: changeMass ? 1 : 0.25,
    mass: changeMass ? 300 : 100,
  };
  settings.damping = 0;
  compare(true);
}
function fullscreen() {
  if (document.fullscreenElement) {
    void document.exitFullscreen();
  } else {
    void stage.value?.requestFullscreen();
  }
}
</script>
<template>
  <div class="experiment">
    <section ref="stage" class="stage">
      <div class="guide">
        <strong
          ><Icon :icon="icons.move" />{{ hint || '拖动摆球，松手释放' }}</strong
        >
        <span v-if="settings.forces"
          ><b class="weight">↓ 重力</b>&emsp;<b class="tension">↗ 拉力</b></span
        >
        <span v-else>拖动空白处转动视角 · 滚轮缩放</span>
      </div>
      <div ref="host" class="host"></div>
      <div class="tools">
        <div class="row">
          <button class="primary" @click="settings.paused = !settings.paused">
            <Icon :icon="settings.paused ? icons.play : icons.pause" />{{
              settings.paused ? '播放' : '暂停'
            }}
          </button>
          <button
            :aria-pressed="settings.slow"
            @click="settings.slow = !settings.slow"
          >
            慢放 ¼×
          </button>
          <button
            :aria-pressed="settings.trail"
            @click="settings.trail = !settings.trail"
          >
            轨迹
          </button>
          <button
            :aria-pressed="settings.forces"
            @click="settings.forces = !settings.forces"
          >
            受力
          </button>
        </div>
        <div class="row camera">
          <button title="重置视角" @click="engine?.home()">
            <Icon :icon="icons.reset" />
          </button>
          <button title="放大" @click="engine?.zoom(1.2)">
            <Icon :icon="icons.zoomIn" />
          </button>
          <button title="缩小" @click="engine?.zoom(1 / 1.2)">
            <Icon :icon="icons.zoomOut" />
          </button>
          <button title="全屏" @click="fullscreen">
            <Icon :icon="icons.fullscreen" />
          </button>
        </div>
      </div>
      <div class="chart">
        <div class="readings">
          <strong>摆角随时间变化</strong>
          <span>仿真计时 {{ current.time.toFixed(2) }} s</span>
          <b
            v-for="(_, i) in groups"
            :key="i"
            :class="{ second: i }"
            title="连续两次同向过零的时间间隔"
            >{{ names[i] }} 实测周期
            {{
              current.periods[i]
                ? `${current.periods[i]?.toFixed(3)} s`
                : '待测'
            }}</b
          >
        </div>
        <div class="plot">
          <div class="axis">
            <span>30°</span><span>0°</span><span>−30°</span>
          </div>
          <svg
            viewBox="0 0 800 64"
            preserveAspectRatio="none"
            role="img"
            aria-label="最近八秒摆角时间曲线"
          >
            <path
              d="M0 2H800 M0 62H800 M200 0V64 M400 0V64 M600 0V64"
              stroke="var(--edge)"
              stroke-dasharray="4 4"
            />
            <path d="M0 32H800" stroke="var(--sub)" stroke-opacity="0.5" />
            <polyline
              v-for="(points, i) in curves"
              :key="i"
              :class="{ second: i }"
              :points="points"
              stroke="currentColor"
              fill="none"
              stroke-width="2.5"
              vector-effect="non-scaling-stroke"
              :stroke-dasharray="i ? '6 5' : undefined"
            />
          </svg>
          <div class="ticks">
            <span v-for="n in 5" :key="n"
              >{{ (start + (n - 1) * 2).toFixed(1) }} s</span
            >
          </div>
        </div>
      </div>
    </section>
    <aside>
      <small
        >{{ lesson.stage }} · {{ lesson.subject }} · {{ lesson.book }}</small
      >
      <h1>{{ lesson.title }}</h1>
      <p>{{ lesson.summary }}</p>
      <div class="row modes">
        <button :aria-pressed="!settings.compare" @click="compare(false)">
          单组实验
        </button>
        <button :aria-pressed="settings.compare" @click="compare(true)">
          双组对照
        </button>
      </div>
      <div class="groups">
        <div v-for="(group, i) in groups" :key="i" :class="{ second: i }">
          <b>{{ names[i] }} 组</b>
          <label v-for="c in controls" :key="c.key">
            <span
              >{{ c.label }}
              <b>{{ group[c.key].toFixed(c.digits) }} {{ c.unit }}</b></span
            >
            <input
              type="range"
              :aria-label="`${names[i]} 组${c.label}`"
              :min="c.min"
              :max="c.max"
              :step="c.step"
              :value="group[c.key]"
              @input="
                group[c.key] = (
                  $event.target as HTMLInputElement
                ).valueAsNumber;
                release();
              "
            />
          </label>
        </div>
      </div>
      <div class="groups shared">
        <label v-for="c in environment" :key="c.key">
          <span
            >{{ c.label }}
            <b>{{ settings[c.key].toFixed(c.digits) }} {{ c.unit }}</b></span
          >
          <input
            type="range"
            :aria-label="c.label"
            :min="c.min"
            :max="c.max"
            :step="c.step"
            :value="settings[c.key]"
            @input="
              settings[c.key] = (
                $event.target as HTMLInputElement
              ).valueAsNumber;
              release();
            "
          />
        </label>
      </div>
      <button class="primary release" @click="release">
        <Icon :icon="icons.reset" />按当前参数重新释放
      </button>
      <p>猜一猜，哪组先摆完一个周期？</p>
      <div class="row presets">
        <button @click="preset(true)">同长度不同质量</button>
        <button @click="preset(false)">不同长度同质量</button>
      </div>
      <div class="theory">
        <div>小角度、无阻尼 · T ≈ 2π√(L/g)</div>
        <b v-for="(group, i) in groups" :key="i" :class="{ second: i }"
          >{{ names[i] }} 理论周期
          {{
            (2 * Math.PI * Math.sqrt(group.length / settings.gravity)).toFixed(
              3,
            )
          }}
          s</b
        >
      </div>
      <strong>课堂自测</strong>
      <p>{{ activity.question }}</p>
      <div class="row answers">
        <button
          v-for="(choice, i) in activity.choices"
          :key="choice"
          :aria-pressed="answer === i"
          @click="answer = i"
        >
          {{ choice }}
        </button>
      </div>
      <p v-if="answer >= 0" role="status">
        {{
          answer === activity.correct
            ? '回答正确！'
            : '试试不同长度同质量，再比较两组周期。'
        }}
      </p>
    </aside>
  </div>
</template>
<style scoped>
.experiment {
  --accent: var(--blue);

  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(366px, 32%, 412px);
  gap: 18px;
  margin-bottom: 32px;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  line-height: 1.5;
}

.stage,
aside {
  min-width: 0;
  overflow: hidden;
  background: var(--paper);
  border: 1px solid var(--edge);
  border-radius: var(--wide);
}

.stage {
  display: flex;
  flex-direction: column;
  background: radial-gradient(
    ellipse at 50% 34%,
    var(--paper),
    var(--mist) 59%,
    color-mix(in srgb, var(--blue) 16%, var(--paper))
  );
}

.stage:fullscreen {
  border-radius: 0;
}

.host {
  flex: 1 1 0;
  min-height: 340px;
  overflow: hidden;
}

.guide,
.tools,
.readings,
.row,
.groups,
.ticks,
label span {
  display: flex;
  gap: 6px;
  align-items: center;
  justify-content: space-between;
}

.guide,
.tools,
.readings {
  flex-wrap: wrap;
}

.guide {
  padding: 14px 18px 0;
  color: var(--sub);
}

.guide strong,
button {
  display: flex;
  gap: 5px;
  align-items: center;
}

.guide strong,
small,
b,
polyline {
  color: var(--accent);
}

.second {
  --accent: color-mix(in srgb, darkorange 77%, var(--ink));
}

.weight {
  color: crimson;
}

.tension {
  color: seagreen;
}

.tools {
  padding: 6px;
  margin: 8px 14px 14px;
  background: var(--paper);
  border-radius: var(--corner);
  box-shadow: 0 6px 20px color-mix(in srgb, var(--blue) 9%, transparent);
}

button {
  min-height: 32px;
  padding: 4px 9px;
  font-weight: 600;
  border-radius: var(--mini);
}

button:hover,
button[aria-pressed='true'] {
  color: var(--blue);
  background: var(--mist);
}

button.primary,
.modes button[aria-pressed='true'] {
  color: var(--paper);
  background: var(--blue);
}

button.primary:hover {
  filter: brightness(1.1);
}

.camera button {
  padding: 6px;
  font-size: 19px;
}

.chart {
  padding: 12px 18px;
  background: var(--paper);
}

.readings span {
  margin-right: auto;
  color: var(--sub);
}

.plot {
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr);
  gap: 3px 8px;
  margin-top: 8px;
  font-size: 11px;
  color: var(--sub);
}

.axis {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  text-align: right;
}

.plot svg {
  width: 100%;
  height: 78px;
}

.ticks {
  grid-column: 2;
}

aside {
  padding: 16px 18px;
}

small {
  font-size: 12px;
}

h1 {
  margin: 3px 0;
  font-size: 22px;
  line-height: 1.25;
}

p {
  margin: 5px 0 8px;
  color: var(--sub);
}

aside button,
.groups > * {
  flex: 1;
  min-width: 0;
}

.modes,
.theory {
  padding: 4px;
  margin: 10px 0;
  background: var(--mist);
  border-radius: var(--corner);
}

.groups {
  gap: 16px;
}

label {
  display: block;
  margin-top: 3px;
}

input {
  display: block;
  width: 100%;
  height: 19px;
  margin: 0;
  accent-color: var(--accent);
  cursor: pointer;
}

.shared {
  padding-top: 5px;
  margin-top: 5px;
  border-top: 1px solid var(--edge);
}

.release {
  width: 100%;
  min-height: 36px;
  margin: 9px 0;
}

.presets button,
.answers button {
  border: 1px solid var(--edge);
}

.theory {
  padding: 9px 12px;
}

.theory b {
  display: inline-block;
  margin-right: 10px;
}

@media (max-width: 1050px) {
  .tools {
    justify-content: center;
  }
}

@media (max-width: 900px) {
  .experiment {
    grid-template-columns: minmax(0, 1fr);
  }

  .host {
    flex-basis: clamp(255px, 44vh, 410px);
  }
}

@media (max-width: 500px) {
  .guide,
  .tools {
    justify-content: center;
    font-size: 12px;
  }

  aside,
  .chart {
    padding: 12px;
  }

  .groups {
    gap: 9px;
    font-size: 12px;
  }

  .row {
    gap: 3px;
  }

  button {
    padding: 4px 6px;
  }

  label span {
    flex-wrap: wrap;
    gap: 0;
  }
}
</style>
