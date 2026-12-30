import type { LabNote } from './notebook';

import { topics } from '../course/catalog';
import { seconds } from '../drop/model';
import { fixed } from '../flask/model';
import { snap } from './experiment';
import { kit } from './kits';

const lesson = topics.fall;
if (!lesson) {
  throw new Error('缺少自由落体课例');
}
export const timeAxis = lesson.x;
export const gravityAxis = lesson.y;
export const dropParts = kit('fall');
const distance = lesson.read;

export interface FreeDropSetup {
  parts: string[];
  seconds: number;
  gravity: number;
}

export function freeDropSetup(): FreeDropSetup {
  return {
    parts: [...dropParts],
    seconds: timeAxis[4],
    gravity: gravityAxis[4],
  };
}

export function freeDropLink(s: FreeDropSetup) {
  const mask = dropParts.map((part) => Number(s.parts.includes(part))).join('');
  return ['#diy/free-drop', mask, s.seconds, s.gravity].join('/');
}

function onScale(t: number, g: number) {
  return snap(timeAxis, t) === t && snap(gravityAxis, g) === g;
}

function decode(url: string) {
  const [, , mask = '', time, g] = url.split('/');
  const setup = {
    parts: dropParts.filter((_, index) => mask[index] === '1'),
    seconds: Number(time),
    gravity: Number(g),
  };
  if (onScale(setup.seconds, setup.gravity) && freeDropLink(setup) === url) {
    return setup;
  }
}

export function parseFreeDrop(route: string) {
  return decode('#' + route) ?? freeDropSetup();
}

export function validFreeDropLink(url: string): boolean {
  return decode(url)?.parts.length === dropParts.length;
}

export function freeDropFromLesson(
  scene: string,
  a: number,
  b: number,
): string {
  if (scene !== 'fall' || !onScale(a, b)) {
    return '';
  }
  return freeDropLink({ parts: dropParts, seconds: a, gravity: b });
}

export function freeDropFromShelf(picked: string[]): string | undefined {
  if (!picked.some((part) => ['接球垫', '落球', '释放器'].includes(part))) {
    return;
  }
  return freeDropLink({
    ...freeDropSetup(),
    parts: dropParts.filter((part) => picked.includes(part)),
  });
}

export function freeDropReading(time: number, gravity: number) {
  return { distance: distance(time, gravity), speed: time * gravity };
}

// 按同一时刻在最大重力下的位移选量程，切换星球时保持尺子不变。
export function freeDropRange(time: number) {
  const longest = distance(time, gravityAxis[3]);
  return (
    [0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].find(
      (range) => range >= longest,
    ) ?? 50
  );
}

// 落球实验的每帧为 0.05 s。只比较已经拍完的整段，末尾的零头不参与。
export function freeDropFrames(s: FreeDropSetup, time: number) {
  const step = [1, 2, 5, 10].find((n) => s.seconds < seconds(10 * n)) ?? 10;
  const interval = seconds(step);
  const count = Math.floor((Math.min(time, s.seconds) + 1e-9) / interval);
  const frames = Array.from({ length: count }, (_, i) => {
    const start = seconds(step * i);
    const end = seconds(step * (i + 1));
    const position = distance(end, s.gravity);
    return {
      start,
      end,
      position,
      change: position - distance(start, s.gravity),
    };
  });
  return { interval, frames };
}

export function freeDropCondition(url: string): string {
  const s = decode(url);
  if (!s) {
    return '';
  }
  return (
    '下落时间 ' +
    fixed(s.seconds) +
    ' s · 重力加速度 ' +
    fixed(s.gravity, 1) +
    ' m/s²'
  );
}

export function freeDropSample(url: string) {
  const s = decode(url) ?? freeDropSetup();
  const r = freeDropReading(s.seconds, s.gravity);
  return {
    fixed: '由静止释放 · 忽略空气阻力',
    inputs: [
      { name: timeAxis[0], unit: timeAxis[1], value: s.seconds },
      { name: gravityAxis[0], unit: gravityAxis[1], value: s.gravity },
    ],
    outputs: validFreeDropLink(url)
      ? [
          { name: '下落距离', unit: 'm', value: r.distance, digits: 3 },
          { name: '下落速度', unit: 'm/s', value: r.speed, digits: 3 },
        ]
      : [],
  };
}

export function checkFreeDrop(
  s: FreeDropSetup,
  answer: string,
): { hint: string; note?: LabNote } {
  const url = freeDropLink(s);
  if (!validFreeDropLink(url)) {
    return { hint: '请先补齐落球器材。' };
  }
  const raw = answer.trim();
  if (!raw) {
    return { hint: '读取目标时刻的下落距离，填入以米为单位的数值。' };
  }
  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(raw)) {
    return { hint: '下落距离为非负数，只填写数字和小数点。' };
  }
  const reading = freeDropReading(s.seconds, s.gravity);
  if (Math.abs(Number(raw) - reading.distance) > 0.000500001) {
    return {
      hint: '再看一次距离示数，读到 0.001 m。注意区分累计距离和最后一段的位移。',
    };
  }
  const result =
    '下落距离 ' +
    fixed(reading.distance, 3) +
    ' m · 下落速度 ' +
    fixed(reading.speed, 3) +
    ' m/s';
  return {
    hint: '读数正确。保持重力加速度不变，试试把下落时间加倍。',
    note: { url, condition: freeDropCondition(url), result },
  };
}
