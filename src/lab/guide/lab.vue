<script setup lang="ts">
import type { Lesson } from '@/api/teaching/model';

import type { LabNote } from './notebook';

import { computed, nextTick, ref, watch } from 'vue';

import { analyzerFromShelf } from './analyzer';
import Analyzer from './analyzer.vue';
import { cartsFromLesson, cartsFromShelf } from './carts';
import Carts from './carts.vue';
import { cellMeterFromShelf } from './cell-meter';
import CellMeter from './cell-meter.vue';
import Comparison from './comparison.vue';
import Designer from './designer.vue';
import { displacementFromShelf } from './displacement';
import Displacement from './displacement.vue';
import { equilibriumFromShelf } from './equilibrium';
import { readPlan } from './experiment';
import { extensionFromShelf } from './extension';
import Extension from './extension.vue';
import { fields, lightAndMatter } from './field-optics';
import { flightFromShelf } from './flight';
import Flight from './flight.vue';
import { fluxFromShelf } from './flux';
import Flux from './flux.vue';
import { freeDropFromShelf } from './free-drop';
import FreeDrop from './free-drop.vue';
import { fringeFromShelf } from './fringe';
import Fringe from './fringe.vue';
import { gasFromLesson, gasFromShelf } from './gas';
import Gas from './gas.vue';
import { heatCupFromShelf } from './heat-cup';
import HeatCup from './heat-cup.vue';
import { describeItem, searchKit, sections } from './inventory';
import { ionCupFromShelf } from './ion-cup';
import ItemIcon from './item-icon.vue';
import { kit, packing } from './kits';
import { lightFromShelf, lightLink } from './light';
import LightBench from './light.vue';
import { manometerFromLesson, manometerFromShelf } from './manometer';
import Manometer from './manometer.vue';
import Mixing from './mixing.vue';
import { fromShelf, mixtureLink } from './mixture';
import { benchTitles, noteKey, pairLink } from './notebook';
import Notebook from './notebook.vue';
import { oscillators } from './oscillation';
import { physicsBenches, physicsFromShelf } from './physics-bench';
import PhysicsBench from './physics-bench.vue';
import { rateCellFromShelf } from './rate-cell';
import { rcCircuitFromShelf } from './rc-circuit';
import RcCircuit from './rc-circuit.vue';
import Reaction from './reaction.vue';
import { discSetup, refractionFromShelf, refractionLink } from './refraction';
import Refraction from './refraction.vue';
import Review from './review.vue';
import { rigFromShelf, rigLink } from './rig';
import Rig from './rig.vue';
import {
  defaultRotation,
  itinerary,
  readRotation,
  rotationHash,
} from './rotation';
import Rotation from './rotation.vue';
import { scopeFromShelf } from './scope';
import Scope from './scope.vue';
import { readShelf } from './shelf';
import ShelfPlans from './shelf-plans.vue';
import { slopeFromShelf, slopeLink } from './slope';
import Slope from './slope.vue';
import Station from './station.vue';
import { tapeFromShelf } from './tape';
import Tape from './tape.vue';
import {
  chemistryTasks,
  electricTasks,
  fieldTasks,
  labels,
  lightTasks,
  measuringTasks,
  motionTasks,
  parseTask,
  reactionTasks,
  vibrationTasks,
  waveTasks,
} from './task';
import { titrateFromShelf } from './titrate';
import Titrate from './titrate.vue';
import { torqueFromLesson, torqueFromShelf } from './torque';
import Torque from './torque.vue';
import { volumetricFromShelf } from './volumetric';
import Volumetric from './volumetric.vue';
import { wireGaugeFromShelf } from './wire-gauge';
import WireGauge from './wire-gauge.vue';
import { wiringFromShelf } from './wiring';
import Wiring from './wiring.vue';

