import type { LabNote } from './notebook';

import { topics } from '../course/catalog';
import { shown } from '../course/topic';
import { displacement, natural, prepare, travel } from '../spring/model';
import { kit } from './kits';

export const extensionParts = kit('hooke');
export const extensionLimit = 12;
export const extensionStep = 2.5;
export const maxMass = 1200;
export interface Extension {
  parts: string[];
  k: number;
  grams: number;
}
export function extensionSetup(): Extension {
  return { parts: [...extensionParts], k: 50, grams: 200 };
}
export function extensionLink(s: Extension) {
  const mask = extensionParts.map((p) => Number(s.parts.includes(p))).join('');
  return ['#diy/extension', mask, s.k, s.grams].join('/');
}
function inRange(s: Extension) {
  return (
    Number.isInteger(s.k) &&
    s.k >= 10 &&
    s.k <= 100 &&
    s.k % 5 === 0 &&
    s.grams >= 0 &&
    s.grams <= maxMass &&
    s.grams % extensionStep === 0
  );
}
function decode(route: string) {
  const [, , mask = '', k, grams] = route.split('/');
  if (mask.length !== extensionParts.length || !/^[01]+$/.test(mask)) {
    return;
  }
  const s = {
    parts: extensionParts.filter((_, i) => mask[i] === '1'),
    k: Number(k),
    grams: Number(grams),
  };
  if (inRange(s) && extensionLink(s) === '#' + route) {
    return s;
  }
}
export function parseExtension(route: string) {
  return decode(route) ?? extensionSetup();
}
export function extensionFromLesson(scene: string, a: number, b: number) {
  if (!['elastic', 'hooke'].includes(scene)) {
    return '';
  }
  const topic = topics[scene];
  if (
    !topic ||
    a < topic.x[2] ||
    a > topic.x[3] ||
    b < topic.y[2] ||
    b > topic.y[3] ||
    !Number.isInteger(2 * a)
  ) {
    return '';
  }
  // 按课例原公式换算等效挂重；初中每厘米拉力换算为 N/m。
  const k = scene === 'hooke' ? b : Math.round(100 * b);
  if (scene === 'elastic' && Math.abs(k / 100 - b) > 1e-8) {
    return '';
  }
  const grams = Number((topic.read(a, b) * 100).toFixed(6));
  const s = { ...extensionSetup(), k, grams };
  return inRange(s) ? extensionLink(s) : '';
}
export function extensionFromShelf(picked: string[]) {
  if (!picked.includes('弹簧')) {
    return;
  }
  const parts = extensionParts.filter((p) => picked.includes(p));
  return extensionLink({ ...extensionSetup(), parts, grams: 0 });
}
export function readExtension(s: Extension) {
  const missing = extensionParts.filter((p) => !s.parts.includes(p));
  const limit = s.k * extensionLimit;
  const overloaded = s.grams > limit;
  const ready = !missing.length && !overloaded;
  const position = Math.min(s.grams / s.k, extensionLimit);
  const condition =
    '劲度系数 ' + shown(s.k, 'N/m') + ' · 挂重 ' + shown(s.grams, 'g');
  const length = natural + position;
  const result = ready
    ? [
        '原长 ' + shown(natural, 'cm'),
        '总长 ' + length.toFixed(2) + ' cm',
        '伸长量 ' + position.toFixed(2) + ' cm',
        '弹力 ' + shown(s.grams / 100, 'N'),
      ].join(' · ')
    : '';
  return {
    ready,
    missing,
    limit,
    overloaded,
    position,
    condition,
    result,
    length: ready ? length : undefined,
    stretch: ready ? position : undefined,
  };
}
export function validExtensionLink(url: string) {
  if (!url.startsWith('#diy/extension/')) {
    return false;
  }
  const s = decode(url.slice(1));
  return !!s && readExtension(s).ready;
}
export function extensionCondition(url: string) {
  const s = decode(url.slice(1));
  return s ? readExtension(s).condition : '';
}
export function extensionSample(url: string) {
  const s = parseExtension(url.slice(1));
  const r = readExtension(s);
  const outputs = [];
  if (
    validExtensionLink(url) &&
    r.length !== undefined &&
    r.stretch !== undefined
  ) {
    outputs.push(
      { name: '伸长量', unit: 'cm', value: Number(r.stretch.toFixed(2)) },
      { name: '总长', unit: 'cm', value: Number(r.length.toFixed(2)) },
      { name: '弹力', unit: 'N', value: s.grams / 100 },
    );
  }
  return {
    fixed: '原长 ' + natural + ' cm · g = 10 N/kg',
    inputs: [
      { name: '挂重', unit: 'g', value: s.grams },
      { name: '劲度系数', unit: 'N/m', value: s.k },
    ],
    outputs,
  };
}
export function extensionNote(s: Extension): LabNote | undefined {
  const { ready, condition, result } = readExtension(s);
  if (ready) {
    return { url: extensionLink(s), condition, result };
  }
}

// 沿用实操台的阻尼模型。伸长行程从 10 cm 改为 12 cm，按比例还原位移，时间尺度保持不变。
export function springMotion(s: Extension, from: number) {
  const scale = extensionLimit / travel;
  const spring = { ...prepare(2), weights: [s.grams], k: s.k * scale };
  return (seconds: number) =>
    scale * displacement(spring, from / scale, seconds / Math.sqrt(scale));
}
export function checkExtension(
  s: Extension,
  offset: number,
  answers: string[],
) {
  const r = readExtension(s);
  if (!r.ready || r.stretch === undefined || r.length === undefined) {
    return '请先完成装配并确认弹簧在量程内。';
  }
  const [empty, loaded, x] = answers.map((a) => (a.trim() ? Number(a) : NaN));
  if (
    empty === undefined ||
    loaded === undefined ||
    x === undefined ||
    ![empty, loaded, x].every((v) => Number.isFinite(v) && v >= 0)
  ) {
    return '请填完三个非负数，单位都是厘米。';
  }
  const close = (v: number, target: number) =>
    Math.abs(v - target) <= 0.05000001;
  if (!close(empty, natural + offset / 10)) {
    return '再看蓝色空载线，尺零点未对齐时要读它对应的刻度。';
  }
  if (!close(loaded, r.length + offset / 10)) {
    return '沿红色指针水平读数，每小格是 0.1 cm。';
  }
  if (!close(x, r.stretch) || !close(x, loaded - empty)) {
    return '伸长量等于挂码后的示数减去空载示数，注意两次要用同一个尺位。';
  }
  return '估读正确。两次示数相减，固定的零点偏移被抵消了。';
}
