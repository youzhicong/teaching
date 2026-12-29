import type { LabNote } from './notebook';

import { topics } from '../course/catalog';
import { airVolume, lifted, ml, topMark, unitDensity } from '../cylinder/model';
import { weights } from '../weigh/model';
import { kit } from './kits';

export const displacementParts = kit('density');
// 原称量套件再加一枚 100 g 砝码，覆盖课例的整个量程。游码一小格 0.2 g。
export const masses = [100, ...weights];
export interface Displacement {
  parts: string[];
  specimen: number;
  water: number;
}

export interface Scale {
  loaded: boolean;
  placed: number[];
  rider: number;
  trim: number;
}
export function emptyScale(): Scale {
  return { loaded: false, placed: [], rider: 0, trim: -3 };
}
const topic = topics.density;
if (!topic) {
  throw new Error('缺少排水测密度课例');
}
const [, , minMass, maxMass] = topic.x;
const [, , minVolume, maxVolume] = topic.y;
const densityOf = topic.read;
const span = maxVolume - minVolume + 1;
export const specimenCount = (maxMass - minMass + 1) * span;

export function displacementSetup(): Displacement {
  return {
    parts: [...displacementParts],
    specimen: 1 + (78 - minMass) * span + 10 - minVolume,
    water: 25,
  };
}

export function displacementLink(s: Displacement) {
  const mask = displacementParts
    .map((p) => Number(s.parts.includes(p)))
    .join('');
  return ['#diy/displacement', mask, s.specimen, s.water].join('/');
}
export function displacementFromLesson(scene: string, a: number, b: number) {
  if (
    scene !== 'density' ||
    !Number.isInteger(a) ||
    !Number.isInteger(b) ||
    a < minMass ||
    a > maxMass ||
    b < minVolume ||
    b > maxVolume
  ) {
    return '';
  }
  return displacementLink({
    ...displacementSetup(),
    specimen: 1 + (a - minMass) * span + b - minVolume,
  });
}
export function displacementFromShelf(picked: string[]) {
  if (
    !picked.includes('托盘天平') &&
    !(picked.includes('量筒') && picked.includes('被测物'))
  ) {
    return;
  }
  const items = new Set(picked);
  if (items.has('蒸馏水')) {
    items.add('水');
  }
  return displacementLink({
    ...displacementSetup(),
    parts: displacementParts.filter((p) => items.has(p)),
  });
}
function decode(route: string): Displacement | undefined {
  const [, , mask = '', code, amount] = route.split('/');
  const specimen = Number(code);
  const water = Number(amount);
  if (
    !Number.isInteger(specimen) ||
    specimen < 1 ||
    specimen > specimenCount ||
    !Number.isInteger(water) ||
    water < 15 ||
    water > 30
  ) {
    return;
  }
  const s = {
    parts: displacementParts.filter((_, i) => mask[i] === '1'),
    specimen,
    water,
  };
  if (displacementLink(s) === '#' + route) {
    return s;
  }
}
export function parseDisplacement(route: string) {
  return decode(route) ?? displacementSetup();
}
export function validDisplacementLink(url: string) {
  const s = decode(url.slice(1));
  return (
    url.startsWith('#diy/displacement/') &&
    s?.parts.length === displacementParts.length
  );
}
export function displacementCondition(url: string) {
  const s = decode(url.slice(1));
  return s ? '样品 ' + s.specimen + ' · 初始水量 ' + ml(s.water) : '';
}
export function specimenOf(s: Displacement) {
  const mass = minMass + Math.floor((s.specimen - 1) / span);
  const volume = minVolume + ((s.specimen - 1) % span);
  return { mass, volume, density: densityOf(mass, volume) };
}
export function readScale(s: Displacement, scale: Scale) {
  const load = scale.loaded ? specimenOf(s).mass : 0;
  const total = scale.placed.reduce((sum, i) => sum + (masses[i] ?? 0), 0);
  const difference = (total - load) * 5 + scale.rider + scale.trim;
  return {
    total,
    difference,
    balanced: difference === 0 && scale.loaded && !scale.trim,
    angle: Math.tanh(difference / 6) * 6,
  };
}

