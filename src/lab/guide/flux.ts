import type { Setup } from '../induction/model';
import type { LabNote } from './notebook';

import { topics } from '../course/catalog';
import { shown } from '../course/topic';
import { delta, paths, peak, sample } from '../induction/model';
import { snap } from './experiment';
import { kit } from './kits';

const lesson = topics.faraday;
if (!lesson) {
  throw new Error('缺少法拉第电磁感应课例');
}
export const changeAxis = lesson.x;
export const turnsAxis = lesson.y;
const average = lesson.read;
export const fluxParts = kit('faraday');
export const span = 100;
const fixed = '采集 100 ms · 向右穿过线圈为正';

export interface FluxSetup {
  parts: string[];
  path: number;
  strength: number;
  polarity: -1 | 1;
  turns: number;
}

export function fluxSetup(): FluxSetup {
  return {
    parts: [...fluxParts],
    path: 0,
    strength: changeAxis[4],
    polarity: 1,
    turns: turnsAxis[4],
  };
}
export function fluxLink(s: FluxSetup) {
  const mask = fluxParts.map((p) => Number(s.parts.includes(p))).join('');
  return ['#diy/flux', mask, s.path, s.strength, s.polarity, s.turns].join('/');
}
function decode(url: string) {
  const [, , mask = '', path, strength, polarity, turns] = url.split('/');
  const s: FluxSetup = {
    parts: fluxParts.filter((_, i) => mask[i] === '1'),
    path: Number(path),
    strength: Number(strength),
    polarity: polarity === '-1' ? -1 : 1,
    turns: Number(turns),
  };
  if (
    paths[s.path] &&
    s.strength > 0 &&
    snap(changeAxis, s.strength) === s.strength &&
    snap(turnsAxis, s.turns) === s.turns &&
    fluxLink(s) === url
  ) {
    return s;
  }
}
export function validFluxLink(url: string) {
  return decode(url)?.parts.length === fluxParts.length;
}
export function parseFlux(route: string) {
  return decode('#' + route) ?? fluxSetup();
}
export function fluxFromLesson(scene: string, a: number, b: number) {
  if (
    scene !== 'faraday' ||
    snap(changeAxis, a) !== a ||
    snap(turnsAxis, b) !== b
  ) {
    return '';
  }
  const s = fluxSetup();
  s.turns = b;
  if (!a) {
    s.path = 1;
  } else {
    s.strength = Math.abs(a);
    s.path = a > 0 ? 0 : 2;
  }
  return fluxLink(s);
}
export function fluxFromShelf(picked: string[]) {
  if (
    !picked.includes('磁铁') &&
    !picked.includes('电压传感器') &&
    !picked.includes('线圈')
  ) {
    return;
  }
  return fluxLink({
    ...fluxSetup(),
    parts: fluxParts.filter((p) => picked.includes(p)),
  });
}

// 复用感应课的空间磁通模型。改磁铁强度时，磁通量及其时间导数按同一比例缩放。
export function fluxRun(s: FluxSetup) {
  const path = paths[s.path];
  if (!path) {
    throw new Error('未知的磁铁路径');
  }
  const model: Setup = {
    start: path.start,
    end: path.end,
    polarity: s.polarity,
    turns: s.turns,
    duration: span,
    closed: false,
  };
  const factor = s.strength / 5;
  const change = delta(model) * factor;
  const mean = average(change, s.turns) || 0;
  const at = (ms: number) => {
    const point = sample(model, ms / span);
    return {
      position: point.position,
      flux: point.flux * factor,
      emf: point.emf * factor,
    };
  };
  return { path, change, mean, peak: peak(model) * factor, at };
}
export function fluxCondition(url: string) {
  const s = decode(url);
  if (!s) {
    return '';
  }
  const run = fluxRun(s);
  return [
    run.path.name,
    s.polarity === 1 ? 'N 极朝右' : 'S 极朝右',
    '中心磁通量大小 ' + shown(s.strength, 'mWb'),
    '磁通变化 ' + shown(run.change, 'mWb'),
    shown(s.turns, '匝'),
    fixed,
  ].join(' · ');
}
export function fluxSample(url: string) {
  const s = decode(url) ?? fluxSetup();
  const run = fluxRun(s);
  return {
    fixed,
    inputs: [
      { name: changeAxis[0], unit: changeAxis[1], value: run.change },
      { name: turnsAxis[0], unit: turnsAxis[1], value: s.turns },
    ],
    outputs: validFluxLink(url)
      ? [{ name: '平均电动势', unit: 'V', value: run.mean, digits: 2 }]
      : [],
  };
}
export function checkFlux(
  s: FluxSetup,
  text: string,
): { hint: string; note?: LabNote } {
  const url = fluxLink(s);
  if (!validFluxLink(url)) {
    return { hint: '请补齐器材并检查磁铁与线圈参数。' };
  }
  const raw = text.trim().replace(/^[−－]/, '-');
  const value = Number(raw);
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(raw) || !Number.isFinite(value)) {
    return {
      hint: '用末磁通量减去初磁通量，再乘以 −N 并除以 100 ms。填入带正负号的数值。',
    };
  }
  const { mean, peak } = fluxRun(s);
  if (Math.abs(value - mean) > 0.005000001) {
    if (!mean) {
      return {
        hint: peak
          ? '磁铁穿过线圈后，正负两段电动势的面积相消。比较初、末磁通量。'
          : '磁铁静止时磁通量不变。平均电动势取决于变化量。',
      };
    }
    if (value * mean < 0) {
      return {
        hint: '方向相反。确认磁通量的正方向，再检查法拉第定律中的负号。',
      };
    }
    if (!value) {
      return { hint: '结束时电动势归零了。要算的是整个 100 ms 内的平均值。' };
    }
    if (Math.abs(Math.abs(value) - peak) < 0.006) {
      return { hint: '读到的是峰值。请用初末两次的磁通量计算平均值。' };
    }
    return { hint: '核对匝数和用时。1 mWb/ms = 1 V。' };
  }
  const result =
    '平均电动势 ' + shown(mean, 'V') + ' · 瞬时峰值大小 ' + shown(peak, 'V');
  return {
    hint: '大小和方向正确，可以记录。',
    note: { url, condition: fluxCondition(url), result },
  };
}
