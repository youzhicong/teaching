<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { Reading } from './experiment';
import type { LabNote } from './notebook';

import { computed, onBeforeUnmount, ref, shallowRef } from 'vue';

import { hasFilm } from '../cinema/film';
import { numberText, ratio, shown } from '../course/topic';
import Viewer from '../viewer.vue';
import { lessons as wiringLessons } from '../wiring/board';
import { downloadLesson } from '../workshop/lesson-log';
import { analyzerFromLesson } from './analyzer';
import { cartsFromLesson } from './carts';
import { cellMeterFromLesson } from './cell-meter';
import { displacementFromLesson } from './displacement';
import { equilibriumFromLesson } from './equilibrium';
import EquipmentBoard from './equipment-board.vue';
import { experiment } from './experiment';
import { extensionFromLesson } from './extension';
import { flightFromLesson } from './flight';
import { fluxFromLesson } from './flux';
import { freeDropFromLesson } from './free-drop';
import { fringeFromLesson } from './fringe';
import { gasFromLesson } from './gas';
import { heatCupFromLesson } from './heat-cup';
import { instruments } from './instruments';
import { describeItem, packingList } from './inventory';
import { ionCupFromLesson } from './ion-cup';
import ItemIcon from './item-icon.vue';
import { packing, supplies } from './kits';
import { lightLink, lightSetup } from './light';
import { manometerFromLesson } from './manometer';
import { mixtureLink, setup as setupMixture } from './mixture';
import { benchTitles } from './notebook';
import { physicsBenches, physicsFromLesson } from './physics-bench';
import { rateCellFromLesson } from './rate-cell';
import { rcCircuitFromLesson } from './rc-circuit';
import { refractionFromLesson } from './refraction';
import { assemble, rigLink, togglePart } from './rig';
import { scopeFromLesson } from './scope';
import { slopeLink, slopeSetup } from './slope';
import { tapeFromLesson } from './tape';
import { titrateFromLesson } from './titrate';
import { torqueFromLesson } from './torque';
import { volumetricFromLesson } from './volumetric';
import { wireGaugeFromLesson } from './wire-gauge';