// 量筒内壁等截面，样品横截面积为筒内的 2/3。浸入时，水位上涨会继续增大浸没部分。
// 气泡等效分布在样品侧面。筒口高于最高刻度，超量程时停止读数。
export function cylinderReading(
  s: Displacement,
  bottom: number,
  bubbles: boolean,
) {
  const { volume } = specimenOf(s);
  const height = volume * 1.5;
  const max = volume + (bubbles ? airVolume : 0);
  const fraction = Math.min(
    1,
    Math.max(0, (s.water - bottom) / (height - max)),
  );
  const level = s.water + max * fraction;
  return {
    height,
    level,
    fraction,
    within: level <= topMark,
    immersed: fraction === 1,
  };
}

export interface Attempt {
  mass: number | string;
  first: number | string;
  final: number | string;
  volume: number | string;
  density: number | string;
  bottom: number;
  bubbles: boolean;
}
export function initialAttempt(): Attempt {
  return {
    mass: '',
    first: '',
    final: '',
    volume: '',
    density: '',
    bottom: lifted,
    bubbles: false,
  };
}

export function checkDisplacement(s: Displacement, scale: Scale, a: Attempt) {
  const { density, mass, volume } = specimenOf(s);
  const c = cylinderReading(s, a.bottom, a.bubbles);
  let hint = '';
  if (s.parts.length !== displacementParts.length) {
    hint = '请先补齐器材。';
  } else if (!readScale(s, scale).balanced || Number(a.mass) !== mass) {
    hint = '检查空盘零点，平衡后把右盘砝码与游码示值相加。';
  } else if (Number(a.first) !== s.water) {
    hint = '先读样品未入水时的凹液面最低点。';
  } else if (!c.within) {
    hint = '水位超出 50 mL 量程，先排除气泡。';
  } else if (c.fraction && !c.immersed && a.bubbles) {
    hint = '浸没不全和附着气泡会同时改变排水量。先排除气泡，再完全浸没。';
  } else if (!c.immersed) {
    hint = c.fraction
      ? '只浸入一部分，测得的体积偏小，算出的密度偏大。'
      : '向下拖动样品，直到完全浸没。';
  } else if (a.bubbles) {
    hint = '气泡也排开水，使测得的体积偏大、密度偏小。排除气泡后再读。';
  } else if (Number(a.final) !== c.level) {
    hint = '终读有误。平视凹液面最低点，量筒每小格 1 mL。';
  } else if (Number(a.volume) !== volume) {
    hint = '物体体积等于终读减初读，1 mL 等于 1 cm³。';
  } else if (
    !String(a.density).trim() ||
    !Number.isFinite(Number(a.density)) ||
    Math.abs(Number(a.density) - density) > 0.00500001
  ) {
    hint = '用质量除以排水体积计算密度，保留两位小数。';
  }
  if (hint) {
    return { hint };
  }
  const url = displacementLink(s);
  const note: LabNote = {
    url,
    condition: displacementCondition(url),
    result:
      '质量 ' +
      mass +
      ' g · 排水 ' +
      c.level +
      ' − ' +
      s.water +
      ' = ' +
      ml(volume) +
      ' · 密度 ' +
      unitDensity(density),
  };
  return { hint: '读数与计算正确。换一份水量再试，比较终读和排水体积。', note };
}
export function displacementSample(url: string) {
  const s = parseDisplacement(url.slice(1));
  const r = specimenOf(s);
  return {
    fixed: '完全浸没 · 排除气泡',
    inputs: [
      { name: '初始水量', unit: 'mL', value: s.water },
      { name: '物体质量', unit: 'g', value: r.mass },
      { name: '排水体积', unit: 'mL', value: r.volume },
    ],
    outputs: [
      { name: '密度', unit: 'g/cm³', value: Number(r.density.toFixed(2)) },
      { name: '量筒终读', unit: 'mL', value: s.water + r.volume },
    ],
  };
}
