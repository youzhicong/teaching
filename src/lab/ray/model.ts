import { MathUtils } from 'three';

import { topics } from '../course/catalog';
import { fixed } from '../flask/model';

export const tasks = [
  ['反射定律', '固定光源，镜面向光源转 10°，反射光会转多少度？'],
  ['折射与方向', '让光从空气射入水，再交换介质。折射光怎样偏转？'],
  ['寻找临界角', '光从玻璃射向空气，哪一刻折射光刚好沿界面？再增大入射角呢？'],
  [
    '测玻璃折射率',
    '沿法线量角，用不同入射角测同一块玻璃。测得的折射率相近吗？',
  ],
] as const;
const scenes = ['reflection', 'refraction', 'totalreflection', 'glass'];
export function firstTask(scene: string) {
  const i = scenes.indexOf(scene);
  return i < 0 ? undefined : i;
}

export const media = [
  ['空气', '水', 1, 1.33],
  ['水', '空气', 1.33, 1],
  ['空气', '玻璃', 1, 1.5],
  ['玻璃', '空气', 1.5, 1],
  ['玻璃', '水', 1.5, 1.33],
  ['水', '玻璃', 1.33, 1.5],
  ['空气', '空气', 1, 1],
  ['空气', '样品 A', 1, 1.5],
  ['空气', '样品 B', 1, 1.6],
] as const;
export const outcomes = {
  mirror: '镜面反射',
  pass: '进入下方',
  edge: '沿界面',
  total: '全反射',
};
export type Kind = keyof typeof outcomes;
export interface Setup {
  task: number;
  pair: number;
  source: number;
  turn: number;
  surface: boolean;
}
export interface Answer {
  incident: number;
  kind: Kind;
  output?: number;
  index?: number;
  rotation?: number;
}
export interface Point extends Setup {
  answer: Answer;
}
export interface Ray extends Setup {
  covered: boolean;
  cursor: number;
  points: Point[];
}
export type Action =
  | { kind: 'base' | 'cover' }
  | { kind: 'cursor' | 'pair' | 'source' | 'turn'; value: number }
  | { kind: 'review'; value: number }
  | { kind: 'stop'; value: -1 | 0 | 1 };