const props = defineProps<{
  lesson: Lesson;
  paired?: boolean;
  picked: string[];
  point?: Reading;
}>();
const emit = defineEmits<{ note: [row: LabNote] }>();
const scene = props.lesson.scene;
const model = experiment(scene);
const { gear, pointA, pointB, x, y, options, quiz } = model;
const items = supplies(scene);
const groups = ref(1);
const arranging = ref(false);
const dialog = ref<HTMLDialogElement>();
const opened = ref(false);
const instrument = instruments[scene];
const activeGroup = ref(0);
const teams = Array.from({ length: 6 }, (_, i) => ({
  group: '第 ' + (i + 1) + ' 组',
  slot: i,
}));
const wiring = wiringLessons[scene];
const current = ref(props.point ?? pointA);
const titrateLink = computed(() =>
  titrateFromLesson(scene, current.value.a, current.value.b),
);
const volumetricLink = computed(() =>
  volumetricFromLesson(scene, current.value.a, current.value.b),
);
const heatCupLink = computed(() =>
  heatCupFromLesson(scene, current.value.a, current.value.b),
);
const fringeLink = computed(() =>
  fringeFromLesson(scene, current.value.a, current.value.b),
);
const analyzerLink = computed(() =>
  analyzerFromLesson(scene, current.value.a, current.value.b),
);
const rcCircuitLink = computed(() =>
  rcCircuitFromLesson(scene, current.value.a, current.value.b),
);
const freeDropLink = computed(() =>
  freeDropFromLesson(scene, current.value.a, current.value.b),
);
const flightLink = computed(() =>
  flightFromLesson(scene, current.value.a, current.value.b),
);
const tapeLink = computed(() =>
  tapeFromLesson(scene, current.value.a, current.value.b),
);
const cellMeterLink = computed(() =>
  cellMeterFromLesson(scene, current.value.a, current.value.b),
);
const fluxLink = computed(() =>
  fluxFromLesson(scene, current.value.a, current.value.b),
);
const scopeLink = computed(() =>
  scopeFromLesson(scene, current.value.a, current.value.b),
);
const ionCupLink = computed(() =>
  ionCupFromLesson(scene, current.value.a, current.value.b),
);
const rateCellLink = computed(() =>
  rateCellFromLesson(scene, current.value.a, current.value.b),
);
const physicsBench = physicsBenches.find((m) => m.scene === scene);
const physicsLink = computed(() =>
  physicsFromLesson(scene, current.value.a, current.value.b),
);
const equilibriumLink = computed(() =>
  equilibriumFromLesson(scene, current.value.a, current.value.b),
);
const extensionLink = computed(() =>
  extensionFromLesson(scene, current.value.a, current.value.b),
);
const wireGaugeLink = computed(() =>
  wireGaugeFromLesson(scene, current.value.a, current.value.b),
);
const displacementLink = computed(() =>
  displacementFromLesson(scene, current.value.a, current.value.b),
);
const gas = computed(() =>
  gasFromLesson(scene, current.value.a, current.value.b),
);
const disc = computed(() =>
  refractionFromLesson(scene, current.value.a, current.value.b),
);
const carts = computed(() =>
  cartsFromLesson(scene, current.value.a, current.value.b),
);
const optics = computed(() => {
  const light = lightSetup();
  // 留出移动光屏的空间，学生仍需自己对焦。
  light.rail.source = 15;
  light.rail.lens = 15 + current.value.a;
  light.rail.screen = light.rail.lens + 20;
  light.rail.f = current.value.b;
  return lightLink(light);
});
const slope = computed(() => {
  if (scene === 'incline') {
    return slopeLink(slopeSetup(current.value.a, current.value.b));
  }
  if (['friction', 'inertia', 'ramp'].includes(scene)) {
    return slopeLink({ ...slopeSetup(), surface: 1 });
  }
  return '';
});
const beaker = computed(() => {
  if (['acidscale', 'indicator', 'neutral', 'titration'].includes(scene)) {
    return '#diy/mix/neutral';
  }
  if (['solubility', 'solution'].includes(scene)) {
    const salt = setupMixture('salt');
    salt.salt = current.value.a;
    salt.water = current.value.b;
    return mixtureLink(salt);
  }
  if (scene === 'dilution') {
    return '#diy/mix/salt';
  }
  if (['buoyancy', 'netforce'].includes(scene)) {
    return '#diy/mix/force';
  }
  if (['density', 'labtools', 'liquiddensity'].includes(scene)) {
    return '#diy/mix/float';
  }
  return '';
});
const mechanics = computed(() => {
  const rig = assemble();
  if (scene === 'pendulum') {
    rig.length = Math.round(current.value.a * 100);
    rig.grams = current.value.b;
    return rigLink(rig);
  }
  if (scene === 'swing') {
    rig.length = current.value.a;
    return rigLink(rig);
  }
  if (['elastic', 'hooke', 'resonance', 'shm'].includes(scene)) {
    return rigLink(togglePart(rig, '弹簧'));
  }
  if (['conserve', 'energy', 'fall', 'gravity'].includes(scene)) {
    return rigLink(togglePart(rig, '摆线'));
  }
  return '';
});
function downloadKit() {
  downloadLesson(
    props.lesson.title + '-器材清单.txt',
    packingList(scene, props.lesson.title, groups.value),
    'text/plain',
  );
}
const materials =
  !!options || ['历史', '政治', '语文'].includes(props.lesson.subject);
