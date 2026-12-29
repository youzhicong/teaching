<script setup lang="ts">
import type { LabNote } from './notebook';
import type { Part, Rig } from './rig';

import { computed, onBeforeUnmount, ref, useId } from 'vue';

import { shown } from '../course/topic';
import { springs } from '../spring/model';
import ItemIcon from './item-icon.vue';
import { noteCondition } from './notebook';
import {
  cameraRate,
  captureRig,
  compareRigs,
  dragRelease,
  fitRig,
  parseRig,
  parts,
  rigLink,
  rigModel,
  rigRange,
  togglePart,
} from './rig';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const rig = ref(parseRig(props.route));
const sim = computed(() => rigModel(rig.value));
const running = ref(false);
const time = ref(0);
const slow = ref(false);
const link = ref('');
const logs = ref<{ label: string; result: string; rig: Rig }[]>([]);
const completed = computed(() => time.value >= sim.value.end);
const comparison = computed(() => {
  const [latest, previous] = logs.value;
  if (latest && previous) {
    return compareRigs(previous.rig, latest.rig);
  }
  return '';
});
function has(item: Part) {
  return rig.value.parts.includes(item);
}
const pivot = 68;
const range = computed(() => rigRange(rig.value.parts));
const cm = computed(() => 320 / range.value.max);
const scale = computed(() => 100 * cm.value);
function project(pos: { x: number; y: number }) {
  return { x: 345 + pos.x * scale.value, y: pivot + pos.y * scale.value };
}
const motion = computed(() => sim.value.motion(time.value));
const bob = computed(() => project(motion.value));
const speed = computed(() => Math.hypot(motion.value.vx, motion.value.vy));
const velocity = computed(() => {
  const { vx, vy } = motion.value;
  return (Math.atan2(vy, vx) * 180) / Math.PI;
});
const equilibrium = computed(
  () => pivot + (0.5 + sim.value.stretch) * scale.value,
);
const diagram = ref<SVGSVGElement>();
const movable = computed(
  () => sim.value.ready && !running.value && !has('弹簧'),
);
const dragging = ref<number>();
function beginDrag(e: PointerEvent) {
  if (!movable.value || e.button !== 0 || dragging.value !== undefined) {
    return;
  }
  diagram.value?.setPointerCapture(e.pointerId);
  dragging.value = e.pointerId;
}
function moveBall(e: PointerEvent) {
  if (!movable.value || dragging.value !== e.pointerId || !diagram.value) {
    return;
  }
  const box = diagram.value.getBoundingClientRect();
  if (!box.width || !box.height) {
    return;
  }
  const x = ((e.clientX - box.left) * 690) / box.width;
  const y = ((e.clientY - box.top) * 466) / box.height;
  reset();
  rig.value = dragRelease(
    rig.value,
    (x - 345) / cm.value,
    (y - pivot) / cm.value,
  );
}
function endDrag(e: PointerEvent) {
  if (dragging.value === e.pointerId) {
    dragging.value = undefined;
  }
}
const coil = computed(() => {
  const end = bob.value.y - (has('小球') ? 30 : 12);
  const start = pivot + 12;
  const pitch = (end - start) / 15;
  const back = [];
  const front = [];
  for (let i = 0; i < 15; i++) {
    const y = start + i * pitch;
    back.push(`M329 ${y} q16 -4 32 ${pitch / 2}`);
    front.push(`M361 ${y + pitch / 2} q-16 8 -32 ${pitch / 2}`);
  }
  return { end, back: back.join(' '), front: front.join(' ') };
});
const clipId = useId();
function paint(name: string) {
  return 'url(#' + clipId + '-' + name + ')';
}
const capture = computed(() => (has('轨迹相机') ? captureRig(sim.value) : []));
const photo = computed(() => Math.floor(time.value * cameraRate + 1e-8));
const lastFrame = computed(() => Math.ceil(sim.value.end * cameraRate));
const trail = computed(() => {
  const end = photo.value + 1;
  return capture.value.slice(Math.max(0, end - 30), end).map(project);
});
function graphY(value: number) {
  const zero = sim.value.cyclic ? 56 : 98;
  const range = sim.value.cyclic ? 42 : 84;
  return zero - (range * value) / sim.value.span;
}
const trace = computed(() =>
  capture.value
    .map((point, i) =>
      [
        20 + (560 * i) / cameraRate / sim.value.end,
        graphY(point.displacement),
      ].join(','),
    )
    .join(' '),
);
const cursor = computed(() => 20 + (560 * time.value) / sim.value.end);
const frameNumber = computed(() =>
  completed.value ? lastFrame.value : photo.value,
);
function scrub(index: number) {
  pause();
  time.value = Math.min(sim.value.end, Math.max(0, index / cameraRate));
}
let frame = 0;
let previous = 0;
function pause() {
  running.value = false;
  cancelAnimationFrame(frame);
}
function reset() {
  pause();
  link.value = '';
  time.value = 0;
}
function step(now: number) {
  const dt = Math.max(0, Math.min(0.08, (now - previous) / 1000));
  previous = now;
  time.value = Math.min(
    sim.value.end,
    time.value + dt * (slow.value ? 0.2 : 1),
  );
  if (completed.value) {
    pause();
  } else {
    frame = requestAnimationFrame(step);
  }
}
function run() {
  if (running.value) {
    pause();
    return;
  }
  if (completed.value) {
    time.value = 0;
  }
  previous = performance.now();
  running.value = true;
  frame = requestAnimationFrame(step);
}
function change(item: Part) {
  reset();
  rig.value = togglePart(rig.value, item);
}
function prepare(hanger?: '弹簧' | '摆线') {
  reset();
  rig.value = fitRig(
    rig.value,
    parts.filter((part) => !['弹簧', '摆线'].includes(part) || part === hanger),
  );
}
function use(r: Rig) {
  reset();
  rig.value = { ...r };
}
function record() {
  const r = rig.value;
  const url = rigLink(r);
  const condition = noteCondition(url);
  logs.value.unshift({
    rig: { ...r, parts: [...r.parts] },
    label: condition,
    result: sim.value.measured,
  });
  emit('note', {
    url,
    condition,
    result: sim.value.measured,
  });
}
async function share() {
  link.value = location.href.split('#')[0] + rigLink(rig.value);
  try {
    await navigator.clipboard.writeText(link.value);
  } catch {
    // 地址仍可手动复制。
  }
}
onBeforeUnmount(pause);
</script>
<template>
  <div class="rig">
    <div class="intro">
      <div>
        <h1>力学自由搭建</h1>
        <p>选装或取下器材。摆线和弹簧共用一个挂点，两者都取下可做自由落体。</p>
      </div>
      <button @click="share">复制搭建链接</button>
    </div>
    <label v-if="link"
      >打开链接可还原器材和参数<input
        :value="link"
        readonly
        @focus="($event.target as HTMLInputElement).select()"
    /></label>
    <div class="presets">
      <b>一键配齐</b>
      <button @click="prepare('摆线')">单摆测周期</button>
      <button @click="prepare('弹簧')">弹簧振子</button>
      <button @click="prepare()">自由落体</button>
    </div>
    <div class="desk">
      <section class="parts">
        <h2>器材架</h2>
        <div class="rack">
          <button
            v-for="item in parts"
            :key="item"
            :aria-pressed="has(item)"
            @click="change(item)"
          >
            <ItemIcon :name="item" />
            {{ has(item) ? '✓ ' : '＋ ' }}{{ item }}
          </button>
        </div>
        <button
          class="clear"
          @click="
            reset();
            rig = fitRig(rig, []);
          "
        >
          清空实验台
        </button>
        <div class="sliders">
          <label v-if="has('小球')"
            >小球质量 {{ rig.grams }} g<input
              v-model.number="rig.grams"
              type="range"
              min="50"
              max="300"
              step="25"
              @input="reset"
          /></label>
          <label v-if="!has('弹簧')"
            >{{ has('摆线') ? '摆长' : '释放高度' }} {{ rig.length }} cm<input
              v-model.number="rig.length"
              type="range"
              min="25"
              :max="range.max"
              :step="range.step"
              @input="reset"
          /></label>
          <label v-if="has('摆线')"
            >释放角 {{ rig.angle }}°<input
              v-model.number="rig.angle"
              type="range"
              min="1"
              max="10"
              @input="reset"
          /></label>
          <label v-if="has('弹簧')"
            >劲度系数<select v-model.number="rig.k" @change="reset">
              <option v-for="k in springs" :key="k" :value="k">
                {{ k }} N/m
              </option>
            </select></label
          >
        </div>
        <p>
          取 g = 9.8
          m/s²，忽略空气阻力和悬挂件质量。以球心为读数位置，钩码组按同质量小球模拟。
        </p>
      </section>
      <section>
        <div class="stage">
          <svg
            ref="diagram"
            viewBox="0 0 690 466"
            role="img"
            :aria-label="`${sim.title}实验台`"
            @pointermove="moveBall"
            @pointerup="endDrag"
            @pointercancel="endDrag"
            @lostpointercapture="endDrag"
          >
            <defs>
              <radialGradient :id="`${clipId}-shadow`">
                <stop stop-color="var(--ink)" />
                <stop offset="1" stop-color="var(--ink)" stop-opacity="0" />
              </radialGradient>
              <linearGradient :id="`${clipId}-metal`">
                <stop stop-color="rgb(50 68 79)" />
                <stop offset=".28" stop-color="white" />
                <stop offset=".57" stop-color="rgb(150 171 181)" />
                <stop offset="1" stop-color="rgb(37 63 75)" />
              </linearGradient>
              <linearGradient :id="`${clipId}-bar`" x2="0" y2="1">
                <stop stop-color="rgb(173 194 203)" />
                <stop offset=".3" stop-color="white" />
                <stop offset="1" stop-color="rgb(56 73 86)" />
              </linearGradient>
              <linearGradient :id="`${clipId}-table`" x2="0" y2="1">
                <stop stop-color="rgb(204 185 151)" />
                <stop offset=".08" stop-color="rgb(231 217 188)" />
                <stop offset="1" stop-color="rgb(194 158 117)" />
              </linearGradient>
              <radialGradient :id="`${clipId}-brass`" cx=".32" cy=".24" r=".79">
                <stop stop-color="white" />
                <stop offset=".14" stop-color="rgb(255 225 160)" />
                <stop offset=".48" stop-color="rgb(214 132 42)" />
                <stop offset=".85" stop-color="rgb(111 57 26)" />
                <stop offset="1" stop-color="rgb(223 150 70)" />
              </radialGradient>
              <pattern
                :id="`${clipId}-grid`"
                width="32"
                height="32"
                patternUnits="userSpaceOnUse"
                y="4"
              >
                <path
                  d="M32 0H0V32"
                  fill="none"
                  stroke="rgb(91 130 123)"
                  opacity=".16"
                />
              </pattern>
            </defs>
            <rect width="690" height="466" :fill="paint('grid')" />
            <rect y="382" width="690" height="84" :fill="paint('table')" />
            <g v-if="has('铁架台')">
              <ellipse
                cx="160"
                cy="429"
                rx="128"
                ry="10"
                fill="rgb(43 35 21)"
                opacity=".14"
              />
              <path d="M85 391H231L262 413V427H51V413Z" fill="rgb(54 75 81)" />
              <path d="M85 391H231L262 413H51Z" fill="rgb(92 120 127)" />
              <rect
                x="141"
                y="20"
                width="15"
                height="382"
                rx="5"
                :fill="paint('metal')"
              />
              <rect
                x="125"
                y="382"
                width="46"
                height="22"
                rx="5"
                :fill="paint('metal')"
              />
              <rect
                x="105"
                y="41"
                width="276"
                height="12"
                rx="5"
                :fill="paint('bar')"
              />
              <rect
                x="127"
                y="29"
                width="42"
                height="38"
                rx="6"
                fill="rgb(57 86 101)"
              />
              <circle cx="148" cy="47" r="12" :fill="paint('metal')" />
              <circle cx="148" cy="47" r="6" fill="rgb(63 69 80)" />
              <rect
                x="332"
                y="35"
                width="26"
                height="27"
                rx="5"
                :fill="paint('brass')"
              />
              <circle
                cx="345"
                cy="64"
                r="5"
                stroke="rgb(86 66 39)"
                stroke-width="3"
                fill="none"
              />
              <line
                x1="345"
                y1="72"
                x2="345"
                y2="388"
                stroke="var(--muted)"
                stroke-dasharray="5 6"
                opacity=".48"
              />
            </g>
            <g v-if="has('刻度尺')">
              <rect
                x="464"
                y="53"
                width="69"
                height="353"
                rx="4"
                fill="rgb(240 219 165)"
                stroke="rgb(184 143 77)"
                stroke-width="2"
              />
              <g
                v-for="n in range.max + 1"
                :key="n"
                :transform="`translate(464,${pivot + (n - 1) * cm})`"
              >
                <path
                  :d="`M0,0h${(n - 1) % 10 ? 9 : 25}`"
                  stroke="var(--ink)"
                />
                <text
                  v-if="(n - 1) % 10 === 0"
                  x="31"
                  y="5"
                  font-size="15"
                  fill="var(--ink)"
                >
                  {{ n - 1 }}
                </text>
              </g>
              <text x="485" y="44" font-size="18" fill="var(--ink)">cm</text>
            </g>
            <g v-if="has('铁架台')">
              <g v-if="sim.ready && has('弹簧')">
                <path
                  :d="`M230 ${equilibrium} H448`"
                  stroke="var(--accent)"
                  stroke-dasharray="6 4"
                />
                <text
                  x="225"
                  :y="equilibrium + 5"
                  font-size="16"
                  text-anchor="end"
                  fill="var(--accent)"
                >
                  平衡点
                </text>
              </g>
              <path
                v-if="sim.ready && has('摆线')"
                :d="`M${345 - scale * sim.span} ${pivot + scale * sim.position(0).y} A${rig.length * cm} ${rig.length * cm} 0 0 0 ${345 + scale * sim.span} ${pivot + scale * sim.position(0).y}`"
                fill="none"
                stroke="var(--accent)"
                stroke-width="2"
                stroke-dasharray="4 4"
              />
              <g v-if="sim.ready && has('摆线')" transform="translate(231 142)">
                <circle r="51" :fill="paint('metal')" />
                <circle r="46" fill="var(--ivory)" stroke="var(--ink)" />
                <path
                  d="M-32 -18 A37 37 0 0 1 32 -18"
                  fill="none"
                  stroke="var(--muted)"
                />
                <path
                  v-for="n in 11"
                  :key="n"
                  d="M0 -37 V-30"
                  :transform="`rotate(${(n - 6) * 12})`"
                  stroke="var(--ink)"
                  stroke-width="1.6"
                />
                <path
                  :transform="`rotate(${(rig.angle - 5) * 12})`"
                  d="M-3 5 L0 -35 L3 5 Z"
                  fill="var(--accent)"
                />
                <circle r="5" fill="var(--ink)" />
                <text
                  y="22"
                  text-anchor="middle"
                  font-size="15"
                  fill="var(--ink)"
                >
                  释放 {{ rig.angle }}°
                </text>
              </g>
              <line
                v-if="has('摆线')"
                x1="345"
                :y1="pivot"
                :x2="bob.x"
                :y2="bob.y"
                stroke="var(--ink)"
                stroke-width="1.8"
              />
              <g v-if="has('弹簧')" stroke-linecap="round" fill="none">
                <path
                  :d="`M345 68 Q346 80 329 80 M329 ${coil.end} h16 v3 a5 5 0 1 1 -5 5`"
                  stroke="var(--ink)"
                  stroke-width="3"
                />
                <path :d="coil.back" stroke="var(--ink)" stroke-width="4" />
                <path :d="coil.front" stroke="var(--muted)" stroke-width="5" />
                <path
                  :d="coil.front"
                  :stroke="paint('metal')"
                  stroke-width="3.6"
                />
              </g>
              <g v-if="has('小球')">
                <line
                  v-if="has('刻度尺')"
                  :x1="bob.x"
                  :y1="bob.y"
                  x2="464"
                  :y2="bob.y"
                  stroke="var(--accent)"
                  stroke-dasharray="5 4"
                />
                <g v-if="has('轨迹相机')" class="trail">
                  <circle
                    v-for="(p, i) in trail"
                    :key="i"
                    :cx="p.x"
                    :cy="p.y"
                    r="3.2"
                    fill="var(--accent)"
                    :opacity="(i + 1) / trail.length"
                  />
                </g>
                <ellipse
                  :cx="bob.x"
                  cy="414"
                  :rx="19 + (388 - bob.y) / 11"
                  :ry="4 + (388 - bob.y) / 44"
                  :fill="paint('shadow')"
                  :opacity="(bob.y / 388) ** 2 * 0.7"
                />
                <g
                  :transform="`translate(${bob.x} ${bob.y})`"
                  :class="{ movable, dragging: dragging !== undefined }"
                  @pointerdown="beginDrag"
                >
                  <circle
                    v-if="sim.cyclic"
                    cy="-20"
                    r="4"
                    stroke="var(--ink)"
                    stroke-width="2"
                    fill="none"
                  />
                  <circle r="18" :fill="paint('brass')" />
                  <path
                    d="M-13 10 Q0 19 12 10"
                    stroke="var(--gold)"
                    opacity=".5"
                    fill="none"
                  />
                  <circle v-if="movable" r="30" fill="transparent" />
                </g>
                <path
                  v-if="has('轨迹相机') && speed > 0.001"
                  :transform="`translate(${bob.x} ${bob.y}) rotate(${velocity})`"
                  d="M20 -2 H43 V-7 L55 0 L43 7 V2 H20 Z"
                  fill="var(--accent)"
                  stroke="var(--ivory)"
                  stroke-width="1.3"
                />
              </g>
              <path
                v-if="!sim.cyclic"
                d="M293 407h104v9H293z"
                fill="var(--ink)"
              />
            </g>
            <circle
              v-else-if="has('小球')"
              cx="345"
              cy="388"
              r="18"
              :fill="paint('brass')"
            />
            <g v-if="has('秒表')">
              <rect
                x="550"
                y="339"
                width="126"
                height="72"
                rx="12"
                fill="rgb(44 63 72)"
              />
              <rect
                x="558"
                y="347"
                width="110"
                height="41"
                rx="6"
                fill="rgb(192 219 196)"
              />
              <text
                x="613"
                y="375"
                text-anchor="middle"
                font-family="monospace"
                font-size="20"
                fill="var(--ink)"
              >
                {{ time.toFixed(3) }} s
              </text>
              <rect
                x="570"
                y="395"
                width="34"
                height="8"
                rx="4"
                fill="var(--gold)"
              />
              <rect
                x="624"
                y="395"
                width="30"
                height="8"
                rx="4"
                fill="var(--mint)"
              />
            </g>
          </svg>
        </div>
        <p v-if="sim.ready && !has('弹簧')" class="drag-hint">
          {{
            has('摆线')
              ? '暂停后拖动摆球，上下调摆长，向右调释放角（1° 至 10°）。'
              : '暂停后上下拖动落球，设置释放高度。'
          }}
        </p>
        <div class="buttons">
          <button class="action" :disabled="!sim.ready" @click="run">
            <template v-if="running">暂停</template
            ><template v-else-if="time > 0 && !completed">继续</template
            ><template v-else>{{
              sim.cyclic ? '运行 5 周期' : '释放小球'
            }}</template>
          </button>
          <button @click="reset">复位</button>
          <button :aria-pressed="slow" @click="slow = !slow">0.2 倍慢放</button>
          <button :disabled="!completed || !sim.measured" @click="record">
            记录结果
          </button>
        </div>
        <div v-if="sim.ready && has('轨迹相机')" class="camera">
          <div class="camera-info">
            <b>{{ sim.axis }}</b>
            <span v-if="has('刻度尺')">
              {{ shown(motion.displacement * 100, 'cm') }}
              <template v-if="has('秒表')">
                · 速率 {{ shown(speed, 'm/s') }}</template
              >
            </span>
          </div>
          <svg
            viewBox="0 0 600 114"
            role="img"
            :aria-label="`${sim.axis}随时间的变化`"
          >
            <defs>
              <clipPath :id="clipId">
                <rect :width="cursor" height="114" />
              </clipPath>
            </defs>
            <path d="M20 14H580 M20 98H580" fill="none" stroke="var(--line)" />
            <path
              v-for="i in 11"
              :key="i"
              :d="`M${20 + (i - 1) * 56} 14V98`"
              stroke="var(--line)"
            />
            <path :d="`M20 ${graphY(0)}H580`" stroke="var(--muted)" />
            <polyline
              :points="trace"
              stroke="var(--accent)"
              stroke-width="3"
              fill="none"
              :clip-path="`url(#${clipId})`"
            />
            <path
              :d="`M${cursor} 8V104`"
              stroke="var(--muted)"
              stroke-dasharray="3 3"
            />
            <circle
              :cx="cursor"
              :cy="graphY(motion.displacement)"
              r="5"
              fill="var(--gold)"
              stroke="var(--ink)"
            />
          </svg>
          <div class="scrubber">
            <button
              :disabled="!time"
              @click="scrub(Math.ceil(time * cameraRate - 1e-8) - 1)"
            >
              上一帧
            </button>
            <input
              aria-label="逐帧观察"
              type="range"
              min="0"
              :max="lastFrame"
              :value="frameNumber"
              @input="scrub(Number(($event.target as HTMLInputElement).value))"
            />
            <button :disabled="completed" @click="scrub(photo + 1)">
              下一帧
            </button>
          </div>
          <p>
            每秒拍摄
            {{ cameraRate }} 帧，横轴为时间。拖动滑条定格，箭头指示运动方向。
          </p>
        </div>
      </section>
      <section class="notes">
        <small>当前装置</small>
        <h2>{{ sim.ready ? sim.title : '等待装配' }}</h2>
        <p>{{ sim.guide }}</p>
        <p v-if="sim.ready && !sim.measured">装上刻度尺或秒表来记录读数。</p>
        <p v-if="has('轨迹相机')">绿点为最近 30 帧的位置，越密表示运动越慢。</p>
        <button v-else-if="sim.ready" @click="change('轨迹相机')">
          装上轨迹相机
        </button>
        <div v-if="sim.ready" class="output" role="status">
          <b v-if="completed">{{ sim.measured || '观察结束' }}</b>
          <span v-else-if="time > 0 && !running">已定格在当前位置</span>
          <span v-else>{{
            running ? '模拟进行中' : '准备好后点击运行或释放'
          }}</span>
          <p v-if="completed && has('秒表')">
            {{ sim.cyclic ? '五个周期用时' : '下落用时' }}
            {{ shown(sim.end, 's') }}
          </p>
        </div>
        <h3>对照记录</h3>
        <p v-if="comparison" class="comparison" role="status">
          这次与上次相比，{{ comparison }}
        </p>
        <p v-if="!logs.length">
          运行完成后记录结果，再换器材。点记录可恢复装置。
        </p>
        <button
          v-for="(log, i) in logs"
          :key="i"
          class="log"
          @click="use(log.rig)"
        >
          {{ log.label }}<br />{{ log.result }}
        </button>
      </section>
    </div>
  </div>