export function prepare(task: number): Ray {
  return {
    task,
    pair: [6, 0, 3, 7][task] ?? 0,
    source: [35, 45, 45, 49][task] ?? 45,
    turn: 0,
    surface: false,
    covered: false,
    cursor: 20,
    points: [],
  };
}
export function allowedPair(task: number, i: number) {
  if (!Number.isInteger(i) || !media[i]) {
    return false;
  }
  if (task === 0) {
    return i === 6;
  }
  return task === 3 ? i >= 7 : i < 7;
}
export function pairOf(s: Setup) {
  return media[s.pair] ?? media[0];
}
export function medium(s: Setup) {
  if (s.task === 0) {
    return '平面镜转 ' + s.turn + '°';
  }
  const [from, to] = pairOf(s);
  return from + ' → ' + to;
}
export const { degToRad, radToDeg } = MathUtils;
export function degree(n: number) {
  return Number(fixed(n, 2)) + '°';
}
export function indicated(s: Setup, value: number) {
  return s.surface ? 90 - value : value;
}
// 保持入射方向固定，以镜面转角为零时的反射方向为起点。
export function rotation(s: Setup) {
  return 2 * s.turn;
}
export function critical(s: Setup) {
  const [, , n1, n2] = pairOf(s);
  return n1 > n2 ? radToDeg(Math.asin(n2 / n1)) : undefined;
}
interface Path {
  incident: number;
  kind: Kind;
  output?: number;
  reflected: number;
}
export function trace(s: Setup): Path {
  const i = Math.abs(s.source - s.turn);
  if (s.task === 0) {
    return { incident: i, kind: 'mirror', output: i, reflected: 1 };
  }
  const [, , n1, n2] = pairOf(s);
  if (n1 === n2) {
    return { incident: i, kind: 'pass', output: i, reflected: 0 };
  }
  const sine = (n1 * Math.sin(degToRad(i))) / n2;
  if (sine > 1 + 1e-12) {
    return { incident: i, kind: 'total', reflected: 1 };
  }
  // 临界角以界面切线标出极限方向，穿过界面的功率为零。
  if (sine >= 1 - 1e-12) {
    return { incident: i, kind: 'edge', output: 90, reflected: 1 };
  }
  const angle = Math.asin(sine);
  const a = Math.cos(degToRad(i));
  const b = Math.cos(angle);
  // 透明、无吸收的单界面。非偏振入射光取两种偏振的功率反射率均值。
  const rs = (n1 * a - n2 * b) / (n1 * a + n2 * b);
  const rp = (n2 * a - n1 * b) / (n2 * a + n1 * b);
  return {
    incident: i,
    kind: 'pass',
    output: radToDeg(angle),
    reflected: (rs * rs + rp * rp) / 2,
  };
}
export function operate(s: Ray, a: Action): Ray {
  switch (a.kind) {
    case 'base':
      return { ...s, surface: !s.surface };
    case 'cover':
      return { ...s, covered: !s.covered };
    case 'cursor':
    case 'source':
    case 'turn': {
      if (!Number.isFinite(a.value) || (a.kind === 'turn' && s.task !== 0)) {
        return s;
      }
      const max = { turn: 15, source: 85, cursor: 90 };
      const value = MathUtils.clamp(Math.round(a.value), 0, max[a.kind]);
      return s[a.kind] === value ? s : { ...s, [a.kind]: value };
    }
    case 'pair':
      return allowedPair(s.task, a.value) ? { ...s, pair: a.value } : s;
    case 'review': {
      const p = s.points[a.value];
      if (!p) {
        return s;
      }
      const { answer, ...setup } = p;
      let cursor = s.cursor;
      if (answer.output !== undefined) {
        cursor = indicated(p, answer.output);
      } else if (answer.kind === 'edge') {
        cursor = 90;
      }
      return { ...setup, covered: false, cursor, points: s.points };
    }
    case 'stop': {
      const angle = critical(s);
      return angle === undefined ? s : { ...s, source: angle + a.value };
    }
  }
}
export function same(a: Setup, b: Setup) {
  return (
    a.task === b.task &&
    a.pair === b.pair &&
    a.source === b.source &&
    a.turn === b.turn &&
    a.surface === b.surface
  );
}
export function point(s: Ray) {
  return s.points.find((p) => same(p, s));
}
// 按学生填的角度从真实法线作图。只在方向不同且已揭示光路时叠加。
export function prediction(s: Ray) {
  const a = point(s)?.answer;
  if (s.covered || !a || a.kind === 'total') {
    return;
  }
  const value = a.kind === 'edge' ? 90 : a.output;
  const t = trace(s);
  if (
    value !== undefined &&
    (a.kind !== t.kind ||
      t.output === undefined ||
      Math.abs(value - t.output) > 1)
  ) {
    return value;
  }
}
function between(value: number | undefined, limit: number) {
  return (
    value !== undefined &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= limit
  );
}
function validAnswer(s: Setup, a: Answer) {
  if (!a || !between(a.incident, 90)) {
    return false;
  }
  if (s.turn ? !between(a.rotation, 180) : a.rotation !== undefined) {
    return false;
  }
  const refract = [1, 2].includes(s.task);
  if (refract && !['edge', 'pass', 'total'].includes(a.kind)) {
    return false;
  }
  if (!refract && a.kind !== (s.task === 0 ? 'mirror' : 'pass')) {
    return false;
  }
  if (
    ['mirror', 'pass'].includes(a.kind)
      ? !between(a.output, 90)
      : a.output !== undefined
  ) {
    return false;
  }
  return s.task === 3 && s.source > 0
    ? between(a.index, 100)
    : a.index === undefined;
}
export const limit = 24;
export function grade(s: Ray, answer: Answer): Ray {
  if (!validAnswer(s, answer)) {
    return s;
  }
  const { task, pair, turn, source, surface } = s;
  const p: Point = { task, pair, turn, source, surface, answer: { ...answer } };
  const points = s.points.filter((old) => !same(p, old));
  points.push(p);
  return { ...s, covered: false, points: points.slice(-limit) };
}
export function ratio(a: Answer) {
  if (!a.output || a.incident === 0) {
    return;
  }
  return topics.glass?.read(a.incident, a.output);
}
export function assessment(p: Point) {
  const t = trace(p);
  const a = p.answer;
  const wrongIn = Math.abs(a.incident - t.incident) > 1;
  if (wrongIn) {
    if (Math.abs(a.incident + t.incident - 90) <= 1) {
      return '从界面量角';
    }
    if (p.turn && Math.abs(a.incident - p.source) <= 1) {
      return '仍用原法线';
    }
    return '入射角有误';
  }
  if (a.kind !== t.kind) {
    return '光路判断有误';
  }
  if (
    t.output !== undefined &&
    a.output !== undefined &&
    Math.abs(t.output - a.output) > 1
  ) {
    if (Math.abs(t.output + a.output - 90) <= 1) {
      return '从界面量角';
    }
    return p.task === 0 ? '反射角有误' : '折射角有误';
  }
  if (a.rotation !== undefined && Math.abs(a.rotation - rotation(p)) > 1) {
    return '光束转角有误';
  }
  if (p.task === 3) {
    if (p.source === 0) {
      return '正入射不可测';
    }
    const n = ratio(a);
    if (n === undefined) {
      return '角度不足';
    }
    if (a.index === undefined || Math.abs(a.index - n) > 0.02000001) {
      return '正弦比有误';
    }
  }
  return '作答正确';
}
export function feedback(p: Point) {
  const tag = assessment(p);
  if (tag === '光路判断有误') {
    if (critical(p) === undefined) {
      return '检查传播方向，当前方向没有全反射临界角。';
    }
    return '比较临界角前后，沿界面与全反射要分开判断。';
  }
  return {
    从界面量角: '从界面起量，读成了余角。将 0° 对准法线再试。',
    仍用原法线: '镜面转动后，法线也转了相同的角度。',
    光束转角有误: '两角读对了。比较初始和现在的反射方向，看两条光线的夹角。',
    入射角有误: '从当前法线量到入射光，检查入射角。',
    反射角有误: '在镜面上方找反射光，量它与新法线的夹角。',
    折射角有误: '在下方沿法线量到折射光中心，注意刻度方向。',
    正入射不可测: '两角均为零，正弦比是 0/0，请改为斜入射。',
    角度不足: '零角无法给出有效正弦比。换较大的入射角。',
    正弦比有误: '用角度制计算 sin i ÷ sin r，检查分子、分母。',
    作答正确: '作答正确。再换一个角度验证。',
  }[tag];
}
export function description(s: Setup) {
  const t = trace(s);
  if (t.kind === 'mirror') {
    return '反射角 ' + degree(t.incident);
  }
  if (t.kind === 'pass' && t.output !== undefined) {
    return '折射角 ' + degree(t.output);
  }
  return t.kind === 'edge' ? '临界 · 折射角 90°' : '全反射 · 无折射光';
}
function validSetup(s: Setup) {
  return (
    !!s &&
    Number.isInteger(s.task) &&
    !!tasks[s.task] &&
    allowedPair(s.task, s.pair) &&
    between(s.source, 85) &&
    between(s.turn, s.task === 0 ? 15 : 0) &&
    typeof s.surface === 'boolean'
  );
}
export function valid(s: Ray) {
  return (
    validSetup(s) &&
    between(s.cursor, 90) &&
    typeof s.covered === 'boolean' &&
    Array.isArray(s.points) &&
    s.points.length <= limit &&
    s.points.every(
      (p) => validSetup(p) && p.task === s.task && validAnswer(p, p.answer),
    )
  );
}
