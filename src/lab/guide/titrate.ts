import type { Burette } from '../burette/model';
import type { LabNote } from './notebook';

import { solutionAt } from '../burette/chemistry';
import { dropSize, ml, operate, prepare, read } from '../burette/model';
import { topics } from '../course/catalog';
import { fixed } from '../flask/model';
import { kit } from './kits';

export const titrateParts = kit('titration');
const topic = topics.titration;
if (!topic) {
  throw new Error('缺少中和滴定课例');
}
export const baseLimit = topic.x[3] * 100;
const [, , minAcid, maxAcid] = topic.y;

// 沿用原滴定管的整数刻度，1 格代表 0.01 mL。目标体积与实际放出的体积独立。
export interface Titrate {
  parts: string[];
  acid: number;
  target: number;
}

export function titrateSetup(): Titrate {
  return { parts: [...titrateParts], acid: 2000, target: 2000 };
}
function possible(target: number, acid: number) {
  return (
    Number.isInteger(target) &&
    target >= 0 &&
    target <= baseLimit &&
    target % dropSize === 0 &&
    Number.isInteger(acid) &&
    acid >= minAcid * 100 &&
    acid <= maxAcid * 100 &&
    acid % 50 === 0
  );
}
export function titrateLink(s: Titrate) {
  const mask = titrateParts.map((p) => Number(s.parts.includes(p))).join('');
  return ['#diy/titrate', mask, s.target, s.acid].join('/');
}
function decode(route: string) {
  const [, , mask = '', a, b] = route.split('/');
  const s: Titrate = {
    parts: titrateParts.filter((_, i) => mask[i] === '1'),
    target: Number(a),
    acid: Number(b),
  };
  if (possible(s.target, s.acid) && titrateLink(s) === '#' + route) {
    return s;
  }
}
export function parseTitrate(route: string) {
  return decode(route) ?? titrateSetup();
}
export function validTitrateLink(url: string) {
  return (
    url.startsWith('#diy/titrate/') &&
    decode(url.slice(1))?.parts.length === titrateParts.length
  );
}
export function titrateFromLesson(scene: string, a: number, b: number) {
  const target = Math.round(a * 100);
  const acid = Math.round(b * 100);
  if (
    scene !== 'titration' ||
    !possible(target, acid) ||
    Math.abs(target - a * 100) > 1e-8 ||
    Math.abs(acid - b * 100) > 1e-8
  ) {
    return '';
  }
  return titrateLink({ ...titrateSetup(), target, acid });
}
export function titrateFromShelf(picked: string[]) {
  if (!['滴定管', '滴定管夹', '锥形瓶'].some((name) => picked.includes(name))) {
    return;
  }
  return titrateLink({
    ...titrateSetup(),
    parts: titrateParts.filter((p) => picked.includes(p)),
  });
}
export function titrateCondition(url: string) {
  const s = decode(url.slice(1));
  return s ? '酸液 ' + ml(s.acid) + ' · 碱液 ' + ml(s.target) : '';
}
export function titrateSample(url: string) {
  const { acid, target } = parseTitrate(url.slice(1));
  const x = target / 100;
  const y = acid / 100;
  return {
    fixed: '25 ℃ · 一元强酸和一元强碱均为 0.100 mol/L · 酚酞',
    inputs: [
      { name: '碱液体积', unit: 'mL', value: x },
      { name: '酸液体积', unit: 'mL', value: y },
    ],
    outputs: [{ name: 'pH', unit: '', value: solutionAt(x, y).ph, digits: 2 }],
  };
}
export function freshTitration(setup: Titrate) {
  return operate(
    { ...prepare(), auto: false },
    { kind: 'acid', ml: setup.acid / 100 },
  );
}
export function checkTitration(
  s: Burette,
  initial: string,
  end: string,
  volume: string,
) {
  const r = read(s);
  if (!initial.trim() || Number(initial) !== s.initial / 100) {
    return '先平视放大窗，读出凹液面的最低点。每小格 0.1 mL。';
  }
  if (r.pending) {
    return '局部粉红不能代表整瓶。点击锥形瓶摇匀，再观察颜色和 pH。';
  }
  if (!end.trim() || Number(end) !== r.end / 100) {
    return '刻度向下增大，终读估读到 0.01 mL。';
  }
  if (!volume.trim() || Number(volume) !== r.actual / 100) {
    return '用终读减去初读，得到实际滴入的碱液体积。';
  }
  return '';
}
export function titrateNote(s: Burette): LabNote | undefined {
  const r = read(s);
  const url = titrateFromLesson('titration', r.actual / 100, s.acid / 100);
  if (!url || r.ph === undefined || s.air) {
    return;
  }
  return {
    url,
    condition: titrateCondition(url),
    result: [
      '初读 ' + ml(s.initial),
      '终读 ' + ml(r.end),
      'pH ' + fixed(r.ph),
      r.status,
      '酚酞' + r.color,
      r.equal ? '恰好等量' : '未处于等量点',
    ].join(' · '),
  };
}
