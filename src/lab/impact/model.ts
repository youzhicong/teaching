import { fixed } from '../flask/model';

export const tasks = [
  ['相互作用力', '乙车更重，碰撞时它对甲的力就更大吗？'],
  ['加速度之比', '两车受力大小相同，为什么速度变化不同？'],
  ['动量守恒', '两车碰撞前后，总动量和总动能都不变吗？'],
  ['恢复系数', '两车分别怎样运动？怎样根据碰前、碰后速度辨认缓冲垫？'],
] as const;
export function firstTask(scene: string) {
  const n = ['actionpair', 'thirdlaw', 'momentum', 'collision'].indexOf(scene);
  return n < 0 ? undefined : n;
}
export const masses = [0.5, 1, 1.5, 2, 2.5, 3, 4];
export const launches = [0, 0.5, 1, 1.5, 2, 2.5, 3, 4];
export const returns = [-1, -0.5, 0, 0.5, 1];
export const pads = ['粘扣', '缓冲垫 A', '缓冲垫 B', '缓冲垫 C', '理想弹簧'];
export const coefficients = [0, 0.25, 0.5, 0.8, 1];
export const comparisons = ['等大反向', '甲受力更大', '乙受力更大', '两力同向'];
export const slopes = [-0.5, 0, 0.5];
export const touch = 24;
export const peak = 28;
export const release = 32;
export const end = 60;
export const halfBody = 0.26;
export const nose = 0.11;
export const seconds = (tick: number) => tick / 100;

export type Answer =
  | { first: number; miss: false; second: number; third: number }
  | { miss: true };
export interface Impact {
  task: number;
  a: number;
  b: number;
  u: number;
  v: number;
  pad: number;
  tilt: number;
  flip: boolean;
  zero: number;
  tick: number;
  reached: number;
  answer?: Answer;
}
type Parameter = 'a' | 'b' | 'pad' | 'tick' | 'tilt' | 'u' | 'v';
export type Action =
  | { kind: 'drift' | 'fix' | 'flip' | 'step' | 'tare' }
  | { kind: Parameter; value: number };
