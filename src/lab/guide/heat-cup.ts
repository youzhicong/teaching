import type { LabNote } from './notebook';

import {
  cups,
  end,
  finish,
  prepare,
  specific,
  supplied,
  trace,
} from '../calorimeter/model';
import { topics } from '../course/catalog';
import { shown } from '../course/topic';
import { fixed } from '../flask/model';
import { room } from '../thermometer/model';
import { kit } from './kits';

const topic = topics.enthalpy;
if (!topic) {
  throw new Error('缺少量热课例');
}
export const heatParts = kit('enthalpy');
export const releaseEnd = 2 * finish;
export const lastReading = 2 * end;
export const riseAxis = topic.x;
export const massAxis = topic.y;
const absorbed = topic.read;
export interface HeatCup {
  parts: string[];
  mass: number;
  rise: number;
  open: boolean;
  capacity: number;
  seconds: number;
}
export function heatSetup(): HeatCup {
  return {
    parts: [...heatParts],
    mass: massAxis[4],
    rise: riseAxis[4],
    open: false,
    capacity: 0,
    seconds: releaseEnd,
  };
}
export function heatCupLink(s: HeatCup) {
  const mask = heatParts.map((p) => Number(s.parts.includes(p))).join('');
  return [
    '#diy/heat-cup',
    mask,
    s.rise,
    s.mass,
    Number(s.open),
    s.capacity,
    s.seconds,
  ].join('/');
}
function inRange(rise: number, mass: number) {
  return (
    rise >= riseAxis[2] &&
    rise <= riseAxis[3] &&
    Number.isInteger(rise * 2) &&
    mass >= massAxis[2] &&
    mass <= massAxis[3] &&
    mass % 5 === 0
  );
}
export function heatCupFromLesson(scene: string, a: number, b: number) {
  if (scene !== 'enthalpy' || !inRange(a, b)) {
    return '';
  }
  return heatCupLink({ ...heatSetup(), rise: a, mass: b });
}
export function heatCupFromShelf(picked: string[]) {
  if (
    !['量热计', '隔热盖'].some((item) => picked.includes(item)) &&
    !(picked.includes('温度计') && picked.includes('搅拌棒'))
  ) {
    return;
  }
  return heatCupLink({
    ...heatSetup(),
    parts: heatParts.filter((p) => picked.includes(p)),
  });
}
function decode(route: string): HeatCup | undefined {
  const [, , mask = '', rise, mass, lid, cup, at] = route.split('/');
  const s = {
    parts: heatParts.filter((_, i) => mask[i] === '1'),
    rise: Number(rise),
    mass: Number(mass),
    open: lid === '1',
    capacity: Number(cup),
    seconds: Number(at),
  };
  if (
    inRange(s.rise, s.mass) &&
    cups.includes(s.capacity) &&
    s.seconds >= releaseEnd &&
    s.seconds <= lastReading &&
    s.seconds % 2 === 0 &&
    heatCupLink(s) === '#' + route
  ) {
    return s;
  }
}
export function parseHeatCup(route: string) {
  return decode(route) ?? heatSetup();
}
export function validHeatCupLink(url: string) {
  return (
    url.startsWith('#diy/heat-cup/') &&
    decode(url.slice(1))?.parts.length === heatParts.length
  );
}
export function heatCupCondition(url: string) {
  const s = decode(url.slice(1));
  if (!s) {
    return '';
  }
  return [
    '放热卡 ' + (2 * s.rise - 1) + ' 号',
    '溶液 ' + shown(s.mass, 'g'),
    s.open ? '敞口' : '加盖',
    '杯热容 ' + s.capacity + ' J/℃',
    s.seconds + ' s 读数',
  ].join(' · ');
}

// 沿用量热课例的线性热平衡方程。把固定供热解按放热量等比例缩放，
// 每 2 s 采样一次，保留开盖引起的散热和杯体吸热。温度只缩放相对室温的增量。
export function heatTrace(s: HeatCup) {
  const model = { ...prepare(1), mass: s.mass, capacity: s.capacity };
  if (s.open) {
    model.events.push({ kind: 'lid', tick: 0 });
  }
  const ratio = (absorbed(s.rise, s.mass) * 1000) / supplied(model);
  return trace(model, end).map((v, i) => ({
    time: 2 * i,
    temp: room + (v.sensor - room) * ratio,
    input: (v.input * ratio) / 1000,
    stored: (v.stored * ratio) / 1000,
    loss: (v.loss * ratio) / 1000,
    cup: (v.cup * ratio) / 1000,
  }));
}
export const waterHeat = specific(prepare(1));
export function heatReading(s: HeatCup) {
  const point = heatTrace(s)[s.seconds / 2];
  if (!point) {
    throw new RangeError('请在测量范围内选择读数时刻');
  }
  const final = Number(fixed(point.temp));
  const rise = Number(fixed(final - room));
  return { point, final, rise, estimate: absorbed(rise, s.mass) };
}
export function heatCupSample(url: string) {
  const s = parseHeatCup(url.slice(1));
  const r = heatReading(s);
  return {
    fixed:
      (s.open ? '敞口' : '加盖') +
      ' · 初温 ' +
      room +
      ' ℃ · 比热容 ' +
      waterHeat +
      ' J/(g·℃)',
    inputs: [
      { name: '溶液质量', unit: 'g', value: s.mass },
      { name: '理想温升', unit: '℃', value: s.rise },
      { name: '杯体热容', unit: 'J/℃', value: s.capacity },
      { name: '读数时刻', unit: 's', value: s.seconds },
    ],
    outputs: validHeatCupLink(url)
      ? [
          { name: '溶液吸热', unit: 'kJ', value: r.estimate },
          { name: '实测温升', unit: '℃', value: r.rise },
          { name: '杯体吸热', unit: 'kJ', value: r.point.cup },
          { name: '向外散热', unit: 'kJ', value: r.point.loss },
        ]
      : [],
  };
}
export function checkHeat(
  s: HeatCup,
  initial: string,
  final: string,
  heat: string,
): { hint: string; note?: LabNote } {
  const url = heatCupLink(s);
  if (!validHeatCupLink(url)) {
    return { hint: '请补齐装置后再测量。' };
  }
  if (Number(initial) !== room) {
    return { hint: '请记录混合前温度探头的示数。' };
  }
  const r = heatReading(s);
  if (Number(final) !== r.final) {
    return { hint: '读取指定时刻的温度，注意终温与温升的区别。' };
  }
  if (
    !heat.trim() ||
    !Number.isFinite(Number(heat)) ||
    Math.abs(Number(heat) - r.estimate) > 0.00500001
  ) {
    return { hint: '用终温减去初温，乘以溶液质量和比热容，再把 J 换成 kJ。' };
  }
  const result = [
    '初温 ' + fixed(room) + ' ℃',
    '终温 ' + fixed(r.final) + ' ℃',
    '温升 ' + fixed(r.rise) + ' ℃',
    '溶液吸热 ' + shown(r.estimate, 'kJ'),
    '杯体吸热 ' + shown(r.point.cup, 'kJ'),
    '向外散热 ' + shown(r.point.loss, 'kJ'),
    '反应放热 ' + shown(r.point.input, 'kJ'),
  ].join(' · ');
  return {
    hint:
      s.open || s.capacity
        ? '估算正确。比一比溶液吸热与反应放热，热量还去了哪里？'
        : '估算正确。理想绝热且杯体热容为零时，溶液吸收了全部放热。',
    note: { url, condition: heatCupCondition(url), result },
  };
}
