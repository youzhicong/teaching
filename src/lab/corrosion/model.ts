import { topics } from '../course/catalog';
import { fixed } from '../flask/model';

export const tasks = [
  ['铁钉对照', '比较两管铁钉，能单独判断水或氧气的作用吗？'],
  ['测氧气占比', '活塞不再移动，测得的氧气占比就一定可靠吗？'],
  ['质量守恒', '锈蚀后反应包变重，密闭装置的总质量也变大了吗？'],
] as const;
export function firstTask(scene: string) {
  const i = ['rust', 'oxygen', 'conservation'].indexOf(scene);
  return i < 0 ? undefined : i;
}
export const tubes = ['甲', '乙', '丙'];
export const pairs = [
  [0, 1],
  [0, 2],
  [1, 2],
] as const;
export const conditions = ['干燥无氧', '干燥有氧', '有水无氧', '有水有氧'];
export const scopes = ['整套装置', '反应包', '剩余气体'];
export const samples = ['充足湿铁丝绒', '少量湿铁丝绒', '干燥铁丝绒'];
export const volumes = [80, 100, 120];
export const judgments = [
  ['验证水的作用', '验证氧气的作用', '不能单独验证'],
  ['可用', '需复测'],
  ['能，称了整套', '不能，只称局部', '不能，范围改变'],
];
type Rack = [number, number, number];
export interface Answer {
  value: number;
  choice: number;
  pair?: number;
  percent?: number;
}
export interface Corrosion {
  task: number;
  rack: Rack;
  past: Rack[];
  day: number;
  selected: number;
  initial: number;
  sample: number;
  temp: number;
  cursor: number;
  before: number;
  after: number;
  answer?: Answer;
}
export type Action =
  | { kind: 'back' | 'fresh' | 'oxygen' | 'step' | 'water' }
  | {
      kind:
        | 'after'
        | 'before'
        | 'cursor'
        | 'initial'
        | 'sample'
        | 'selected'
        | 'temp';
      value: number;
    };

export function prepare(task: number): Corrosion {
  return {
    task,
    rack: [3, 1, 2],
    past: [],
    day: 0,
    selected: 1,
    initial: 100,
    sample: 0,
    temp: 20,
    cursor: 100,
    before: 0,
    after: 0,
  };
}
function index(i: number, n: number) {
  return Number.isInteger(i) && i >= 0 && i < n;
}
function rackOk(r: Rack) {
  return Array.isArray(r) && r.length === 3 && r.every((i) => index(i, 4));
}
function answerOk(s: Corrosion, a: Answer) {
  if (
    !a ||
    !index(a.choice, judgments[s.task]?.length ?? 0) ||
    !Number.isFinite(a.value)
  ) {
    return false;
  }
  if (s.task === 0) {
    return index(a.pair ?? -1, 3) && index(a.value, 4);
  }
  if (s.task === 1) {
    return (
      a.value >= 55 &&
      a.value <= 130 &&
      Number.isFinite(a.percent) &&
      Math.abs(a.percent ?? 0) <= 100
    );
  }
  return Math.abs(a.value) <= 110000;
}
export function valid(s: Corrosion): s is Corrosion {
  return (
    !!s &&
    index(s.task, 3) &&
    rackOk(s.rack) &&
    Array.isArray(s.past) &&
    index(s.day, 8) &&
    s.past.length === (s.task === 0 ? s.day : 0) &&
    s.past.every(rackOk) &&
    [s.selected, s.before, s.after, s.sample].every((i) => index(i, 3)) &&
    volumes.includes(s.initial) &&
    Number.isInteger(s.temp) &&
    index(s.temp - 10, 31) &&
    Number.isInteger(s.cursor) &&
    index(s.cursor - 55, 76) &&
    (s.task === 1 || (s.sample === 0 && s.temp === 20 && s.initial === 100)) &&
    (s.answer === undefined || (s.day > 0 && answerOk(s, s.answer)))
  );
}

