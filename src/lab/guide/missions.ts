import type { Axis } from '../course/topic';

import { displacementFromLesson } from './displacement';
import {
  extensionLink,
  extensionSetup,
  extensionStep,
  maxMass,
} from './extension';
import { heatCupFromLesson } from './heat-cup';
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
export const missions = [...chemistry, ...measurements];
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
