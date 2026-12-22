import type { Eye } from '../flask/model';

import { sight } from '../flask/model';
import { number } from '../overflow/model';

export const rim = 55;
export const topMark = 50;
export const stoneHeight = 20;
export const stoneVolume = 10;
export const airVolume = 2;
export const lifted = 60;
export const prompts = [
  ['量筒排水', '怎样用两次量筒读数测矿石密度？气泡和浸入深度会怎样影响结果？'],
  ['量筒读数', '同一液面从不同角度读数会怎样？按斜视读数取水，实际取了多少？'],
] as const;
export const liquidQuestions: string[] = [
  prompts[1][1],
  '俯视量到目标刻度后，切回平视。还要加水还是减水？',
  '仰视与俯视分别量取相同的目标体积，两组实际水量相差多少？',
  '保持水量不变，拖动眼睛。视线越高，读数怎样变化？',
];
export interface Proof {
  mass: number;
  weights: number;
  rider: number;
}
export interface Input {
  reading: number;
  volume: number;
  density?: number;
}
export interface Cylinder {
  mode: 'density' | 'liquid';
  water: number;
  bottom: number;
  bubbles: boolean;
  lost: number;
  eye: Eye;
  first?: { eye: Eye; value: number };
  target: number;
  aligned?: Eye;
  answer?: Input;
  proof?: Proof;
}
export type Operation =
  | { eye: Eye; kind: 'eye' }
  | { kind: 'align' | 'bubbles' | 'first' | 'refill' }
  | { kind: 'lower' | 'target' | 'water'; value: number };

