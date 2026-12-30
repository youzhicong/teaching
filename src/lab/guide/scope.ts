import type { LabNote } from './notebook';

import { topics } from '../course/catalog';
import { shown } from '../course/topic';
import { snap } from './experiment';
import { kit } from './kits';

const ac = topics.ac;
if (!ac) {
  throw new Error('缺少交变电流课例');
}
export const timeAxis = ac.x;
export const peakAxis = ac.y;
export const scopeParts = kit('ac');
const read = ac.read;
const fixed = '50 Hz 正弦交流 · 从上升过零点计时';

export interface ScopeSetup {
  parts: string[];
  time: number;
  peak: number;
}

export function scopeSetup(): ScopeSetup {
  return { parts: [...scopeParts], time: timeAxis[4], peak: peakAxis[4] };
}

export function scopeLink(s: ScopeSetup) {
  const mask = scopeParts.map((p) => Number(s.parts.includes(p))).join('');
  return ['#diy/scope', mask, s.time, s.peak].join('/');
}
function validSettings(time: number, peak: number) {
  return snap(timeAxis, time) === time && snap(peakAxis, peak) === peak;
}
function decode(url: string) {
  const [, , mask = '', t, p] = url.split('/');
  const s = {
    parts: scopeParts.filter((_, i) => mask[i] === '1'),
    time: Number(t),
    peak: Number(p),
  };
  if (validSettings(s.time, s.peak) && scopeLink(s) === url) {
    return s;
  }
}
export function parseScope(route: string) {
  return decode('#' + route) ?? scopeSetup();
}
export function validScopeLink(url: string) {
  return decode(url)?.parts.length === scopeParts.length;
}
export function scopeFromLesson(scene: string, a: number, b: number) {
  if (scene !== 'ac' || !validSettings(a, b)) {
    return '';
  }
  return scopeLink({ parts: scopeParts, time: a, peak: b });
}
export function scopeFromShelf(picked: string[]) {
  if (!picked.includes('电流探头') && !picked.includes('示波器')) {
    return;
  }
  return scopeLink({
    ...scopeSetup(),
    parts: scopeParts.filter((p) => picked.includes(p)),
  });
}

export function scopeCondition(url: string) {
  const s = decode(url);
  if (!s) {
    return '';
  }
  return (
    '时间 ' +
    shown(s.time, timeAxis[1]) +
    ' · 峰值 ' +
    shown(s.peak, peakAxis[1]) +
    ' · ' +
    fixed
  );
}

// 把理论过零点的浮点尾差清零，其他时刻保留原始精度绘制波形。
export function scopeReading(time: number, peak: number) {
  return time % 10 === 0 ? 0 : read(time, peak);
}

export function scopeSample(url: string) {
  const s = decode(url) ?? scopeSetup();
  return {
    fixed,
    inputs: [
      { name: timeAxis[0], unit: timeAxis[1], value: s.time },
      { name: peakAxis[0], unit: peakAxis[1], value: s.peak },
    ],
    outputs: validScopeLink(url)
      ? [
          {
            name: '瞬时电流',
            unit: 'A',
            value: scopeReading(s.time, s.peak),
            digits: 3,
          },
        ]
      : [],
  };
}

export function checkScope(
  s: ScopeSetup,
  answer: string,
): { hint: string; note?: LabNote } {
  const url = scopeLink(s);
  if (!validScopeLink(url)) {
    return { hint: '请补齐示波器器材，检查时间和峰值。' };
  }
  const raw = answer.trim().replace(/^[−－]/, '-');
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(raw)) {
    return { hint: '填写游标处的瞬时电流，单位为 A。负半周要带负号。' };
  }
  const value = scopeReading(s.time, s.peak);
  const n = Number(raw);
  if (Math.abs(n - value) > 0.000500001) {
    if (!value) {
      return { hint: '波形经过水平零线时，瞬时电流为零。' };
    }
    if (n * value < 0) {
      return { hint: '请检查正负号。约定零线上方为正方向，下方为负方向。' };
    }
    return { hint: '由竖直格数乘以每格电流值，按游标示数读到 0.001 A。' };
  }
  return {
    hint: '读数正确，可以记录。',
    note: {
      url,
      condition: scopeCondition(url),
      result: '瞬时电流 ' + shown(value, 'A'),
    },
  };
}