const props = defineProps<{ lessons: Lesson[]; route: string }>();
const search = ref('');
const subject = ref('');
const shelf = ref(false);
const notebook = ref<InstanceType<typeof Notebook>>();
const comparison = ref<InstanceType<typeof Comparison>>();
const trial = ref(0);
const version = ref(0);
const rotationStock = ref<Record<string, string>>({});
const sampleRotation = rotationHash(defaultRotation());
const rotation = computed(() => readRotation(props.route));
const visit = computed(() => {
  const state = rotation.value;
  if (state?.team && state.round) {
    return itinerary(state.plan, state.team)[state.round - 1];
  }
  return undefined;
});
const task = computed(() => {
  const config = visit.value?.task ?? parseTask(props.route);
  if (config?.urls[0] && title(config.urls[0])) {
    return config;
  }
  return undefined;
});
const route = computed(
  () => task.value?.urls[trial.value]?.slice(1) ?? props.route,
);
const section = computed(() => route.value.split('/')[1]);
const instanceKey = computed(() => route.value + '@' + version.value);
function title(url: string) {
  const id = noteKey(url);
  if (Object.hasOwn(benchTitles, id)) {
    return benchTitles[id as keyof typeof benchTitles];
  }
  return courses.value.find((l) => l.scene === id)?.title ?? '';
}
function record(row: LabNote) {
  notebook.value?.record(row);
  comparison.value?.record(row);
}
function chooseTrial(index: number) {
  if (task.value && !task.value.urls[index]) {
    return;
  }
  trial.value = index;
  version.value++;
}
function open(url: string) {
  if (url.slice(1) === props.route) {
    chooseTrial(0);
    window.scrollTo(0, 0);
  } else {
    location.hash = url;
  }
}
const glass = { ...discSetup(), n1: 1.5, n2: 1 };
const examples = [
  {
    name: '体积减半，压强呢？',
    url: pairLink([
      gasFromLesson('boyle', 50, 100),
      gasFromLesson('boyle', 25, 100),
    ]),
  },
  {
    name: '折射光为什么消失了？',
    url: pairLink([
      refractionLink({ ...glass, angle: 40 }),
      refractionLink({ ...glass, angle: 45 }),
    ]),
  },
  {
    name: '碰撞头改变了什么？',
    url: pairLink([
      cartsFromLesson('collision', 1, 4),
      cartsFromLesson('collision', 0.5, 4),
    ]),
  },
  {
    name: '深度加倍，压强呢？',
    url: pairLink([
      manometerFromLesson(15, 1000),
      manometerFromLesson(30, 1000),
    ]),
  },
  {
    name: '只换挂点能平衡吗？',
    url: pairLink([torqueFromLesson(2), torqueFromLesson(4)]),
  },
];
const catalogPage = computed(
  () => !section.value || section.value === 'equipment',
);
const selection = ref<HTMLElement>();
const shelfWarning = ref('');
const stage = ref('');
const category = ref('');
const filterItem = ref('');
const stock = ref(false);
const focus = ref('');
const picked = ref<string[]>([]);
const light = computed(() => lightFromShelf(picked.value));
const beaker = computed(() => fromShelf(picked.value));
const rig = computed(() => rigFromShelf(picked.value));
const slope = computed(() => slopeFromShelf(picked.value));
const benches = computed(() => [
  ...physicsBenches.map((m) => ({
    key: m.key,
    component: PhysicsBench,
    image: m.scene,
    title: benchTitles[m.key],
    task: m.task,
    href: physicsFromShelf(m, picked.value),
    hint: m.observe,
  })),
  {
    key: 'ion-cup',
    component: Reaction,
    image: 'precipitate',
    title: benchTitles['ion-cup'],
    task: '混合试液，观察沉降',
    href: ionCupFromShelf(picked.value),
    hint: '观察银离子和氯离子配对，判断哪些离子有剩余，比较沉淀量。',
  },
  {
    key: 'rate-cell',
    component: Reaction,
    image: 'rate',
    title: benchTitles['rate-cell'],
    task: '定时采样，比较浓度',
    href: rateCellFromShelf(picked.value),
    hint: '在反应容器中定时采样，观察反应物浓度，比较相邻时段的变化。',
  },
  {
    key: 'eq-cell',
    component: Reaction,
    image: 'chemicalbalance',
    title: benchTitles['eq-cell'],
    task: '比较正逆速率与浓度',
    href: equilibriumFromShelf(picked.value),
    hint: '对照粒子交换、正逆反应速率和浓度，判断系统何时达到动态平衡。',
  },

  {
    key: 'cell-meter',
    component: CellMeter,
    image: 'emf',
    title: benchTitles['cell-meter'],
    task: '调节滑片，读双表',
    href: cellMeterFromShelf(picked.value),
    hint: '调节外电流，读取路端电压，从 U-I 图线求电动势和内阻。',
  },
  {
    key: 'flux',
    component: Flux,
    image: 'faraday',
    title: benchTitles.flux,
    task: '移动磁铁，看波形',
    href: fluxFromShelf(picked.value),
    hint: '对比磁铁推入、静止与抽出，观察磁通变化和感应电动势的方向。',
  },
  {
    key: 'scope',
    component: Scope,
    image: 'ac',
    title: benchTitles.scope,
    task: '移动游标，读波形',
    href: scopeFromShelf(picked.value),
    hint: '观察交流电的正弦波形，拖动游标，比较正峰、过零点和负峰。',
  },

  {
    key: 'free-drop',
    component: FreeDrop,
    image: 'fall',
    title: benchTitles['free-drop'],
    task: '释放落球，读频闪',
    href: freeDropFromShelf(picked.value),
    hint: '对照频闪位置和刻度，量出小球从静止开始下落的距离。',
  },
  {
    key: 'flight',
    component: Flight,
    image: 'projectile',
    title: benchTitles.flight,
    task: '同步放球，读坐标',
    href: flightFromShelf(picked.value),
    hint: '让平抛球和参照球同时出发，对比两球的高度，测水平和竖直位移。',
  },
  {
    key: 'tape',
    component: Tape,
    image: 'acceleration',
    title: benchTitles.tape,
    task: '打点计时，量纸带',
    href: tapeFromShelf(picked.value),
    hint: '给计时器通电，读出纸带上连续两段点迹的间距，推算小车加速度。',
  },

  {
    key: 'fringe',
    component: Fringe,
    image: 'interference',
    title: benchTitles.fringe,
    task: '拖测量线，数间距',
    href: fringeFromShelf(picked.value),
    hint: '换滤光片，移动测量线，比较亮纹间距。',
  },
  {
    key: 'analyzer',
    component: Analyzer,
    image: 'polarization',
    title: benchTitles.analyzer,
    task: '转检偏器，测光强',
    href: analyzerFromShelf(picked.value),
    hint: '转动检偏器，对照偏振轴夹角和透射光强。',
  },
  {
    key: 'rc-circuit',
    component: RcCircuit,
    image: 'capacitor',
    title: benchTitles['rc-circuit'],
    task: '拨动开关，读曲线',
    href: rcCircuitFromShelf(picked.value),
    hint: '切换充电和放电，观察电容器端电压的变化。',
  },
  {
    key: 'titrate',
    component: Titrate,
    image: 'titration',
    title: benchTitles.titrate,
    task: '控滴速，看颜色突变',
    href: titrateFromShelf(picked.value),
    hint: '调节滴定管，摇匀后读数，观察等量点附近的 pH 变化。',
  },
  {
    key: 'volumetric',
    component: Volumetric,
    image: 'molar',
    title: benchTitles.volumetric,
    task: '对准刻线，配制溶液',
    href: volumetricFromShelf(picked.value),
    hint: '转移、洗涤、定容、摇匀，观察溶液浓度变化。',
  },
  {
    key: 'heat-cup',
    component: HeatCup,
    image: 'enthalpy',
    title: benchTitles['heat-cup'],
    task: '读温升，算吸热量',
    href: heatCupFromShelf(picked.value),
    hint: '记录混合前后温度，比较质量和温升对吸热量的影响。',
  },
  {
    key: 'extension',
    component: Extension,
    image: 'hooke',
    title: benchTitles.extension,
    task: '挂钩码，测伸长量',
    href: extensionFromShelf(picked.value),
    hint: '装好弹簧、指针和刻度尺，比较挂重与伸长量。',
  },
  {
    key: 'wire-gauge',
    component: WireGauge,
    image: 'resistivity',
    title: benchTitles['wire-gauge'],
    task: '用测微器测丝径',
    href: wireGaugeFromShelf(picked.value),
    hint: '用螺旋测微器测直径，再比较同种金属丝的电阻。',
  },
  {
    key: 'displacement',
    component: Displacement,
    image: 'density',
    title: benchTitles.displacement,
    task: '调天平，读水位差',
    href: displacementFromShelf(picked.value),
    hint: '天平称质量，量筒测体积，计算固体的密度。',
  },
  {
    key: 'gas-law',
    component: Gas,
    image: 'boyle',
    title: benchTitles['gas-law'],
    task: '推活塞，读压强',
    href: gasFromShelf(picked.value),
    hint: '改变活塞位置或水浴温度，对比瞬时读数和稳定值。',
  },
  {
    key: 'optical-disc',
    component: Refraction,
    image: 'totalreflection',
    title: benchTitles['optical-disc'],
    task: '转光源，找临界角',
    href: refractionFromShelf(picked.value),
    hint: '选择平面镜或半圆光学块，观察反射和折射。',
  },
  {
    key: 'carts',
    component: Carts,
    image: 'collision',
    title: benchTitles.carts,
    task: '换碰撞头，看动量变化',
    href: cartsFromShelf(picked.value),
    hint: '用双车搭建正碰装置，光电门可测遮光时间。',
  },
  {
    key: 'torque',
    component: Torque,
    image: 'lever',
    title: benchTitles.torque,
    task: '拖钩码，找平衡',
    href: torqueFromShelf(picked.value),
    hint: '在两侧任选挂点，试着让杠杆水平平衡。',
  },
  {
    key: 'manometer',
    component: Manometer,
    image: 'hydro',
    title: benchTitles.manometer,
    task: '拖探头，读液面差',
    href: manometerFromShelf(picked.value),
    hint: '连接压强计和探头，测一测不同深度的压强。',
  },
  {
    key: 'slope',
    component: Slope,
    image: 'incline',
    title: benchTitles.slope,
    task: '调坡度，找起滑点',
    href: slope.value && slopeLink(slope.value),
    hint: slope.value?.parts.join('、'),
  },
  {
    key: 'rig',
    component: Rig,
    image: 'swing',
    title: benchTitles.rig,
    task: '换挂件，追踪运动',
    href: rig.value && rigLink(rig.value),
    hint: rig.value?.parts.join('、'),
  },
  {
    key: 'wiring',
    component: Wiring,
    image: 'series',
    title: benchTitles.wiring,
    task: '连电路，读双表',
    href: wiringFromShelf(picked.value),
    hint: '按所选器材推荐接法，台上会列出待补器材。',
  },
  {
    key: 'light',
    component: LightBench,
    image: 'lens',
    title: benchTitles.light,
    task: '移动光屏，观察成像',
    href: light.value && lightLink(light.value),
    hint: light.value?.parts.join('、'),
  },
  {
    key: 'mix',
    component: Mixing,
    image: 'solution',
    title: benchTitles.mix,
    task: '搅拌溶液，观察浮沉',
    href: beaker.value && mixtureLink(beaker.value),
    hint: [
      '烧杯',
      ...(beaker.value?.tools ?? []),
      beaker.value?.rod ? '玻璃棒' : '',
    ]
      .filter(Boolean)
      .join('、'),
  },
]);
const taskRows = [
  {
    name: '电场与磁场',
    description: '用探针测电势，追踪电子与质子',
    id: 'field-tasks',
    items: fieldTasks,
  },
  {
    name: '衍射与光电',
    description: '量亮纹宽度，找光电截止频率',
    id: 'light-tasks',
    items: lightTasks,
  },
  {
    name: '振动与波',
    description: '追波峰、找共振、听音调',
    id: 'vibration-tasks',
    items: vibrationTasks,
  },
  {
    name: '化学反应',
    description: '跟踪离子、浓度和反应速率',
    id: 'reaction-tasks',
    items: reactionTasks,
  },
  {
    name: '电磁探究',
    description: '读电表、看感应、找周期',
    id: 'electric-tasks',
    items: electricTasks,
  },
  {
    name: '运动探究',
    description: '逐帧读数，作图分析位移',
    id: 'motion-tasks',
    items: motionTasks,
  },
  {
    name: '光与电',
    description: '看条纹、转偏振片、测电压',
    id: 'wave-tasks',
    items: waveTasks,
  },
  {
    name: '化学探究',
    description: '动手测量，辨析误差',
    id: 'chem-tasks',
    items: chemistryTasks,
  },
  {
    name: '三组测量挑战',
    description: '亲手读数，画图找规律',
    id: 'measure-tasks',
    items: measuringTasks,
  },
];
const benchGroup = ref('');
const benchGroups = [
  {
    name: '化学',
    keys: [
      'ion-cup',
      'rate-cell',
      'eq-cell',
      'titrate',
      'volumetric',
      'heat-cup',
      'mix',
    ],
  },
  {
    name: '光学',
    keys: ['fringe', 'analyzer', 'optical-disc', 'light'],
  },
  {
    name: '电场与磁场',
    keys: fields.map<string>((m) => m.key),
  },
  {
    name: '衍射与光电',
    keys: lightAndMatter.map<string>((m) => m.key),
  },
  {
    name: '振动与波',
    keys: oscillators.map<string>((m) => m.key),
  },
  {
    name: '电磁学',
    keys: ['cell-meter', 'flux', 'scope', 'rc-circuit', 'wiring'],
  },
  {
    name: '测量',
    keys: ['wire-gauge', 'displacement', 'extension', 'manometer'],
  },
  {
    name: '运动与力',
    keys: [
      'free-drop',
      'flight',
      'tape',
      'gas-law',
      'carts',
      'torque',
      'slope',
      'rig',
    ],
  },
];
const visibleBenches = computed(() => {
  const filter = benchGroups.find((row) => row.name === benchGroup.value);
  const key = search.value.trim().toLowerCase();
  return benches.value.filter((bench) => {
    if (filter && !filter.keys.includes(bench.key)) {
      return false;
    }
    return (
      !key ||
      [bench.title, bench.task, bench.hint]
        .join(' ')
        .toLowerCase()
        .includes(key) ||
      searchKit(bench.image, key)
    );
  });
});
const activeBench = computed(() =>
  benches.value.find((b) => b.key === section.value),
);
const suggestions = computed(() => benches.value.filter((b) => b.href));
const courses = computed(() =>
  props.lessons.filter((l) => kit(l.scene).length > 0),
);
const allNames = computed(
  () => new Set(courses.value.flatMap((l) => kit(l.scene))),
);
const stages = computed(() => [...new Set(courses.value.map((l) => l.stage))]);
const subjects = computed(() => [
  ...new Set(courses.value.map((l) => l.subject)),
]);
const plan = computed(() => readPlan(route.value));
const lesson = computed(() =>
  courses.value.find((l) => l.scene === plan.value?.scene),
);
const filtered = computed(() =>
  courses.value.filter(
    (l) =>
      (!stage.value || stage.value === l.stage) &&
      (!subject.value || subject.value === l.subject),
  ),
);
const equipment = computed(() => [
  ...new Set(filtered.value.flatMap((l) => kit(l.scene))),
]);
const catalogue = computed(() => equipment.value.map(describeItem));
const available = computed(() =>
  sections.filter((c) => catalogue.value.some((item) => item.category === c)),
);
const list = computed(() =>
  catalogue.value.filter(
    (item) =>
      (!category.value || category.value === item.category) &&
      item.search.includes(filterItem.value.trim().toLowerCase()),
  ),
);
const candidates = computed(() => {
  const key = search.value.trim().toLowerCase();
  return filtered.value
    .filter(
      (l) =>
        [l.title, l.subject, l.stage].join(' ').toLowerCase().includes(key) ||
        searchKit(l.scene, key),
    )
    .map((lesson) => {
      const items = kit(lesson.scene);
      const missing = items.filter((item) => !picked.value.includes(item));
      return {
        lesson,
        missing,
        matched: items.length - missing.length,
        total: items.length,
      };
    });
});
const results = computed(() => {
  if (!picked.value.length) {
    return candidates.value;
  }
  const matches = candidates.value.filter((l) =>
    stock.value ? l.matched > 0 : l.matched === picked.value.length,
  );
  return matches.sort(
    (a, b) => a.missing.length - b.missing.length || b.matched - a.matched,
  );
});
const ready = computed(
  () => results.value.filter((l) => !l.missing.length).length,
);
function showShelf() {
  shelf.value = !shelf.value;
  if (shelf.value && props.route === 'diy') {
    location.hash = 'diy/equipment';
  } else if (!shelf.value && section.value === 'equipment') {
    location.hash = 'diy';
  }
}
function toggle(item: string) {
  shelfWarning.value = '';
  focus.value = item;
  if (picked.value.includes(item)) {
    picked.value = picked.value.filter((i) => i !== item);
  } else {
    picked.value.push(item);
  }
}
function useKit(names: string[]) {
  picked.value = [...names];
  stock.value = false;
  search.value = '';
  stage.value = '';
  choose('');
  shelfWarning.value = '';
  void nextTick(() => selection.value?.scrollIntoView?.({ block: 'center' }));
}
function choose(s: string) {
  subject.value = s;
  category.value = '';
  filterItem.value = '';
  focus.value = '';
}
watch(
  () => props.route,
  () => {
    trial.value = 0;
    version.value++;
    shelf.value = section.value === 'equipment';
    shelfWarning.value = '';
    if (props.route.startsWith('diy/equipment/')) {
      const items = readShelf(props.route, allNames.value);
      if (items) {
        useKit(items);
      } else {
        shelfWarning.value = '清单无效或包含本学段未收录的器材，原选择已保留。';
      }
    }
    window.scrollTo(0, 0);
  },
  { immediate: true },
);
</script>
<template>
  <div class="diy">
    <div class="frame">
      <div class="top">
        <a :href="catalogPage ? '#' : '#diy'" class="diy-back"
          >← {{ catalogPage ? '实验大厅' : '换实验' }}</a
        >
        <strong>DIY 实验室</strong>
        <a v-if="catalogPage" class="action" href="#diy/design">设计课堂任务</a>
        <a v-if="catalogPage" href="#diy/review">课堂报告汇总</a>
        <a v-if="!shelf" :class="{ action: !catalogPage }" href="#diy/equipment"
          >器材库</a
        >
        <a v-if="lesson" :href="`#${lesson.scene}`" class="link"
          >进入原课例 ↗</a
        >
        <select
          v-if="
            !catalogPage &&
            !['design', 'review', 'rotation'].includes(section ?? '')
          "
          :key="section"
          aria-label="切换自由实验台"
          @change="open(($event.target as HTMLSelectElement).value)"
        >
          <option value="" disabled selected>切换实验台</option>
          <option
            v-for="b in benches.filter((row) => row.key !== section)"
            :key="b.key"
            :value="b.href || `#diy/${b.key}`"
          >
            {{ b.title }}
          </option>
        </select>
        <Notebook
          ref="notebook"
          :route="props.route"
          :title="title"
          @open="open"
        />
      </div>
      <div v-if="visit && rotation" class="tour-bar">
        <a :href="visit.scope">← 我的轮换表</a>
        <strong
          >第 {{ rotation.team }} 组 · 第 {{ visit.round }} 轮 ·
          {{ labels[visit.index] }} 站</strong
        >
        <span>本站 {{ rotation.plan.minutes }} 分钟，回到轮换表可合并下载</span>
        <a
          v-if="visit.round < rotation.plan.stops.length"
          :href="rotationHash(rotation.plan, rotation.team, visit.round + 1)"
          class="action"
          >下一站 →</a
        >
      </div>
      <Comparison
        v-if="task"
        ref="comparison"
        :key="props.route"
        :task="task"
        :team="rotation?.team"
        :scope="visit?.scope"
        :title="title(task.urls[0] ?? '')"
        :active="trial"
        @choose="chooseTrial"
      />
      <p v-if="['compare', 'task'].includes(section ?? '')" role="alert">
        对照任务链接不完整，或当前课堂未收录这节课。<a href="#diy"
          >返回实验室</a
        >
      </p>
      <template v-else-if="section === 'rotation'">
        <Rotation
          v-if="rotation"
          v-model:stock="rotationStock"
          :key="props.route"
          :state="rotation"
        />
        <p v-else role="alert">
          轮换链接不完整，请重新打开老师发的链接。<a href="#diy/rotation"
            >重新排站</a
          >
        </p>
      </template>
      <Review v-else-if="section === 'review'" :title="title" />
      <Designer
        v-else-if="section === 'design'"
        :key="route"
        :scene="route.split('/')[2]"
        :lessons="courses"
      />
      <component
        v-else-if="activeBench"
        :is="activeBench.component"
        :key="instanceKey"
        v-bind="
          activeBench.component === PhysicsBench
            ? { conditions: task?.urls }
            : {}
        "
        :route="route"
        @note="record"
      />
      <Station
        v-else-if="lesson"
        :key="instanceKey"
        :paired="!!task"
        @note="record"
        :lesson="lesson"
        :point="plan?.point"
        :picked="picked"
      />
      <div v-else class="catalog">
        <div class="intro">
          <div>
            <small>{{ stages.join(' · ') }} · {{ courses.length }} 节课</small>
            <h1>这节课，想做什么实验？</h1>
            <p>
              选一套器材开始备课，或直接进实验台搭建。换一件器材，比较前后的读数。
            </p>
          </div>
          <input
            v-model="search"
            type="search"
            placeholder="搜课名或器材，如摆球、光源"
            aria-label="搜索课名或器材"
          />
        </div>
        <div class="task-rows" v-show="!shelf && !search.trim()">
          <section v-for="row in taskRows" :key="row.name" :class="row.id">
            <div>
              <b>{{ row.name }}</b>
              <p>{{ row.description }}</p>
            </div>
            <a v-for="item in row.items" :key="item.name" :href="item.url"
              >{{ item.name }} ↗</a
            >
          </section>
          <section class="tour-card">
            <div>
              <b>分站轮换</b>
              <p>自动排组、核对器材，按组交一份报告</p>
            </div>
            <a href="#diy/rotation">安排轮换 →</a
            ><a href="#diy/rotation/6/8/precipitate,rate,balance">化学示例 ↗</a
            ><a :href="sampleRotation">电磁示例 ↗</a>
            <a href="#diy/rotation/6/8/wave,resonance,doppler">波动示例 ↗</a>
            <a href="#diy/rotation/6/8/potential,electron,magpath"
              >电场与磁场 ↗</a
            >
            <a href="#diy/rotation/6/8/grating,slit,photon">衍射与光电 ↗</a>
          </section>
        </div>
        <div
          v-show="!shelf"
          class="bench-groups"
          role="group"
          aria-label="筛选实验台"
        >
          <button :aria-pressed="!benchGroup" @click="benchGroup = ''">
            全部实验台 · {{ benches.length }}
          </button>
          <button
            v-for="group in benchGroups"
            :key="group.name"
            :aria-pressed="benchGroup === group.name"
            @click="benchGroup = group.name"
          >
            {{ group.name }}
          </button>
        </div>
        <nav
          v-show="!shelf && visibleBenches.length"
          class="bench-list"
          aria-label="自由实验台"
        >
          <a
            v-for="b in visibleBenches"
            :key="b.key"
            :href="b.href || `#diy/${b.key}`"
            :class="{ matched: b.href }"
          >
            <img :src="`/models/${b.image}.webp`" alt="" />
            <div>
              <b>{{ b.title }}</b><small>{{
                b.href ? '带入所选器材 →' : b.task
              }}</small>
            </div>
          </a>
        </nav>
        <nav
          v-show="!shelf && !search.trim()"
          class="challenges"
          aria-label="对照任务示例"
        >
          <b>两组对照</b>
          <a v-for="item in examples" :key="item.name" :href="item.url"
            >{{ item.name }} ↗</a
          >
        </nav>
        <div class="diy-filters">
          <select
            v-if="stages.length > 1"
            v-model="stage"
            aria-label="学段"
            @change="choose(subject)"
          >
            <option value="">全部学段</option>
            <option v-for="s in stages" :key="s">{{ s }}</option>
          </select>
          <button
            v-for="s in ['', ...subjects]"
            :key="s"
            :aria-pressed="s === subject"
            @click="choose(s)"
          >
            {{ s || '全部' }}
          </button>
          <button class="open" :aria-expanded="shelf" @click="showShelf">
            {{ shelf ? '收起器材库' : '按器材找实验' }} ·
            {{ equipment.length }} 种
          </button>
        </div>
        <p v-if="shelfWarning" role="alert">{{ shelfWarning }}</p>
        <div v-if="shelf || picked.length" class="inventory">
          <div class="row">
            <b
              >器材与材料 · 已选 {{ picked.length }} 种<span v-if="shelf">
                · 显示 {{ list.length }} 种</span
              ></b
            >
            <input
              v-if="shelf"
              v-model="filterItem"
              type="search"
              placeholder="搜器材，如天平、滴定管"
              aria-label="在器材库中搜索"
            />
            <button
              v-if="picked.length"
              @click="
                picked = [];
                focus = '';
              "
            >
              全部清除
            </button>
          </div>
          <div v-if="shelf" class="categories">
            <button
              v-for="c in ['', ...available]"
              :key="c"
              :aria-pressed="category === c"
              @click="category = c"
            >
              {{ c || '全部器材' }}
            </button>
          </div>
          <div v-if="shelf" :key="category + filterItem" class="shelf">
            <button
              v-for="item in list"
              :key="item.name"
              :title="item.hint"
              :aria-pressed="picked.includes(item.name)"
              @click="toggle(item.name)"
            >
              <ItemIcon :name="item.name" />
              <span
                >{{ picked.includes(item.name) ? '✓ ' : ''
                }}{{ item.name }}</span
              >
            </button>
            <p v-if="!list.length">没有匹配的器材，请换一个名称或分类。</p>
          </div>
          <p class="hint" v-if="shelf && focus">
            <b>{{ focus }}</b> · {{ describeItem(focus).hint }}
          </p>
          <div ref="selection" class="selection">
            <ShelfPlans :picked="picked" :available="allNames" @load="useKit" />
            <template v-if="picked.length">
              <div class="list">
                <button
                  v-for="item in picked"
                  :key="item"
                  @click="toggle(item)"
                >
                  {{ item }} ×
                </button>
              </div>
              <div v-for="b in suggestions" :key="b.key" class="mix-option">
                <span>{{ b.hint }}</span>
                <a class="link" :href="b.href">带入{{ b.title }} →</a>
              </div>
              <p v-if="picked.includes('弹簧') && picked.includes('摆线')">
                弹簧和摆线共用挂点，带入最后选的一件。
              </p>
              <p v-if="picked.includes('凹透镜') && picked.includes('凸透镜')">
                透镜共用滑座，带入最后选的一片。
              </p>
              <p
                v-if="
                  picked.includes('平面镜') && picked.includes('半圆光学块')
                "
              >
                平面镜和半圆光学块共用转盘，带入最后选的一件。
              </p>
              <div class="categories">
                <button :aria-pressed="!stock" @click="stock = false">
                  同时用到所选器材</button
                ><button :aria-pressed="stock" @click="stock = true">
                  按现有器材推荐
                </button>
                <small>已配齐 {{ ready }} 个方案 · 按每种一组用量计算</small>
              </div>
            </template>
          </div>
        </div>
        <div class="row">
          <strong>{{ results.length }} 个可选方案</strong
          ><a href="#diy/mix/stir" class="link">对比搅拌与静置 →</a>
        </div>
        <div class="diy-cards">
          <article
            v-for="{ lesson: l, missing, total } in results"
            :key="l.scene"
          >
            <a :href="`#diy/${l.scene}`">
              <img :src="`/models/${l.scene}.webp`" loading="lazy" alt="" />
              <div>
                <small
                  >{{ l.stage }} · {{ l.subject }} ·
                  {{ total }} 种器材或材料</small
                >
                <h2>{{ l.title }}</h2>
                <p v-if="!picked.length">{{ packing(l.scene).join(' · ') }}</p>
                <p v-else-if="missing.length">
                  还缺 {{ missing.length }} 种 · {{ missing.join('、') }}
                </p>
                <b v-else>器材已配齐 · 开始实验</b>
              </div>
            </a>
            <div class="lesson-actions">
              <button
                v-if="missing.length || picked.length !== total"
                @click="useKit(kit(l.scene))"
              >
                选用这套器材
              </button>
              <button @click="open(`#diy/design/${l.scene}`)">
                设计任务 →
              </button>
            </div>
          </article>
        </div>
        <p v-if="!results.length">
          没有同时满足这些条件的课例。<button
            v-if="picked.length && !stock"
            @click="stock = true"
          >
            查看部分匹配的课例</button
          ><button
            @click="
              choose('');
              picked = [];
              stage = '';
              search = '';
            "
          >
            清空筛选
          </button>
        </p>
      </div>
    </div>
  </div>