const chosen = ref(
  props.point ? [...gear] : gear.filter((item) => props.picked.includes(item)),
);
const missing = computed(() =>
  gear.filter((item) => !chosen.value.includes(item)),
);
const ready = computed(() => missing.value.length === 0);
function complete() {
  chosen.value = [...gear];
  arranging.value = false;
}
const viewer = shallowRef<InstanceType<typeof Viewer>>();
const controls = y ? [x, y] : [x];
const vertical = ref(model.axis === 'y');
const profile = computed(() => {
  const point = current.value;
  if (point.value === undefined) {
    return;
  }
  const axis = vertical.value && y ? y : x;
  const step = axis[5] ?? 1;
  const n = Math.round((axis[3] - axis[2]) / step);
  const dots = Array.from({ length: n + 1 }, (_, i) => {
    const v = axis[2] + i * step;
    const sample = vertical.value
      ? model.measure(point.a, v)
      : model.measure(v, point.b);
    return sample.value ?? 0;
  });
  const min = Math.min(...dots);
  const max = Math.max(...dots);
  const level = (v: number) =>
    min === max ? 38 : 66 - (56 * (v - min)) / (max - min);
  const px = ratio(axis, vertical.value ? point.b : point.a) * 300;
  return {
    axis,
    px,
    py: level(point.value),
    min,
    max,
    points: dots.map((d, i) => ({ x: (i * 300) / n, y: level(d) })),
  };
});
const visual = ref(true);
const playing = ref(false);
const frozen = ref(
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
);
const answer = ref(-1);
const reveal = ref(false);
const masked = ref(false);
const share = ref('');
const copied = ref(false);
const rows = ref<Reading[]>([]);
const storageKey = 'ganxue-diy-1-' + scene;
try {
  const saved: unknown = props.paired
    ? []
    : JSON.parse(sessionStorage.getItem(storageKey) ?? '[]');
  if (Array.isArray(saved)) {
    for (const pair of saved.slice(0, 30)) {
      if (
        Array.isArray(pair) &&
        pair.length === 2 &&
        pair.every(Number.isFinite)
      ) {
        rows.value.push(model.measure(pair[0], pair[1]));
      }
    }
  }
} catch {
  // 隐私浏览模式下保留当前窗口中的记录。
}
function persist() {
  if (props.paired) {
    return;
  }
  try {
    sessionStorage.setItem(
      storageKey,
      JSON.stringify(rows.value.map((r) => [r.a, r.b])),
    );
  } catch {
    // 不允许存储时仍可下载。
  }
}
const last = computed(() => rows.value[0]);
const duplicate = computed(
  () => last.value?.a === current.value.a && last.value?.b === current.value.b,
);
const delta = computed(() => {
  const r = last.value;
  if (!r || duplicate.value) {
    return '';
  }
  if (r.a !== current.value.a && r.b !== current.value.b) {
    return '两个条件都变了。要判断单个因素的影响，请固定其中一项。';
  }
  return model.compare(r, current.value);
});
const guide = computed(() => {
  if (!ready.value) {
    return (
      '还缺 ' + missing.value.join('、') + '。配齐后可以调节条件、读取结果。'
    );
  }
  if (!last.value) {
    return '先选「对照 A」并记录，再切换到「对照 B」或自己调节。';
  }
  if (duplicate.value) {
    return '已记录。换一个条件，观察前后差异。';
  }
  return '可记录当前结果，或点历史记录复现。';
});
let clock = 0;
function stop() {
  window.clearInterval(clock);
  playing.value = false;
}
onBeforeUnmount(stop);
function pick(item: string) {
  stop();
  share.value = '';
  chosen.value = chosen.value.includes(item)
    ? chosen.value.filter((v) => v !== item)
    : [...chosen.value, item];
}
function apply(p: Reading) {
  stop();
  share.value = '';
  current.value = p;
}
function tune(i: number, v: number) {
  vertical.value = i === 1;
  apply(
    i === 0
      ? model.measure(v, current.value.b)
      : model.measure(current.value.a, v),
  );
}
function show() {
  if (playing.value) {
    stop();
    return;
  }
  apply(pointA);
  playing.value = true;
  const bySecond = model.axis === 'y';
  vertical.value = bySecond;
  const start = bySecond ? pointA.b : pointA.a;
  const end = bySecond ? pointB.b : pointB.a;
  const step = (bySecond ? y : x)?.[5] ?? 1;
  const count = Math.min(32, Math.round(Math.abs(end - start) / step));
  let i = 0;
  clock = window.setInterval(
    () => {
      i++;
      const v = start + ((end - start) * i) / count;
      current.value = bySecond
        ? model.measure(pointA.a, v)
        : model.measure(v, pointA.b);
      if (i >= count) {
        apply(pointB);
      }
    },
    Math.max(options ? 1250 : 110, 2800 / count),
  );
}
function record() {
  if (!ready.value || duplicate.value || rows.value.length >= 30) {
    return;
  }
  stop();
  rows.value.unshift(current.value);
  const { a, b, condition, result } = current.value;
  emit('note', { url: ['#diy', scene, a, b].join('/'), condition, result });
  persist();
}
function save() {
  const lines = [
    props.lesson.title,
    '器材与材料 ' + packing(scene).join('、'),
    model.task,
    '',
    ...rows.value
      .toReversed()
      .map((r, i) =>
        [i + 1, r.condition, r.clue, r.result].filter(Boolean).join(' '),
      ),
    '',
    model.principle,
    model.check,
  ];
  downloadLesson(
    props.lesson.title + '-实验记录.txt',
    lines.join('\n'),
    'text/plain',
  );
}
async function copy() {
  stop();
  const { a, b } = current.value;
  const url = new URL(location.href);
  url.hash = ['diy', scene, a, b].join('/');
  share.value = url.href;
  copied.value = false;
  try {
    await navigator.clipboard.writeText(url.href);
    copied.value = true;
  } catch {
    // 浏览器禁止剪贴板时显示可手动复制的地址。
  }
}
</script>
<template>
  <div class="station">
    <div class="headline">
      <div>
        <small>{{ lesson.stage }} · {{ lesson.subject }}</small>
        <h1>{{ lesson.title }}</h1>
      </div>
      <button :disabled="!ready" @click="copy">复制实验方案链接</button>
    </div>
    <label v-if="share" class="share"
      >{{
        copied
          ? '已复制，学生打开即可复现实验条件'
          : '选中并复制下面的方案地址'
      }}<input
        readonly
        :value="share"
        @focus="($event.target as HTMLInputElement).select()"
    /></label>
    <div class="workspace">
      <div class="rail">
        <section>
          <div class="line">
            <h2>01 {{ materials ? '器材与材料' : '选器材' }}</h2>
            <small>{{ chosen.length }} / {{ gear.length }}</small>
          </div>
          <div class="equipment-grid">
            <button
              v-for="{ name, count } in items"
              :key="name"
              :title="describeItem(name).hint"
              :aria-pressed="chosen.includes(name)"
              @click="pick(name)"
            >
              <ItemIcon :name="name" />
              <span
                >{{ name }}<b v-if="count > 1"> × {{ count }}</b></span
              >
              <i>{{ chosen.includes(name) ? '✓' : '＋' }}</i>
            </button>
          </div>
          <button v-if="!ready" class="diy-primary full" @click="complete">
            一键配齐
          </button>
          <button
            v-else
            class="full"
            @click="
              stop();
              chosen = [];
              share = '';
            "
          >
            收回全部
          </button>
          <div class="group-count">
            <label
              >分组
              <input
                type="number"
                min="1"
                max="99"
                step="1"
                aria-label="实验组数"
                v-model.number="groups"
            /></label>
            <button
              @click="downloadKit"
              :disabled="!Number.isInteger(groups) || groups < 1 || groups > 99"
            >
              下载清单
            </button>
          </div>
          <details>
            <summary>查看各组用量与器材用途</summary>
            <p v-for="{ name, count } in items" :key="name">
              <b
                >{{ name }} · 每组 {{ count
                }}<template
                  v-if="Number.isInteger(groups) && groups >= 1 && groups <= 99"
                >
                  · 共 {{ groups * count }}</template
                ></b
              ><br />{{ describeItem(name).hint }}
            </p>
          </details>
        </section>
        <section>
          <h2>02 {{ options ? '切换观察点' : '调节条件' }}</h2>
          <fieldset :disabled="!ready">
            <div v-if="options" class="choices">
              <button
                v-for="(option, i) in options"
                :key="option"
                :aria-pressed="current.a === i"
                @click="tune(0, i)"
              >
                {{ option }}
              </button>
            </div>
            <template v-else>
              <div class="setting" v-for="(axis, i) in controls" :key="axis[0]">
                <label :for="`knob-${i}`"
                  >{{ axis[0]
                  }}<b>{{
                    shown(i === 0 ? current.a : current.b, axis[1])
                  }}</b></label
                >
                <input
                  :id="`knob-${i}`"
                  type="range"
                  :min="axis[2]"
                  :max="axis[3]"
                  :step="axis[5] ?? 1"
                  :value="i === 0 ? current.a : current.b"
                  @input="
                    tune(i, ($event.target as HTMLInputElement).valueAsNumber)
                  "
                />
                <div class="line">
                  <small>{{ shown(axis[2], axis[1]) }}</small><small>{{
                    shown(axis[3], axis[1])
                  }}</small>
                </div>
              </div>
            </template>
            <div class="twins">
              <button @click="apply(pointA)">对照 A</button
              ><button @click="apply(pointB)">对照 B</button>
            </div>
            <button class="full" @click="show">
              {{ playing ? '暂停演示' : '演示 A → B' }}
            </button>
          </fieldset>
        </section>
      </div>
      <section class="experiment">
        <div class="task"><b>本课任务</b> {{ model.task }}</div>
        <div class="view-switch">
          <button
            :aria-pressed="!ready || arranging"
            @click="
              arranging = true;
              stop();
            "
          >
            器材台
          </button>
          <button
            :disabled="!ready"
            :aria-pressed="ready && !arranging"
            @click="arranging = false"
          >
            模拟实验
          </button>
          <button
            v-if="instrument"
            class="diy-primary"
            :disabled="!ready"
            @click="
              stop();
              opened = true;
              dialog?.showModal();
            "
          >
            操作{{ instrument[0] }}
          </button>
          <a v-if="hasFilm(scene)" :href="`#cinema/${scene}`">看语文短片 ↗</a>
          <a v-if="scene === 'lens'" :href="optics">带入物距和焦距 ↗</a>
          <a v-if="scene === 'vision'" href="#diy/light/diverge"
            >换用凹透镜 ↗</a
          >
          <a v-if="mechanics" :href="mechanics"
            >{{
              ['pendulum', 'swing'].includes(scene) ? '带入摆长' : '力学换装'
            }}
            ↗</a
          >
          <a v-if="slope" :href="slope"
            >{{ scene === 'incline' ? '带入倾角和质量' : '拓展斜面实验' }} ↗</a
          >
          <a v-if="beaker" :href="beaker"
            >{{
              ['solubility', 'solution'].includes(scene)
                ? '带入食盐和水'
                : '烧杯拓展实验'
            }}
            ↗</a
          >
          <a v-if="wiring" :href="`#diy/wiring/${wiring}`">动手接线 ↗</a>
          <a v-if="titrateLink" :href="titrateLink">带入酸碱滴定台 ↗</a>
          <a v-if="volumetricLink" :href="volumetricLink">带入容量瓶定容台 ↗</a>
          <a v-if="heatCupLink" :href="heatCupLink">带入量热实验台 ↗</a>
          <a v-if="fringeLink" :href="fringeLink">带入双缝干涉台 ↗</a>
          <a v-if="analyzerLink" :href="analyzerLink">带入偏振光实验台 ↗</a>
          <a v-if="rcCircuitLink" :href="rcCircuitLink">带入电容充放电台 ↗</a>
          <a v-if="freeDropLink" :href="freeDropLink">带入自由落体台 ↗</a>
          <a v-if="flightLink" :href="flightLink">带入平抛运动台 ↗</a>
          <a v-if="tapeLink" :href="tapeLink">带入纸带测速台 ↗</a>
          <a v-if="cellMeterLink" :href="cellMeterLink">带入电源内阻台 ↗</a>
          <a v-if="fluxLink" :href="fluxLink">带入电磁感应台 ↗</a>
          <a v-if="scopeLink" :href="scopeLink">带入交流示波台 ↗</a>
          <a v-if="ionCupLink" :href="ionCupLink">带入离子沉淀台 ↗</a>
          <a v-if="rateCellLink" :href="rateCellLink">带入反应速率台 ↗</a>
          <a v-if="physicsBench && physicsLink" :href="physicsLink"
            >带入{{ benchTitles[physicsBench.key] }} ↗</a
          >
          <a v-if="equilibriumLink" :href="equilibriumLink">带入动态平衡台 ↗</a>
          <a v-if="extensionLink" :href="extensionLink">带入弹簧测量台 ↗</a>
          <a v-if="wireGaugeLink" :href="wireGaugeLink">带入金属丝测量台 ↗</a>
          <a v-if="displacementLink" :href="displacementLink"
            >带入排水测密度 ↗</a
          >
          <a v-if="carts" :href="carts">带入双车碰撞台 ↗</a>
          <a v-if="gas" :href="gas">带入气体压强台 ↗</a>
          <a v-if="disc" :href="disc">带入光学转盘 ↗</a>
          <a
            v-if="scene === 'hydro'"
            :href="manometerFromLesson(current.a, current.b)"
            >带入深度和密度 ↗</a
          >
          <a v-if="scene === 'lever'" :href="torqueFromLesson(current.a)"
            >带入杠杆挂点 ↗</a
          >
        </div>
        <EquipmentBoard
          v-show="!ready || arranging"
          :items="items"
          :chosen="chosen"
          @pick="pick"
        />
        <div v-if="ready && !arranging" class="stage">
          <Viewer
            v-if="visual"
            ref="viewer"
            :scene="scene"
            :value="current.a"
            :second="current.b"
            :paused="frozen"
            @unavailable="visual = false"
          />
          <img v-else :src="`/models/${scene}.webp`" alt="静态参考图" />
          <small class="badge"
            >{{ ready ? '模拟实验' : '装配预览' }} ·
            {{ visual ? '拖动旋转' : '静态参考图，读数仍可调节' }}</small
          >
          <div class="tools" v-if="visual">
            <button v-if="scene === 'pendulum'" @click="frozen = !frozen">
              {{ frozen ? '继续摆动' : '暂停摆动' }}
            </button>
            <button aria-label="放大模型" @click="viewer?.zoom(1.2)">＋</button>
            <button aria-label="缩小模型" @click="viewer?.zoom(1 / 1.2)">
              −
            </button>
            <button @click="viewer?.reset()">复位</button>
          </div>
        </div>
        <div class="result" aria-live="polite">
          <div v-if="ready">
            <small>{{ current.condition }}</small>
            <p v-if="visual && !arranging && scene === 'incline'">
              红色为重力，蓝色和绿色分别是沿斜面和垂直压向斜面的分量。倾角为零时，绿色箭头和重力重合。
            </p>
            <p v-if="visual && !arranging && scene === 'ramp'">
              红色为重力，蓝色为重力沿斜面的分量，绿色为沿面匀速上拉所需的拉力。
            </p>
            <p v-if="current.clue">{{ current.clue }}</p>
            <strong>{{ masked ? '先预测，再揭晓' : current.result }}</strong>
            <div v-if="!masked && profile" class="profile">
              <svg
                viewBox="-8 0 316 76"
                role="img"
                :aria-label="`${profile.axis[0]}与结果的关系，圆点标出当前值`"
              >
                <path
                  d="M0 10h300M0 38h300M0 66h300"
                  stroke="var(--line)"
                  fill="none"
                />
                <path
                  :d="`M${profile.px} 6V70`"
                  stroke="var(--muted)"
                  stroke-dasharray="3 4"
                />
                <g fill="var(--accent)">
                  <circle
                    v-for="(p, i) in profile.points"
                    :key="i"
                    :cx="p.x"
                    :cy="p.y"
                    :r="profile.points.length > 70 ? 1.25 : 2.2"
                  />
                </g>
                <circle
                  :cx="profile.px"
                  :cy="profile.py"
                  r="4.5"
                  fill="var(--gold)"
                  stroke="var(--ink)"
                />
              </svg>
              <div>
                <b>{{ profile.axis[0] }}</b>
                <p>
                  {{ shown(profile.axis[2], profile.axis[1]) }} →
                  {{ shown(profile.axis[3], profile.axis[1]) }}
                </p>
                <small
                  >读数范围 {{ numberText(profile.min) }} ～
                  {{ numberText(profile.max) }}</small
                >
              </div>
            </div>
            <p v-if="!masked && delta">与上次相比 · {{ delta }}</p>
          </div>
          <p>{{ guide }}</p>
          <div class="line" v-if="ready">
            <button @click="masked = !masked">
              {{ masked ? '揭晓结果' : '遮住结果' }}
            </button>
            <button
              class="diy-primary"
              :disabled="duplicate || rows.length >= 30 || masked"
              @click="record"
            >
              {{ duplicate ? '已记录' : '记录这一组' }}
            </button>
          </div>
        </div>
      </section>
      <div class="rail">
        <section>
          <div class="line">
            <h2>03 对照记录</h2>
            <small>{{ rows.length }} / 30</small>
          </div>
          <p v-if="!rows.length" class="diy-empty">
            记录第一组条件和结果，再改变一个条件做对照。
          </p>
          <div v-else>
            <div class="log">
              <div v-for="(row, i) in rows" :key="i" class="entry">
                <button
                  class="restore"
                  :disabled="!ready"
                  @click="apply(row)"
                  title="复现本组条件"
                >
                  <small
                    >第 {{ rows.length - i }} 组 · {{ row.condition }}</small
                  >
                  <b v-if="!masked">{{ row.result }}</b>
                </button>
                <button
                  :aria-label="`移除第${rows.length - i}组`"
                  @click="
                    rows.splice(i, 1);
                    persist();
                  "
                >
                  ×
                </button>
              </div>
            </div>
            <button class="full" :disabled="masked" @click="save">
              下载实验记录
            </button>
          </div>
        </section>
        <section>
          <h2>04 教程与自测</h2>
          <p class="example">
            A {{ pointA.condition }}<br />B {{ pointB.condition }}
          </p>
          <button
            class="full"
            :aria-expanded="reveal"
            @click="reveal = !reveal"
          >
            {{ reveal ? '收起讲解' : '查看原理与易错点' }}
          </button>
          <div v-if="reveal" class="notes">
            <p>{{ model.principle }}</p>
            <p><b>注意</b> {{ model.check }}</p>
          </div>
          <p class="question">{{ quiz.question }}</p>
          <button
            class="option"
            v-for="(option, i) in quiz.choices"
            :key="i"
            :aria-pressed="answer === i"
            @click="answer = i"
          >
            {{ option }}
          </button>
          <p v-if="answer >= 0" role="status" class="notes">
            {{
              answer === quiz.correct
                ? `答对了。${model.principle}`
                : `再试一次。${model.check}`
            }}
          </p>
        </section>
      </div>
    </div>
  </div>
  <dialog
    v-if="instrument"
    ref="dialog"
    class="apparatus-dialog"
    aria-label="器材实操"
    @close="opened = false"
  >
    <div class="apparatus-page">
      <div class="apparatus-head">
        <button @click="dialog?.close()">← 返回器材台</button>
        <b>{{ lesson.title }} · {{ instrument[0] }}</b>
        <span>独立实操 · 关闭前请记录读数</span>
      </div>
      <component
        v-if="opened"
        :is="instrument[1]"
        :lesson="lesson"
        :groups="teams"
        :active="activeGroup"
        @select="activeGroup = $event"
      />
    </div>
  </dialog>
