import { shown } from '../course/topic';
import { period } from '../lessons';
import { springs } from '../spring/model';

export const parts = [
  '铁架台',
  '小球',
  '摆线',
  '弹簧',
  '刻度尺',
  '秒表',
  '轨迹相机',
] as const;
export type Part = (typeof parts)[number];
export interface Rig {
  parts: Part[];
  grams: number;
  length: number;
  k: number;
  angle: number;
}
export function assemble(): Rig {
  return {
    parts: ['铁架台', '小球', '摆线', '刻度尺', '秒表'],
    grams: 100,
    length: 75,
    k: 25,
    angle: 10,
  };
}

export function togglePart(r: Rig, item: Part): Rig {
  if (r.parts.includes(item)) {
    return { ...r, parts: r.parts.filter((i) => i !== item) };
  }
  const kept = r.parts.filter(
    (i) =>
      !(item === '摆线' && i === '弹簧') && !(item === '弹簧' && i === '摆线'),
  );
  return { ...r, parts: [...kept, item] };
}
export function rigLink(r: Rig) {
  const bits = parts.map((p) => Number(r.parts.includes(p))).join('');
  return ['#diy/rig', bits, r.grams, r.length, r.k, r.angle].join('/');
}
export function parseRig(route: string): Rig {
  const [, , bits = '', ...params] = route.split('/');
  const [grams = 0, length = 0, k = 0, angle = 0] = params.map(Number);
  if (
    !/^[01]{7}$/.test(bits) ||
    params.length !== 4 ||
    !springs.includes(k) ||
    grams < 50 ||
    grams > 250 ||
    grams % 25 ||
    length < 25 ||
    length > 100 ||
    length % 5 ||
    angle < 1 ||
    angle > 10 ||
    !params.map(Number).every(Number.isInteger)
  ) {
    return assemble();
  }
  const pieces = parts.filter((_, i) => bits[i] === '1');
  if (pieces.includes('摆线') && pieces.includes('弹簧')) {
    return assemble();
  }
  return { parts: pieces, grams, length, k, angle };
}
export function rigModel(r: Rig) {
  const has = (p: Part) => r.parts.includes(p);
  const spring = has('弹簧');
  const pendulum = has('摆线');
  const length = r.length / 100;
  const mass = r.grams / 1000;
  const g = 9.8;
  const stretch = (mass * g) / r.k;
  const amplitude = Math.min(0.04, stretch * 0.8);
  const theta = (r.angle * Math.PI) / 180;
  let title = '自由落体';
  let name = '下落时间';
  let duration = Math.sqrt((2 * length) / g);
  let distance = '下落高度 ' + shown(r.length, 'cm');
  let guide = '小球从静止释放。更换质量，保持下落高度不变，比较落地时间。';
  if (spring) {
    title = '弹簧振子';
    duration = 2 * Math.PI * Math.sqrt(mass / r.k);
    name = '周期';
    distance = '平衡伸长 ' + shown(stretch * 100, 'cm');
    guide =
      '弹簧原长 50 cm。从平衡位置下方释放。试着换一根更硬的弹簧，比较平衡位置与周期。';
  } else if (pendulum) {
    title = '单摆';
    duration = period(length);
    name = '周期';
    distance = '摆长 ' + shown(r.length, 'cm');
    guide = '小角度近似。把摆线换成弹簧，再比较质量对周期的影响。';
  }
  if (!has('小球')) {
    guide = '放上小球作为运动物体。';
  } else if (!has('铁架台')) {
    guide = '加上铁架台，提供固定悬点或释放位置。';
  }
  const cyclic = pendulum || spring;
  const end = cyclic ? 5 * duration : duration;
  const ready = has('小球') && has('铁架台');
  function position(time: number) {
    const t = Math.min(Math.max(time, 0), end);
    const wave = Math.cos((2 * Math.PI * t) / duration);
    if (spring) {
      return { x: 0, y: 0.5 + stretch + amplitude * wave };
    }
    if (pendulum) {
      const phase = theta * wave;
      return { x: length * Math.sin(phase), y: length * Math.cos(phase) };
    }
    return { x: 0, y: 1 - length + (g * t * t) / 2 };
  }
  const measured = [
    has('刻度尺') ? distance : '',
    has('秒表') ? name + ' ' + shown(duration, 's') : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return { title, duration, position, guide, ready, cyclic, end, measured };
}
