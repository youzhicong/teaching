import type { LabNote } from './notebook';

import { topics } from '../course/catalog';
import { shown } from '../course/topic';
import { snap } from './experiment';
import { kit } from './kits';

const lesson = topics.rate;
if (!lesson) {
  throw new Error('缺少一级反应速率课例');
}
export const timeAxis = lesson.x;
export const rateAxis = lesson.y;
export const rateCellParts = kit('rate');
const read = lesson.read;
const fixed = '一级反应 A → B · 恒温恒容 · 初始浓度 1 mol/L';

export interface RateCellSetup {
  parts: string[];
  seconds: number;
  k: number;
}

export function rateCellSetup(): RateCellSetup {
  return { parts: [...rateCellParts], seconds: timeAxis[4], k: rateAxis[4] };
}
export function rateCellLink(s: RateCellSetup) {
  const mask = rateCellParts
    .map((name) => Number(s.parts.includes(name)))
    .join('');
  return ['#diy/rate-cell', mask, s.seconds, s.k].join('/');
}
function onScale(t: number, k: number) {
  return snap(timeAxis, t) === t && snap(rateAxis, k) === k;
}
function decode(url: string) {
  const [, , mask = '', t, k] = url.split('/');
  const s = {
    parts: rateCellParts.filter((_, i) => mask[i] === '1'),
    seconds: Number(t),
    k: Number(k),
  };
  if (onScale(s.seconds, s.k) && rateCellLink(s) === url) {
    return s;
  }
}
export function parseRateCell(route: string) {
  return decode('#' + route) ?? rateCellSetup();
}
export function validRateCellLink(url: string) {
  return decode(url)?.parts.length === rateCellParts.length;
}
export function rateCellFromLesson(scene: string, a: number, b: number) {
  if (scene !== 'rate' || !onScale(a, b)) {
    return '';
  }
  return rateCellLink({ parts: rateCellParts, seconds: a, k: b });
}
export function rateCellFromShelf(picked: string[]) {
  if (
    !picked.includes('浓度传感器') &&
    !(picked.includes('反应物卡') && picked.includes('反应容器'))
  ) {
    return;
  }
  return rateCellLink({
    ...rateCellSetup(),
    parts: rateCellParts.filter((name) => picked.includes(name)),
  });
}
export function rateCellCondition(url: string) {
  const s = decode(url);
  if (!s) {
    return '';
  }
  return (
    '反应时间 ' +
    shown(s.seconds, 's') +
    ' · 速率常数 ' +
    shown(s.k, '1/s') +
    ' · ' +
    fixed
  );
}

// 复用课例浓度模型。低浓度时自动增加小数位，避免把仍有剩余的 A 记成零。
function decimals(n: number) {
  return n > 0 ? Math.max(4, 3 - Math.floor(Math.log10(n))) : 4;
}
export function rateText(n: number) {
  return n.toFixed(decimals(n));
}
export function rateReading(t: number, k: number) {
  const a = read(t, k);
  return { a, b: 1 - a, speed: k * a };
}

export function rateCellSample(url: string) {
  const s = decode(url) ?? rateCellSetup();
  const r = rateReading(s.seconds, s.k);
  return {
    fixed,
    inputs: [
      { name: timeAxis[0], unit: timeAxis[1], value: s.seconds },
      { name: rateAxis[0], unit: rateAxis[1], value: s.k },
    ],
    outputs: validRateCellLink(url)
      ? [
          {
            name: '剩余浓度',
            unit: 'mol/L',
            value: r.a,
            digits: decimals(r.a),
          },
          {
            name: '瞬时速率',
            unit: 'mol/(L·s)',
            value: r.speed,
            digits: decimals(r.speed),
          },
        ]
      : [],
  };
}

export function checkRateCell(
  s: RateCellSetup,
  answer: string,
): { hint: string; note?: LabNote } {
  const url = rateCellLink(s);
  if (!validRateCellLink(url)) {
    return { hint: '请先补齐器材并核对采样条件。' };
  }
  const text = answer.trim();
  if (!/^\+?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) {
    return {
      hint: '读取浓度传感器上的 c(A)，保留显示的小数位，单位为 mol/L。',
    };
  }
  const value = Number(text);
  const r = rateReading(s.seconds, s.k);
  if (!value) {
    return {
      hint: '一级反应的剩余浓度逐渐接近零。请读完数字窗中的所有小数位。',
    };
  }
  if (
    !Number.isFinite(value) ||
    value > 1 ||
    value.toFixed(decimals(r.a)) !== rateText(r.a)
  ) {
    if (value === Number(rateText(r.b))) {
      return { hint: '这是生成物 B 的浓度，请读取反应物 A 的剩余浓度。' };
    }
    return { hint: '请确认所读的是采样时刻的 c(A)，注意小数点和前导零。' };
  }
  return {
    hint: '读数正确，可以记录。',
    note: {
      url,
      condition: rateCellCondition(url),
      result:
        '剩余浓度 ' +
        rateText(r.a) +
        ' mol/L · 瞬时速率 ' +
        rateText(r.speed) +
        ' mol/(L·s)',
    },
  };
}