</template>
<style scoped>
.diy {
  --ink: rgb(20 52 52);
  --accent: rgb(0 104 90);
  --muted: rgb(74 101 99);
  --line: rgb(206 222 215);
  --ivory: rgb(255 255 252);
  --mint: rgb(220 243 232);
  --gold: rgb(255 192 82);
  --wash: rgb(240 245 239);
  --round: 20px;
  --small: 10px;
  --corner: 14px;
  --paper: var(--ivory);

  min-height: 100dvh;
  font-size: 16px;
  font-variant-numeric: tabular-nums;
  line-height: 1.55;
  color: var(--ink);
  background: var(--wash);
}

.frame {
  width: min(1460px, 94%);
  padding: 18px 0 50px;
  margin: auto;
}

.top,
.intro,
.diy-filters,
.list,
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

.top {
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line);
}

.top strong {
  margin-right: auto;
  font-size: clamp(18px, 2vw, 23px);
}

.diy a,
.diy button,
.diy select,
.diy input {
  padding: 8px 15px;
  font: inherit;
  color: inherit;
  text-decoration: none;
  cursor: pointer;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--small);
}

.diy a:hover,
.diy button:hover {
  color: var(--accent);
  border-color: var(--accent);
}

.diy a.link {
  padding: 6px 0;
  font-weight: 700;
  color: var(--accent);
  background: none;
  border: none;
}