</template>

<style scoped>
.intro,
.presets,
.buttons,
.rack {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.intro {
  justify-content: space-between;
  margin: 20px 0 14px;
}

.rig h1 {
  font-size: 26px;
}

.rig h2 {
  font-size: 21px;
}

.rig p {
  margin: 0.45em 0;
  font-size: 15px;
  color: var(--muted);
}

.desk {
  display: grid;
  grid-template-columns: minmax(210px, 21%) minmax(0, 1fr) minmax(230px, 22%);
  gap: 14px;
  align-items: start;
  margin-top: 14px;
}

.desk section {
  overflow: hidden;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

.stage {
  background: radial-gradient(ellipse at top, var(--ivory), rgb(222 235 229));
}

.stage svg {
  display: block;
  width: 100%;
}

.stage .movable {
  touch-action: none;
  cursor: grab;
}

.stage .dragging {
  cursor: grabbing;
}

.rig .drag-hint {
  margin: 10px 16px 0;
}

.camera {
  padding: 12px 16px;
  font-size: 14px;
  border-top: 1px solid var(--line);
}

.camera-info {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  justify-content: space-between;
  font-variant-numeric: tabular-nums;
  color: var(--accent);
}

.camera svg {
  display: block;
  width: 100%;
  margin-block: 8px;
  background: var(--wash);
  border-radius: var(--small);
}

.scrubber {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
}

.scrubber input {
  min-width: 0;
}

.notes .comparison {
  padding: 10px;
  color: var(--accent);
  background: var(--mint);
  border-left: 3px solid var(--accent);
}

.parts,
.notes,
.buttons {
  padding: 16px;
}

.rack {
  margin: 12px 0;
}

.rig button,
.rig select {
  padding: 8px 11px;
  font: inherit;
  color: var(--ink);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.rig button:hover:enabled,
.rig button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

.rig .action {
  color: var(--ivory);
  background: var(--accent);
}

.rig button:disabled {
  cursor: default;
  opacity: 0.45;
}

.rack button {
  display: flex;
  flex: auto;
  gap: 4px;
  align-items: center;
  justify-content: center;
  font-size: 15px;
}

.rack svg {
  width: 25px;
  height: 25px;
}

.sliders {
  margin-top: 16px;
  border-top: 1px solid var(--line);
}

.rig label {
  display: block;
  margin: 12px 0;
  font-weight: 700;
  color: var(--accent);
}

.rig input,
.rig select {
  display: block;
  width: 100%;
  min-height: 26px;
  margin: 4px 0;
  accent-color: var(--accent);
}

.output {
  padding: 12px;
  margin-top: 14px;
  color: var(--accent);
  background: var(--mint);
  border-radius: var(--small);
}

.notes h3 {
  margin-bottom: 4px;
  font-size: 17px;
}

.rig button.log {
  display: block;
  width: 100%;
  margin-top: 8px;
  font-size: 14px;
  text-align: left;
}

@media (max-width: 1100px) {
  .desk {
    grid-template-columns: minmax(210px, 28%) 1fr;
  }

  .notes {
    grid-column: 1/-1;
  }
}

@media (max-width: 740px) {
  .desk {
    grid-template-columns: 1fr;
  }

  .rack button,
  .rig button {
    font-size: 14px;
  }

  .rig label {
    margin: 6px 0;
  }

  .parts,
  .buttons {
    padding: 10px;
  }
}
</style>
