import { topics } from '../course/catalog';
import { signed } from '../impact/model';

export const modes = { up: '上行', down: '下行', fall: '自由落体' };
export const states = {
  heavy: '超重',
  normal: '正常',
  light: '失重',
  zero: '完全失重',
};
export type Mode = keyof typeof modes;
export type State = keyof typeof states;
export interface Setup {
  mode: Mode;
  mass: number;
  power: number;
  tick: number;
}
export interface Entry extends Setup {
  slot: number;
  group: string;
  force: number;
  state: State;
  reason: string;
}
export const initial: Setup = { mode: 'up', mass: 50, power: 2, tick: 120 };
export const gravity = 9.8;
export function setup(s: Setup): Setup {
  const { mode, mass, power, tick } = s;
  return { mode, mass, power, tick };
}
export function endTick(s: Setup) {
  return s.mode === 'fall' ? 40 : 160;
}
export function stops(s: Setup) {
  if (s.mode === 'fall') {
    return [
      { text: '静止', tick: 10 },
      { text: '下落中', tick: 30 },
    ];
  }
  return [
    { text: '静止', tick: 10 },
    { text: '加速', tick: 40 },
    { text: '匀速', tick: 80 },
    { text: '制动', tick: 120 },
    { text: '到站', tick: 150 },
  ];
}
export function limit(s: Setup, tick: number) {
  return Math.max(0, Math.min(endTick(s), Math.round(tick)));
}
export function travel(s: Setup) {
  return s.mode === 'fall' ? gravity / 2 : s.power * 8;
}
// 对称行程中同一速度会出现两次。排除静止、匀速段和加速度突变的边界。
export function mirror(s: Setup) {
  const t = s.tick;
  if (s.mode === 'fall' || !((t > 20 && t < 60) || (t > 100 && t < 140))) {
    return;
  }
  return { ...setup(s), tick: endTick(s) - t };
}

