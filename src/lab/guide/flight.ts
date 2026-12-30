import type { LabNote } from './notebook';

import { topics } from '../course/catalog';
import { shown } from '../course/topic';
import { gateDistance, seconds } from '../drop/model';
import { kit } from './kits';

const projectile = topics.projectile;
if (!projectile) {
  throw new Error('缺少平抛课例');
}
export const timeAxis = projectile.x;
export const speedAxis = projectile.y;
const horizontal = projectile.read;
export const flightParts = kit('projectile');
const fixed = '同高同步释放 · g = 9.8 m/s² · 忽略空气阻力';

export interface FlightSetup {
  parts: string[];
  seconds: number;
  speed: number;
}

export function flightSetup(): FlightSetup {
  return { parts: [...flightParts], seconds: timeAxis[4], speed: speedAxis[4] };
}
export function flightLink(s: FlightSetup) {
  const mask = flightParts.map((p) => Number(s.parts.includes(p))).join('');
  return ['#diy/flight', mask, s.seconds, s.speed].join('/');
}

function validSettings(time: number, speed: number) {
  return (
    Number.isInteger(time * 20) &&
    time >= timeAxis[2] &&
    time <= timeAxis[3] &&
    Number.isInteger(speed) &&
    speed >= speedAxis[2] &&
    speed <= speedAxis[3]
  );
}
function decode(route: string) {
  const [, , mask = '', t, v] = route.split('/');
  const s = {
    parts: flightParts.filter((_, i) => mask[i] === '1'),
    seconds: Number(t),
    speed: Number(v),
  };
  if (validSettings(s.seconds, s.speed) && flightLink(s) === '#' + route) {
    return s;
  }
}
export function parseFlight(route: string) {
  return decode(route) ?? flightSetup();
}
export function validFlightLink(url: string) {
  return (
    url.startsWith('#diy/flight/') &&
    decode(url.slice(1))?.parts.length === flightParts.length
  );
}
export function flightFromLesson(scene: string, a: number, b: number) {
  if (scene !== 'projectile' || !validSettings(a, b)) {
    return '';
  }
  return flightLink({ ...flightSetup(), seconds: a, speed: b });
}
export function flightFromShelf(picked: string[]) {
  if (
    !picked.includes('水平槽') &&
    !(picked.includes('落球') && picked.includes('铅垂线'))
  ) {
    return;
  }
  return flightLink({
    ...flightSetup(),
    parts: flightParts.filter((p) => picked.includes(p)),
  });
}

// 沿用落体台每秒 20 帧的时间标尺。飞行时间由课例指定，不截断到落体台的台高。
export function flightPoint(s: FlightSetup, frame = s.seconds * 20) {
  const tick = Math.min(s.seconds * 20, Math.max(0, frame));
  const t = seconds(tick);
  return { t, x: horizontal(t, s.speed), y: gateDistance(tick) };
}
export function flightCondition(url: string) {
  const s = decode(url.slice(1));
  if (!s || !url.startsWith('#diy/flight/')) {
    return '';
  }
  return (
    '飞行时间 ' +
    shown(s.seconds, 's') +
    ' · 初速度 ' +
    shown(s.speed, 'm/s') +
    ' · ' +
    fixed
  );
}
export function flightSample(url: string) {
  const s = parseFlight(url.slice(1));
  const r = flightPoint(s);
  return {
    fixed,
    inputs: [
      { name: timeAxis[0], unit: timeAxis[1], value: s.seconds },
      { name: speedAxis[0], unit: speedAxis[1], value: s.speed },
    ],
    outputs: validFlightLink(url)
      ? [
          { name: '水平位移', unit: 'm', value: r.x, digits: 3 },
          { name: '竖直位移', unit: 'm', value: r.y, digits: 3 },
        ]
      : [],
  };
}

function matches(text: string, value: number) {
  return (
    /^(?:\d+\.?\d*|\.\d+)$/.test(text.trim()) &&
    Math.abs(Number(text) - value) <= 0.000500001
  );
}
export function checkFlight(
  s: FlightSetup,
  x: string,
  y: string,
): { hint: string; note?: LabNote } {
  const url = flightLink(s);
  if (!validFlightLink(url)) {
    return { hint: '请补齐器材并检查飞行时间、初速度。' };
  }
  if (!x.trim() || !y.trim()) {
    return {
      hint: '读取平抛球相对抛出点的两段位移，向右、向下为正。按数字尺读到 0.001 m。',
    };
  }
  const r = flightPoint(s);
  if (!matches(x, r.x)) {
    return {
      hint: '水平位移有误。沿上方横轴从抛出点向右读数，检查初速度与时间的乘积。',
    };
  }
  if (!matches(y, r.y)) {
    return {
      hint: '竖直位移有误。从释放高度向下量，比较同一时刻参照球下落的距离。',
    };
  }
  const result =
    '水平位移 ' + shown(r.x, 'm') + ' · 竖直位移 ' + shown(r.y, 'm');
  return {
    hint: '两段位移正确，可以记录。',
    note: { url, condition: flightCondition(url), result },
  };
}