</template>

<style scoped>
.headline,
.line,
.choices,
.setting label,
.tools,
.entry {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.headline,
.line,
.setting label {
  justify-content: space-between;
}

.headline {
  margin: 16px 0;
}

.station h1 {
  font:
    700 clamp(23px, 2.35vw, 34px)/1.4 STZhongsong,
    serif;
}

.station h2 {
  font-size: 18px;
}

.station b,
.station small {
  color: var(--accent);
}

.station small {
  font-size: 14px;
}

.station button,
.share input {
  padding: 8px 12px;
  font: inherit;
  font-size: 15px;
  color: var(--ink);
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.station button:hover:enabled,
.station button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--mint);
  border-color: var(--accent);
}

.station button:disabled {
  cursor: default;
  opacity: 0.52;
}

.station .diy-primary {
  font-weight: 700;
  color: var(--ivory);
  background: var(--accent);
  border-color: var(--accent);
}

.workspace {
  display: grid;
  grid-template-columns: minmax(245px, 23%) minmax(0, 1fr) minmax(270px, 24%);
  gap: 16px;
  align-items: start;
}

.rail {
  display: grid;
  gap: 16px;
  min-width: 0;
}

.station section {
  overflow: hidden;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--round);
}

.rail section {
  padding: clamp(12px, 1.3vw, 20px);
}

