<script setup lang="ts">
import type { Part, Rig } from './rig';

import { computed, onBeforeUnmount, ref } from 'vue';

import { shown } from '../course/topic';
import { springs } from '../spring/model';
import ItemIcon from './item-icon.vue';
import { parseRig, parts, rigLink, rigModel, togglePart } from './rig';

const props = defineProps<{ route: string }>();
const rig = ref(parseRig(props.route));
const sim = computed(() => rigModel(rig.value));
const running = ref(false);
const time = ref(0);
const slow = ref(false);
const link = ref('');
const logs = ref<{ label: string; result: string; rig: Rig }[]>([]);
const completed = computed(() => time.value >= sim.value.end);
function has(item: Part) {
  return rig.value.parts.includes(item);
}
const pivot = 68;
const scale = 320;
function at(t: number) {
  const pos = sim.value.position(t);
  return { x: 345 + pos.x * scale, y: pivot + pos.y * scale };
}
const bob = computed(() => at(time.value));
const coil = computed(() => {
  const bottom = bob.value.y - 16;
  const coords = Array.from({ length: 269 }, (_, i) => {
    const ph = (i * Math.PI) / 8;
    return [
      345 + 16 * Math.sin(ph),
      pivot + 13 + ((bottom - pivot - 25) * i) / 268 + 4 * Math.cos(ph),
    ].join(',');
  });
  return ['345,' + pivot, ...coords, '345,' + bottom].join(' ');
});
const trail = computed(() =>
  Array.from({ length: 19 }, (_, i) => at((time.value * i) / 18)),
);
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
function use(r: Rig) {
  reset();
  rig.value = { ...r };
}
function record() {
  const r = rig.value;
  const info = [sim.value.title, r.grams + ' g'];
  if (has('弹簧')) {
    info.push(r.k + ' N/m');
  } else {
    info.push(r.length + ' cm');
  }
  if (has('摆线')) {
    info.push(r.angle + '°');
  }
  logs.value.unshift({
    rig: { ...r },
    label: info.join(' · '),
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
            rig.parts = [];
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
              max="250"
              step="25"
              @input="reset"
          /></label>
          <label v-if="!has('弹簧')"
            >{{ has('摆线') ? '摆长' : '释放高度' }} {{ rig.length }} cm<input
              v-model.number="rig.length"
              type="range"
              min="25"
              max="100"
              step="5"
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
          取 g = 9.8 m/s²，忽略空气阻力和悬挂件质量。轨迹按模拟时间等间隔取样。
        </p>
      </section>
      <section>
        <div class="stage">
          <svg
            viewBox="0 0 690 466"
            role="img"
            :aria-label="`${sim.title}实验台`"
          >
            <defs>
              <linearGradient id="metal">
                <stop stop-color="rgb(50 68 79)" />
                <stop offset=".28" stop-color="white" />
                <stop offset=".57" stop-color="rgb(150 171 181)" />
                <stop offset="1" stop-color="rgb(37 63 75)" />
              </linearGradient>
              <linearGradient id="bar" x2="0" y2="1">
                <stop stop-color="rgb(173 194 203)" />
                <stop offset=".3" stop-color="white" />
                <stop offset="1" stop-color="rgb(56 73 86)" />
              </linearGradient>
              <linearGradient id="table" x2="0" y2="1">
                <stop stop-color="rgb(204 185 151)" />
                <stop offset=".08" stop-color="rgb(231 217 188)" />
                <stop offset="1" stop-color="rgb(194 158 117)" />
              </linearGradient>
              <radialGradient id="brass" cx=".32" cy=".24" r=".79">
                <stop stop-color="white" />
                <stop offset=".14" stop-color="rgb(255 225 160)" />
                <stop offset=".48" stop-color="rgb(214 132 42)" />
                <stop offset=".85" stop-color="rgb(111 57 26)" />
                <stop offset="1" stop-color="rgb(223 150 70)" />
              </radialGradient>
              <pattern
                id="grid"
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
            <rect width="690" height="466" fill="url(#grid)" />
            <rect y="382" width="690" height="84" fill="url(#table)" />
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
                fill="url(#metal)"
              />
              <rect
                x="125"
                y="382"
                width="46"
                height="22"
                rx="5"
                fill="url(#metal)"
              />
              <rect
                x="105"
                y="41"
                width="276"
                height="12"
                rx="5"
                fill="url(#bar)"
              />
              <rect
                x="127"
                y="29"
                width="42"
                height="38"
                rx="6"
                fill="rgb(57 86 101)"
              />
              <circle cx="148" cy="47" r="12" fill="url(#metal)" />
              <circle cx="148" cy="47" r="6" fill="rgb(63 69 80)" />
              <rect
                x="332"
                y="35"
                width="26"
                height="27"
                rx="5"
                fill="url(#brass)"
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
                v-for="n in 101"
                :key="n"
                :transform="`translate(464,${pivot + (n - 1) * 3.2})`"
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
              <line
                v-if="has('摆线')"
                x1="345"
                :y1="pivot"
                :x2="bob.x"
                :y2="bob.y"
                stroke="var(--ink)"
                stroke-width="1.8"
              />
              <g v-if="has('弹簧')">
                <polyline
                  :points="coil"
                  fill="none"
                  stroke="rgb(46 65 82)"
                  stroke-width="4"
                  stroke-linejoin="round"
                />
                <polyline
                  :points="coil"
                  fill="none"
                  stroke="rgb(196 222 237)"
                  stroke-width="1.4"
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
                <g v-if="has('轨迹相机')">
                  <circle
                    v-for="(p, i) in trail"
                    :key="i"
                    :cx="p.x"
                    :cy="p.y"
                    r="3.2"
                    fill="var(--accent)"
                  />
                </g>
                <ellipse
                  :cx="bob.x"
                  cy="414"
                  rx="30"
                  ry="5"
                  fill="rgb(43 35 21)"
                  :opacity="bob.y / 1700"
                />
                <circle :cx="bob.x" :cy="bob.y" r="18" fill="url(#brass)" />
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
              fill="url(#brass)"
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
        <div class="buttons">
          <button class="action" :disabled="!sim.ready" @click="run">
            <template v-if="running">暂停</template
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
      </section>
      <section class="notes">
        <small>当前装置</small>
        <h2>{{ sim.ready ? sim.title : '等待装配' }}</h2>
        <p>{{ sim.guide }}</p>
        <p v-if="sim.ready && !sim.measured">装上刻度尺或秒表来记录读数。</p>
        <p v-if="has('轨迹相机')">绿色点为运动轨迹。</p>
        <div v-if="sim.ready" class="output" role="status">
          <b v-if="completed">{{ sim.measured || '观察结束' }}</b>
          <span v-else>{{
            running ? '模拟进行中' : '准备好后点击运行或释放'
          }}</span>
          <p v-if="completed && has('秒表')">
            {{ sim.cyclic ? '五个周期用时' : '下落用时' }}
            {{ shown(sim.end, 's') }}
          </p>
        </div>
        <h3>对照记录</h3>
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
.buttons,
.rack {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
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
  font-size: 15px;
  color: var(--muted);
  margin: 0.45em 0;
}
.desk {
  display: grid;
  grid-template-columns: minmax(210px, 21%) minmax(0, 1fr) minmax(230px, 22%);
  align-items: start;
  gap: 14px;
  margin-top: 14px;
}
.desk section {
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
  overflow: hidden;
}
.stage {
  background: radial-gradient(ellipse at top, var(--ivory), rgb(222 235 229));
}
.stage svg {
  display: block;
  width: 100%;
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
  font: inherit;
  padding: 8px 11px;
  border: 1px solid var(--line);
  background: var(--ivory);
  border-radius: var(--small);
  cursor: pointer;
  color: var(--ink);
}
.rig button:hover:enabled,
.rig button[aria-pressed='true'] {
  border-color: var(--accent);
  color: var(--accent);
  background: var(--mint);
}
.rig .action {
  background: var(--accent);
  color: var(--ivory);
}
.rig button:disabled {
  opacity: 0.45;
  cursor: default;
}
.rack button {
  display: flex;
  gap: 4px;
  align-items: center;
  justify-content: center;
  flex: auto;
  font-size: 15px;
}
.rack svg {
  width: 25px;
  height: 25px;
}
.sliders {
  border-top: 1px solid var(--line);
  margin-top: 16px;
}
.rig label {
  display: block;
  margin: 12px 0;
  color: var(--accent);
  font-weight: 700;
}
.rig input,
.rig select {
  display: block;
  width: 100%;
  margin: 4px 0;
  accent-color: var(--accent);
  min-height: 26px;
}
.output {
  border-radius: var(--small);
  padding: 12px;
  background: var(--mint);
  color: var(--accent);
  margin-top: 14px;
}
.notes h3 {
  font-size: 17px;
  margin-bottom: 4px;
}
.rig button.log {
  text-align: left;
  display: block;
  width: 100%;
  font-size: 14px;
  margin-top: 8px;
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
