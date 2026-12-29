import type { LabNote } from './notebook';

import { topics } from '../course/catalog';
import { shown } from '../course/topic';
import { kit } from './kits';

export const gaugeParts = kit('resistivity');
export const materials = [
  { name: '铜丝', rho: 0.0175 },
  { name: '铝丝', rho: 0.028 },
  { name: '镍铬丝', rho: 1.1 },
] as const;
export interface WireGauge {
  parts: string[];
  length: number;
  metal: number;
  byDiameter: boolean;
  size: number;
  offset: number;
}

// 线样编号按标称面积或直径系列排列，链接只包含试样与仪器设置。
export function gaugeSetup(): WireGauge {
  return {
    parts: [...gaugeParts],
    length: 8,
    metal: 0,
    byDiameter: false,
    size: 6,
    offset: 0,
  };
}
export function wireGaugeLink(s: WireGauge) {
  const mask = gaugeParts.map((p) => Number(s.parts.includes(p))).join('');
  return [
    '#diy/wire-gauge',
    mask,
    s.length,
    s.metal,
    Number(s.byDiameter),
    s.size,
    s.offset,
  ].join('/');
}
function decode(route: string): undefined | WireGauge {
  const [, , mask = '', length, metal, series, id, bias] = route.split('/');
  if (route.length > 100 || !/^[01]{6}$/.test(mask)) {
    return;
  }
  const s: WireGauge = {
    parts: gaugeParts.filter((_, i) => mask[i] === '1'),
    length: Number(length),
    metal: Number(metal),
    byDiameter: series === '1',
    size: Number(id),
    offset: Number(bias),
  };
  if (
    !Number.isInteger(s.length) ||
    s.length < 1 ||
    s.length > 20 ||
    !materials[s.metal] ||
    !Number.isInteger(s.size) ||
    s.size < 0 ||
    s.size > (s.byDiameter ? 100 : 18) ||
    ![0, 20].includes(s.offset) ||
    wireGaugeLink(s) !== '#' + route
  ) {
    return;
  }
  return s;
}
export function parseWireGauge(route: string) {
  return decode(route) ?? gaugeSetup();
}
export function validWireGaugeLink(url: string) {
  const s = decode(url.slice(1));
  return (
    url.startsWith('#diy/wire-gauge/') &&
    !!s &&
    s.parts.length === gaugeParts.length
  );
}
export function wireGaugeFromLesson(
  scene: string,
  a: number,
  b: number,
): string {
  if (
    scene !== 'resistivity' ||
    !Number.isInteger(a) ||
    a < 1 ||
    a > 20 ||
    !Number.isFinite(b) ||
    b < 0.1 ||
    b > 1 ||
    Math.abs(20 * b - Math.round(20 * b)) > 1e-8
  ) {
    return '';
  }
  return wireGaugeLink({
    ...gaugeSetup(),
    length: a,
    size: Math.round(20 * b) - 2,
  });
}
export function wireGaugeFromShelf(picked: string[]) {
  if (!['金属丝', '螺旋测微器', '电阻表'].some((p) => picked.includes(p))) {
    return;
  }
  return wireGaugeLink({
    ...gaugeSetup(),
    parts: gaugeParts.filter((p) => picked.includes(p)),
  });
}
export function gaugeScale(microns: number) {
  const base = Math.floor(microns / 500) * 0.5;
  const divisions = (microns % 500) / 10;
  return { base, divisions };
}
export function gaugeState(s: WireGauge) {
  const metal = materials[s.metal] ?? materials[0];
  const d = (30 + s.size) / 100;
  const area = s.byDiameter ? (Math.PI * d * d) / 4 : (2 + s.size) / 20;
  // 微分筒每圈 0.5 mm，50 格，模拟估读至 0.001 mm。课例按未舍入的截面积求电阻。
  const diameter = Math.round(2000 * Math.sqrt(area / Math.PI));
  const indicated = diameter + s.offset;
  const resistance = (metal.rho * s.length) / area;
  const lesson = topics.resistivity;
  const ohms =
    s.metal === 0 && lesson ? lesson.read(s.length, area) : resistance;
  const missing = gaugeParts.filter((p) => !s.parts.includes(p));
  const measuredArea = (Math.PI * (diameter / 1000) ** 2) / 4;
  const condition = [
    metal.name,
    s.length + ' m',
    s.byDiameter
      ? '直径系列 ' + (s.size + 1) + ' 号'
      : '标称截面积 ' + area.toFixed(2) + ' mm²',
    s.offset ? '偏零练习' : '标准零位',
  ].join(' · ');
  const result = [
    '直径 ' + (diameter / 1000).toFixed(3) + ' mm',
    '测得面积 ' + measuredArea.toFixed(4) + ' mm²',
    '电阻 ' + shown(ohms, 'Ω'),
  ].join(' · ');
  return {
    metal,
    area,
    diameter,
    indicated,
    ohms,
    missing,
    measuredArea,
    condition,
    result,
    ready: !missing.length,
  };
}
export function wireGaugeCondition(url: string) {
  return gaugeState(parseWireGauge(url.slice(1))).condition;
}
export function wireGaugeSample(url: string) {
  const s = parseWireGauge(url.slice(1));
  const r = gaugeState(s);
  const size = s.byDiameter
    ? { name: '直径', unit: 'mm', value: r.diameter / 1000 }
    : { name: '标称截面积', unit: 'mm²', value: r.area };
  return {
    fixed: r.metal.name + ' · ' + (s.offset ? '偏零练习' : '标准零位'),
    inputs: [{ name: '长度', unit: 'm', value: s.length }, size],
    outputs: [{ name: '电阻', unit: 'Ω', value: r.ohms }],
  };
}
export function gaugeNote(s: WireGauge): LabNote | undefined {
  const r = gaugeState(s);
  if (r.ready) {
    return { url: wireGaugeLink(s), condition: r.condition, result: r.result };
  }
}
export function gaugeFeedback(
  s: WireGauge,
  base: number | string,
  ticks: number | string,
  zero: number | string,
) {
  const r = gaugeState(s);
  const expected = gaugeScale(r.indicated);
  if (!String(base).trim() || !String(ticks).trim() || !String(zero).trim()) {
    return '请填写固定套筒的毫米数、微分筒格数和零误差。';
  }
  if (Number(base) !== expected.base) {
    return '检查微分筒左边缘露出的最后一条刻线，别漏掉下方的半毫米线。';
  }
  if (
    !Number.isFinite(Number(ticks)) ||
    Number(ticks) < 0 ||
    Number(ticks) >= 50 ||
    Math.abs(Number(ticks) - expected.divisions) > 0.100001
  ) {
    return '用基准横线读微分筒，估读到 0.1 格。每格为 0.01 mm。';
  }
  if (Number(zero) !== s.offset / 1000) {
    return '取出金属丝，合拢两测量面再检查零位。零误差用毫米表示。';
  }
  return '';
}
