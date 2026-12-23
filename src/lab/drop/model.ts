import { topics } from '../course/catalog';
import { fixed } from '../flask/model';
export const tasks = [
  ['自由落体', '甲球静止释放，乙球可以向下推。下落距离更大，加速度也更大吗？'],
  ['测量 g', '光电门位置不动，停表时机错了，测得的 g 会怎样变化？'],
  ['平抛对照', '先拖动落点环。乙球水平抛出后，一定与甲球同时落地吗？'],
  ['动能转化', '乙球减少的重力势能都转化为动能了吗？'],
  ['机械能守恒', '乙球与地球组成的系统，机械能和释放时相比怎样变化？'],
] as const;
export function firstTask(scene: string) {
  const i = ['fall', 'gravity', 'projectile', 'energy', 'conserve'].indexOf(
    scene,
  );
  return i < 0 ? undefined : i;
}
const energyChoices = ['保持不变', '减少', '增加'];
export const options = [
  ['加速度相同', '甲加速度大', '乙加速度大'],
  ['无偏差', '偏小', '偏大'],
  ['同时落地', '甲先落地', '乙先落地'],
  energyChoices,
  energyChoices,
];
export const modes = ['光电停表', '晚停 0.10 s', '晚启 0.10 s', '手动停表'];
export const fields = [1.6, 3.7, 9.8, 10];
export const pushes = [0, 1, 2, 3];
export const speeds = [1, 2, 3, 4, 5, 6, 7, 8];
export const lags = [0, 2, 4, 6];
export const brakes = [0, 20, 40];
export const masses = [0.1, 0.2, 0.5, 1];
// 光电门按每 0.10 s 的预设位置吸附，读数保留到毫米。
export const gates = [4, 6, 8, 10, 12, 14, 16, 18, 20];
export interface Answer {
  first: number;
  second: number;
  third: number;
}
export interface Drop {
  task: number;
  tick: number;
  seen: number;
  g: number;
  push: number;
  gate: number;
  mode: number;
  stop?: number;
  speed: number;
  lag: number;
  aim: number;
  mass: number;
  brake: number;
  answer?: Answer;
}
export type Action =
  | { kind: 'repair' | 'repeat' | 'step' | 'stop' }
  | {
      kind:
        | 'aim'
        | 'brake'
        | 'g'
        | 'gate'
        | 'lag'
        | 'mass'
        | 'mode'
        | 'push'
        | 'speed'
        | 'tick';
      value: number;
    };
