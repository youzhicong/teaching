import { fixed } from '../flask/model';
import { room } from '../thermometer/model';

export const tasks = [
  ['溶解热', '选一个时刻记录乙杯温度。能据此判断溶解时吸热还是放热吗？'],
  ['反应热', '同一放热过程，只换读数时机或量热杯，估出的放热量会一样吗？'],
  ['比热容', '两杯得到相同的供热量，能直接用温升比较比热容吗？'],
] as const;
export const options = [
  ['净放热', '净吸热', '变化不明显', '测温无效'],
  ['估值相符', '读得过早', '探头离液', '散热偏低', '杯体吸热', '多项影响'],
  ['比热相同', '甲比热大', '乙比热大', '条件不齐'],
];
export function firstTask(scene: string) {
  const i = ['heatmix', 'enthalpy', 'thermal'].indexOf(scene);
  return i < 0 ? undefined : i;
}
export const end = 60;
export const finish = 10;
export const masses = [100, 150, 200, 250];
export const cups = [0, 42, 105];
export const amounts = [1050, 2100, 3150];
export const liquids = ['水', '液体 X'];
export const samples = ['样品一', '样品二', '样品三'];
const heats = [2100, -2100, 0];
export type Change = 'lid' | 'probe';
export type Key = 'mark' | 'tick' | Change;
export type Action =
  | {
      kind: 'amount' | 'capacity' | 'liquid' | 'mass' | 'sample' | Key;
      value: number;
    }
  | { kind: 'clear' | 'repair' | 'repeat' | 'step' };
