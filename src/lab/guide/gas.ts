import type { Scene, Setup } from '../gas/model';
import type { LabNote } from './notebook';

import { shown } from '../course/topic';
import { compare, fresh, isSetup, sample } from '../gas/model';
import { evidence, instant, settings } from '../gas/record';
import { kit } from './kits';

export interface Gas extends Setup {
  parts: string[];
  time: null | number;
}

export const gasModes = {
  boyle: '变体积',
  charles: '变温度',
  idealvolume: '摩尔体积',
};

export function gasSetup(scene: Scene = 'boyle'): Gas {
  const s = fresh(scene);
  return { ...s, fast: false, parts: kit(scene), time: null };
}

export function gasLink(s: Gas) {
  const mask = kit(s.scene)
    .map((item) => Number(s.parts.includes(item)))
    .join('');
  const axis = s.scene === 'boyle' ? s.volume : s.target;
  return [
    '#diy/gas-law',
    s.scene,
    mask,
    axis,
    s.pressure,
    s.amount,
    Number(s.fast),
    Number(s.locked),
    s.time === null ? 'end' : s.time,
  ].join('/');
}

function sceneFor(name: string): name is Scene {
  return Object.hasOwn(gasModes, name);
}

export function gasFromLesson(scene: string, a: number, b: number) {
  if (!sceneFor(scene)) {
    return '';
  }
  const s = gasSetup(scene);
  if (scene === 'boyle') {
    s.volume = a;
  } else {
    s.target = a;
  }
  s.pressure = b;
  return isSetup(s) ? gasLink(s) : '';
}

export function gasFromShelf(picked: string[]) {
  let scene: Scene;
  if (picked.includes('定容气室')) {
    scene = 'charles';
  } else if (picked.includes('密闭气筒')) {
    scene = picked.includes('水浴槽') ? 'idealvolume' : 'boyle';
  } else {
    return;
  }
  const s = gasSetup(scene);
  return gasLink({ ...s, parts: s.parts.filter((p) => picked.includes(p)) });
}

// 链接只保留装配、初始条件与取样时刻。稳定态是换热的极限，区别于计时结束时的采样。
function decode(route: string): Gas | undefined {
  const [, , scene = '', mask = '', axis, p, n, fast, lock, at] =
    route.split('/');
  if (!sceneFor(scene) || route.length > 140) {
    return;
  }
  const s = gasSetup(scene);
  s.parts = s.parts.filter((_, i) => mask[i] === '1');
  if (scene === 'boyle') {
    s.volume = Number(axis);
  } else {
    s.target = Number(axis);
  }
  s.pressure = Number(p);
  s.amount = Number(n);
  s.fast = fast === '1';
  s.locked = lock === '1';
  s.time = at === 'end' ? null : Number(at);
  if (
    s.time !== null &&
    (!Number.isInteger(s.time * 10) || s.time < 0 || s.time > 10)
  ) {
    return;
  }
  if (isSetup(s) && gasLink(s) === '#' + route) {
    return s;
  }
}

export function parseGas(route: string): Gas {
  return decode(route) ?? gasSetup();
}

export function validGasLink(url: string) {
  if (!url.startsWith('#diy/gas-law/')) {
    return false;
  }
  const s = decode(url.slice(1));
  return !!s && s.parts.length === kit(s.scene).length;
}

function describe(s: Gas) {
  return [gasModes[s.scene], settings(s), instant(s.time)].join(' · ');
}
export function gasCondition(url: string) {
  const s = decode(url.slice(1));
  return s ? describe(s) : '';
}

export function readGas(s: Gas) {
  const missing = kit(s.scene).filter((p) => !s.parts.includes(p));
  const r = sample(s, s.time);
  const ready = !missing.length;
  let check = '摩尔体积由实际气温和外压决定';
  if (s.scene === 'boyle') {
    check = 'pV = ' + shown(r.p * r.v, 'kPa·mL');
  } else if (s.scene === 'charles') {
    check = s.locked
      ? 'p/T = ' + (r.p / r.temp).toFixed(4) + ' kPa/K'
      : 'V/T = ' + (r.v / r.temp).toFixed(4) + ' mL/K';
  }
  const result =
    s.scene === 'idealvolume'
      ? shown(r.temp, 'K') + ' · ' + evidence(s, s.time)
      : evidence(s, s.time) + ' · ' + check;
  return { ...r, missing, ready, check, result: ready ? result : '' };
}

export function gasNote(s: Gas): LabNote | undefined {
  const r = readGas(s);
  if (r.ready) {
    return { url: gasLink(s), condition: describe(s), result: r.result };
  }
}

export function compareGas(a: Gas, b: Gas) {
  // 共用课例的控制变量判断，不保存作答信息。
  const blank = {
    answer: 0,
    group: '',
    prediction: 'same' as const,
    reason: '',
  };
  return compare({ ...a, ...blank }, { ...b, ...blank });
}