export function prepare(task: number): Impact {
  const s = {
    task,
    a: 1,
    b: 1,
    u: 2,
    v: 0,
    pad: 4,
    tilt: 0,
    flip: false,
    zero: 0,
    tick: 0,
    reached: 0,
  };
  switch (task) {
    case 0:
      return { ...s, b: 3 };
    case 1:
      return { ...s, a: 2, b: 4 };
    case 2:
      return { ...s, pad: 0, u: 4 };
    default:
      return { ...s, pad: 3, u: 4 };
  }
}
export function fresh(s: Impact): Impact {
  return { ...s, answer: undefined };
}
export function requiredTick(task: number) {
  if (task < 2) {
    return peak;
  }
  return task === 2 ? end : release;
}
export function ready(s: Impact) {
  return s.reached >= requiredTick(s.task);
}
export function impact(s: Impact) {
  return s.u > s.v;
}
function validAnswer(s: Impact, a: Answer) {
  if (!a || !ready(s)) {
    return false;
  }
  if (a.miss === true) {
    return true;
  }
  return (
    a.miss === false &&
    [a.first, a.second, a.third].every(
      (n) => Number.isFinite(n) && Math.abs(n) <= 10000,
    ) &&
    (s.task !== 0 || Boolean(comparisons[a.third]))
  );
}
function index(value: number, min: number, max: number) {
  return Number.isInteger(value) && value >= min && value <= max;
}
export function valid(s: Impact) {
  return Boolean(
    s &&
    index(s.task, 0, tasks.length - 1) &&
    masses.includes(s.a) &&
    masses.includes(s.b) &&
    launches.includes(s.u) &&
    returns.includes(s.v) &&
    index(s.pad, 0, pads.length - 1) &&
    slopes.includes(s.tilt) &&
    (!s.tilt || s.task >= 2) &&
    typeof s.flip === 'boolean' &&
    Number.isFinite(s.zero) &&
    s.zero >= -500 &&
    s.zero <= 5 &&
    (s.task < 2 || (!s.zero && !s.flip)) &&
    index(s.reached, 0, end) &&
    index(s.tick, 0, s.reached) &&
    (s.answer === undefined || validAnswer(s, s.answer)),
  );
}
export function operate(s: Impact, action: Action): Impact {
  const k = action.kind;
  if (s.task >= 2 && ['drift', 'flip', 'tare'].includes(k)) {
    return s;
  }
  switch (k) {
    case 'drift':
      return { ...fresh(s), zero: 5 };
    case 'fix':
      return {
        ...fresh(s),
        zero: 0,
        flip: false,
        tilt: 0,
        tick: 0,
        reached: 0,
      };
    case 'flip':
      return { ...fresh(s), flip: !s.flip };
    case 'step':
      return operate(s, { kind: 'tick', value: s.tick + 1 });
    case 'tare':
      return { ...fresh(s), zero: clean(-magnitude(s, s.tick)) };
    case 'tick':
      return action.value !== s.tick && index(action.value, 0, end)
        ? {
            ...s,
            tick: action.value,
            reached: Math.max(s.reached, action.value),
          }
        : s;
    default: {
      if (action.value === s[k]) {
        return s;
      }
      // 重新发车不应改变探头在上一次调零时的偏置，保留原标定载荷。
      const next = { ...fresh(s), [k]: action.value, tick: 0, reached: 0 };
      return valid(next) ? next : s;
    }
  }
}
function clean(n: number) {
  return Math.abs(n) < 1e-10 ? 0 : n;
}
export function signed(value: number, digits = 2) {
  const n = clean(value);
  return (n > 0 ? '+' : '') + fixed(n, digits);
}
const duration = seconds(release - touch);
export function impulse(s: Impact) {
  const closing = Math.max(0, s.u - s.v);
  return ((1 + (coefficients[s.pad] ?? 0)) * closing * s.a * s.b) / (s.a + s.b);
}
export function magnitude(s: Impact, n: number) {
  if (n <= touch || n >= release) {
    return 0;
  }
  return (
    ((2 * impulse(s)) / duration) * (1 - Math.abs(n - peak) / (peak - touch))
  );
}
// 三角形接触力脉冲。分别积分一次和两次得到冲量比例、碰撞引起的位移，避免跳帧穿透。
export function frame(s: Impact, tick = s.tick) {
  const n = Math.max(0, Math.min(end, tick));
  const t = seconds(n);
  const hit = impact(s);
  const z = Math.max(0, Math.min(1, (n - touch) / (release - touch)));
  const fraction = z < 0.5 ? 2 * z * z : 1 - 2 * (1 - z) ** 2;
  const integral =
    z < 0.5 ? (2 * z ** 3) / 3 : z - 0.5 + (2 * (1 - z) ** 3) / 3;
  const full = impulse(s);
  const push = full * fraction;
  const shift =
    full * (duration * integral + Math.max(0, t - seconds(release)));
  const f = magnitude(s, n);
  const va = clean(s.u + s.tilt * t - push / s.a);
  const vb = clean(s.v + s.tilt * t + push / s.b);
  const drift = (s.tilt * t * t) / 2;
  // 调整发车位置，使追得上的两车同在 0.24 s 开始接触；同速或远离时留出初始间距。
  const dt = hit ? t - seconds(touch) : t;
  const center = halfBody + nose + (hit ? 0 : 0.12);
  const xa = -center + s.u * dt + drift - shift / s.a;
  const xb = center + s.v * dt + drift + shift / s.b;
  const compression = Math.max(
    0,
    (s.u - s.v) * duration * z -
      full * (1 / s.a + 1 / s.b) * duration * integral,
  );
  const tip = hit ? nose - 0.5 * compression : nose;
  const pa = va * s.a;
  const pb = vb * s.b;
  return {
    t,
    xa,
    xb,
    va,
    vb,
    tip,
    pa,
    pb,
    p: clean(pa + pb),
    energy: (pa * va + pb * vb) / 2,
    fa: clean(-f),
    fb: f,
    reading: clean((s.flip ? -1 : 1) * (f + s.zero)),
    push,
    external: (s.a + s.b) * s.tilt * t,
  };
}
export function stage(s: Impact, n = s.tick) {
  if (n === 0) {
    return '待发车';
  }
  if (!impact(s)) {
    return n < end ? '各自行驶' : '未相撞';
  }
  if (n < touch) {
    return '接近';
  }
  if (n === touch) {
    return '刚接触';
  }
  if (n === peak) {
    return '接触力峰值';
  }
  if (n < release) {
    return '碰撞中';
  }
  if (!s.pad) {
    return '粘连同速';
  }
  return '碰后分离';
}
export function expected(s: Impact): Answer {
  if (!impact(s) && s.task !== 2) {
    return { miss: true };
  }
  const top = frame(s, peak);
  const before = frame(s, 0);
  const after = frame(s, end);
  const exit = frame(s, release);
  switch (s.task) {
    case 0:
      return { miss: false, first: top.fa, second: top.fb, third: 0 };
    case 1:
      return {
        miss: false,
        first: top.fb / s.a,
        second: top.fb / s.b,
        third: s.b / s.a,
      };
    case 2:
      return {
        miss: false,
        first: before.p,
        second: after.p,
        third: after.external,
      };
    default:
      return {
        miss: false,
        first: exit.va,
        second: exit.vb,
        third: (exit.vb - exit.va) / (s.u - s.v),
      };
  }
}
export function grade(s: Impact, a: Answer) {
  return validAnswer(s, a) ? { ...s, answer: { ...a } } : s;
}
function near(a: number, b: number) {
  return Math.abs(a - b) <= 0.005001;
}
// 允许学生按投影上的两位小数做实验计算。只有整组读数能由表显复算时才接受。
function matchesReadings(s: Impact, a: Extract<Answer, { miss: false }>) {
  const display = (x: number) => Number(fixed(x));
  if (s.task === 1) {
    const f = display(magnitude(s, peak));
    const x = f / s.a;
    const y = f / s.b;
    return (
      near(a.first, x) &&
      near(a.second, y) &&
      (near(a.third, s.b / s.a) || near(a.third, display(x) / display(y)))
    );
  }
  if (s.task === 2) {
    const m = frame(s, end);
    const start = frame(s, 0).p;
    const result = display(m.va) * s.a + display(m.vb) * s.b;
    return (
      near(a.first, start) &&
      near(a.second, result) &&
      near(a.third, result - start)
    );
  }
  if (s.task === 3) {
    const exit = frame(s, release);
    const relative = display(exit.vb) - display(exit.va);
    return (
      near(a.first, exit.va) &&
      near(a.second, exit.vb) &&
      near(a.third, relative / (s.u - s.v))
    );
  }
  return false;
}
export function verdict(s: Impact) {
  const a = s.answer;
  if (!a) {
    return '';
  }
  const e = expected(s);
  const ok = '核对正确';
  if (e.miss) {
    return a.miss ? ok : '甲没有追上乙。比较两车初速度，调整后再发车。';
  }
  if (a.miss) {
    if (!impact(s)) {
      return ok;
    }
    return '回看 0.24～0.32 s，接触力是否一直为零？';
  }
  const first = near(a.first, e.first);
  const second = near(a.second, e.second);
  const third = near(a.third, e.third);
  if (first && second && third) {
    return ok;
  }
  if (matchesReadings(s, a)) {
    return '核对正确 · 按表显计算，与理论值有舍入差异。';
  }
  switch (s.task) {
    case 0:
      if (!second && s.zero) {
        return '先看乙空载时的示数。回到起点调零，重新读峰值。';
      }
      if (!second && s.flip) {
        return '检查乙探头正方向，翻转探头再读。';
      }
      return '沿轨向右为正，两车接触力等大反向，分别作用在两辆车上。';
    case 1:
      if (!first || !second) {
        return '取真实峰值力的大小，分别除以各车总质量。';
      }
      return '甲乙加速度大小比等于乙甲质量比。';
    case 2:
      if (!first) {
        return '初动量要把两车的质量与带符号的初速度分别相乘后相加。';
      }
      if (s.tilt) {
        return '轨道未调平。系统动量变化等于两个小车所受外力的总冲量。';
      }
      return '水平轨道上没有沿轨外力，系统总动量守恒。检查速度符号和质量。';
    default:
      if (!first || !second) {
        return '读 0.32 s 两车速度。反弹向左要记负号，注意区分两车。';
      }
      return '恢复系数等于分离相对速率与接近相对速率之比。';
  }
}
export function analysis(s: Impact) {
  if (!impact(s) && s.task !== 2) {
    return '甲车初速度不大于乙车，两车间距不会缩小。增大甲速或调低乙速。';
  }
  const top = frame(s, peak);
  const out = frame(s, release);
  const final = frame(s, end);
  const initial = frame(s, 0);
  const sensor = s.zero || s.flip ? '乙探头示数受标定影响。' : '';
  switch (s.task) {
    case 0:
      return (
        sensor +
        '真实峰值力为甲 ' +
        signed(top.fa) +
        ' N、乙 ' +
        signed(top.fb) +
        ' N。'
      );
    case 1:
      return (
        sensor +
        '峰值力 ' +
        fixed(top.fb) +
        ' N。两车加速度大小分别为 ' +
        fixed(top.fb / s.a) +
        '、' +
        fixed(top.fb / s.b) +
        ' m/s²，甲乙比为 ' +
        fixed(s.b / s.a) +
        '。'
      );
    case 2:
      return (
        (impact(s) ? '动量 ' : '两车未相撞。动量 ') +
        fixed(initial.p) +
        ' → ' +
        fixed(final.p) +
        ' kg·m/s，外力冲量 ' +
        signed(final.external) +
        ' N·s。动能 ' +
        fixed(initial.energy) +
        ' → ' +
        fixed(final.energy) +
        ' J。'
      );
    default:
      return (
        '碰后甲 ' +
        signed(out.va) +
        '、乙 ' +
        signed(out.vb) +
        ' m/s。e = ' +
        fixed(out.vb - out.va) +
        ' ÷ ' +
        fixed(s.u - s.v) +
        ' = ' +
        fixed(coefficients[s.pad] ?? 0) +
        '。'
      );
  }
}
