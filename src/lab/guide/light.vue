<script setup lang="ts">
import type { Stand } from '../optics/model';
import type { LightPart } from './light';
import type { LabNote } from './notebook';

import { computed, ref, watch, watchEffect } from 'vue';

import { numberText } from '../course/topic';
import { axis, distance, vertical, xAt } from '../optics/draw';
import {
  cm,
  limits,
  maximum,
  place,
  radius,
  ray,
  screenHalf,
  sourceHalf,
  stands,
} from '../optics/model';
import { project } from '../optics/projection';
import { downloadLesson } from '../workshop/lesson-log';
import ItemIcon from './item-icon.vue';
import {
  lightLink,
  lightModel,
  lightParts,
  lightPresets,
  lightSetup,
  parseLight,
  toggleLight,
} from './light';
import { noteCondition } from './notebook';

const props = defineProps<{ route: string }>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const setup = ref(parseLight(props.route));
const has = (name: LightPart) => setup.value.parts.includes(name);
const rail = computed(() => setup.value.rail);
const model = computed(() => lightModel(setup.value));
const image = computed(() => model.value.image);
const link = computed(() => lightLink(setup.value));
const linkBox = ref('');
const copied = ref(false);
const canvas = ref<HTMLCanvasElement>();
const svg = ref<SVGSVGElement>();
const dragging = ref<Stand>();
const logs = ref<{ label: string; reading: string; url: string }[]>([]);
const lens = computed(() => has('凸透镜') || has('凹透镜'));
const mounted = computed(() => {
  const visible: Stand[] = [];
  if (has('发光字母')) {
    visible.push('source');
  }
  if (lens.value) {
    visible.push('lens');
  }
  if (has('光屏')) {
    visible.push('screen');
  }
  return visible;
});
const names: Record<Stand, string> = { ...stands, source: '发光字母' };
const colors: Record<Stand, string> = {
  source: 'var(--gold)',
  lens: 'var(--glass)',
  screen: 'var(--phosphor)',
};
const x = (stand: Stand) => xAt(rail.value[stand]);
const y = (h: number) => axis - h * vertical;
const comparison = computed(() => {
  const m = image.value?.m;
  if (!m) {
    return;
  }
  const scale = 1 / Math.max(1, Math.abs(m));
  return { object: scale, image: m * scale };
});
// 远离焦面时让孔径采样的投影平滑过渡，避免出现孤立的字母重影。
const softness = computed(() => {
  const i = image.value;
  if (!i || i.focused) {
    return 0;
  }
  const s = i.rail.screen - i.rail.lens;
  return Math.min(12, 3 * Math.abs(1 + s / i.u - s / i.rail.f));
});
const rays = computed(() => {
  const result = image.value;
  if (!result) {
    return [];
  }
  const r = result.rail;
  const end = has('光屏') ? r.screen : maximum;
  return [-radius, 0, sourceHalf].map((h, index) => {
    const start = 'M' + xAt(r.lens) + ' ' + y(h);
    const target = (d: number) =>
      ' L' + xAt(r.lens + d) + ' ' + y(ray(sourceHalf, h, result.u, r.f, d));
    return {
      color: [colors.source, colors.screen, colors.lens][index],
      front: start + ' L' + xAt(r.source) + ' ' + y(sourceHalf),
      path: start + target(end - r.lens),
      extension:
        result.virtual && result.v !== null ? start + target(result.v) : '',
    };
  });
});
const imagePoint = computed(() => {
  const i = image.value;
  if (
    !i ||
    i.v === null ||
    i.m === null ||
    (has('光屏') && i.v > i.rail.screen - i.rail.lens + 0.25)
  ) {
    return;
  }
  const at = i.rail.lens + i.v;
  if (at < 0 || at > maximum) {
    return;
  }
  return { x: xAt(at), y: y(sourceHalf * i.m) };
});
const reading = computed(() => {
  const i = image.value;
  if (!i) {
    return '';
  }
  const position = i.v === null ? '无穷远' : cm(i.v);
  return [model.value.title, '像距 ' + position, model.value.state].join(' · ');
});
function move(key: Stand, position: number) {
  setup.value.rail = place(rail.value, key, position);
}
function startDrag(event: PointerEvent, key: Stand) {
  if (!event.isPrimary || event.button !== 0) {
    return;
  }
  svg.value?.setPointerCapture(event.pointerId);
  dragging.value = key;
}
function drag(event: PointerEvent) {
  if (!dragging.value || !event.isPrimary || !svg.value) {
    return;
  }
  const bounds = svg.value.getBoundingClientRect();
  move(
    dragging.value,
    distance(((event.clientX - bounds.left) * 710) / bounds.width),
  );
}
function record() {
  if (!image.value) {
    return;
  }
  const condition = noteCondition(link.value);
  logs.value.unshift({
    url: link.value,
    label: condition,
    reading: reading.value,
  });
  emit('note', {
    url: link.value,
    condition,
    result: reading.value,
  });
}
function fullUrl(hash: string) {
  return location.href.split('#')[0] + hash;
}
async function share() {
  const url = fullUrl(link.value);
  linkBox.value = url;
  try {
    await navigator.clipboard.writeText(url);
    copied.value = linkBox.value === url;
  } catch {
    copied.value = false;
  }
}
function download() {
  const text = logs.value
    .toReversed()
    .map((row, i) =>
      ['第 ' + (i + 1) + ' 组', row.label, row.reading, fullUrl(row.url)].join(
        '\n',
      ),
    )
    .join('\n\n');
  downloadLesson(
    '光路搭建记录.txt',
    '赣学实验室 · 近轴薄透镜模拟实验\n\n' + text,
    'text/plain',
  );
}
watch(
  () => props.route,
  (route) => {
    setup.value = parseLight(route);
  },
);
watch(link, () => {
  linkBox.value = '';
  copied.value = false;
});
watchEffect(
  () => {
    const ctx = canvas.value?.getContext('2d');
    if (ctx && image.value) {
      project(ctx, image.value.rail, 0, 0, ctx.canvas.width);
    }
  },
  { flush: 'post' },
);
</script>
<template>
  <div class="light">
    <div class="row headline">
      <div>
        <h1>光路自由搭建</h1>
        <p>拖动滑座调焦，再换一片透镜。光屏还能接住清晰的字母吗？</p>
      </div>
      <button @click="share">
        {{ copied ? '已复制链接' : '复制搭建链接' }}
      </button>
    </div>
    <label v-if="linkBox" class="url"
      >打开链接可还原本组装置
      <input
        :value="linkBox"
        readonly
        @focus="($event.target as HTMLInputElement).select()"
      />
    </label>
    <div class="row presets">
      <b>快速搭建</b>
      <button
        v-for="(label, id) in lightPresets"
        :key="id"
        @click="setup = lightSetup(id)"
      >
        {{ label }}
      </button>
      <button @click="setup.parts = []">清空实验台</button>
    </div>
    <div class="desk">
      <section class="rack">
        <h2>器材架</h2>
        <div class="row">
          <button
            v-for="item in lightParts"
            :key="item"
            :aria-pressed="has(item)"
            @click="setup = toggleLight(setup, item)"
          >
            <ItemIcon :name="item" />{{ item }}
          </button>
        </div>
        <p>一座一镜。选另一片可直接替换，点已选器材可取下。</p>
        <label v-if="lens"
          >焦距大小 <b>{{ cm(rail.f) }}</b>
          <input
            type="range"
            aria-label="焦距大小"
            v-model.number="rail.f"
            min="4"
            max="20"
          />
        </label>
      </section>
      <section class="experiment">
        <div class="diagram">
          <svg
            ref="svg"
            viewBox="0 0 710 388"
            role="img"
            :aria-label="`${model.title}光路图`"
            @pointermove="drag"
            @lostpointercapture="dragging = undefined"
            @pointercancel="dragging = undefined"
            @pointerup="dragging = undefined"
          >
            <defs>
              <g id="light-letter">
                <path
                  d="M-10 24V-24H12V-16H-3V-4H8V4H-3V24Z"
                  fill="var(--gold)"
                />
                <circle cx="7" cy="18" r="4" fill="var(--mark)" />
              </g>
              <linearGradient id="light-glass">
                <stop stop-color="var(--glass)" />
                <stop
                  offset=".45"
                  stop-color="var(--glass)"
                  stop-opacity=".15"
                />
                <stop offset="1" stop-color="var(--glass)" stop-opacity=".8" />
              </linearGradient>
              <linearGradient id="light-steel" x2="0" y2="1">
                <stop stop-color="var(--mint)" />
                <stop offset=".12" stop-color="var(--steel)" />
                <stop offset="1" stop-color="var(--night)" />
              </linearGradient>
              <pattern
                id="light-grid"
                width="32.1"
                height="24"
                x="34"
                :y="axis"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M32.1 0H0V24"
                  fill="none"
                  stroke="var(--glass)"
                  opacity=".13"
                />
              </pattern>
              <clipPath id="light-window">
                <rect x="12" y="45" width="686" height="249" rx="8" />
              </clipPath>
            </defs>
            <rect
              x="12"
              y="45"
              width="686"
              height="249"
              rx="8"
              fill="url(#light-grid)"
            />
            <text v-if="!has('光具座')" x="355" :y="axis">
              从器材架选择光具座
            </text>
            <g v-else>
              <g v-for="(key, index) in mounted" :key="key">
                <text
                  :x="((index + 0.5) * 710) / mounted.length"
                  y="30"
                  :fill="colors[key]"
                >
                  {{ names[key] }} {{ cm(rail[key]) }}
                </text>
              </g>
              <g clip-path="url(#light-window)">
                <path
                  :d="`M12 ${axis}h686`"
                  stroke="var(--steel)"
                  stroke-dasharray="8 5"
                />
                <g v-if="lens">
                  <g
                    v-for="k in [-1, 1]"
                    :key="k"
                    :transform="`translate(${xAt(rail.lens + k * rail.f)} ${
                      axis
                    })`"
                  >
                    <circle r="4" fill="var(--glass)" />
                    <text y="24" fill="var(--glass)">F</text>
                  </g>
                </g>
                <g v-for="key in mounted" :key="key">
                  <rect
                    :x="x(key) - 3"
                    :y="axis"
                    width="6"
                    height="115"
                    fill="var(--steel)"
                  />
                </g>
                <g
                  v-if="has('发光字母')"
                  :transform="`translate(${x('source')} ${axis})`"
                >
                  <rect
                    x="-19"
                    y="-31"
                    width="38"
                    height="62"
                    rx="4"
                    fill="var(--night)"
                    stroke="var(--gold)"
                    stroke-width="2"
                  />
                  <use href="#light-letter" />
                </g>
                <path
                  v-if="lens"
                  :transform="`translate(${x('lens')} ${axis})`"
                  :d="
                    has('凸透镜')
                      ? 'M0 -36Q-27 0 0 36Q27 0 0 -36Z'
                      : 'M-14 -36H14Q-6 0 14 36H-14Q6 0 -14 -36Z'
                  "
                  fill="url(#light-glass)"
                  stroke="var(--glass)"
                  stroke-width="2"
                />
                <rect
                  v-if="has('光屏')"
                  :x="x('screen') - 3"
                  :y="y(screenHalf)"
                  width="8"
                  :height="2 * vertical * screenHalf"
                  rx="2"
                  fill="var(--phosphor)"
                />
                <g
                  v-for="line in rays"
                  :key="line.color"
                  :stroke="line.color"
                  stroke-width="2.1"
                  fill="none"
                >
                  <path :d="line.front" />
                  <path :d="line.path" />
                  <path
                    v-if="line.extension"
                    :d="line.extension"
                    stroke-dasharray="6 5"
                    opacity=".86"
                  />
                </g>
                <g
                  v-if="imagePoint"
                  :transform="`translate(${imagePoint.x} ${imagePoint.y})`"
                >
                  <circle r="9" fill="var(--gold)" opacity=".35" />
                  <circle r="4" fill="var(--ivory)" />
                </g>
              </g>
              <rect
                x="12"
                y="294"
                width="686"
                height="84"
                rx="8"
                fill="url(#light-steel)"
              />
              <path d="M24 310H686" stroke="var(--night)" stroke-width="9" />
              <g
                v-for="i in 101"
                :key="i"
                :transform="`translate(${xAt(i - 1)} 331)`"
              >
                <path
                  :d="(i - 1) % 10 ? 'M0 0V9' : 'M0 0V16'"
                  stroke="var(--mint)"
                  opacity=".9"
                />
                <text v-if="(i - 1) % 10 === 0" y="38">{{ i - 1 }}</text>
              </g>
              <g
                v-for="key in mounted"
                :key="key"
                class="handle"
                :transform="`translate(${x(key)} 310)`"
                @pointerdown="startDrag($event, key)"
              >
                <rect
                  x="-15"
                  y="-15"
                  width="30"
                  height="29"
                  rx="5"
                  :fill="colors[key]"
                />
                <path
                  d="M-6 -7V6M0 -7V6M6 -7V6"
                  stroke="var(--night)"
                  stroke-width="2"
                />
                <path d="M-6 12L0 21L6 12" :fill="colors[key]" />
                <rect
                  x="-16"
                  y="-205"
                  width="32"
                  height="232"
                  fill="transparent"
                />
              </g>
            </g>
          </svg>
          <p>近轴薄透镜示意 · 纵向放大 · 刻度单位 cm</p>
        </div>
        <div class="sliders" v-if="has('光具座') && mounted.length">
          <label v-for="key in mounted" :key="key"
            >{{ names[key] }} <b>{{ cm(rail[key]) }}</b>
            <input
              type="range"
              :aria-label="`${names[key]}刻度`"
              :value="rail[key]"
              :min="limits(rail, key)[0]"
              :max="limits(rail, key)[1]"
              step=".5"
              @input="
                move(key, ($event.target as HTMLInputElement).valueAsNumber)
              "
            />
          </label>
        </div>
        <div v-if="comparison" class="comparison">
          <svg
            viewBox="0 0 168 90"
            role="img"
            aria-label="物像相对大小与方向对照"
          >
            <path d="M84 10V80" stroke="var(--steel)" />
            <use
              href="#light-letter"
              :transform="`translate(42 33) scale(${comparison.object})`"
            />
            <use
              href="#light-letter"
              :transform="`translate(126 33) scale(${comparison.image})`"
            />
            <text x="42" y="79">原物</text>
            <text x="126" y="79">{{ image?.virtual ? '虚像' : '实像' }}</text>
          </svg>
          <div>
            <b>物像对照 · 理论值</b>
            <p v-if="image?.virtual">
              虚线向后延长才相交。负像距表示像与原物在透镜同侧。
            </p>
            <p v-else>
              观察字母和圆点的方向。把光屏移离像面，理论像的位置会变吗？
            </p>
          </div>
        </div>
      </section>
      <section class="result">
        <small>光屏正视图</small>
        <div class="projection">
          <canvas
            v-if="image && has('光屏')"
            ref="canvas"
            width="320"
            height="320"
            :style="{ filter: `blur(${softness}px)` }"
            :aria-label="model.state"
          />
          <span v-else>{{ model.state }}</span>
        </div>
        <div role="status">
          <h2>{{ model.title }}</h2>
          <template v-if="image">
            <b>{{ model.state }}</b>
            <dl>
              <dt>物距</dt>
              <dd>{{ cm(image.u) }}</dd>
              <dt>像距</dt>
              <dd>{{ image.v === null ? '无穷远' : cm(image.v) }}</dd>
              <dt>像高 / 物高</dt>
              <dd>
                {{ image.m === null ? '—' : numberText(Math.abs(image.m)) }}
              </dd>
            </dl>
          </template>
          <p>{{ model.hint }}</p>
        </div>
        <button
          class="record"
          :disabled="!image || logs[0]?.url === link"
          @click="record"
        >
          记录这一组
        </button>
      </section>
    </div>
    <section v-if="logs.length" class="logs">
      <div class="row">
        <h2>对照记录</h2>
        <span>点选记录可还原装置</span
        ><button @click="download">导出记录</button>
      </div>
      <button
        v-for="(row, i) in logs"
        :key="i"
        class="restore"
        @click="setup = parseLight(row.url.slice(1))"
      >
        <b>{{ logs.length - i }} · {{ row.label }}</b
        ><span>{{ row.reading }}</span>
      </button>
    </section>
  </div>
</template>
<style scoped>
.light {
  --night: rgb(13 34 45);
  --glass: rgb(123 213 255);
  --steel: rgb(86 122 140);
  --phosphor: rgb(100 236 188);
  --mark: rgb(255 104 55);
}

.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.headline {
  justify-content: space-between;
  margin: 20px 0 12px;
}

.light h1 {
  font-size: 26px;
}

.light h2 {
  font-size: 20px;
}

.light h1,
.light h2 {
  margin: 0;
}

.light p {
  margin: 6px 0;
  font-size: 15px;
  color: var(--muted);
}

.light button,
.url input {
  padding: 8px 12px;
  font: inherit;
  color: var(--ink);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.light button:hover:enabled,
.light button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

.light button:disabled {
  cursor: default;
  opacity: 0.55;
}

.light b {
  color: var(--accent);
}

.light label {
  display: block;
  margin-top: 10px;
  font-weight: 600;
}

.light input {
  box-sizing: border-box;
  display: block;
  width: 100%;
  min-height: 28px;
  margin-top: 4px;
  accent-color: var(--accent);
}

.url input {
  cursor: text;
}

.presets {
  margin: 12px 0;
}

.desk {
  display: grid;
  grid-template-columns: minmax(205px, 20%) minmax(0, 1fr) minmax(235px, 22%);
  gap: 14px;
  align-items: start;
}

.light section {
  padding: 16px;
  overflow: hidden;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

.rack .row {
  margin: 12px 0;
}

.rack button {
  display: flex;
  flex: auto;
  gap: 6px;
  align-items: center;
  justify-content: center;
  padding: 8px;
  font-size: 15px;
}

.rack svg {
  width: 26px;
  height: 26px;
}

.light .experiment {
  padding: 0;
}

.diagram {
  color: var(--mint);
  background: radial-gradient(ellipse at center, rgb(30 62 74), var(--night));
}

.diagram svg {
  display: block;
  width: 100%;
  font-size: 19px;
  font-weight: 600;
  text-anchor: middle;
  fill: currentcolor;
}

.light .diagram p {
  padding: 0 4px 10px;
  margin: 0;
  font-size: 13px;
  color: var(--mint);
  text-align: center;
}

.handle {
  touch-action: none;
  cursor: grab;
}

.handle:active {
  cursor: grabbing;
}

.sliders {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(135px, 1fr));
  gap: 0 14px;
  padding: 4px 16px 14px;
}

.comparison {
  display: flex;
  gap: 14px;
  align-items: center;
  padding: 14px;
  border-top: 1px solid var(--line);
}

.comparison svg {
  flex: none;
  width: min(40%, 168px);
  font-size: 16px;
  background: var(--night);
  border-radius: var(--small);
  text-anchor: middle;
  fill: var(--mint);
}

.projection {
  display: grid;
  place-items: center;
  min-height: 96px;
  margin: 6px 0 12px;
  overflow: hidden;
  color: var(--mint);
  background: var(--night);
  border-radius: var(--small);
}

.projection canvas {
  display: block;
  width: min(150px, 100%);
  height: auto;
}

.result dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 4px;
  padding: 10px;
  margin: 10px 0;
  background: var(--wash);
  border-radius: var(--small);
}

.result dd {
  margin: 0;
  font-weight: 600;
  text-align: right;
}

.light .record {
  width: 100%;
  margin-top: 10px;
  color: var(--ivory);
  background: var(--accent);
}

.logs {
  margin-top: 14px;
}

.logs .row button {
  margin-left: auto;
}

.logs .restore {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  justify-content: space-between;
  width: 100%;
  margin-top: 8px;
  text-align: left;
}

@media (max-width: 1080px) {
  .desk {
    grid-template-columns: minmax(0, 1fr) minmax(235px, 28%);
  }

  .rack {
    display: grid;
    grid-template-columns: 1fr minmax(140px, 23%);
    grid-column: 1/-1;
    gap: 0 18px;
    align-items: center;
  }

  .rack h2,
  .rack p {
    grid-column: 1/-1;
  }

  .rack label {
    grid-area: 2/2;
  }
}

@media (max-width: 740px) {
  .desk {
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }

  .rack {
    display: block;
  }

  .rack .row {
    margin: 6px 0;
  }

  .light button {
    padding: 8px;
    font-size: 14px;
  }

  .light section {
    padding: 12px;
  }

  .light h1 {
    font-size: 22px;
  }

  .light p,
  .light label {
    font-size: 14px;
  }

  .result {
    display: grid;
    grid-template-columns: 33% minmax(0, 1fr);
    gap: 6px 12px;
    align-content: start;
  }

  .result [role='status'] {
    grid-area: 1/2/4/3;
  }

  .projection {
    align-self: start;
    min-height: 68px;
    margin: 0;
    text-align: center;
  }

  .result small,
  .result .record {
    align-self: start;
  }

  .result .record {
    margin: 0;
  }
}
</style>
