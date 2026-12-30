import type { Axis } from '../course/topic';

import { analyzerFromLesson } from './analyzer';
import { cellMeterFromLesson } from './cell-meter';
import { displacementFromLesson } from './displacement';
import { equilibriumFromLesson } from './equilibrium';
import {
  extensionLink,
  extensionSetup,
  extensionStep,
  maxMass,
} from './extension';
import { flightFromLesson } from './flight';
import { fluxFromLesson } from './flux';
import { freeDropFromLesson } from './free-drop';
import { fringeFromLesson } from './fringe';
import { heatCupFromLesson } from './heat-cup';
import { ionCupFromLesson } from './ion-cup';
import { physicsFromLesson } from './physics-bench';
import { rateCellFromLesson } from './rate-cell';
import { rcCircuitFromLesson } from './rc-circuit';
import { scopeFromLesson } from './scope';
import { tapeFromLesson } from './tape';
import { titrateFromLesson } from './titrate';
import { volumetricFromLesson } from './volumetric';
import { wireGaugeFromLesson } from './wire-gauge';

export interface Mission {
  scene: string;
  name: string;
  slug: string;
  question: string;
  change: 'x' | 'y';
  fixed: number;
  values: number[];
  x?: Axis;
  build: (scene: string, a: number, b: number) => string;
}