export function prepare(task: number): Drop {
  return {
    task,
    tick: 0,
    seen: 0,
    g: task === 3 ? 10 : 9.8,
    push: 0,
    gate: 10,
    mode: 0,
    speed: 6,
    lag: 0,
    aim: 30,
    mass: task === 3 ? 0.5 : 0.2,
    brake: 0,
  };
}
export function fresh(s: Drop): Drop {
  return { ...s, answer: undefined };
}
export function seconds(n: number) {
  return n / 20;
}
export function stamp(s: Drop, n = s.tick) {
  return fixed(seconds(n)) + ' s';
}
export function height(s: Drop) {
  if (s.task === 3) {
    return 10;
  }
  return s.task === 4 ? 5 : 4.9;
}
function formula(
  scene: 'fall' | 'gravity' | 'projectile',
  x: number,
  y: number,
) {
  const topic = topics[scene];
  if (!topic) {
    throw new Error('找不到落体课例 ' + scene);
  }
  return topic.read(x, y);
}
export function gateDistance(n: number) {
  return formula('fall', seconds(n), 9.8);
}
function acceleration(s: Drop, b: boolean) {
  return b ? s.g * (1 - s.brake / 100) : s.g;
}
export function duration(s: Drop, b = true) {
  const v = b ? s.push : 0;
  const a = acceleration(s, b);
  return (Math.sqrt(v * v + 2 * a * height(s)) - v) / a;
}
export function end(s: Drop) {
  if (s.task === 1) {
    return 24;
  }
  const stop = Math.max(duration(s, false), duration(s) + seconds(s.lag));
  return Math.ceil(stop * 20 - 1e-9);
}
export function position(s: Drop, b = true, n = s.tick) {
  const delay = b ? s.lag : 0;
  const flight = duration(s, b);
  const elapsed = Math.max(0, seconds(n - delay));
  const landed = elapsed >= flight - 1e-9;
  // 触地之后定格在碰撞前一瞬，避免越过地面继续加速。
  const t = landed ? flight : elapsed;
  const a = acceleration(s, b);
  const v = b ? s.push : 0;
  const y = landed ? height(s) : v * t + formula('fall', t, a);
  const x = b && s.task === 2 ? formula('projectile', t, s.speed) : 0;
  const vy = v + a * t;
  return { x, y, vy, t, landed, waiting: n < delay };
}
export function energy(s: Drop, n = s.tick) {
  const m = position(s, true, n);
  const potential = s.mass * s.g * (height(s) - m.y);
  const kinetic = (s.mass * m.vy ** 2) / 2;
  const lost = (s.mass * s.g * s.brake * m.y) / 100;
  return {
    potential,
    kinetic,
    lost,
    total: potential + kinetic,
    initial: s.mass * s.g * height(s),
  };
}
export function clock(s: Drop, n = s.tick) {
  const start = s.mode === 2 ? 2 : 0;
  let stop: number | undefined = s.gate;
  if (s.mode === 1) {
    stop += 2;
  }
  if (s.mode === 3) {
    stop = s.stop;
  }
  const stopped = stop !== undefined && n >= stop;
  const elapsed = Math.max(0, Math.min(n, stop ?? n) - start);
  const time = seconds(elapsed);
  const distance = gateDistance(s.gate);
  const measured =
    stopped && time > 0 ? formula('gravity', distance, time) : undefined;
  return {
    distance,
    time,
    start,
    stop: stopped ? stop : undefined,
    stopped,
    measured,
    crossed: n >= s.gate,
    running: n >= start && !stopped,
  };
}
export function ready(s: Drop) {
  if (s.task === 1) {
    const m = clock(s);
    return m.crossed && m.stopped;
  }
  if (s.task === 2) {
    return s.tick === end(s);
  }
  return s.tick > 0;
}
function validAnswer(s: Drop, a: Answer) {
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
function within(x: number, min: number, max: number) {
  return Number.isInteger(x) && x >= min && x <= max;
}
export function valid(s: Drop) {
  if (!s || !within(s.task, 0, tasks.length - 1)) {
    return false;
  }
  const base = prepare(s.task);
  return (
    fields.includes(s.g) &&
    pushes.includes(s.push) &&
    gates.includes(s.gate) &&
    within(s.mode, 0, modes.length - 1) &&
    speeds.includes(s.speed) &&
    lags.includes(s.lag) &&
    within(s.aim, 0, 80) &&
    masses.includes(s.mass) &&
    brakes.includes(s.brake) &&
    (!s.task || (s.g === base.g && !s.push)) &&
    (s.task === 1 || (s.gate === base.gate && !s.mode)) &&
    (s.stop === undefined || (s.mode === 3 && within(s.stop, 1, s.seen))) &&
    (s.task === 2 ||
      (s.speed === base.speed && !s.lag && s.aim === base.aim)) &&
    (s.task >= 3 || (s.mass === base.mass && !s.brake)) &&
    within(s.seen, 0, end(s)) &&
    within(s.tick, 0, s.seen) &&
    (s.answer === undefined || validAnswer(s, s.answer))
  );
}
function reset(s: Drop): Drop {
  return { ...fresh(s), tick: 0, seen: 0, stop: undefined };
}
export function operate(s: Drop, action: Action): Drop {
  const k = action.kind;
  switch (k) {
    case 'repair':
      return reset({ ...s, mode: 0, push: 0, lag: 0, brake: 0 });
    case 'repeat':
      return reset(s);
    case 'step':
      return operate(s, { kind: 'tick', value: s.tick + 1 });
    case 'stop': {
      if (s.mode !== 3 || !s.tick || clock(s).stopped) {
        return s;
      }
      return { ...fresh(s), stop: s.tick, seen: s.tick };
    }
    case 'tick': {
      const n = action.value;
      if (!within(n, 0, end(s)) || s.tick === n) {
        return s;
      }
      return { ...fresh(s), tick: n, seen: Math.max(s.seen, n) };
    }
    default: {
      if (s[k] === action.value || (k === 'aim' && s.seen)) {
        return s;
      }
      const next = reset({ ...s, [k]: action.value });
      return valid(next) ? next : s;
    }
  }
}
export function grade(s: Drop, a: Answer) {
  return validAnswer(s, a) ? { ...s, answer: { ...a } } : s;
}
export function expected(s: Drop): Answer {
  const b = position(s);
  switch (s.task) {
    case 0:
      return { first: position(s, false).y, second: b.y, third: 0 };
    case 1: {
      const c = clock(s);
      const measured = c.measured ?? 0;
      let third = 0;
      if (Math.abs(measured - 9.8) > 1e-8) {
        third = measured < 9.8 ? 1 : 2;
      }
      return { first: c.time, second: measured, third };
    }
    case 2:
      return { first: b.x, second: b.t, third: s.lag ? 1 : 0 };
    default: {
      const e = energy(s);
      return { first: e.kinetic, second: e.potential, third: s.brake ? 1 : 0 };
    }
  }
}
export function verdict(s: Drop) {
  const a = s.answer;
  if (!a) {
    return '';
  }
  const plan = expected(s);
  const diff = (value: number, answer: number) =>
    Math.abs(value - answer) > (s.task === 0 ? 0.00050001 : 0.0050001);
  const first = diff(plan.first, a.first);
  const second = diff(plan.second, a.second);
  const third = plan.third !== a.third;
  switch (s.task) {
    case 0:
      if (first || second) {
        return '从释放点向下读距离，触地后取触地前的最后读数。';
      }
      if (third) {
        return '观察相邻时刻的速度增量，初速度较大能说明加速度也更大吗？';
      }
      break;
    case 1:
      if (first) {
        return '先抄表显用时，留意启动和停表的时刻。';
      }
      if (second) {
        return '按光电门距离和这次表显用时计算 2h/t²。';
      }
      if (third) {
        return '同样的 h，分母 t² 变大时，计算值怎样变化？';
      }
      break;
    case 2:
      if (first) {
        return '量乙球的水平位移，留意落点环与真实落点可能不同。';
      }
      if (second) {
        return '只计乙球离开发射器到落地的时间，扣掉等待时间。';
      }
      if (third) {
        return '回看乙球发射时，甲球是否已经下落？';
      }
      break;
    default: {
      // 学生可能先按显示精度抄表，再代入公式，允许最后一位的舍入差异。
      const ball = position(s);
      const velocity = Number(fixed(ball.vy, 3));
      const remaining = Number(fixed(height(s) - ball.y, 3));
      if (first && diff((s.mass * velocity ** 2) / 2, a.first)) {
        return '动能按乙球实际速度计算，制动也会消耗机械能。';
      }
      if (second && diff(s.mass * s.g * remaining, a.second)) {
        return '以地面为零势能面，用剩余高度计算重力势能。';
      }
      if (third) {
        return '比较初始机械能与当前动能、势能之和，留意制动做功。';
      }
    }
  }
  return '核对正确';
}
export function aimResult(s: Drop) {
  const diff = position(s, true, end(s)).x - s.aim / 10;
  if (Math.abs(diff) < 0.051) {
    return '预测命中';
  }
  return (
    '落点比预测' +
    (diff > 0 ? '远' : '近') +
    ' ' +
    fixed(Math.abs(diff), 1) +
    ' m'
  );
}
export function analysis(s: Drop) {
  switch (s.task) {
    case 0:
      return (
        '甲从静止释放。乙的初速度为 ' +
        s.push +
        ' m/s，空中加速度均为 ' +
        s.g +
        ' m/s²。'
      );
    case 1: {
      const c = clock(s);
      if (c.measured === undefined || !c.crossed) {
        return '光束经过球心时，读出计时器示数。';
      }
      return (
        '实际到门 ' +
        stamp(s, s.gate) +
        '，表显 ' +
        fixed(c.time) +
        ' s。2 × ' +
        fixed(c.distance, 3) +
        ' ÷ ' +
        fixed(c.time) +
        '² ≈ ' +
        fixed(c.measured) +
        ' m/s²。'
      );
    }
    case 2:
      return (
        '乙在 ' + stamp(s, s.lag) + ' 出发，飞行 1.00 s。' + aimResult(s) + '。'
      );
    default: {
      const e = energy(s);
      return (
        '乙初始 ' +
        fixed(e.initial) +
        ' J，当前机械能 ' +
        fixed(e.total) +
        ' J，制动耗散 ' +
        fixed(e.lost) +
        ' J。'
      );
    }
  }
}