export function fresh(s: Corrosion): Corrosion {
  return { ...s, rack: [...s.rack], answer: undefined };
}
export function operate(s: Corrosion, a: Action): Corrosion {
  const t: Corrosion = { ...s, answer: undefined };
  switch (a.kind) {
    case 'after':
    case 'before':
    case 'temp': {
      if (s.task !== (a.kind === 'temp' ? 1 : 2) || s[a.kind] === a.value) {
        return s;
      }
      t[a.kind] = a.value;
      break;
    }
    case 'back': {
      if (s.day === 0) {
        return s;
      }
      t.rack = s.past.at(-1) ?? s.rack;
      t.past = s.past.slice(0, -1);
      t.day--;
      break;
    }
    case 'cursor':
    case 'selected': {
      if (
        (a.kind === 'selected' && s.task !== 0) ||
        (a.kind === 'cursor' && s.task !== 1)
      ) {
        return s;
      }
      t[a.kind] = a.value;
      t.answer = s.answer;
      break;
    }
    case 'fresh': {
      t.past = [];
      t.day = 0;
      t.cursor = t.initial;
      break;
    }
    case 'initial':
    case 'sample': {
      if (s.task !== 1 || s[a.kind] === a.value) {
        return s;
      }
      t[a.kind] = a.value;
      t.cursor = t.initial;
      t.day = 0;
      break;
    }
    case 'oxygen':
    case 'water': {
      if (s.task !== 0) {
        return s;
      }
      const r: Rack = [...s.rack];
      r[s.selected] = (r[s.selected] ?? 0) ^ (a.kind === 'water' ? 2 : 1);
      t.rack = r;
      break;
    }
    case 'step': {
      if (s.day === 7) {
        return s;
      }
      if (!s.task) {
        t.past = [...s.past, s.rack];
      }
      t.day++;
      break;
    }
  }
  return valid(t) ? t : s;
}
export function grade(s: Corrosion, answer: Answer) {
  return s.day > 0 && answerOk(s, answer) ? { ...s, answer } : s;
}
// 每次换环境只影响接下来的一天，已形成的锈迹保留。
export function exposure(s: Corrosion, i: number, day = s.day) {
  return s.past.slice(0, day).filter((r) => r[i] === 3).length;
}
export function rusty(s: Corrosion, day = s.day) {
  return tubes.filter((_, i) => exposure(s, i, day) > 0);
}
export function conclusion(s: Corrosion, pair: number) {
  const [i, j] = pairs[pair] ?? pairs[0];
  const first = s.past[0];
  if (!first || s.past.some((r) => r[i] !== first[i] || r[j] !== first[j])) {
    return 2;
  }
  const p = [first[i], first[j]];
  if (p.includes(3) && p.includes(1)) {
    return 0;
  }
  if (p.includes(3) && p.includes(2)) {
    return 1;
  }
  return 2;
}
// 以初温下的等效体积表示耗氧量。示意进度只用于课堂对照。
const curve = [0, 6, 11, 15, 18, 20, 21, 21];
export function used(s: Corrosion, day = s.day) {
  const n = Math.floor(day);
  const start = curve[n] ?? 21;
  const amount = start + ((curve[n + 1] ?? 21) - start) * (day - n);
  const cap = [Infinity, 9, 0][s.sample] ?? 0;
  return Math.min(cap, (s.initial * amount) / 100);
}
export function volume(s: Corrosion, day = s.day, temp = s.temp) {
  return ((s.initial - used(s, day)) * (temp + 273.15)) / 293.15;
}
export function estimate(s: Corrosion, v = volume(s)) {
  return topics.oxygen?.read(s.initial - v, s.initial) ?? Number.NaN;
}
export function faults(s: Corrosion) {
  const problems: string[] = [];
  if (s.sample === 2) {
    problems.push('干样不耗氧，换湿样');
  }
  if (s.sample === 1) {
    problems.push('铁丝绒不足，平台也可能是铁耗尽，换充足湿样');
  }
  if (s.day < 6 && s.sample !== 2 && used(s) !== used(s, 7)) {
    problems.push('耗氧未结束，继续观察');
  }
  if (s.day === 6 && !s.sample) {
    problems.push('再观察一天，确认体积稳定');
  }
  if (s.temp !== 20) {
    problems.push(
      (s.temp > 20 ? '升温，体积偏大' : '降温，体积偏小') + '，回到 20 ℃ 再读',
    );
  }
  return problems;
}
// 封闭体系内，氧从气相转移到反应包。按毫克取整一次，两侧使用同一数值。
function gasMass(ml: number, molarMass: number) {
  return Math.round(
    (101325 * ml * 1e-6 * molarMass * 1000) / (8.31446 * 293.15),
  );
}
const air = gasMass(100, 28.84);
export function transfer(s: Corrosion, day = s.day) {
  return gasMass(used(s, day), 32);
}
export function mass(s: Corrosion, scope: number, day = s.day) {
  const moved = transfer(s, day);
  return [100000 + air, 2000 + moved, air - moved][scope] ?? 0;
}
export function grams(mg: number) {
  return (mg / 1000).toFixed(3) + ' g';
}
export function signed(n: number) {
  return (n > 0 ? '+' : '') + n + ' mg';
}
export function delta(s: Corrosion) {
  return mass(s, s.after) - mass(s, s.before, 0);
}
export function expected(s: Corrosion, pair = 0) {
  if (!s.task) {
    return conclusion(s, pair);
  }
  if (s.task === 1) {
    return Number(faults(s).length > 0);
  }
  if (s.before !== s.after) {
    return 2;
  }
  return Number(s.before !== 0);
}
export function verdict(s: Corrosion) {
  const a = s.answer;
  if (!a) {
    return '';
  }
  if (s.task === 0 && a.value !== rusty(s).length) {
    return '再数锈斑管数，干燥后旧锈仍在。';
  }
  if (s.task === 1) {
    if (Math.abs(a.value - volume(s)) > 0.51) {
      return '看活塞左边缘，每小格 1 mL。';
    }
    if (Math.abs((a.percent ?? 0) - estimate(s, a.value)) > 0.15) {
      return '用初体积减末体积，除以初体积，再乘 100。';
    }
  }
  if (s.task === 2 && a.value !== delta(s)) {
    return '用后读数减前读数，1 g 等于 1000 mg，注意正负。';
  }
  if (a.choice !== expected(s, a.pair)) {
    return (
      [
        '检查两管全程是否只差一个条件，且另一条件都具备。',
        '检查湿度、用量、反应进度和读数温度。',
        '看两次是否都包含气体、外壳和反应包。',
      ][s.task] ?? ''
    );
  }
  return '核对正确';
}
export function analysis(s: Corrosion) {
  if (!s.task) {
    const changed = tubes.filter((_, i) =>
      s.past.some((r) => r[i] !== s.rack[i]),
    );
    const evidence = pairs
      .map(([i, j], k) => {
        const n = conclusion(s, k);
        return n === 2
          ? ''
          : (tubes[i] ?? '') + tubes[j] + '验' + ['水', '氧'][n];
      })
      .filter(Boolean);
    const hint = changed.length
      ? changed.join('、') + '换过环境，按逐日表判断。'
      : '';
    return (
      '见锈斑的管 ' +
      (rusty(s).join('、') || '无') +
      '。' +
      hint +
      (evidence.join('，') || '没有有效单因素对照，设好条件再重新取样。')
    );
  }
  if (s.task === 1) {
    return (
      fixed(volume(s)) +
      ' mL，表观占比 ' +
      fixed(estimate(s)) +
      '%。' +
      (faults(s).join('。') || '充足湿样已耗尽氧气，同温同压可比较。')
    );
  }
  return (
    '示数差 ' +
    signed(delta(s)) +
    '。反应包增加和气体减少各 ' +
    transfer(s) +
    ' mg，外壳不变。' +
    (expected(s) ? '前后同称整套再验证。' : '整套总质量守恒。')
  );
}