// 备课页与短链接共用一份条件。弹簧台实际调节的是挂重，伸长量由学生读出。
export const measurements: Mission[] = [
  {
    scene: 'hooke',
    name: '挂重和伸长量',
    slug: 'spring',
    question: '换上不同质量的钩码，挂重与伸长量有什么关系？',
    x: ['挂重', 'g', 0, maxMass, 200, extensionStep],
    change: 'x',
    fixed: 50,
    values: [100, 200, 300],
    build: (_, grams, k) => extensionLink({ ...extensionSetup(), grams, k }),
  },
  {
    scene: 'resistivity',
    name: '同长度的金属丝',
    slug: 'wire',
    question: '材料和长度不变时，横截面积加倍，电阻怎样变化？',
    change: 'y',
    fixed: 8,
    values: [0.2, 0.4, 0.8],
    build: wireGaugeFromLesson,
  },
  {
    scene: 'density',
    name: '相同体积的样品',
    slug: 'density',
    question: '三件样品排开的水一样多。它们的密度相同吗？请用读数解释。',
    change: 'x',
    fixed: 10,
    values: [54, 78, 89],
    build: displacementFromLesson,
  },
];
export const chemistry: Mission[] = [
  {
    scene: 'titration',
    name: '等量点前后一滴',
    slug: 'titration',
    question: '在等量点前后各取一滴的体积差，pH 和酚酞颜色怎样变化？',
    x: ['碱液体积', 'mL', 0, 40, 20, 0.05],
    change: 'x',
    fixed: 20,
    values: [19.95, 20, 20.05],
    build: titrateFromLesson,
  },
  {
    scene: 'molar',
    name: '定容与浓度',
    slug: 'molar',
    question: '溶质的物质的量相同，定容到不同体积后，浓度怎样变化？',
    change: 'y',
    fixed: 25,
    values: [100, 250, 500],
    build: volumetricFromLesson,
  },
  {
    scene: 'enthalpy',
    name: '同温升下的吸热量',
    slug: 'heat',
    question: '温升相同，溶液质量加倍时，溶液吸收的热量如何变化？',
    change: 'y',
    fixed: 5,
    values: [50, 100, 200],
    build: heatCupFromLesson,
  },
];
export const opticsAndElectricity: Mission[] = [
  {
    scene: 'interference',
    name: '量条纹间距',
    slug: 'fringe',
    question: '屏距和缝间距不变，改变光的波长，相邻亮纹之间的距离怎样变化？',
    change: 'x',
    fixed: 0.5,
    values: [450, 550, 650],
    build: fringeFromLesson,
  },
  {
    scene: 'polarization',
    name: '转动检偏器',
    slug: 'polarization',
    question:
      '转动检偏器，比较两轴平行、夹角 45° 和垂直时的透射光强。哪种情况最暗？',
    change: 'x',
    fixed: 8,
    values: [0, 45, 90],
    build: analyzerFromLesson,
  },
  {
    scene: 'capacitor',
    name: '追踪充电电压',
    slug: 'capacitor',
    question:
      '从零电压开始充电，时间加倍后电容器端电压也会加倍吗？请用曲线解释。',
    change: 'x',
    fixed: 2,
    values: [1, 2, 4],
    build: rcCircuitFromLesson,
  },
];
export const motion: Mission[] = [
  {
    scene: 'fall',
    name: '测落球位移',
    slug: 'fall',
    question:
      '下落时间加倍，位移会怎样变化？用时间平方作横轴，看看直线的斜率和重力加速度有什么关系。',
    change: 'x',
    fixed: 9.8,
    values: [0.5, 1, 1.5],
    build: freeDropFromLesson,
  },
  {
    scene: 'projectile',
    name: '追踪平抛球',
    slug: 'projectile',
    question:
      '保持初速度不变，水平和竖直位移分别怎样随时间变化？平抛球和参照球的高度有什么关系？',
    change: 'x',
    fixed: 6,
    values: [0.5, 1, 1.5],
    build: flightFromLesson,
  },
  {
    scene: 'acceleration',
    name: '读打点纸带',
    slug: 'tape',
    question:
      '每段用时都为 0.5 s，速度变化量加倍，纸带上相邻两段的长度差和加速度分别怎样变化？',
    change: 'x',
    fixed: 0.5,
    values: [0.5, 1, 1.5],
    build: tapeFromLesson,
  },
];
export const electricity: Mission[] = [
  {
    scene: 'emf',
    name: '测电源内阻',
    slug: 'emf',
    question:
      '外电流增大时，路端电压如何变化？拟合 U-I 直线，试着从截距和斜率求出电动势与内阻。',
    change: 'x',
    fixed: 0.5,
    values: [0.2, 0.5, 0.8],
    build: cellMeterFromLesson,
  },
  {
    scene: 'faraday',
    name: '看感应方向',
    slug: 'faraday',
    question:
      '用时和线圈匝数相同，每匝磁通量的变化由负变正时，平均感应电动势的大小和方向如何变化？',
    change: 'x',
    fixed: 100,
    values: [-5, 0, 5],
    build: fluxFromLesson,
  },
  {
    scene: 'ac',
    name: '读交流波形',
    slug: 'ac',
    question:
      '在 5、10、15 ms 分别读取瞬时电流。正峰和负峰相隔多久？结合完整波形判断一个周期的时长。',
    change: 'x',
    fixed: 5,
    values: [5, 10, 15],
    build: scopeFromLesson,
  },
];
export const reactions: Mission[] = [
  {
    scene: 'precipitate',
    name: '看离子配对',
    slug: 'precipitate',
    question:
      '固定氯离子的量，逐次增加银离子。沉淀量从哪一组开始不再增加？用剩余离子解释原因。',
    change: 'x',
    fixed: 4,
    values: [2, 4, 6],
    build: ionCupFromLesson,
  },
  {
    scene: 'rate',
    name: '追踪浓度',
    slug: 'rate',
    question:
      '每隔 5 秒采样一次。比较相邻两次浓度的差和比值，哪一个更稳定？试着从图线估算半衰期。',
    change: 'x',
    fixed: 0.1,
    values: [5, 10, 15],
    build: rateCellFromLesson,
  },
  {
    scene: 'chemicalbalance',
    name: '观察动态平衡',
    slug: 'balance',
    question:
      '达到平衡时，正逆反应速率相等，反应物和产物的浓度也一定相等吗？比较三组平衡浓度。',
    change: 'x',
    fixed: 1.2,
    values: [0.5, 1, 2],
    build: equilibriumFromLesson,
  },
];
export const vibrations: Mission[] = [
  {
    scene: 'wave',
    name: '追踪绳上质点',
    slug: 'wave',
    question:
      '把频率逐次加倍，波长怎样变化？对比标记点和波峰的运动，试着用图线的斜率测出波速。',
    change: 'x',
    fixed: 12,
    values: [2, 4, 8],
    build: physicsFromLesson,
  },
  {
    scene: 'resonance',
    name: '寻找共振峰',
    slug: 'resonance',
    question:
      '驱动频率从低到高变化，振幅如何变化？三次读数里最大的一次，是否一定在整条曲线的峰顶？',
    change: 'x',
    fixed: 5,
    values: [3, 5, 7],
    build: physicsFromLesson,
  },
  {
    scene: 'doppler',
    name: '听辨移动声源',
    slug: 'doppler',
    question:
      '声源从远离变为靠近右侧接收器，波面间距和音调怎样变化？速度大小相同时，升高和降低的频率一样多吗？',
    change: 'x',
    fixed: 440,
    values: [-60, 0, 60],
    build: physicsFromLesson,
  },
];
export const fieldMissions: Mission[] = [
  {
    scene: 'equipotential',
    name: '沿等势圆探测',
    slug: 'potential',
    question:
      '带电量相同，探针沿圆周移动时，电势和电场方向各怎样变化？把半径连续加倍，比较电势与场强。',
    change: 'x',
    fixed: 4,
    values: [10, 20, 40],
    build: physicsFromLesson,
  },
  {
    scene: 'electron',
    name: '测电子束偏移',
    slug: 'electron',
    question:
      '固定电压，增大电子入射速度。飞行时间和出口偏移分别如何变化？试用速度平方的倒数作横轴。',
    change: 'y',
    fixed: 100,
    values: [10, 20, 30],
    build: physicsFromLesson,
  },
  {
    scene: 'magpath',
    name: '量质子轨道',
    slug: 'magpath',
    question:
      '把磁感应强度逐次加倍，比较质子运动半径和回旋周期。洛伦兹力改变了速度的大小还是方向？',
    change: 'y',
    fixed: 4,
    values: [2, 4, 8],
    build: physicsFromLesson,
  },
];
export const lightMissions: Mission[] = [
  {
    scene: 'grating',
    name: '测光栅衍射角',
    slug: 'grating',
    question:
      '光栅不变，改变光的波长。哪种光的一级亮纹离中央最远？一级衍射角的正弦与波长有什么关系？',
    change: 'x',
    fixed: 2,
    values: [450, 550, 650],
    build: physicsFromLesson,
  },
  {
    scene: 'slit',
    name: '量中央亮纹',
    slug: 'slit',
    question:
      '缝宽每次加倍，中央亮纹宽度如何改变？请用两侧第一暗纹的位置和图线说明原因。',
    change: 'x',
    fixed: 600,
    values: [0.1, 0.2, 0.4],
    build: physicsFromLesson,
  },
  {
    scene: 'photoelectric',
    name: '寻找截止频率',
    slug: 'photon',
    question:
      '哪些频率能让光电子逸出？先用三次测量圈出截止频率范围，再在附近调节频率，观察光子能量和最大初动能。',
    change: 'x',
    fixed: 2,
    values: [400, 600, 800],
    build: physicsFromLesson,
  },
];
export const missions = [
  ...fieldMissions,
  ...lightMissions,
  ...vibrations,
  ...reactions,
  ...electricity,
  ...motion,
  ...opticsAndElectricity,
  ...chemistry,
  ...measurements,
];
export function preset(m: Mission) {
  const urls = m.values.map((value) =>
    m.change === 'x'
      ? m.build(m.scene, value, m.fixed)
      : m.build(m.scene, m.fixed, value),
  );
  return {
    name: m.name,
    question: m.question,
    url: '#diy/task/' + m.slug,
    urls,
  };
}