export interface Answer {
  first: number;
  second: number;
  third: number;
}
export interface Calorimeter {
  task: number;
  tick: number;
  seen: number;
  mass: number;
  capacity: number;
  sample: number;
  liquid: number;
  amount: number;
  events: { kind: Change; tick: number }[];
  mark?: number;
  answer?: Answer;
}
export function prepare(task: number): Calorimeter {
  return {
    task,
    tick: 0,
    seen: 0,
    mass: 100,
    capacity: 0,
    sample: 0,
    liquid: task === 2 ? 1 : 0,
    amount: 2100,
    events: [],
  };
}
export function fresh(s: Calorimeter): Calorimeter {
  return { ...s, mark: undefined, answer: undefined };
}
export function stamp(s: Calorimeter, n = s.tick) {
  return n * 2 + ' s';
}
export function specific(s: Calorimeter) {
  return s.liquid ? 2.1 : 4.2;
}
export function supplied(s: Calorimeter) {
  if (s.task === 0) {
    return heats[s.sample] ?? 0;
  }
  return s.task === 1 ? 2100 : s.amount;
}
export function ready(s: Calorimeter) {
  return s.mark !== undefined && s.mark > 0 && s.mark <= s.tick;
}
function integer(n: number, min: number, max: number) {
  return Number.isInteger(n) && n >= min && n <= max;
}
function validAnswer(s: Calorimeter, a: Answer) {
  return (
    !!a &&
    ready(s) &&
    [a.first, a.second].every(
      (x) => Number.isFinite(x) && Math.abs(x) <= 10000,
    ) &&
    Number.isInteger(a.third) &&
    !!options[s.task]?.[a.third]
  );
}
export function valid(s: Calorimeter) {
  if (
    !s ||
    !integer(s.task, 0, 2) ||
    !integer(s.seen, 0, end) ||
    !integer(s.tick, 0, s.seen)
  ) {
    return false;
  }
  if (!Array.isArray(s.events) || s.events.length > 2 * end) {
    return false;
  }
  const seen = new Set<string>();
  for (const [i, event] of s.events.entries()) {
    if (
      !event ||
      !['lid', 'probe'].includes(event.kind) ||
      !integer(event.tick, 0, Math.min(end - 1, s.seen)) ||
      event.tick < (s.events[i - 1]?.tick ?? 0)
    ) {
      return false;
    }
    const code = event.kind + event.tick;
    if (seen.has(code)) {
      return false;
    }
    seen.add(code);
  }
  return (
    masses.includes(s.mass) &&
    cups.includes(s.capacity) &&
    integer(s.sample, 0, 2) &&
    integer(s.liquid, 0, 1) &&
    amounts.includes(s.amount) &&
    (!s.task || !s.sample) &&
    (s.task === 1 || !s.capacity) &&
    (s.task === 2 || (!s.liquid && s.amount === 2100)) &&
    (s.mark === undefined || integer(s.mark, 1, s.seen)) &&
    (s.answer === undefined || validAnswer(s, s.answer))
  );
}
export function engaged(s: Calorimeter, kind: Change, n = s.tick) {
  return (
    s.events.filter((e) => e.kind === kind && e.tick <= n).length % 2 === 1
  );
}
function restart(s: Calorimeter) {
  const keys: Change[] = ['lid', 'probe'];
  return {
    ...fresh(s),
    tick: 0,
    seen: 0,
    events: keys
      .filter((kind) => engaged(s, kind))
      .map((kind) => ({ kind, tick: 0 })),
  };
}
export function operate(s: Calorimeter, action: Action): Calorimeter {
  const k = action.kind;
  switch (k) {
    case 'clear':
      return fresh(s);
    case 'lid':
    case 'probe': {
      if (
        s.tick >= end ||
        !integer(action.value, 0, 1) ||
        engaged(s, k) === Boolean(action.value)
      ) {
        return s;
      }
      // 回看后改装置，从该帧接着演算。已散失的热量保留。
      const events = s.events.filter((e) => e.tick <= s.tick);
      const index = events.findIndex((e) => e.tick === s.tick && e.kind === k);
      if (index < 0) {
        events.push({ tick: s.tick, kind: k });
      } else {
        events.splice(index, 1);
      }
      const keep = s.mark !== undefined && s.mark < s.tick;
      return { ...(keep ? s : fresh(s)), events, seen: s.tick };
    }
    case 'mark': {
      const n = action.value;
      if (!integer(n, 1, s.seen)) {
        return s;
      }
      return { ...s, mark: n, tick: Math.max(s.tick, n), answer: undefined };
    }
    case 'repair':
      return restart({
        ...s,
        capacity: 0,
        mass: s.task === 2 ? 100 : s.mass,
        events: [],
      });
    case 'repeat':
      return restart(s);
    case 'step':
      return operate(s, { kind: 'tick', value: s.tick + 1 });
    case 'tick': {
      const n = action.value;
      if (!integer(n, 0, end) || n === s.tick) {
        return s;
      }
      return {
        ...s,
        tick: n,
        seen: Math.max(n, s.seen),
        answer: n < (s.mark ?? 0) ? undefined : s.answer,
      };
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
export interface Observation {
  before: number;
  sensor: number;
  liquid: number;
  reference: number;
  input: number;
  loss: number;
  cup: number;
  stored: number;
  open: boolean;
  lifted: boolean;
}
export function trace(s: Calorimeter, through = s.seen) {
  const result: Observation[] = [];
  const water = s.mass * specific(s);
  const total = water + s.capacity;
  const power = supplied(s) / (2 * finish);
  let theta = 0;
  let probe = 0;
  let open = false;
  let lifted = false;
  let index = 0;
  for (let i = 0; i <= through; i++) {
    while (s.events[index]?.tick === i) {
      if (s.events[index]?.kind === 'lid') {
        open = !open;
      } else {
        lifted = !lifted;
      }
      index++;
    }
    // 重新浸入时保留该时刻的空气读数，画出测温位置突变。
    const before = room + probe;
    if (!lifted) {
      probe = theta;
    }
    const input = 2 * power * Math.min(i, finish);
    const controlMass = s.task === 2 ? 100 : s.mass;
    const reference = s.task ? room + input / (controlMass * 4.2) : room;
    result.push({
      before,
      sensor: room + probe,
      liquid: room + theta,
      reference,
      input,
      loss: Math.abs(input - total * theta) < 1e-8 ? 0 : input - total * theta,
      cup: s.capacity * theta,
      stored: water * theta,
      open,
      lifted,
    });
    // 温差以室温为零点。每 2 s 对 C dθ/dt = P − Kθ 分段精确积分。
    const p = i < finish ? power : 0;
    if (open) {
      const k = 4.2;
      theta += (p / k - theta) * -Math.expm1((-2 * k) / total);
    } else {
      theta += (2 * p) / total;
    }
    if (lifted) {
      probe *= Math.exp(-2 / 12);
    } else {
      probe = theta;
    }
  }
  return result;
}
export function observe(s: Calorimeter, n = s.tick) {
  const point = trace(s, n)[n];
  if (!point) {
    throw new RangeError('量热时刻无效');
  }
  return point;
}
export function reading(s: Calorimeter) {
  return '乙 ' + fixed(observe(s).sensor) + ' ℃';
}
function result(s: Calorimeter) {
  const n = s.mark ?? s.tick;
  const m = observe(s, n);
  const temp = Number(fixed(m.sensor));
  const delta = Number(fixed(temp - room));
  const estimate = (4.2 * s.mass * delta) / 1000;
  return { m, n, temp, delta, estimate };
}
function causes(s: Calorimeter, n: number, m: Observation) {
  const reasons = [];
  if (n < finish) {
    reasons.push(1);
  }
  if (m.lifted) {
    reasons.push(2);
  }
  if (m.loss > 1e-7) {
    reasons.push(3);
  }
  if (s.capacity) {
    reasons.push(4);
  }
  return reasons;
}
export function expected(s: Calorimeter): Answer {
  const { m, n, temp, delta, estimate } = result(s);
  if (!s.task) {
    let third = Number(delta < 0);
    if (Math.abs(delta) < 0.1) {
      third = 2;
    }
    if (m.lifted) {
      third = 3;
    }
    return { first: temp, second: delta, third };
  }
  if (s.task === 1) {
    const reasons = causes(s, n, m);
    return {
      first: delta,
      second: estimate,
      third: reasons.length > 1 ? 5 : (reasons[0] ?? 0),
    };
  }
  const fair = s.mass === 100 && !m.lifted && Math.abs(m.loss) < 1e-7;
  return {
    first: m.reference - room,
    second: delta,
    third: fair ? s.liquid : 3,
  };
}
export function grade(s: Calorimeter, a: Answer) {
  return validAnswer(s, a) ? { ...s, answer: { ...a } } : s;
}
export function verdict(s: Calorimeter) {
  const a = s.answer;
  if (!a) {
    return '';
  }
  const e = expected(s);
  const { m } = result(s);
  if (Math.abs(e.first - a.first) > 0.00500001) {
    return (
      [
        '从标记点读取乙探头的温度，留意单位。',
        '用标记时刻的表显减去初温 20 ℃。',
        '甲的温升等于甲的温度减去 20 ℃。',
      ][s.task] ?? '请核对读数。'
    );
  }
  if (s.task === 1) {
    const raw = (4.2 * s.mass * (m.sensor - room)) / 1000;
    if (
      Math.min(Math.abs(e.second - a.second), Math.abs(raw - a.second)) >
      0.00500001
    ) {
      return '按这次表显温升估算，4.2 × 溶液质量 × 温升后还要从 J 换成 kJ。';
    }
  } else if (Math.abs(e.second - a.second) > 0.00500001) {
    return '乙杯温度减去初温，降温应填负数。';
  }
  if (e.third !== a.third) {
    if (m.lifted) {
      return '标记点的探头在空气中，这个示数能代表杯内温度吗？';
    }
    if (!s.task) {
      return '看乙相对空白杯升温还是降温，温差不足 0.10 ℃ 记为变化不明显。';
    }
    if (s.task === 1) {
      return (
        [
          '检查标记时刻、杯盖与杯体热容。',
          '供热持续到 20 s，标记点过早。',
          '探头应在液体中。',
          '盖上杯盖也无法补回先前散失的热量。',
          '杯体也要吸热，溶液只分到一部分。',
          '同时检查时刻、探头、散热和杯体吸热。',
        ][e.third] ?? '请核对条件。'
      );
    }
    return '先核对质量、散热和探头。条件相同时，温升较小的液体比热容较大。';
  }
  return '核对正确';
}
export function analysis(s: Calorimeter) {
  const { m, n, estimate } = result(s);
  const timing = '标记 ' + stamp(s, n) + '，乙液温 ' + fixed(m.liquid) + ' ℃。';
  if (!s.task) {
    const kind = options[0]?.[s.sample] ?? '';
    return timing + '样品实际为' + kind + '，空白杯保持 20 ℃。';
  }
  if (s.task === 1) {
    return (
      '表显估算 ' +
      fixed(estimate, 2) +
      ' kJ。至此释放 ' +
      fixed(m.input / 1000) +
      ' kJ，液体吸收 ' +
      fixed(m.stored / 1000) +
      '，杯体 ' +
      fixed(m.cup / 1000) +
      '，向外散失 ' +
      fixed(m.loss / 1000) +
      ' kJ。'
    );
  }
  return (
    timing +
    '甲、乙比热容分别为 4.2 和 ' +
    specific(s) +
    ' J/(g·℃)，乙实际吸热 ' +
    fixed(m.stored, 1) +
    ' J。'
  );
}
