<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Experiment, Review } from './experiment';
import type { Direction } from './section';

import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue';

import { Icon } from '@iconify/vue';

import { icons } from '../icons';
import { firstGuess, readPrediction } from './answer';
import { balance, tasks } from './balance';
import Discussion from './discussion.vue';
import ExperimentBoard from './experiment-board.vue';
import NumberControl from './number-control.vue';
import {
  directionLabels as directionsText,
  measuredSection,
} from './observation';
import Podium from './podium.vue';
import { scenes } from './section';
import Stage from './stage.vue';

const props = defineProps<{
  favorite: boolean;
  lesson: Lesson;
  startInvestigation?: boolean;
}>();
defineEmits<{ back: []; star: [] }>();
const geometry = props.lesson.scene === 'slice';
const workshop = ref<HTMLElement>();
const yaw = ref(geometry ? 0.32 : 0.16);
const pitch = ref(geometry ? 0.41 : 0.22);
const zoom = ref(1);
const position = ref(0);
const length = ref(2);
const direction = ref<Direction>('diagonal');
const slope = ref(42);
const section = computed(() =>
  measuredSection({
    direction: direction.value,
    slope: slope.value,
    position: position.value,
    length: length.value,
  }),
);
const found = ref(new Set<number>([6]));
function discover() {
  if (geometry && !challenge.value) {
    found.value.add(section.value.points.length);
  }
}
const flat = computed(() =>
  section.value.flat
    .map(([x, y]) => [78 + x * 39, 70 - y * 39].join(','))
    .join(' '),
);
const extras = reactive({
  open: false,
  sphere: false,
  labels: true,
  split: false,
  trace: 1,
});
const left = reactive({ count: 2, distance: 2 });
const right = reactive({ count: 1, distance: 3 });
const arms = [left, right];
const arrows = ref(true);
const result = computed(() => balance(left, right));
const tilt = computed(() => {
  if (!result.value.difference) {
    return '水平平衡';
  }
  return result.value.difference > 0 ? '左端下沉' : '右端下沉';
});
const chapter = ref(-1);
const active = computed(() => scenes[chapter.value]);
const playing = ref(false);
const talk = ref(false);
const speechSupported = typeof window.speechSynthesis !== 'undefined';
const challenge = ref(false);
const discussion = ref(false);
const board = ref<InstanceType<typeof Discussion>>();
const questionDraft = ref('');
const answer = ref('');
const reason = ref('');
const invalid = ref('');
const level = ref(0);
const response = ref('');
const passed = ref(false);
const touched = ref(false);
const predicted = ref(-1);
const predicting = computed(() => challenge.value && predicted.value < 0);
const targets = [3, 5, 6];
const questions = [
  '从角上切下一小块，截面有几条边？',
  '平面穿过五个面，截面有几条边？',
  '正方体最多能切出几条边的截面？',
];
const goals = [
  '保持对角切，切出一个三角形。',
  '用自由斜切，找到一个五边形。',
  '对角切过中心，找出正六边形。',
];
const expected = computed(() =>
  geometry ? targets[level.value] : (left.count * left.distance) / right.count,
);
const options = computed(() => (geometry ? [3, 4, 5, 6] : [1, 2, 3, 4, 5, 6]));
const question = computed(() =>
  geometry
    ? questions[level.value]
    : '左边不动，把右边的钩码移到第几格才能平衡？',
);
const goal = computed(() =>
  geometry ? goals[level.value] : '只移动右边的钩码，让杠杆保持水平。',
);
const success = computed(() => {
  if (!geometry) {
    return result.value.difference === 0;
  }
  if (level.value === 2) {
    return section.value.regular;
  }
  return section.value.points.length === expected.value;
});
const teacherQuestion = computed(() =>
  discussion.value ? board.value?.current?.question : undefined,
);
const caption = computed(() => {
  if (teacherQuestion.value) {
    return teacherQuestion.value;
  }
  if (challenge.value) {
    if (predicting.value) {
      return question.value;
    }
    return response.value || goal.value;
  }
  if (!geometry) {
    return result.value.message;
  }
  if (active.value) {
    return active.value.caption;
  }
  if (extras.open) {
    return '拖动任意一块的橙色面。看看另一块上的切口怎样跟着变。';
  }
  if (extras.sphere) {
    return '转动立方体。八个顶点落在同一球面上，蓝色虚线穿过球心 O。';
  }
  if (extras.split) {
    return '六个等边三角形拼成正六边形。拖动橙色面离开中心，看看等分关系还在吗？';
  }
  if (section.value.regular) {
    return '拖住橙色截面，向左上方推。六条边什么时候会变成三条？';
  }
  if (direction.value === 'horizontal') {
    return '保持水平，上下移动刀口。截面的面积变了吗？';
  }
  if (direction.value === 'oblique') {
    return '留意每个交点。让切面从一个顶点附近经过，试着找出四边形和五边形。';
  }
  return '把切面推回中间。三角形的每个角会遇到一个顶点，之后会发生什么？';
});
const explanation = computed(() => {
  if (extras.open) {
    return '两个切口形状和面积完全相同。合起来看，同名顶点能一一对上吗？';
  }
  if (active.value && extras.trace === 1) {
    return active.value.note;
  }
  if (extras.sphere) {
    return '半径等于体对角线的一半。改变棱长 a，半径随它成比例变化。';
  }
  if (section.value.regular) {
    return '六个交点都是棱中点。连接中心和交点，能把截面分成 6 个全等的等边三角形。';
  }
  if (direction.value === 'horizontal') {
    return '平行于底面的每个截面都与底面全等，面积只由棱长决定。';
  }
  return '一个平面在一个面内最多截出一条边。数一数它穿过几个面，就能判断截面有几条边。';
});
const formula = computed(() => {
  if (extras.sphere) {
    return 'R = √3 a / 2 ≈ ' + section.value.radius.toFixed(2) + ' cm';
  }
  if (section.value.regular) {
    return 'S = 3√3 a² / 4 ≈ ' + section.value.area.toFixed(2) + ' cm²';
  }
  if (direction.value === 'horizontal') {
    return 'S = a² = ' + section.value.area.toFixed(2) + ' cm²';
  }
  return 'S ≈ ' + section.value.area.toFixed(2) + ' cm²';
});
let raf = 0;
let elapsed = 0;
let last = 0;
let from = { yaw: 0, pitch: 0, position: 0 };
let timer = 0;
function silence() {
  if (talk.value && speechSupported) {
    window.speechSynthesis.cancel();
  }
}
function speak() {
  if (!talk.value || !speechSupported) {
    return;
  }
  silence();
  const line = new SpeechSynthesisUtterance(caption.value ?? '');
  line.lang = 'zh-CN';
  line.rate = 1.03;
  window.speechSynthesis.speak(line);
}
function narration() {
  if (talk.value) {
    silence();
    talk.value = false;
  } else {
    talk.value = true;
    speak();
  }
}
function stop() {
  cancelAnimationFrame(raf);
  clearTimeout(timer);
  playing.value = false;
  silence();
}
function free() {
  stop();
  chapter.value = -1;
  extras.trace = 1;
  response.value = '';
  passed.value = false;
  touched.value = true;
}
function orient(x: number, y: number) {
  stop();
  if (extras.trace < 1) {
    chapter.value = -1;
  }
  yaw.value = x;
  pitch.value = y;
  extras.trace = 1;
}
function home() {
  orient(geometry ? 0.32 : 0.16, geometry ? 0.41 : 0.22);
  zoom.value = 1;
}
function scale(delta: number) {
  zoom.value = Math.max(0.62, Math.min(1.55, zoom.value + delta));
}
function move(v: number) {
  if (predicting.value || passed.value) {
    return;
  }
  free();
  position.value = Math.min(92, Math.max(-92, v));
  discover();
  if (!section.value.regular) {
    extras.split = false;
  }
}
function distance(i: number, v: number) {
  if (predicting.value || passed.value || (challenge.value && i === 0)) {
    return;
  }
  const arm = arms[i];
  if (arm) {
    free();
    arm.distance = Math.max(1, Math.min(6, v));
  }
}
function switchDirection(key: Direction) {
  if (challenge.value) {
    return;
  }
  free();
  direction.value = key;
  extras.open = false;
  slope.value = 42;
  extras.split = false;
  position.value = key === 'oblique' ? 25 : 0;
  discover();
  home();
}
function animate(now: number) {
  if (!active.value) {
    return;
  }
  const step = active.value;
  const duration = chapter.value === 1 ? 3400 : 1650;
  elapsed += Math.min(100, now - last);
  last = now;
  const t = Math.min(1, elapsed / duration);
  const ease = t * t * (3 - 2 * t);
  position.value = from.position + (step.position - from.position) * ease;
  yaw.value = from.yaw + (step.yaw - from.yaw) * ease;
  pitch.value = from.pitch + (step.pitch - from.pitch) * ease;
  extras.trace = t;
  extras.split = chapter.value === 3 && t > 0.58;
  extras.sphere = chapter.value === 4 && t > 0.3;
  if (t < 1) {
    raf = requestAnimationFrame(animate);
  } else {
    position.value = step.position;
    if (playing.value) {
      timer = window.setTimeout(
        () => {
          if (chapter.value === scenes.length - 1) {
            playing.value = false;
            return;
          }
          teach(chapter.value + 1, true);
        },
        Math.max(3000, 7400 - duration),
      );
    }
  }
}
function teach(index: number, play = false) {
  stop();
  chapter.value = index;
  direction.value = 'diagonal';
  zoom.value = 1;
  extras.open = false;
  extras.sphere = false;
  extras.split = false;
  extras.trace = 0;
  if (index === 0) {
    position.value = 90;
  }
  from = { yaw: yaw.value, pitch: pitch.value, position: position.value };
  playing.value = play;
  elapsed = 0;
  last = performance.now();
  speak();
  raf = requestAnimationFrame(animate);
}
function toggle() {
  if (playing.value) {
    stop();
    return;
  }
  if (
    !active.value ||
    (chapter.value === scenes.length - 1 && extras.trace === 1)
  ) {
    teach(0, true);
    return;
  }
  stop();
  playing.value = true;
  last = performance.now();
  speak();
  raf = requestAnimationFrame(animate);
}
function split() {
  if (extras.split) {
    free();
    extras.split = false;
    home();
    return;
  }
  teach(3);
}
function separate() {
  free();
  extras.open = !extras.open;
  extras.split = false;
  extras.sphere = false;
  zoom.value = 1;
}
function selectLevel(index: number) {
  stop();
  home();
  chapter.value = -1;
  level.value = index;
  response.value = '';
  predicted.value = -1;
  answer.value = '';
  invalid.value = '';
  reason.value = '';
  touched.value = false;
  passed.value = false;
  direction.value = index === 1 ? 'oblique' : 'diagonal';
  slope.value = 42;
  position.value = index === 2 ? 58 : 0;
  extras.open = false;
  extras.sphere = false;
  extras.split = false;
  extras.trace = 1;
  const task = tasks[index];
  if (task) {
    Object.assign(left, task.left);
    Object.assign(right, task.right);
  }
}
function mode(on: boolean, reset = false) {
  if (!reset && on === challenge.value) {
    discussion.value = false;
    return;
  }
  discussion.value = false;
  challenge.value = on;
  selectLevel(0);
  if (!on) {
    extras.labels = true;
    right.distance = 3;
    length.value = 2;
    arrows.value = true;
    found.value = new Set([6]);
  }
}
function predict() {
  const value = readPrediction(answer.value, geometry);
  if (value === undefined) {
    invalid.value = geometry
      ? '请输入 3 至 6 的整数或图形名称，如「五边形」。'
      : '请输入 1 至 6 的整数或刻度，如「第 4 格」。';
    return;
  }
  invalid.value = '';
  predicted.value = value;
  response.value = '已记下你的猜想。' + goal.value;
}
function openDiscussion() {
  stop();
  discussion.value = true;
}
function askClass() {
  openDiscussion();
  void board.value?.publish(questionDraft.value.trim() || question.value || '');
}
function tryAnswer(text: string) {
  answer.value = firstGuess(text, geometry);
  reason.value = answer.value === text ? '' : text;
  discussion.value = false;
  predict();
}
const review = ref<Review>();
watch(discussion, (active) => {
  if (!active) {
    review.value = undefined;
  }
});
watch(review, async (current) => {
  if (current && window.innerWidth <= 850) {
    await nextTick();
    workshop.value
      ?.querySelector('.review')
      ?.scrollIntoView({ block: 'start' });
  }
});
function closeReview() {
  review.value = undefined;
  if (window.innerWidth <= 850) {
    void nextTick(() =>
      workshop.value
        ?.querySelector('.notebook')
        ?.scrollIntoView({ block: 'start' }),
    );
  }
}
function snapshot(): Experiment {
  return {
    geometry,
    position: Math.round(position.value),
    length: length.value,
    direction: direction.value,
    slope: slope.value,
    yaw: yaw.value,
    pitch: pitch.value,
    zoom: zoom.value,
    open: extras.open,
    split: extras.split,
    sphere: extras.sphere,
    labels: extras.labels,
    left: { ...left },
    right: { ...right },
    arrows: arrows.value,
  };
}
function verify() {
  if (!touched.value) {
    response.value = geometry
      ? '先拖动切面，找出目标形状。'
      : '先试着移动右侧的钩码。';
    return;
  }
  if (!success.value) {
    if (!geometry) {
      response.value =
        result.value.difference > 0
          ? '左边还重，右侧再向外移一格试试。'
          : '右边还重，右侧向支点移一格试试。';
    } else {
      const hints = [
        '试着把刀口移到离中心更远的地方。',
        '五边形只在一小段范围内出现。把偏移量的绝对值调到 10% 至 30% 之间。',
        '六条边还要一样长，试着把刀口移到中心。',
      ];
      response.value =
        '现在是' + section.value.name + '。' + hints[level.value];
    }
    return;
  }
  passed.value = true;
  const correct = predicted.value === expected.value;
  const conclusion = geometry
    ? '截面有 ' + expected.value + ' 条边。'
    : '右侧挂在第 ' + expected.value + ' 格时，两侧力矩相等。';
  response.value =
    (correct ? '猜想得到验证！' : '实验修正了猜想。') + conclusion;
  speak();
}
function fullscreen() {
  if (document.fullscreenElement) {
    void document.exitFullscreen();
  } else {
    void workshop.value?.requestFullscreen?.();
  }
}
const entryMode = new URLSearchParams(location.search).get('mode');
const teaching = ref(
  !['challenge', 'discussion', 'explore', 'practice'].includes(entryMode ?? ''),
);
const visited = ref(!teaching.value);
function practice() {
  visited.value = true;
  teaching.value = false;
}
if (entryMode === 'challenge') {
  mode(true);
} else if (entryMode === 'discussion') {
  openDiscussion();
}
onBeforeUnmount(stop);
</script>
<template>
  <KeepAlive>
    <Podium
      v-if="teaching"
      :lesson="lesson"
      :start-investigation="startInvestigation"
      @back="$emit('back')"
      @practice="practice"
    />
  </KeepAlive>
  <div v-if="visited" v-show="!teaching" ref="workshop" class="workshop">
    <div class="topline">
      <button class="return" @click="$emit('back')">
        <Icon :icon="icons.left" />实验大厅
      </button>
      <div class="topic">
        <small>{{ lesson.stage }} · {{ lesson.subject }}</small>
        <h1>{{ lesson.title }}</h1>
      </div>
      <div class="tools">
        <button
          class="pc-home"
          @click="
            stop();
            teaching = true;
          "
        >
          讲台实验
        </button>
        <button
          :title="favorite ? '取消收藏' : '收藏课例'"
          :aria-pressed="favorite"
          @click="$emit('star')"
        >
          <Icon :icon="favorite ? icons.saved : icons.heart" />
        </button>
        <button title="重置实验" @click="mode(false, true)">
          <Icon :icon="icons.reset" />
        </button>
        <button title="全屏" @click="fullscreen">
          <Icon :icon="icons.fullscreen" />
        </button>
      </div>
    </div>
    <div class="layout">
      <section v-if="review && discussion" class="review">
        <div class="review-title">
          <strong>{{
            review.entry ? `${review.entry.name} · 实验讲评` : '同屏实验'
          }}</strong>
          <button @click="closeReview">返回讲台</button>
        </div>
        <p class="prompt-text">
          第 {{ review.round.id }} 题 · {{ review.round.question }}
        </p>
        <ExperimentBoard
          v-model="review.model"
          :initial="review.round.model"
          :task="review.round.task"
        />
        <div class="compare" v-if="review.entry?.model">
          <button
            :aria-pressed="review.model === review.round.model"
            @click="review.model = review.round.model"
          >
            对照原题
          </button>
          <button
            :aria-pressed="review.model === review.entry.model"
            @click="review.model = review.entry.model"
          >
            学生提交
          </button>
        </div>
        <p class="explain" v-if="review.entry">{{ review.entry.text }}</p>
        <button v-else class="action" @click="board?.writeAnswer()">
          写下实验结果
        </button>
      </section>
      <section v-else class="theatre">
        <div class="board">
          <Stage
            :geometry="geometry"
            :section="section"
            :position="position"
            :extras="extras"
            :left="left"
            :right="right"
            :arrows="arrows"
            :yaw="yaw"
            :pitch="pitch"
            :zoom="zoom"
            @rotate="orient"
            @distance="distance"
            @move="move"
            @scale="scale"
          />
          <div :key="geometry ? section.name : tilt" class="badge">
            <span></span>{{ geometry ? section.name : tilt }}
          </div>
          <div v-if="passed" class="celebrate" aria-hidden="true">
            <span
              v-for="n in 16"
              :key="n"
              :style="{ '--turn': `${n * 22.5}deg` }"
            ></span>
          </div>
          <div class="lens">
            <button title="放大" @click="scale(0.1)">
              <Icon :icon="icons.zoomIn" />
            </button>
            <button title="缩小" @click="scale(-0.1)">
              <Icon :icon="icons.zoomOut" />
            </button>
            <button title="重置视角" @click="home">
              <Icon :icon="icons.cube" />
            </button>
          </div>
          <div class="gesture">
            <template v-if="predicting && !discussion"
              >输入猜想，提交后动手验证</template
            >
            <template v-else-if="predicting">回到动手挑战即可验证猜想</template>
            <template v-else-if="passed"
              >验证成功 · 第 {{ level + 1 }} 关完成</template
            >
            <template v-else>
              <Icon :icon="icons.move" />{{
                geometry ? '拖橙色面切割' : '拖动钩码换位置'
              }}
              · 拖空白处旋转
            </template>
          </div>
        </div>
        <div class="caption" :class="{ passed }">
          <span v-if="teacherQuestion" class="marker">老师提问</span>
          <span v-else class="marker">{{
            challenge ? `挑战 ${level + 1}` : '观察'
          }}</span>
          <p>{{ caption }}</p>
          <button
            v-if="speechSupported"
            class="voice"
            :aria-pressed="talk"
            title="语音朗读"
            @click="narration"
          >
            <svg
              viewBox="0 0 24 24"
              width="20"
              fill="none"
              stroke="currentColor"
              stroke-width="1.9"
              stroke-linecap="round"
            >
              <path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14" />
              <path v-if="!talk" d="M2 2L22 22" />
            </svg>
          </button>
        </div>
        <div class="console">
          <template v-if="geometry">
            <div class="bar-row">
              <button v-if="!challenge" class="action" @click="toggle">
                <Icon :icon="playing ? icons.pause : icons.play" />{{
                  playing ? '暂停讲解' : '播放讲解'
                }}
              </button>
              <label for="cut">切面偏移</label>
              <input
                id="cut"
                :disabled="predicting || passed"
                :value="position"
                type="range"
                min="-92"
                max="92"
                step="1"
                @input="move(($event.target as HTMLInputElement).valueAsNumber)"
              />
              <NumberControl
                label="输入切面偏移"
                unit="%"
                :value="Math.round(position)"
                :min="-92"
                :max="92"
                :disabled="predicting || passed"
                @change="move"
              />
              <button
                class="central"
                :disabled="predicting || passed"
                @click="move(0)"
              >
                回中心
              </button>
            </div>
            <div v-if="!challenge" class="rail">
              <button
                v-for="(s, i) in scenes"
                :key="s.title"
                :aria-pressed="chapter === i"
                @click="teach(i)"
              >
                <span>{{ i + 1 }}</span>{{ s.title }}
              </button>
            </div>
          </template>
          <template v-else>
            <div class="bar-row">
              <button
                class="central"
                :aria-pressed="arrows"
                @click="arrows = !arrows"
              >
                受力标记
              </button>
              <label for="arm">右臂刻度</label
              ><input
                id="arm"
                type="range"
                min="1"
                max="6"
                :disabled="predicting || passed"
                :value="right.distance"
                @input="
                  distance(1, ($event.target as HTMLInputElement).valueAsNumber)
                "
              />
              <NumberControl
                label="输入右臂刻度"
                unit="格"
                :value="right.distance"
                :min="1"
                :max="6"
                :disabled="predicting || passed"
                @change="distance(1, $event)"
              />
            </div>
            <div v-if="!challenge" class="weights">
              <div v-for="(arm, i) in arms" :key="i">
                <b>{{ i === 0 ? '左' : '右' }}侧钩码</b>
                <button
                  :aria-label="`减少${i === 0 ? '左' : '右'}侧钩码`"
                  :disabled="arm.count <= 1"
                  @click="arm.count--"
                >
                  −
                </button>
                <span>{{ arm.count }} 个</span>
                <button
                  :aria-label="`增加${i === 0 ? '左' : '右'}侧钩码`"
                  :disabled="arm.count >= 4"
                  @click="arm.count++"
                >
                  ＋
                </button>
              </div>
            </div>
          </template>
        </div>
      </section>
      <aside class="notebook" :class="{ chat: discussion }">
        <div class="modes">
          <button
            :aria-pressed="!discussion && !challenge"
            @click="mode(false)"
          >
            <Icon :icon="icons.cube" />自由探索
          </button>
          <button :aria-pressed="!discussion && challenge" @click="mode(true)">
            <Icon :icon="icons.sparkle" />动手挑战
          </button>
          <button :aria-pressed="discussion" @click="openDiscussion">
            师生互动
          </button>
        </div>
        <Discussion
          v-show="discussion"
          ref="board"
          v-model:draft="questionDraft"
          v-model:review="review"
          :scene="lesson.scene"
          :suggestion="challenge ? question : caption"
          :can-verify="predicting"
          :task="challenge ? level + 1 : 0"
          :snapshot="snapshot"
          @verify="tryAnswer"
        />
        <template v-if="!discussion">
          <div v-if="challenge" class="experiment">
            <div class="steps">
              <b>第 {{ level + 1 }} 关 / 3</b
              ><span
                v-for="i in 3"
                :key="i"
                :class="{ done: i <= level + 1 }"
              ></span>
            </div>
            <h2>{{ predicting ? '先猜一猜' : '动手验证' }}</h2>
            <p class="problem">{{ question }}</p>
            <form v-if="predicting" class="guess" @submit.prevent="predict">
              <label for="answer">我的答案</label>
              <div class="fill">
                <input
                  id="answer"
                  v-model="answer"
                  maxlength="18"
                  autocomplete="off"
                  :placeholder="
                    geometry ? '输入边数或图形名称' : '输入右侧刻度'
                  "
                  :aria-invalid="!!invalid"
                  @input="invalid = ''"
                />
                <span>{{ geometry ? '条边' : '格' }}</span>
              </div>
              <p v-if="invalid" class="invalid" role="alert">{{ invalid }}</p>
              <div class="predictions">
                <button
                  v-for="v in options"
                  :key="v"
                  type="button"
                  :aria-pressed="readPrediction(answer, geometry) === v"
                  @click="
                    answer = String(v);
                    invalid = '';
                  "
                >
                  {{ v }}{{ geometry ? ' 条' : ' 格' }}
                </button>
              </div>
              <label for="reason">我的思路 <small>选填</small></label>
              <textarea
                id="reason"
                v-model="reason"
                rows="2"
                maxlength="240"
                placeholder="我这样猜，是因为…"
              />
              <button type="submit" class="action">
                提交猜想，动手验证 <Icon :icon="icons.right" />
              </button>
            </form>
            <div v-else class="submitted">
              <b>我的猜想 · {{ predicted }} {{ geometry ? '条边' : '格' }}</b>
              <p v-if="reason.trim()">{{ reason }}</p>
            </div>
            <p v-if="!predicting" class="goal">{{ goal }}</p>
            <div v-if="!predicting" class="check">
              <button v-if="!passed" class="action" @click="verify">
                验证结果 <Icon :icon="icons.right" />
              </button>
              <button
                v-else-if="level < 2"
                class="action"
                @click="selectLevel(level + 1)"
              >
                下一关 <Icon :icon="icons.right" />
              </button>
              <button v-else class="action" @click="mode(false)">
                完成三关，继续探索
              </button>
              <button v-if="!passed" class="retry" @click="selectLevel(level)">
                重新猜
              </button>
            </div>
            <p v-if="response" role="status" :class="{ correct: passed }">
              {{ response }}
            </p>
          </div>
          <div v-else-if="geometry" class="experiment">
            <h2>换个方向切一刀</h2>
            <div class="directions">
              <button
                v-for="(title, key) in directionsText"
                :key="key"
                :aria-pressed="direction === key"
                @click="switchDirection(key)"
              >
                <svg
                  viewBox="0 0 64 55"
                  width="54"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linejoin="round"
                >
                  <path
                    d="M11 14L37 6L54 15V42L28 50L11 41ZM11 14L28 23L54 15M28 23V50"
                  />
                  <path
                    d="M37 6V33L11 41M37 33L54 42"
                    stroke-dasharray="3 3"
                    opacity=".5"
                  />
                  <path
                    v-if="key === 'horizontal'"
                    d="M11 27L37 19L54 28L28 36Z"
                  />
                  <path
                    v-else-if="key === 'oblique'"
                    d="M11 27L24 10L45 10L54 27L28 44Z"
                  />
                  <path v-else d="M11 27L20 18L41 19L54 28L45 45L24 45Z" />
                </svg>
                {{ title }}
              </button>
            </div>
            <div v-if="direction === 'oblique'" class="bar-row side">
              <label for="slope">横向斜率</label>
              <input
                id="slope"
                type="range"
                min="-100"
                max="100"
                step="1"
                v-model.number="slope"
                @input="free"
                @change="discover"
              />
              <output>{{ (slope / 100).toFixed(2) }}</output>
            </div>
            <div class="bar-row side">
              <label for="length">棱长 a</label
              ><input
                id="length"
                type="range"
                min="1"
                max="6"
                step="0.5"
                v-model.number="length"
              /><NumberControl
                label="输入棱长"
                unit="cm"
                :value="length"
                :min="1"
                :max="6"
                :step="0.5"
                @change="length = $event"
              />
            </div>
            <div class="toggles">
              <button :aria-pressed="extras.open" @click="separate">
                {{ extras.open ? '合起来' : '分开看' }}
              </button>
              <button
                :aria-pressed="extras.labels"
                @click="extras.labels = !extras.labels"
              >
                顶点标注
              </button>
              <button :aria-pressed="extras.split" @click="split">
                六等分
              </button>
              <button
                :aria-pressed="extras.sphere"
                @click="
                  free();
                  extras.open = false;
                  extras.sphere = !extras.sphere;
                "
              >
                外接球
              </button>
            </div>
          </div>
          <div v-else class="experiment">
            <h2>小钩码能撬动大钩码吗？</h2>
            <p class="problem">
              每个钩码重 1 N，相邻刻度相隔 1
              cm。先不改变数量，只移动右侧钩码，试试能否让杠杆平衡。
            </p>
            <div v-for="(arm, i) in arms" :key="i" class="bar-row side">
              <label :for="`pin${i}`">{{ i === 0 ? '左' : '右' }}侧位置</label>
              <input
                :id="`pin${i}`"
                type="range"
                min="1"
                max="6"
                step="1"
                :value="arm.distance"
                @input="
                  distance(i, ($event.target as HTMLInputElement).valueAsNumber)
                "
              />
              <NumberControl
                :label="i === 0 ? '输入左侧位置' : '输入右侧位置'"
                unit="格"
                :value="arm.distance"
                :min="1"
                :max="6"
                @change="distance(i, $event)"
              />
            </div>
          </div>
          <div v-if="!predicting" class="metrics">
            <template v-if="geometry">
              <div class="paper">
                <svg viewBox="0 0 156 140" aria-label="截面正视图">
                  <polygon
                    :points="flat"
                    stroke-width="2"
                    stroke="var(--amber)"
                    fill="var(--tint)"
                  />
                  <g v-for="([x, y], i) in section.flat" :key="i">
                    <line
                      v-if="extras.split"
                      x1="78"
                      y1="70"
                      :x2="78 + x * 39"
                      :y2="70 - y * 39"
                      stroke="var(--amber)"
                      stroke-dasharray="4 2"
                    />
                    <circle
                      :cx="78 + x * 39"
                      :cy="70 - y * 39"
                      r="3"
                      fill="var(--amber)"
                    />
                  </g>
                </svg>
              </div>
              <div>
                <small>截面正视图</small><strong>{{ section.name }}</strong>
                <p>
                  {{ section.points.length }} 个顶点 ·
                  {{ section.points.length }} 条边
                </p>
                <b>{{ section.area.toFixed(2) }} cm²</b>
              </div>
            </template>
            <template v-else>
              <div v-for="(arm, i) in arms" :key="i">
                <small>{{ i === 0 ? '左侧' : '右侧' }} · 水平时力矩</small>
                <strong>{{ arm.count }} × {{ arm.distance }}</strong>
                <b>{{ arm.count * arm.distance }} N·cm</b>
              </div>
            </template>
          </div>
          <div v-if="!challenge || passed" class="chalk">
            <div class="chalk-title">
              <Icon :icon="icons.sparkle" />{{ active?.title ?? '课堂笔记' }}
            </div>
            <template v-if="geometry">
              <strong>{{ formula }}</strong>
              <p>{{ explanation }}</p>
            </template>
            <template v-else>
              <strong
                >{{ result.a }}
                {{ ['<', '=', '>'][Math.sign(result.difference) + 1] }}
                {{ result.b }} · {{ tilt }}</strong
              >
              <p>
                力 ×
                力臂相等时，杠杆平衡。刻度乘积比较的是水平时的力矩，倾斜动画只表示转动方向。
              </p>
            </template>
          </div>
          <form
            v-else-if="predicting"
            class="teacher-question"
            @submit.prevent="askClass"
          >
            <label for="class-question">老师提问</label>
            <input
              id="class-question"
              v-model="questionDraft"
              maxlength="160"
              placeholder="输入新问题，或直接用本题提问"
            />
            <button type="submit">
              {{ questionDraft.trim() ? '向全班提问' : '用本题现场提问' }}
              <Icon :icon="icons.right" />
            </button>
          </form>
          <div v-if="geometry && !challenge" class="discover">
            <b>{{ found.size === 4 ? '已集齐！' : '找到的截面' }}</b>
            <span
              v-for="n in [3, 4, 5, 6]"
              :key="n"
              :class="{ seen: found.has(n) }"
              >{{ n }} 边</span
            >
          </div>
          <footer>{{ lesson.book }}</footer>
        </template>
      </aside>
    </div>
  </div>