.choices,
.full,
.setting,
.twins,
.diy-empty,
.log,
.example,
.question,
.notes {
  margin-top: 12px;
}

.choices button {
  flex: auto;
}

.group-count,
.view-switch,
.apparatus-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.group-count {
  justify-content: space-between;
  margin-top: 12px;
}

.group-count input {
  width: 60px;
  padding: 6px;
  font: inherit;
  color: var(--ink);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.station details {
  margin-top: 10px;
  font-size: 14px;
  color: var(--muted);
}

.station details p {
  margin-top: 8px;
}

.station summary {
  color: var(--accent);
  cursor: pointer;
}

.equipment-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  max-height: 330px;
  margin-top: 12px;
  overflow: auto;
}

.equipment-grid button {
  display: flex;
  gap: 4px;
  align-items: center;
  justify-content: start;
  padding: 7px 5px;
  font-size: 14px;
  line-height: 1.4;
  text-align: left;
}

.equipment-grid svg {
  width: 25px;
  height: 28px;
}

.equipment-grid i {
  margin-left: auto;
  font-style: normal;
}

.view-switch {
  padding: 0 14px 12px;
}

.view-switch a {
  font-weight: 700;
  color: var(--accent);
}

.apparatus-dialog {
  position: fixed;
  inset: 0;
  width: 100%;
  max-width: none;
  height: 100dvh;
  max-height: none;
  padding: 0;
  margin: 0;
  color: var(--ink);
  background: var(--wash);
  border: none;
}

