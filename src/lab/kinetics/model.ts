import { topics } from '../course/catalog';
import { fixed } from '../flask/model';

export const tasks = [
  ['催化与产气', '乙瓶先收集到更多气体，能说明最终产量更大吗？'],
  ['温度与速率', '水浴已设到目标温度，乙瓶一开始就达到预期速率了吗？'],
  ['定时取样', '用错取样时刻，会怎样影响记录的浓度和计算的平均速率？'],
  ['半衰期', '从曲线上找出两次连续减半，比较两段的用时和减少量。'],
] as const;
export function firstTask(scene: string) {
  const i = ['catalyst', 'ratetemp', 'rate', 'halflife'].indexOf(scene);
  return i < 0 ? undefined : i;
}
export const options = [
  ['还未到平台', '同量不同速', '曾经漏气', '用量不同', '条件相同'],
  ['对照有效', '初温未稳', '两瓶同温'],
  ['无偏差', '浓度偏高', '浓度偏低'],
  ['第二段更少', '减少量相同', '第二段更多'],
];
export const factors = [1, 1.5, 2, 2.5, 3, 4, 5];
export const doses = [0.5, 1, 1.5];
export const temperatures = [10, 20, 30, 40, 50];
export const coefficients = [1.5, 2, 2.5, 3];
export const constants = [0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5];
export const lives = [5, 10, 15, 20, 25, 30];
export const shifts = [-2, 0, 2];
export const end = 60;
export interface Answer {
  first: number;
  second: number;
  third: number;
}
export interface Kinetics {
  task: number;
  tick: number;
  seen: number;
  events: number[];
  factor: number;
  dose: number;
  temperature: number;
  coefficient: number;
  steady: boolean;
  constant: number;
  life: number;
  p: number;
  q: number;
  shift: number;
  answer?: Answer;
}
type Setting =
  'coefficient' | 'constant' | 'dose' | 'factor' | 'life' | 'temperature';
export type Mark = 'p' | 'q';
export type Action =
  | { kind: 'connection' | 'repair' | 'repeat' | 'steady' | 'step' }
  | { kind: 'shift' | 'tick' | Mark | Setting; value: number };