</template>
<style scoped>
.workshop {
  --ink: rgb(35 49 47);
  --muted: rgb(105 110 100);
  --accent: rgb(5 106 98);
  --mint: rgb(218 241 234);
  --amber: rgb(212 106 20);
  --tint: rgb(255 186 61/54%);
  --line: rgb(55 46 28/13%);
  --ivory: rgb(255 254 248);
  --round: 18px;
  --small: 9px;

  min-height: 100dvh;
  padding: 0 3.1% 18px;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
  background: linear-gradient(115deg, rgb(248 245 236), rgb(239 236 222));
}

.workshop:fullscreen {
  overflow: auto;
}

.review {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  padding: 16px;
  overflow-wrap: anywhere;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

.review-title,
.compare {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
}

.review-title strong {
  font-size: 20px;
}

.review-title button,
.compare button {
  padding: 8px 15px;
  font-size: 14px;
  color: var(--accent);
  white-space: nowrap;
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.compare button {
  flex: 1;
}

.compare button[aria-pressed='true'] {
  background: var(--mint);
  border-color: var(--accent);
}

.explain {
  max-height: 105px;
  padding: 10px 14px;
  overflow: auto;
  color: var(--ivory);
  background: rgb(21 49 48);
  border-radius: var(--small);
}

@media (min-width: 851px) {
  .notebook.chat {
    max-height: clamp(616px, calc(100dvh - 84px), 955px);
    overflow: auto;
  }
}

.discover {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 13px;
}

.discover b {
  margin-right: auto;
}

.discover span {
  padding: 5px 7px;
  color: var(--muted);
  border: 1px dashed var(--line);
  border-radius: var(--small);
}

.discover .seen {
  font-weight: 700;
  color: var(--accent);
  background: var(--mint);
  border-color: transparent;
}

.celebrate {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.celebrate span {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 7px;
  height: 15px;
  background: var(--accent);
  border-radius: var(--small);
  opacity: 0;
  animation: prize 0.9s ease-out;
}

.celebrate span:nth-child(even) {
  background: rgb(255 185 32);
}

@keyframes prize {
  from {
    opacity: 1;
    transform: rotate(var(--turn)) translateY(-40px);
  }

  to {
    opacity: 0;
    transform: rotate(var(--turn)) translateY(-250px) rotate(130deg);
  }
}

@keyframes pop {
  from {
    opacity: 0.5;
    transform: scale(0.9);
  }

  to {
    opacity: 1;
    transform: scale(1);
  }
}

@media (prefers-reduced-motion: no-preference) {
  .badge {
    animation: pop 0.24s ease-out;
  }
}

@media (prefers-reduced-motion: reduce) {
  .celebrate {
    display: none;
  }
}

.workshop button {
  font-weight: 600;
  transition:
    background 0.16s,
    color 0.16s,
    box-shadow 0.16s;
}

.workshop button:disabled {
  cursor: default;
}

.workshop button:hover:enabled {
  color: var(--accent);
  background: var(--mint);
}

.topline,
.layout {
  width: min(100%, 1560px);
  margin: auto;
}

.topline,
.topic,
.tools,
.bar-row,
.rail,
.modes,
.toggles,
.caption,
.weights,
.weights > div,
.check,
.steps,
.badge,
.gesture,
.chalk-title,
.predictions {
  display: flex;
  gap: 10px;
  align-items: center;
}

.topline {
  justify-content: space-between;
  height: 76px;
}

.return {
  font-size: 15px;
}

.topic {
  padding-left: 24px;
  margin-right: auto;
  margin-left: 18px;
  border-left: 1px solid var(--line);
}

.topic small {
  padding: 5px 9px;
  font-size: 13px;
  font-weight: 600;
  color: var(--accent);
  background: var(--mint);
  border-radius: var(--small);
}

.topic h1 {
  font-family: STZhongsong, SimSun, serif;
  font-size: 24px;
  letter-spacing: 1px;
}

.tools button,
.lens button,
.voice {
  width: 36px;
  height: 36px;
  font-size: 20px;
  border-radius: 50%;
}

.tools button {
  background: var(--ivory);
  border: 1px solid var(--line);
}

.tools button.pc-home {
  width: auto;
  padding: 0 14px;
  font-size: 15px;
  color: white;
  white-space: nowrap;
  background: var(--accent);
  border-radius: var(--small);
}

.tools button[aria-pressed='true'] {
  color: var(--amber);
}

.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(350px, 29%, 420px);
  gap: 20px;
  min-height: clamp(610px, calc(100dvh - 104px), 955px);
}

.notebook,
.theatre {
  overflow: hidden;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
  box-shadow: 0 5px 22px rgb(86 68 28/7%);
}

.theatre {
  display: flex;
  flex-direction: column;
}

.board {
  position: relative;
  flex: 1;
  min-height: 400px;
  background: rgb(222 195 158) url('/models/desk.png') center/100% 100%
    no-repeat;
  isolation: isolate;
}

.lens,
.gesture,
.badge {
  position: absolute;
  font-size: 14px;
  background: rgb(255 255 252/90%);
  border: 1px solid rgb(255 255 255/65%);
  border-radius: 26px;
  box-shadow: 0 3px 14px rgb(46 31 15/11%);
}

.badge {
  top: 20px;
  left: 20px;
  padding: 9px 16px;
  font-weight: 700;
  pointer-events: none;
}

.badge span {
  width: 9px;
  height: 9px;
  background: var(--amber);
  border-radius: 50%;
}

.lens {
  top: 18px;
  right: 16px;
  padding: 3px;
}

.gesture {
  bottom: 12px;
  left: 50%;
  padding: 6px 16px;
  font-size: 13px;
  white-space: nowrap;
  pointer-events: none;
  transform: translateX(-50%);
}

.caption {
  gap: 15px;
  min-height: 67px;
  padding: 11px 18px;
  color: var(--ivory);
  background: rgb(21 49 48);
}

.caption.passed {
  background: var(--accent);
}

.caption p {
  flex: 1;
  font-size: 16px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.marker {
  padding: 6px 10px;
  font-size: 14px;
  font-weight: 700;
  color: rgb(52 42 21);
  white-space: nowrap;
  background: rgb(255 203 100);
  border-radius: var(--small);
}

.voice[aria-pressed='true'] {
  color: rgb(255 206 92);
}

.console {
  padding: 18px 22px;
}

.bar-row {
  gap: 15px;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
}

.bar-row input {
  flex: 1;
  min-width: 0;
  height: 22px;
  accent-color: var(--accent);
  cursor: pointer;
}

.bar-row output {
  min-width: 45px;
  font-size: 16px;
  color: var(--accent);
  text-align: right;
}

.action {
  min-height: 40px;
  padding: 0 16px;
  color: white;
  background: var(--accent);
  border-radius: var(--small);
}

.action:hover:enabled {
  box-shadow: inset 0 0 0 1px var(--accent);
}

.central,
.toggles button,
.predictions button,
.weights button {
  padding: 8px 12px;
  font-size: 14px;
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.rail,
.weights {
  gap: 6px;
  justify-content: space-between;
  margin-top: 14px;
}

.rail button {
  flex: 1;
  gap: 6px;
  min-height: 36px;
  font-size: 14px;
  color: var(--muted);
  border-radius: var(--small);
}

.rail button span {
  width: 22px;
  height: 22px;
  font-size: 12px;
  line-height: 22px;
  background: rgb(125 115 81/10%);
  border-radius: 50%;
}

.rail button[aria-pressed='true'],
.central[aria-pressed='true'],
.toggles button[aria-pressed='true'],
.predictions button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

.rail button[aria-pressed='true'] span {
  color: white;
  background: var(--accent);
}

.weights {
  justify-content: space-around;
  font-size: 14px;
}

.weights button {
  width: 32px;
  height: 32px;
  font-size: 17px;
}

.notebook {
  display: flex;
  flex-direction: column;
  gap: 17px;
  padding: 20px;
}

.modes {
  gap: 3px;
  padding: 4px;
  background: rgb(240 239 231);
  border-radius: 12px;
}

.modes button {
  flex: 1;
  gap: 4px;
  height: 38px;
  font-size: 14px;
  color: var(--muted);
  white-space: nowrap;
  border-radius: var(--small);
}

.modes button[aria-pressed='true'] {
  color: var(--accent);
  background: white;
  box-shadow: 0 2px 7px rgb(38 30 11/10%);
}

.experiment h2 {
  margin: 0 0 14px;
  font-size: 19px;
}

.directions {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 9px;
}

.directions button {
  flex-direction: column;
  gap: 4px;
  padding: 8px 0;
  font-size: 13px;
  color: var(--muted);
  background: rgb(251 250 243);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.directions svg path:last-child {
  fill: var(--tint);
  stroke: var(--amber);
}

.directions button[aria-pressed='true'] {
  color: var(--accent);
  background: rgb(237 248 240);
  border-color: var(--accent);
}

.side {
  margin: 19px 0 16px;
}

.toggles {
  gap: 6px;
}

.toggles button {
  flex: 1;
  padding: 8px 2px;
  font-size: 13px;
  white-space: nowrap;
}

.metrics {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  align-items: center;
  padding-top: 16px;
  border-top: 1px dashed var(--line);
}

.metrics p,
.metrics small,
.experiment p {
  font-size: 14px;
  line-height: 1.65;
  color: var(--muted);
}

.metrics strong {
  display: block;
  margin: 5px 0;
  font-size: 22px;
  color: var(--ink);
}

.metrics b {
  display: block;
  margin-top: 5px;
  font-size: 18px;
  color: var(--accent);
}

.paper {
  background-color: rgb(248 246 232);
  background-image:
    linear-gradient(rgb(66 120 123/11%) 1px, transparent 1px),
    linear-gradient(90deg, rgb(66 120 123/11%) 1px, transparent 1px);
  background-size: 13px 13px;
  border-radius: var(--small);
}

.paper svg {
  display: block;
  width: 100%;
  max-height: 144px;
}

.chalk {
  padding: 17px 18px 19px;
  color: rgb(244 247 230);
  background: radial-gradient(
    ellipse at top right,
    rgb(43 92 82),
    rgb(23 58 54)
  );
  border-radius: 13px;
}

.chalk-title {
  font-size: 14px;
  color: rgb(172 224 206);
}

.chalk strong {
  display: block;
  margin-top: 12px;
  font-family: Georgia, 'Microsoft YaHei', sans-serif;
  font-size: 21px;
  color: rgb(255 215 135);
}

.chalk p {
  margin-top: 11px;
  font-size: 15px;
  line-height: 1.75;
}

.notebook footer {
  padding: 0;
  margin-top: auto;
  font-size: 12px;
  color: var(--muted);
  text-align: left;
}

.steps {
  margin-bottom: 20px;
  font-size: 14px;
  color: var(--accent);
}

.steps b {
  margin-right: auto;
}

.steps span {
  width: 26px;
  height: 5px;
  background: var(--line);
  border-radius: 8px;
}

.steps .done {
  background: var(--accent);
}

.guess,
.teacher-question {
  display: grid;
  gap: 9px;
  font-size: 14px;
}

.guess {
  margin-top: 16px;
}

.guess label,
.teacher-question label {
  font-weight: 700;
}

.guess small {
  font-weight: 400;
  color: var(--muted);
}

.fill {
  position: relative;
}

.fill span {
  position: absolute;
  top: 50%;
  right: 12px;
  color: var(--muted);
  pointer-events: none;
  transform: translateY(-50%);
}

.guess input,
.guess textarea,
.teacher-question input {
  display: block;
  width: 100%;
  min-width: 0;
  padding: 10px 12px;
  font: inherit;
  font-size: 16px;
  line-height: 1.4;
  color: var(--ink);
  resize: vertical;
  background: white;
  border: 1px solid rgb(37 74 66/30%);
  border-radius: var(--small);
}

.guess input {
  padding-right: 54px;
  border-color: var(--accent);
}

.guess :is(input, textarea):focus,
.teacher-question input:focus {
  outline: 3px solid var(--mint);
  border-color: var(--accent);
}

.teacher-question,
.submitted {
  padding: 14px;
  color: var(--accent);
  background: var(--mint);
  border-radius: var(--small);
}

.submitted {
  margin: 12px 0;
  overflow-wrap: anywhere;
}

.experiment .invalid {
  color: rgb(170 53 19);
}

.predictions {
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 5px;
}

.predictions button {
  flex: 1;
  padding: 7px 2px;
  white-space: nowrap;
}

.check {
  margin: 14px 0;
}

.retry {
  padding: 8px;
  font-size: 14px;
}

.experiment .goal,
.experiment .correct {
  font-weight: 600;
  color: var(--accent);
}

@media (max-width: 1100px) {
  .workshop {
    padding: 0 14px 14px;
  }

  .layout {
    grid-template-columns: minmax(0, 1fr) 320px;
    gap: 12px;
  }

  .notebook {
    gap: 14px;
    padding: 14px;
  }

  .bar-row {
    gap: 8px;
  }

  .console {
    padding: 12px;
  }

  .rail button {
    flex-direction: column;
    padding: 5px 0;
    font-size: 13px;
  }

  .caption {
    gap: 10px;
    padding: 11px 12px;
  }

  .weights > div {
    gap: 6px;
  }
}

@media (min-width: 851px) and (max-height: 850px) {
  .topline {
    height: 60px;
  }

  .layout {
    min-height: clamp(604px, calc(100dvh - 80px), 770px);
  }

  .notebook {
    gap: 11px;
    padding: 14px;
  }

  .side {
    margin: 12px 0;
  }

  .metrics {
    padding-top: 10px;
  }

  .paper svg {
    max-height: 116px;
  }

  .experiment h2 {
    margin-bottom: 9px;
  }

  .chalk {
    padding: 12px 15px;
  }

  .chalk p,
  .chalk strong {
    margin-top: 6px;
  }

  .console {
    padding: 12px 16px;
  }
}

@media (max-width: 850px) {
  .layout {
    grid-template-columns: 1fr;
    min-height: 0;
  }

  .board {
    min-height: clamp(315px, 68vw, 540px);
  }

  .notebook {
    gap: 18px;
  }

  .topic small {
    display: none;
  }

  .topic {
    padding-left: 12px;
    margin-left: 0;
  }

  .topic h1 {
    font-size: 19px;
  }

  .paper svg {
    max-height: 126px;
  }

  .notebook footer {
    text-align: center;
  }
}

@media (max-width: 550px) {
  .workshop {
    padding: 0 8px 16px;
  }

  .topline {
    gap: 6px;
    height: 58px;
  }

  .topic {
    padding-left: 0;
    border: none;
  }

  .topic h1 {
    font-family: inherit;
    font-size: 16px;
    letter-spacing: 0;
  }

  .tools {
    gap: 4px;
  }

  .tools button {
    width: 30px;
    height: 30px;
    font-size: 16px;
  }

  .return {
    gap: 0;
    font-size: 0;
  }

  .return svg {
    font-size: 22px;
  }

  .lens {
    top: 9px;
    right: 9px;
    display: flex;
  }

  .badge {
    top: 9px;
    left: 9px;
    padding: 7px 10px;
    font-size: 12px;
  }

  .lens button {
    width: 27px;
    height: 27px;
    font-size: 16px;
  }

  .gesture {
    bottom: 5px;
    padding: 4px 9px;
    font-size: 11px;
  }

  .caption p {
    font-size: 14px;
  }

  .caption {
    gap: 8px;
    min-height: 70px;
    padding: 9px;
  }

  .marker {
    padding: 4px 6px;
    font-size: 12px;
  }

  .bar-row:not(.side) {
    flex-wrap: wrap;
    gap: 9px;
  }

  .bar-row:not(.side) label {
    display: none;
  }

  .bar-row .action,
  .bar-row .central {
    gap: 3px;
    min-height: 34px;
    padding: 0 8px;
    font-size: 13px;
  }

  .bar-row output {
    min-width: 28px;
    font-size: 14px;
  }

  .rail button {
    font-size: 12px;
    white-space: nowrap;
  }

  .rail {
    gap: 2px;
    margin-top: 8px;
  }

  .weights {
    font-size: 12px;
  }

  .weights > div {
    gap: 3px;
  }

  .weights button {
    width: 25px;
    height: 30px;
  }

  .console {
    padding: 10px 6px;
  }
}
</style>