.diy a.action,
.diy button[aria-pressed='true'],
.diy button[aria-expanded='true'] {
  color: var(--ivory);
  background: var(--accent);
  border-color: var(--accent);
}

.intro,
.row {
  justify-content: space-between;
  margin: 22px 0 14px;
}

.intro h1 {
  margin: 4px 0;
  font-family: STZhongsong, serif;
  font-size: clamp(25px, 3vw, 37px);
}

.intro input {
  width: min(100%, 345px);
  padding: 14px;
  cursor: text;
}

.bench-groups,
.lesson-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.bench-groups {
  margin-top: 16px;
}

.bench-groups button {
  padding: 7px 12px;
  font-size: 14px;
}

.lesson-actions {
  justify-content: flex-end;
  margin: 0 12px 12px;
}

.tour-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  align-items: center;
  padding: 12px;
  margin-top: 14px;
  background: var(--mint);
  border-radius: var(--corner);
}

.tour-bar span {
  margin-right: auto;
  color: var(--muted);
}

.task-rows section.tour-card {
  grid-template-columns: repeat(6, minmax(0, 1fr));
  grid-column: 1/-1;
  border-color: var(--accent);
}

.task-rows section.tour-card div {
  grid-column: 1/-1;
  align-items: center;
  margin: 0;
}