.apparatus-page {
  min-width: 960px;
  height: 100%;
  min-height: 650px;
  padding: 0 18px 12px;
}

.apparatus-head {
  gap: 18px;
  height: clamp(66px, 8.2vh, 88px);
}

.apparatus-head span {
  margin-left: auto;
  color: var(--muted);
}

.apparatus-head button {
  padding: 9px 14px;
  font: inherit;
  color: var(--ivory);
  cursor: pointer;
  background: var(--accent);
  border: none;
  border-radius: var(--small);
}

.apparatus-page :deep(button:disabled) {
  opacity: 0.5;
}

.full,
.share input {
  display: block;
  width: 100%;
}

.share {
  display: block;
  margin: 8px 0 15px;
  color: var(--accent);
}

.share input {
  cursor: text;
}

.station fieldset {
  min-width: 0;
  padding: 0;
  margin: 0;
  border: none;
}

.setting input {
  display: block;
  width: 100%;
  height: 26px;
  margin: 2px 0;
  accent-color: var(--accent);
  cursor: pointer;
}

.setting small,
.diy-empty,
.result p,
.example {
  font-size: 14px;
  color: var(--muted);
}

.twins {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.task,
.result {
  padding: 16px 20px;
}

.task {
  font-size: 17px;
}

.stage {
  position: relative;
  height: clamp(305px, 44vh, 540px);
  min-height: 305px;
  background:
    radial-gradient(ellipse at 45% 40%, var(--ivory), transparent 74%),
    linear-gradient(150deg, rgb(213 233 231), rgb(242 239 223));
  isolation: isolate;
}

.stage::before {
  position: absolute;
  inset: 0;
  content: '';
  background-image: radial-gradient(var(--line) 1px, transparent 1px);
  background-size: 20px 20px;
  opacity: 0.55;
}

.stage img {
  position: absolute;
  top: 7%;
  width: 100%;
  height: 85%;
  object-fit: contain;
}

.tools {
  position: absolute;
  right: 12px;
  bottom: 12px;
  gap: 5px;
}

.tools button,
.badge {
  padding: 5px 10px;
  font-size: 14px;
  background: var(--ivory);
  border-radius: var(--small);
}

.badge {
  position: absolute;
  top: 12px;
  left: 12px;
  pointer-events: none;
}

.result strong {
  display: block;
  font-size: clamp(19px, 1.8vw, 27px);
  color: var(--accent);
}

.profile {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  margin-block: 10px;
}

.profile svg {
  flex: 1;
  min-width: 165px;
  max-height: 90px;
}

.profile div {
  font-size: 14px;
}

.result p {
  margin: 6px 0;
}

.result .line {
  margin-top: 12px;
}

.log {
  max-height: 228px;
  overflow: auto;
}

.entry {
  flex-wrap: nowrap;
  border-top: 1px solid var(--line);
}

.entry button {
  padding: 6px;
  background: none;
  border: 0;
}

.entry .restore {
  display: grid;
  flex: 1;
  justify-content: stretch;
  text-align: left;
}

.restore small {
  color: var(--muted);
}

.notes {
  padding: 10px;
  font-size: 15px;
  background: var(--wash);
  border-radius: var(--small);
}

.notes p + p {
  margin-top: 6px;
}

.question {
  font-weight: 700;
}

.option {
  margin: 8px 6px 0 0;
}

@media (max-width: 1120px) {
  .workspace {
    grid-template-columns: minmax(245px, 32%) minmax(0, 1fr);
  }

  .rail:last-child {
    grid-template-columns: 1fr 1fr;
    grid-column: 1/-1;
  }
}

@media (max-width: 720px) {
  .workspace,
  .rail:last-child {
    grid-template-columns: 1fr;
  }

  .workspace,
  .rail {
    gap: 10px;
  }

  .stage {
    height: 320px;
  }

  .task,
  .result {
    padding: 14px;
  }

  .station h2 {
    font-size: 16px;
  }
}
</style>
