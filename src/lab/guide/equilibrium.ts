import type { LabNote } from './notebook';

import { topics } from '../course/catalog';
import { shown } from '../course/topic';
import { snap } from './experiment';
import { kit } from './kits';

const lesson = topics.chemicalbalance;
if (!lesson) {
  throw new Error('缺少化学平衡课例');
}
const measured = lesson.read;
export const balanceAxes = [lesson.x, lesson.y] as const;
export const balanceParts = kit('chemicalbalance');
const fixed = '恒容 · 初态只有 A · A ⇌ B';
export interface BalanceSetup {
  parts: string[];
  k: number;
  initial: number;
}
function setup(): BalanceSetup {
  return {
    parts: [...balanceParts],
    k: balanceAxes[0][4],
    initial: balanceAxes[1][4],
  };
}
export function equilibriumLink(s: BalanceSetup) {
  const mask = balanceParts.map((p) => Number(s.parts.includes(p))).join('');
  return ['#diy/eq-cell', mask, s.k, s.initial].join('/');
}
function valid(k: number, c: number) {
  return snap(balanceAxes[0], k) === k && snap(balanceAxes[1], c) === c;
}
function decode(url: string) {
  const [, , mask = '', x, y] = url.split('/');
  const s = {
    parts: balanceParts.filter((_, i) => mask[i] === '1'),
    k: Number(x),
    initial: Number(y),
  };
  if (valid(s.k, s.initial) && equilibriumLink(s) === url) {
    return s;
  }
}
export function validEquilibriumLink(url: string) {
  return decode(url)?.parts.length === balanceParts.length;
}
export function parseEquilibrium(route: string) {
  return decode('#' + route) ?? setup();
}
export function equilibriumFromLesson(scene: string, a: number, b: number) {
  if (scene !== 'chemicalbalance' || !valid(a, b)) {
    return '';
  }
  return equilibriumLink({ k: a, initial: b, parts: balanceParts });
}
export function equilibriumFromShelf(picked: string[]) {
  if (!picked.includes('平衡常数卡') && !picked.includes('浓度卡')) {
    return;
  }
  return equilibriumLink({
    ...setup(),
    parts: balanceParts.filter((name) => picked.includes(name)),
  });
}
export function equilibriumCondition(url: string) {
  const s = decode(url);
  if (!s) {
    return '';
  }
  return (
    '平衡常数 ' +
    s.k +
    ' · 初始浓度 ' +
    shown(s.initial, 'mol/L') +
    ' · ' +
    fixed
  );
}

// 从纯 A 开始，正逆一级速率常数之比为 K。时间轴采用相对单位，平衡读数单独取极限。
export function balanceReading(
  k: number,
  initial: number,
  time: null | number,
) {
  const target = measured(k, initial);
  const b = time === null ? target : target * -Math.expm1(-time);
  const a = initial - b;
  const reverse = b / (1 + k);
  const forward = time === null ? reverse : (k * a) / (1 + k);
  return { a, b, forward, reverse };
}

export function equilibriumSample(url: string) {
  const s = decode(url) ?? setup();
  const { a, b } = balanceReading(s.k, s.initial, null);
  return {
    fixed,
    inputs: [
      { name: balanceAxes[0][0], unit: balanceAxes[0][1], value: s.k },
      { name: balanceAxes[1][0], unit: balanceAxes[1][1], value: s.initial },
    ],
    outputs: validEquilibriumLink(url)
      ? [
          { name: '平衡产物浓度', unit: 'mol/L', value: b, digits: 4 },
          { name: '平衡反应物浓度', unit: 'mol/L', value: a, digits: 4 },
        ]
      : [],
  };
}
export function checkEquilibrium(
  s: BalanceSetup,
  answer: string,
): { hint: string; note?: LabNote } {
  const url = equilibriumLink(s);
  if (!validEquilibriumLink(url)) {
    return { hint: '请补齐器材后再测量。' };
  }
  const { a, b } = balanceReading(s.k, s.initial, null);
  const raw = answer.trim();
  if (
    !/^(?:\d+\.?\d*|\.\d+)$/.test(raw) ||
    Number(raw).toFixed(4) !== b.toFixed(4)
  ) {
    return {
      hint: '读产物 B 的平衡浓度，保留四位小数。两种浓度之和等于初始浓度。',
    };
  }
  const result =
    '平衡产物浓度 ' +
    Number(b.toFixed(4)) +
    ' mol/L · 平衡反应物浓度 ' +
    Number(a.toFixed(4)) +
    ' mol/L';
  return {
    hint: '平衡时两个方向的速率相等。',
    note: { url, condition: equilibriumCondition(url), result },
  };
}