// 分段匀加速模型。先静止 1 秒，再加速、匀速、制动各 2 秒，最后静止 1 秒。
// 变加速度的分界时刻取右侧值。自由落体仅模拟释放后的首秒。
function motion(s: Setup, time: number) {
  const sign = s.mode === 'up' ? 1 : -1;
  const start = s.mode === 'up' ? 0 : travel(s);
  if (time < 1) {
    return { height: start, velocity: 0, acceleration: 0, phase: '静止' };
  }
  const u = time - 1;
  if (s.mode === 'fall') {
    return {
      height: (gravity * (1 - u * u)) / 2,
      velocity: -gravity * u || 0,
      acceleration: -gravity,
      phase: '自由落体',
    };
  }
  const a = sign * s.power;
  if (time < 3) {
    return {
      height: start + (a * u * u) / 2,
      velocity: a * u || 0,
      acceleration: a,
      phase: '加速' + modes[s.mode],
    };
  }
  if (time < 5) {
    return {
      height: start + 2 * a * (time - 2),
      velocity: 2 * a,
      acceleration: 0,
      phase: '匀速' + modes[s.mode],
    };
  }
  const end = travel(s) - start;
  if (time < 7) {
    const left = 7 - time;
    return {
      height: end - (a * left * left) / 2,
      velocity: a * left,
      acceleration: -a,
      phase: modes[s.mode] + '制动',
    };
  }
  return { height: end, velocity: 0, acceleration: 0, phase: '到站静止' };
}
function stateOf(a: number): State {
  if (a === -gravity) {
    return 'zero';
  }
  if (!a) {
    return 'normal';
  }
  return a > 0 ? 'heavy' : 'light';
}
export function sample(s: Setup, tick = s.tick) {
  const topic = topics.weight;
  if (!topic) {
    throw new Error('未找到升降机里的超重与失重课例');
  }
  const time = limit(s, tick) / 20;
  const m = motion(s, time);
  // 本课以 5 kg 与 0.2 m/s² 分档，秤示数为整牛，去掉浮点计算尾数。
  const force = Math.round(topic.read(m.acceleration, s.mass));
  const weight = Math.round(topic.read(0, s.mass));
  return { ...m, time, force, weight, state: stateOf(m.acceleration) };
}
export function settings(s: Setup) {
  const p = sample(s);
  return (
    modes[s.mode] +
    ' · ' +
    s.mass +
    ' kg · ' +
    p.time.toFixed(2) +
    ' s · a ' +
    signed(p.acceleration, 1) +
    ' m/s²'
  );
}
export function evidence(s: Setup) {
  const p = sample(s);
  return (
    p.phase +
    ' · ' +
    states[p.state] +
    ' · 支持力 ' +
    p.force +
    ' N · 重力 ' +
    p.weight +
    ' N'
  );
}
export function prediction(r: Entry) {
  return states[r.state] + ' · ' + r.force + ' N';
}
export function explain(s: Setup) {
  const p = sample(s);
  if (p.state === 'zero') {
    return (
      '秤与人以相同加速度下落，秤面不再挤压人。支持力为零，重力仍为 ' +
      p.weight +
      ' N。'
    );
  }
  if (p.state === 'normal') {
    return '加速度为零，支持力和重力平衡。静止和匀速运动时读数相同。';
  }
  const axis = p.acceleration > 0 ? '向上' : '向下';
  const relation = p.acceleration > 0 ? '大于' : '小于';
  if (p.velocity * p.acceleration < 0) {
    return (
      p.phase + '时速率减小，加速度' + axis + '，支持力' + relation + '重力。'
    );
  }
  return (
    '加速度' +
    axis +
    '，支持力' +
    relation +
    '重力。换到制动阶段，观察哪支箭头反向。'
  );
}
export function evaluate(r: Entry) {
  const p = sample(r);
  const stateOK = r.state === p.state;
  const forceOK = Math.abs(p.force - r.force) <= 0.5;
  const tips: string[] = [];
  if (!stateOK && p.velocity * p.acceleration < 0) {
    tips.push('先看加速度，不能按速度方向判断。');
  }
  tips.push(explain(r));
  if (!forceOK && p.state !== 'zero') {
    if (Math.abs(r.force - p.weight) <= 0.5) {
      tips.push('你填的是重力，加速时秤显示支持力大小。');
    } else if (Math.abs(r.force - (2 * p.weight - p.force)) <= 0.5) {
      tips.push('加速度的正负号写反了，向上为正。');
    } else if (Math.abs(r.force - Math.abs(p.force - p.weight)) <= 0.5) {
      tips.push('m|a| 是合力大小，还需计入重力。');
    } else {
      tips.push('代入 N = m(9.8 + a)，单位是牛顿。');
    }
  }
  return {
    correct: forceOK && stateOK,
    forceOK,
    stateOK,
    feedback: tips.join(''),
  };
}
export function verdict(r: Entry) {
  const result = evaluate(r);
  if (result.correct) {
    return '两项预测正确';
  }
  if (!result.stateOK && !result.forceOK) {
    return '再看状态与秤示数';
  }
  return result.stateOK ? '核对支持力' : '核对超重与失重';
}
export function compare(a: Entry, b: Entry) {
  const x = sample(a);
  const y = sample(b);
  if (x.state === 'zero' && y.state === 'zero') {
    return '两人都处在完全失重状态。两台秤都读零，各人仍然受到重力。';
  }
  if (a.mass !== b.mass) {
    if (x.acceleration === y.acceleration) {
      return '加速度相同，支持力随质量成正比。比较支持力与重力的比值，判断两人的状态。';
    }
    return '质量与加速度都变了。恢复一组，先固定质量再比较。';
  }
  if (x.acceleration === y.acceleration) {
    return '同一质量、同一加速度，秤示数相同。判断超重或失重看加速度。';
  }
  if ([x.state, y.state].includes('zero')) {
    return '完全失重时支持力为零。两组重力相同，变化的是秤对人的作用。';
  }
  if (x.acceleration * y.acceleration < 0) {
    if (x.velocity * y.velocity > 0) {
      return '运动方向相同，加速度方向相反。一组超重，另一组失重。';
    }
    return '看速度图线的斜率。加速度向上时超重，向下时失重，重力大小不变。';
  }
  return '质量相同，向上为正。两次支持力之差等于质量乘以加速度之差。';
}