.tour-card a:first-of-type {
  color: var(--ivory);
  background: var(--accent);
}

.task-rows {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.task-rows section {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  padding: 12px;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

.task-rows section:first-child,
.task-rows section:nth-child(2) {
  border-color: var(--accent);
}

.task-rows section div {
  display: flex;
  flex-wrap: wrap;
  grid-column: 1/-1;
  gap: 2px 12px;
  align-items: baseline;
  margin-bottom: 4px;
}

.task-rows p {
  margin: 0;
}

.task-rows a {
  display: grid;
  align-content: center;
  padding: 8px 4px;
  font-size: 14px;
  font-weight: 700;
  color: var(--accent);
  text-align: center;
  background: var(--mint);
  border-color: transparent;
}

.bench-list {
  display: grid;
  gap: 10px;
  margin: 14px 0;
}

.challenges {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  padding: 12px 16px;
  margin: 0 0 18px;
  color: var(--accent);
  background: var(--mint);
  border-radius: var(--corner);
}

.challenges a {
  padding: 5px 12px;
  font-size: 15px;
}

.bench-list a {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 10px;
}

@media (min-width: 1151px) {
  .bench-list {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.bench-list a.matched {
  background: var(--mint);
  border-color: var(--accent);
}

.bench-list img {
  width: clamp(42px, 4vw, 62px);
  aspect-ratio: 1;
  object-fit: contain;
  border-radius: var(--small);
}

.bench-list small {
  display: block;
}

.catalog small {
  font-size: 14px;
  font-weight: 700;
  color: var(--accent);
}

.catalog p {
  font-size: 15px;
  color: var(--muted);
}

.diy-filters .open {
  margin-left: auto;
  font-weight: 700;
  color: var(--accent);
  border-color: var(--accent);
}

.inventory {
  padding: 14px;
  margin-top: 12px;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

.inventory .row {
  margin: 0 0 12px;
}

.list {
  max-height: 205px;
  overflow: auto;
}

.list button {
  padding: 5px 10px;
  font-size: 14px;
}

.inventory .row input {
  width: min(100%, 290px);
  font-size: 15px;
  cursor: text;
}

.categories {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  align-items: center;
  margin: 10px 0;
}

.categories button {
  padding: 6px 11px;
  font-size: 14px;
}

.shelf {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
  gap: 8px;
  max-height: 290px;
  padding: 4px;
  overflow: auto;
}

.shelf button {
  position: relative;
  display: grid;
  gap: 4px;
  place-items: center;
  align-content: center;
  min-height: 84px;
  padding: 8px 4px;
  font-size: 14px;
}

.shelf button[aria-pressed='true'] {
  color: var(--accent);
  background: var(--mint);
}

.shelf p {
  grid-column: 1/-1;
}

.inventory .hint {
  padding: 10px;
  margin: 12px 0;
  background: var(--wash);
  border-radius: var(--small);
}

.inventory .list {
  margin-top: 10px;
}

.mix-option {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding: 8px 14px;
  margin-top: 12px;
  background: var(--mint);
  border-radius: var(--small);
}

.diy-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 355px), 1fr));
  gap: 15px;
}

.diy-cards article {
  display: flex;
  flex-direction: column;
  background: var(--ivory);
  border: 1px solid var(--line);
  border-radius: var(--corner);
}

.diy-cards article:hover {
  border-color: var(--accent);
}

.diy-cards article button {
  align-self: end;
  padding: 6px 12px;
  font-size: 14px;
  color: var(--accent);
  background: var(--wash);
}

.diy-cards a {
  display: grid;
  flex: 1;
  grid-template-columns: 26% 1fr;
  gap: 12px;
  align-items: center;
  justify-content: start;
  padding: 16px;
  border: none;
  border-radius: var(--corner);
}

.diy-cards a:hover {
  box-shadow: 0 5px 15px rgb(22 71 58 / 7%);
}

.diy-cards img {
  width: 100%;
  aspect-ratio: 1;
  object-fit: contain;
}

.diy-cards h2 {
  margin: 4px 0;
  font-size: 18px;
  line-height: 1.45;
}

.diy-cards p {
  font-size: 14px;
}

@media (min-width: 731px) and (max-width: 1079px) {
  .task-rows section:nth-last-child(2) {
    grid-column: 1/-1;
  }
}

@media (min-width: 1080px) {
  .task-rows {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 730px) {
  .task-rows {
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
  }

  .task-rows section {
    padding: 9px 12px;
  }

  .task-rows section:not(.tour-card) {
    grid-template-columns: 5.3em repeat(3, minmax(0, 1fr));
    align-items: center;
  }

  .task-rows section:not(.tour-card) div {
    grid-column: auto;
    margin-bottom: 0;
  }

  .task-rows section:not(.tour-card) p {
    display: none;
  }

  .task-rows section:not(.tour-card) b {
    font-size: 14px;
  }

  .task-rows a {
    font-size: 13px;
  }

  .task-rows section.tour-card {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    align-items: center;
  }

  .task-rows section.tour-card div {
    grid-column: 1/-1;
    margin: 0;
  }

  .tour-card p {
    font-size: 13px;
  }
}

@media (max-width: 1150px) {
  .bench-list {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 760px) {
  .bench-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .bench-list a {
    gap: 6px;
    padding: 8px;
    font-size: 14px;
  }

  .bench-list small {
    font-size: 12px;
  }

  .bench-list img {
    width: 32px;
  }
}

@media (max-width: 650px) {
  .task-rows section {
    padding: 9px;
  }

  .top,
  .diy-filters {
    gap: 6px;
  }

  .top a,
  .diy-filters button {
    padding: 8px 10px;
    font-size: 14px;
  }

  .top a.link {
    order: 4;
  }

  .intro input {
    width: 100%;
  }
}
</style>