export function prepare(task: number): Kinetics {
  return {
    task,
    tick: 0,
    seen: 0,
    events: [],
    factor: 2,
    dose: 1,
    temperature: 30,
    coefficient: 2,
    steady: true,
    constant: 0.1,
    life: 10,
    p: task === 3 ? 5 : 0,
    q: task === 3 ? 15 : 10,
    shift: 0,
  };
}
export function fresh(s: Kinetics): Kinetics {
  return { ...s, answer: undefined };
}
export function time(s: Kinetics, n = s.tick) {
  if (s.task === 3) {
    return n;
  }
  return n * (s.task === 2 ? 0.5 : 2);
}
export function stamp(s: Kinetics, n = s.tick) {
  return time(s, n) + (s.task === 3 ? ' min' : ' s');
}
export function actual(s: Kinetics) {
  return s.q + s.shift;
}
export function ready(s: Kinetics) {
  if (s.task < 2) {
    return s.tick > 0;
  }
  return s.seen >= Math.max(s.q, actual(s));
}
function validAnswer(s: Kinetics, a: Answer) {
  return Boolean(
    a &&
    ready(s) &&
    [a.first, a.second].every(
      (v) => Number.isFinite(v) && Math.abs(v) <= 10000,
    ) &&
    Number.isInteger(a.third) &&
    options[s.task]?.[a.third],
  );
}
function integer(n: number, min: number, max: number) {
  return Number.isInteger(n) && n >= min && n <= max;
}
export function limits(s: Kinetics, m: Mark) {
  const gap = s.task === 2 ? 4 : 3;
  if (m === 'p') {
    return { min: 0, max: s.q - gap };
  }
  return { min: s.p + gap, max: end - Math.max(0, s.shift) };
}
export function valid(s: Kinetics) {
  if (
    !s ||
    !integer(s.task, 0, tasks.length - 1) ||
    !integer(s.seen, 0, end) ||
    !integer(s.tick, 0, s.seen)
  ) {
    return false;
  }
  if (
    !Array.isArray(s.events) ||
    s.events.length > end ||
    !s.events.every(
      (n, i) =>
        integer(n, 0, Math.min(s.seen, end - 1)) && n > (s.events[i - 1] ?? -1),
    )
  ) {
    return false;
  }
  const base = prepare(s.task);
  return (
    (s.task === 0 ||
      (!s.events.length && s.factor === base.factor && s.dose === base.dose)) &&
    (s.task === 1 ||
      (s.steady &&
        s.temperature === base.temperature &&
        s.coefficient === base.coefficient)) &&
    (s.task === 2 || (!s.shift && s.constant === base.constant)) &&
    (s.task === 3 || s.life === base.life) &&
    typeof s.steady === 'boolean' &&
    factors.includes(s.factor) &&
    doses.includes(s.dose) &&
    temperatures.includes(s.temperature) &&
    coefficients.includes(s.coefficient) &&
    constants.includes(s.constant) &&
    lives.includes(s.life) &&
    shifts.includes(s.shift) &&
    integer(s.p, 0, limits(s, 'p').max) &&
    integer(s.q, limits(s, 'q').min, limits(s, 'q').max) &&
    (s.answer === undefined || validAnswer(s, s.answer))
  );
}
export function leaking(s: Kinetics, n = s.tick) {
  return s.events.filter((t) => t <= n).length % 2 === 1;
}
function restart(s: Kinetics): Kinetics {
  return { ...fresh(s), tick: 0, seen: 0, events: leaking(s) ? [0] : [] };
}
export function operate(s: Kinetics, action: Action): Kinetics {
  const k = action.kind;
  switch (k) {
    case 'connection': {
      if (s.task || s.tick >= end) {
        return s;
      }
      // 回看后改变接法，从当前时刻重做后续过程，之前流失的气体不补回。
      const events = s.events.filter((t) => t < s.tick);
      if (!s.events.includes(s.tick)) {
        events.push(s.tick);
      }
      return { ...fresh(s), events, seen: s.tick };
    }
    case 'p':
    case 'q': {
      if (s.task < 2 || !Number.isInteger(action.value)) {
        return s;
      }
      const { min, max } = limits(s, k);
      const value = Math.max(min, Math.min(max, action.value));
      return s[k] === value ? s : { ...fresh(s), [k]: value };
    }
    case 'repair':
      return restart({ ...s, events: [], dose: 1, steady: true, shift: 0 });
    case 'repeat':
      return restart(s);
    case 'shift': {
      if (s.task !== 2 || !shifts.includes(action.value)) {
        return s;
      }
      const q = Math.min(s.q, end - Math.max(0, action.value));
      return { ...fresh(s), shift: action.value, q, p: Math.min(s.p, q - 4) };
    }
    case 'steady':
      return s.task === 1 ? restart({ ...s, steady: !s.steady }) : s;
    case 'step':
      return operate(s, { kind: 'tick', value: s.tick + 1 });
    case 'tick': {
      const n = action.value;
      if (!integer(n, 0, end) || n === s.tick) {
        return s;
      }
      const source = s.task < 2 ? fresh(s) : s;
      return { ...source, tick: n, seen: Math.max(n, s.seen) };
    }
    default: {
      if (s[k] === action.value) {
        return s;
      }
      const next = restart({ ...s, [k]: action.value });
      return valid(next) ? next : s;
    }
  }
}
export function temp(s: Kinetics, t: number) {
  const fraction = s.steady ? 1 : Math.min(t / 20, 1);
  return 20 + (s.temperature - 20) * fraction;
}
export function multiple(s: Kinetics, t: number) {
  return topics.ratetemp?.read(temp(s, t), s.coefficient) ?? 1;
}
// 温度未稳时，乙瓶在 20 s 内从 20 ℃ 线性过渡，按每一时刻的速率倍数积分。
function equivalent(s: Kinetics, t: number) {
  const target = multiple(s, 20);
  if (s.steady || target === 1) {
    return t * target;
  }
  const slope = Math.log(target) / 20;
  return (
    Math.expm1(slope * Math.min(t, 20)) / slope + Math.max(t - 20, 0) * target
  );
}
function gas(t: number, factor = 1) {
  return topics.catalyst?.read(t, factor) ?? 0;
}
function production(s: Kinetics, n: number) {
  if (!s.task) {
    return s.dose * gas(time(s, n), s.factor);
  }
  return gas(equivalent(s, time(s, n)));
}
export function reading(s: Kinetics, n = s.tick) {
  const t = time(s, n);
  if (s.task === 2) {
    const c = (k: number) => topics.rate?.read(t, k) ?? 0;
    const b = c(s.constant);
    return { a: c(0.1), b, made: b, lost: 0 };
  }
  if (s.task === 3) {
    const percent = (half: number) => topics.halflife?.read(t, half) ?? 0;
    const b = percent(s.life);
    return { a: percent(10), b, made: b, lost: 0 };
  }
  const made = production(s, n);
  let lost = 0;
  for (let i = 0; i < s.events.length; i += 2) {
    const start = s.events[i] ?? n;
    if (start >= n) {
      break;
    }
    const stop = Math.min(n, s.events[i + 1] ?? n);
    lost += (production(s, stop) - production(s, start)) / 2;
  }
  return { a: gas(t), b: made - lost, made, lost };
}
export function digits(s: Kinetics) {
  return s.task === 2 ? 4 : 1;
}
export function unit(s: Kinetics) {
  if (s.task === 3) {
    return '%';
  }
  return s.task === 2 ? 'mol/L' : 'mL';
}
export function sample(s: Kinetics) {
  const at = actual(s);
  const start = reading(s, s.p).b;
  const finish = reading(s, at).b;
  const delta = time(s, at - s.p);
  return { start, finish, delta, average: (start - finish) / delta };
}
// 用逐点表显示的读数作差，便于学生直接核对平台判据。
export function recent(s: Kinetics) {
  const prior = reading(s, Math.max(0, s.tick - 5));
  const now = reading(s);
  const increase = (v: number, u: number) =>
    (Math.round(v * 10) - Math.round(u * 10)) / 10;
  return { a: increase(now.a, prior.a), b: increase(now.b, prior.b) };
}
export function plateau(s: Kinetics) {
  const current = reading(s);
  if (current.lost > 0) {
    return 2;
  }
  if (s.dose !== 1) {
    return 3;
  }
  if (s.factor === 1) {
    return 4;
  }
  const { a, b } = recent(s);
  return Number(s.tick >= 5 && a < 1 && b < 1);
}
export function expected(s: Kinetics): Answer {
  const m = reading(s);
  switch (s.task) {
    case 0:
      return { first: m.a, second: m.b, third: plateau(s) };
    case 1: {
      let third = 0;
      if (s.temperature === 20) {
        third = 2;
      } else if (!s.steady) {
        third = 1;
      }
      return { first: temp(s, 0), second: multiple(s, 0), third };
    }
    case 2: {
      const r = sample(s);
      let third = 0;
      if (s.shift) {
        third = s.shift > 0 ? 2 : 1;
      }
      return { first: r.finish, second: r.average, third };
    }
    default:
      return { first: s.life, second: 25, third: 0 };
  }
}
export function grade(s: Kinetics, a: Answer) {
  return validAnswer(s, a) ? { ...s, answer: { ...a } } : s;
}
export function verdict(s: Kinetics) {
  const a = s.answer;
  if (!a) {
    return '';
  }
  const e = expected(s);
  const ok = '核对正确';
  if (!s.task) {
    if (
      Math.abs(e.first - a.first) > 0.050001 ||
      Math.abs(e.second - a.second) > 0.050001
    ) {
      return '填此刻实际收集的体积，保留一位小数。';
    }
    if (e.third !== a.third) {
      return (
        [
          '先看最近 10 s 的增量，两瓶都进入平台了吗？',
          '两瓶都接近平台，比较起初曲线的陡峭程度。',
          '检查乙接头。修好后，先前逸出的气体仍然缺失。',
          '乙的用量变了。把两瓶的用量调成一致再试。',
          '两瓶条件相同，没有形成催化对照。',
        ][e.third] ?? '检查条件'
      );
    }
  } else if (s.task === 1) {
    if (a.first !== e.first) {
      return '看起点温度计。水浴设定值与样品初温可能不同。';
    }
    if (Math.abs(a.second - e.second) > 0.005001) {
      return '用实际初温求倍数。累计体积之比不能直接当成初速比。';
    }
    if (a.third !== e.third) {
      return '两瓶起始温度应不同，且各自稳定在目标温度。';
    }
  } else if (s.task === 2) {
    const r = sample(s);
    if (Math.abs(a.first - e.first) > 0.00005001) {
      return '读取实际取样时刻对应的乙瓶浓度。';
    }
    const display =
      (Number(fixed(r.start, 4)) - Number(fixed(r.finish, 4))) / r.delta;
    if (
      Math.min(Math.abs(a.second - e.second), Math.abs(a.second - display)) >
      0.00005001
    ) {
      const mistaken = (r.start - r.finish) / time(s, s.q - s.p);
      if (s.shift && Math.abs(a.second - mistaken) <= 0.00005001) {
        return '浓度取自红线，却用了计划时长。把分母改成从 P 到红线的时间。';
      }
      return '用浓度减少量除以实际时间差，留意 Q 的取样偏移。';
    }
    if (a.third !== e.third) {
      return '把实测浓度记在计划时刻，晚取使记录值偏低，早取偏高。';
    }
  } else {
    if (s.p !== s.life || s.q !== 2 * s.life) {
      return '拖动 P、Q，分别对准乙曲线的 50% 和 25% 位置。';
    }
    if (a.first !== e.first) {
      return '比较从起点到 P、从 P 到 Q 的两段时长。';
    }
    if (a.second !== 25) {
      return '两次减半后剩余比例为初始量的一半再减半。';
    }
    if (a.third !== e.third) {
      return '两段各减少当时剩余量的一半，比较绝对减少量。';
    }
  }
  return ok;
}
export function analysis(s: Kinetics) {
  const r = reading(s);
  const plan = expected(s);
  switch (s.task) {
    case 0: {
      const limit = s.dose * 60;
      return (
        '乙生成 ' +
        fixed(r.made, 1) +
        ' mL，已逸出 ' +
        fixed(r.lost, 1) +
        ' mL。理论总量为甲 60 mL、乙 ' +
        limit +
        ' mL。' +
        (s.factor === 1 ? '两瓶速率常数相同。' : '催化仅改变快慢。')
      );
    }
    case 1:
      return (
        '乙样品初温 ' +
        plan.first +
        ' ℃，初速为甲的 ' +
        fixed(plan.second) +
        ' 倍，此刻温度系数模型给出的速率常数比为 ' +
        fixed(multiple(s, time(s))) +
        '。'
      );
    case 2: {
      const { start, finish, delta, average } = sample(s);
      const wrong = (start - finish) / time(s, s.q - s.p);
      const note = s.shift
        ? '误用计划时长会算成 ' + fixed(wrong, 4) + ' mol/(L·s)。'
        : '';
      return (
        '乙实际用时 ' +
        delta +
        ' s，(' +
        fixed(start, 4) +
        ' − ' +
        fixed(finish, 4) +
        ') ÷ ' +
        delta +
        ' ≈ ' +
        fixed(average, 4) +
        ' mol/(L·s)。' +
        note
      );
    }
    default:
      return (
        '乙在 ' +
        s.life +
        ' min 剩余 50%，在 ' +
        2 * s.life +
        ' min 剩余 25%。两段分别减少初始量的 50% 和 25%。'
      );
  }
}
