import { fixed } from '../flask/model';
import { solutionAt } from './chemistry';

export const tasks = [
  [
    '逐滴中和',
    '酚酞无色时，酸和碱一定恰好完全反应了吗？比较变色前后两次记录。',
  ],
  ['局部显色', '一滴碱液落下，局部出现粉红色。摇匀后颜色还能留下吗？'],
  ['尖端气泡', '相同的滴定管读数差，管尖有无气泡会怎样影响入瓶量和计算结果？'],
] as const;
export const properties = ['酸性', '中性', '碱性'] as const;
export type Task = 0 | 1 | 2;
export type Answer = {
  concentration?: number;
  property?: number;
  reading: number;
  volume: number;
};
export interface Burette {
  basic: boolean;
  task: Task;
  acid: number;
  initial: number;
  passed: number;
  air: number;
  mixed: number;
  auto: boolean;
  answer?: Answer;
}
export type Operation =
  | { amount: number; kind: 'dose' }
  | { kind: 'acid' | 'initial'; ml: number }
  | { kind: 'auto' | 'near' | 'purge' | 'retry' | 'shake' };

export const limit = 5000;
export const airSize = 30;
export const dropSize = 5;
export function available(scene: string): Task[] {
  if (scene === 'titration') {
    return [0, 1, 2];
  }
  return scene === 'neutral' ? [0, 1] : [];
}
// 内部一格为 0.01 mL，液面变化、补满管尖和等量点判断都按整数计算。
export function ml(n: number) {
  return fixed(n / 100) + ' mL';
}
export function prepare(task: Task = 0, basic = false): Burette {
  const passed = task === 1 ? 1950 : 0;
  return {
    task,
    basic,
    acid: 2000,
    initial: 120,
    passed,
    mixed: passed,
    air: task === 2 ? airSize : 0,
    auto: task !== 1,
  };
}
function nature(n: number) {
  if (n < 0) {
    return 0;
  }
  return n > 0 ? 2 : 1;
}
export function read(s: Burette) {
  const end = s.initial + s.passed;
  const used = Math.min(s.air, s.passed);
  const actual = s.passed - used;
  const pending = actual - s.mixed;
  const excess = actual - s.acid;
  const property = nature(excess);
  const mixed = solutionAt(s.mixed / 100, s.acid / 100);
  // 先用整数格数计算万分位，再换成 mol/L，避免半数点被二进制误差向下舍入。
  const concentration = Math.round((s.passed * 1000) / s.acid) / 10_000;
  const equal = excess === 0 && pending === 0;
  const reliable = equal && s.air === 0;
  const color = mixed.tint ? '粉红色' : '无色';
  const status = properties[property];
  if (pending) {
    return {
      end,
      actual,
      pending,
      excess,
      used,
      property,
      concentration,
      equal,
      reliable,
      tint: mixed.tint,
      ph: undefined,
      status: '尚未混匀',
      color: mixed.tint ? '粉红未混匀' : '局部粉红',
    };
  }
  return {
    end,
    actual,
    pending,
    excess,
    used,
    property,
    concentration,
    equal,
    reliable,
    tint: mixed.tint,
    ph: mixed.ph,
    status,
    color,
  };
}
export function operate(s: Burette, a: Operation): Burette {
  const t = read(s);
  const n = { ...s, answer: undefined };
  switch (a.kind) {
    case 'acid':
    case 'initial': {
      const ticks = Math.round(a.ml * 100);
      if (
        s.passed ||
        !Number.isFinite(a.ml) ||
        Math.abs(a.ml * 100 - ticks) > 1e-8 ||
        ticks === s[a.kind]
      ) {
        return s;
      }
      if (a.kind === 'acid') {
        if (ticks < 1000 || ticks > 3000 || ticks % 50) {
          return s;
        }
      } else if (ticks < 0 || ticks > 500) {
        return s;
      }
      n[a.kind] = ticks;
      break;
    }
    case 'auto': {
      n.auto = !s.auto;
      if (n.auto) {
        n.mixed = t.actual;
      }
      break;
    }
    case 'dose':
    case 'near': {
      const amount = a.kind === 'dose' ? a.amount : s.acid - 50 - s.passed;
      if (amount <= 0 || !Number.isInteger(amount) || amount + t.end > limit) {
        return s;
      }
      n.passed += amount;
      if (n.auto) {
        n.mixed = Math.max(0, n.passed - s.air);
      }
      break;
    }
    case 'purge':
    case 'retry': {
      if (a.kind === 'purge' && !s.air) {
        return s;
      }
      n.passed = 0;
      n.mixed = 0;
      if (a.kind === 'purge') {
        n.air = 0;
      }
      break;
    }
    case 'shake': {
      if (!t.pending) {
        return s;
      }
      n.mixed = t.actual;
      break;
    }
  }
  return n;
}
export function canCheck(s: Burette) {
  return s.passed > 0 && !read(s).pending;
}
function admissible(s: Burette, a: Answer) {
  if (
    !Number.isFinite(a.reading) ||
    !Number.isFinite(a.volume) ||
    a.reading < 0 ||
    a.volume < 0
  ) {
    return false;
  }
  return s.basic
    ? [0, 1, 2].includes(a.property ?? -1)
    : Number.isFinite(a.concentration) && (a.concentration ?? -1) >= 0;
}
export function grade(s: Burette, a: Answer) {
  if (!canCheck(s) || !admissible(s, a)) {
    return s;
  }
  return { ...s, answer: { ...a } };
}
export function assessment(s: Burette) {
  const a = s.answer;
  if (!a) {
    return '';
  }
  const t = read(s);
  if (a.reading !== t.end / 100) {
    return '终读有误';
  }
  if (a.volume !== s.passed / 100) {
    if (a.volume === a.reading) {
      return '漏减初读';
    }
    return t.used && a.volume === t.actual / 100 ? '混淆入瓶量' : '读数差有误';
  }
  if (s.basic) {
    return a.property === t.property ? '作答正确' : '酸碱性误判';
  }
  const exact = s.passed / (10 * s.acid);
  return a.concentration === t.concentration ||
    Math.abs((a.concentration ?? 0) - exact) < 1e-10
    ? '作答正确'
    : '浓度有误';
}
export function feedback(s: Burette) {
  const tag = assessment(s);
  if (!tag) {
    return '';
  }
  if (tag === '作答正确') {
    return read(s).reliable
      ? '作答正确，达到本例等量点。'
      : '作答正确。再判断能否用本次读数确定等量点。';
  }
  return {
    终读有误: '滴定管从上向下数字增大，读凹液面最低点。',
    漏减初读: '终读不是用量，记得减去初读。',
    混淆入瓶量: '填的是实际入瓶量。读数差还包括填充管尖的体积。',
    读数差有误: '终读正确，再用终读减初读。',
    酸碱性误判: '无色也可能仍有酸剩余。比较两种溶液中反应物的量。',
    浓度有误: '用 0.1000 乘读数差，再除以酸样体积，四舍五入到四位小数。',
  }[tag];
}
export function advice(s: Burette) {
  const t = read(s);
  if (t.pending) {
    return '局部显色还不能判断整瓶性质。点「振荡混匀」观察粉红色能否保持。';
  }
  if (s.air && !s.passed) {
    return '观察管尖内的气泡。先滴加，再和排气后的新样比较。';
  }
  if (t.used && t.used < s.air) {
    return (
      '管尖气泡缩小了，还有 ' +
      ml(s.air - t.used) +
      '。液面下降，瓶里还没有落入碱液。'
    );
  }
  if (t.used) {
    return (
      '有 ' +
      ml(t.used) +
      ' 留在管尖。排气后用新样重做，比较相同读数差下的入瓶量。'
    );
  }
  if (!s.passed) {
    return '记住初读。按住旋塞连续滴加，也可用下方按钮逐步操作。';
  }
  if (t.excess < 0) {
    return '仍有酸剩余。接近等量点时改用微量滴加，混匀后观察。';
  }
  if (t.excess > 0) {
    return '碱已过量。记录此刻的颜色与读数，换新样复测，比较变色前后的差别。';
  }
  return '恰好等量，酚酞仍无色。再加 0.01 mL 并混匀，比较 pH 和颜色。';
}
export function analysis(s: Burette) {
  const t = read(s);
  if (t.pending) {
    return '待混匀 · 暂不显示整瓶 pH';
  }
  return (
    '读数差 ' +
    ml(s.passed) +
    ' · 入瓶 ' +
    ml(t.actual) +
    ' · pH ' +
    fixed(t.ph ?? 7)
  );
}
export function valid(s: Burette, basic: boolean) {
  if (
    !s ||
    s.basic !== basic ||
    !available(basic ? 'neutral' : 'titration').includes(s.task)
  ) {
    return false;
  }
  return (
    [s.initial, s.acid, s.passed, s.air, s.mixed].every(Number.isInteger) &&
    s.initial >= 0 &&
    s.initial <= 500 &&
    s.acid >= 1000 &&
    s.acid <= 3000 &&
    s.acid % 50 === 0 &&
    s.passed >= 0 &&
    s.passed + s.initial <= limit &&
    [0, airSize].includes(s.air) &&
    (!s.air || s.task === 2) &&
    typeof s.auto === 'boolean' &&
    s.mixed >= 0 &&
    s.mixed <= Math.max(0, s.passed - s.air) &&
    (!s.auto || s.mixed === Math.max(0, s.passed - s.air)) &&
    (!s.answer || (canCheck(s) && admissible(s, s.answer)))
  );
}