export function prepare(mode: Cylinder['mode'], proof?: Proof): Cylinder {
  return {
    mode,
    water: 30,
    bottom: lifted,
    bubbles: false,
    lost: 0,
    eye: 0,
    target: 30,
    proof,
  };
}
export function ml(v: number) {
  return number(v, 1) + ' mL';
}
export function unitDensity(v: number) {
  return number(v, 2) + ' g/cm³';
}
function clamp(v: number) {
  return Math.max(0, Math.min(1, v));
}
// 用同一根等截面量筒的体积刻度表示竖直坐标。等截面矿样高 20 格、体积 10 cm³。
// 液面 = 剩余水量 + (矿样体积 + 气泡体积) × 浸入比例。溢出后水平面不能高于筒口。
function equilibrium(c: Cylinder) {
  const water = c.water - c.lost;
  const total = stoneVolume + (c.bubbles ? airVolume : 0);
  const submerged = clamp((water - c.bottom) / (stoneHeight - total));
  const level = Math.min(rim, water + total * submerged);
  const fraction = clamp((level - c.bottom) / stoneHeight);
  const displaced = fraction * total;
  return {
    level,
    fraction,
    displaced,
    loss: Math.max(0, water + displaced - level),
  };
}
export function read(c: Cylinder) {
  const { level, fraction, displaced } = equilibrium(c);
  // 视差取一格，专门放大到投影屏可见。俯视交于较高的近侧刻线。
  const visible = level + c.eye;
  const inRange = level <= topMark && visible <= topMark;
  const mass = c.proof?.mass ?? 78;
  const delta = c.first && inRange ? visible - c.first.value : undefined;
  const density =
    delta !== undefined && delta > 0 && fraction > 0 && !c.lost
      ? mass / delta
      : undefined;
  const reference = mass / stoneVolume;
  const reliable =
    !!c.first &&
    !c.first.eye &&
    !c.eye &&
    !c.bubbles &&
    !c.lost &&
    inRange &&
    fraction === 1;
  const exact = c.water === c.target;
  const complete =
    c.mode === 'density' ? reliable : exact && !c.eye && !c.aligned;
  return {
    level,
    visible,
    inRange,
    fraction,
    displaced,
    mass,
    delta,
    density,
    reference,
    complete,
  };
}
export function canCheck(c: Cylinder) {
  return c.mode === 'liquid' || read(c).density !== undefined;
}
export function halfDepth(c: Cylinder) {
  return Math.round(
    c.water -
      c.lost -
      (stoneHeight - stoneVolume - (c.bubbles ? airVolume : 0)) / 2,
  );
}
export function operate(c: Cylinder, a: Operation): Cylinder {
  const n = { ...c, answer: undefined };
  const liquid = c.mode === 'liquid';
  const t = read(c);
  switch (a.kind) {
    case 'align': {
      if (!liquid) {
        return c;
      }
      n.water = c.target - c.eye;
      n.aligned = c.eye;
      break;
    }
    case 'bubbles': {
      if (liquid) {
        return c;
      }
      n.bubbles = !c.bubbles;
      break;
    }
    case 'eye': {
      if (![-1, 0, 1].includes(a.eye) || a.eye === c.eye) {
        return c;
      }
      n.eye = a.eye;
      break;
    }
    case 'first': {
      if (liquid || t.fraction > 0 || c.lost) {
        return c;
      }
      n.first = { eye: c.eye, value: t.visible };
      break;
    }
    case 'lower': {
      if (
        liquid ||
        !Number.isInteger(a.value) ||
        a.value < 2 ||
        a.value > lifted ||
        a.value === c.bottom
      ) {
        return c;
      }
      n.bottom = a.value;
      break;
    }
    case 'refill': {
      if (liquid) {
        return c;
      }
      n.first = undefined;
      n.lost = 0;
      n.bottom = lifted;
      break;
    }
    case 'target': {
      if (
        !liquid ||
        !Number.isInteger(a.value) ||
        a.value < 20 ||
        a.value > 45 ||
        a.value === c.target
      ) {
        return c;
      }
      n.target = a.value;
      n.aligned = undefined;
      break;
    }
    case 'water': {
      if (
        !Number.isInteger(a.value) ||
        a.value < 15 ||
        a.value > 48 ||
        c.water === a.value ||
        c.bottom !== lifted
      ) {
        return c;
      }
      n.water = a.value;
      n.aligned = undefined;
      n.first = undefined;
      n.lost = 0;
      break;
    }
  }
  n.lost += equilibrium(n).loss;
  return n;
}
export function grade(c: Cylinder, input: Input) {
  const numbers = [input.reading, input.volume];
  if (c.mode === 'density') {
    numbers.push(input.density ?? Number.NaN);
  }
  if (!canCheck(c) || numbers.some((n) => !Number.isFinite(n) || n < 0)) {
    return c;
  }
  return { ...c, answer: { ...input } };
}
export function assessment(c: Cylinder) {
  const a = c.answer;
  if (!a) {
    return undefined;
  }
  const t = read(c);
  if (a.reading !== t.visible) {
    return '读数有误';
  }
  if (c.mode === 'liquid') {
    return a.volume === t.level ? '数值正确' : '水量有误';
  }
  if (a.volume !== t.delta) {
    return a.volume === t.visible ? '漏减初读' : '体积有误';
  }
  if (
    t.density === undefined ||
    a.density === undefined ||
    Math.abs(a.density - t.density) > 0.00500001
  ) {
    return '密度有误';
  }
  return '数值正确';
}
export function feedback(c: Cylinder) {
  const status = assessment(c);
  if (!status) {
    return '';
  }
  if (status !== '数值正确') {
    return {
      读数有误: '再读一次，找视线与近侧刻度的交点。',
      水量有误: '视线读数正确。实际水量要按平视时凹液面最低点核对。',
      漏减初读: '把终读当成了体积，请减去初读。',
      体积有误: '终读正确，再算终读与初读之差。',
      密度有误: '读数正确。用矿石质量除以两次读数之差，结果保留两位小数。',
    }[status];
  }
  if (c.mode === 'liquid') {
    return '视线读数与实际水量判断正确。';
  }
  return read(c).complete
    ? '读数和密度正确，操作规范。'
    : '按本次示数计算正确，操作仍需复核。';
}
export function bias(c: Cylinder) {
  const t = read(c);
  if (c.mode === 'liquid') {
    const error = t.level - c.target;
    if (!error) {
      return '实际水量等于目标';
    }
    return '实际' + (error > 0 ? '多取 ' : '少取 ') + ml(Math.abs(error));
  }
  if (t.density === undefined) {
    return '暂不能求密度';
  }
  if (t.density === t.reference) {
    return t.complete ? '密度与参考值一致' : '数值碰巧相符，仍需复测';
  }
  return '密度偏' + (t.density > t.reference ? '大' : '小');
}
export function advice(c: Cylinder) {
  const t = read(c);
  if (c.mode === 'liquid') {
    if (c.aligned) {
      return '按' + sight(c.aligned) + '对线。切回平视核对水量，再平视量取。';
    }
    return c.eye
      ? '水量未变，比较视线和近侧刻度的交点。'
      : '拖动眼睛切换视角，再按视线量取。';
  }
  if (c.lost) {
    return '水已溢出，提起矿石也无法补回。点「重新装水」，减少起始水量再测。';
  }
  if (!t.inRange) {
    return '超过可读范围。提起后减少水量，重新记初读。';
  }
  if (!c.first) {
    return t.fraction
      ? '矿石已入水，缺初读。先提起再记初读。'
      : '先选水量和视角，矿石入水前点「记下初读」。';
  }
  if (t.fraction === 0) {
    return '已记下初读。向下拖动矿石或用下方按钮改变浸入深度。';
  }
  if (t.delta !== undefined && t.delta <= 0) {
    return '读数之差不为正，先检查两次视角和浸入深度。';
  }
  if (t.fraction < 1) {
    return '有一部分露出水面。继续下放至完全浸没，再比较体积。';
  }
  if (c.bubbles) {
    return '气泡也会排开水。点「排除气泡」观察液面变化。';
  }
  if (c.first.eye) {
    return '初读时视线未平。提起矿石，平视重记初读，再浸没。';
  }
  if (c.eye) {
    return '终读时视线未平。改为平视，读凹液面最低点。';
  }
  return '用终读减初读得到体积，再求密度。可改变水量重测。';
}
export function analysis(c: Cylinder) {
  const t = read(c);
  if (c.mode === 'liquid') {
    return (
      sight(c.eye) +
      '读 ' +
      ml(t.visible) +
      ' · 实际 ' +
      ml(t.level) +
      ' · ' +
      bias(c)
    );
  }
  if (t.density === undefined) {
    return advice(c);
  }
  return (
    t.mass +
    ' ÷ (' +
    number(t.visible, 1) +
    ' − ' +
    number(c.first?.value ?? 0, 1) +
    (Number(number(t.density, 2)) === t.density ? ') = ' : ') ≈ ') +
    unitDensity(t.density) +
    ' · ' +
    bias(c)
  );
}
export function valid(c: Cylinder) {
  const proof = c.proof;
  if (
    proof &&
    (proof.mass !== 78 ||
      proof.weights + proof.rider !== proof.mass ||
      !Number.isFinite(proof.rider) ||
      proof.rider < 0 ||
      proof.rider > 5)
  ) {
    return false;
  }
  if (
    c.first &&
    (![-1, 0, 1].includes(c.first.eye) ||
      c.first.value !== c.water + c.first.eye)
  ) {
    return false;
  }
  if (
    c.mode === 'liquid' &&
    (proof || c.first || c.bubbles || c.bottom !== lifted || c.lost)
  ) {
    return false;
  }
  return (
    ['density', 'liquid'].includes(c.mode) &&
    (c.aligned === undefined ||
      (c.mode === 'liquid' &&
        [-1, 0, 1].includes(c.aligned) &&
        c.water + c.aligned === c.target)) &&
    Number.isInteger(c.water) &&
    c.water >= 15 &&
    c.water <= 48 &&
    Number.isInteger(c.bottom) &&
    c.bottom >= 2 &&
    c.bottom <= lifted &&
    [-1, 0, 1].includes(c.eye) &&
    typeof c.bubbles === 'boolean' &&
    Number.isFinite(c.lost) &&
    c.lost >= 0 &&
    c.lost <= 5 &&
    Number.isInteger(c.target) &&
    c.target >= 20 &&
    c.target <= 45
  );
}
