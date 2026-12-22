import { topics } from '../course/catalog';
import { fixed } from '../flask/model';

export const tasks = [
  ['平均速度', '车头越过 B 才停表，算出的 AB 平均速度会怎样？'],
  ['瞬时速度', '用 AC 的平均速度代替 B 点速度，取点要满足什么条件？'],
  ['纸带加速度', '两段间隔数不同，应该用哪两个时刻算加速度？'],
  ['力与质量', '只看拉力和空车质量，能算准小车的加速度吗？'],
] as const;
export function firstTask(scene: string) {
  const i = ['speed', 'velocity', 'acceleration', 'newton'].indexOf(scene);
  return i < 0 ? undefined : i;
}
export const end = 30;
export const frequency = 50;
export const names = ['A', 'B', 'C'] as const;
export const readings = ['偏小', '准确', '偏大'];
export const offsets = [-2, 0, 2, 5];
export type Mark = (typeof names)[number];
export interface Answer {
  first: number;
  second: number;
  result: number;
}
export interface Tape {
  task: number;
  pull: number;
  load: number;
  drag: number;
  gap: boolean;
  tick: number;
  manual: boolean;
  delay: null | number;
  A: number;
  B: number;
  C: number;
  answer?: Answer;
}
export type Action =
  | { kind: 'delay' | 'drag' | 'load' | 'pull' | 'seek' | Mark; value: number }
  | { kind: 'gap' | 'manual' | 'standard' | 'step' | 'stopwatch' };

export function prepare(task: number): Tape {
  const pull = [0, 2, 2, 4][task] ?? 2;
  return {
    task,
    pull,
    load: 0,
    drag: 0,
    gap: false,
    tick: 0,
    manual: false,
    delay: 0,
    A: task ? 0 : 5,
    B: task ? 5 : 15,
    C: task ? 10 : end,
  };
}

export function fresh(s: Tape): Tape {
  return { ...s, answer: undefined };
}
export function seconds(n: number) {
  return n / frequency;
}
export function mass(s: Tape) {
  return 1 + s.load;
}
export function net(s: Tape) {
  return s.pull - s.drag;
}
export function acceleration(s: Tape) {
  return topics.newton?.read(net(s), mass(s)) ?? Number.NaN;
}
export function speed(s: Tape, n: number) {
  return topics.velocity?.read(seconds(n), acceleration(s)) ?? Number.NaN;
}
// 车头经过零刻度时速度为 1 m/s。连续帧和实际打点共用同一轨迹。
export function cm(s: Tape, n: number) {
  return (100 * seconds(n) * (1 + speed(s, n))) / 2;
}
export function gapAt(s: Tape) {
  if (!s.gap) {
    return -1;
  }
  return s.task ? 3 : 8;
}
export function stop(s: Tape) {
  return s.delay === null ? end + 1 : s.B + s.delay;
}
export function ready(s: Tape) {
  return s.tick >= (s.task ? s.C : Math.max(s.B, stop(s)));
}
export function segment(s: Tape, from: number, to: number) {
  const length = cm(s, to) - cm(s, from);
  const ticks = to - from;
  const time = seconds(ticks);
  const v = time
    ? (topics.speed?.read(length / 100, time) ?? Number.NaN)
    : speed(s, from);
  return { length, ticks, time, v, mid: seconds((from + to) / 2) };
}
export function measure(s: Tape) {
  const ab = segment(s, s.A, s.B);
  const bc = segment(s, s.B, s.C);
  const vb = speed(s, s.B);
  const ac = segment(s, s.A, s.C);
  const dt = bc.mid - ab.mid;
  const a = topics.acceleration?.read(bc.v - ab.v, dt) ?? Number.NaN;
  const elapsed = seconds(stop(s) - s.A);
  return {
    ab,
    bc,
    ac,
    dt,
    a,
    vb,
    elapsed,
    apparent: ab.length / 100 / elapsed,
  };
}
function between(value: number, min: number, max: number) {
  return Number.isInteger(value) && value >= min && value <= max;
}
function answerOk(s: Tape, a: Answer) {
  if (
    !a ||
    ![a.first, a.second, a.result].every(
      (v) => Number.isFinite(v) && Math.abs(v) <= 10000,
    )
  ) {
    return false;
  }
  if (!s.task) {
    return between(a.result, 0, 2);
  }
  if (s.task === 3) {
    return true;
  }
  return between(a.first, 0, end + 1) && between(a.second, 0, end + 1);
}
export function valid(s: Tape) {
  if (
    !s ||
    !between(s.task, 0, tasks.length - 1) ||
    !between(s.tick, 0, end) ||
    !between(s.pull, 0, 4) ||
    !between(s.drag, 0, 1) ||
    !between(s.load, 0, 3) ||
    typeof s.gap !== 'boolean' ||
    typeof s.manual !== 'boolean' ||
    (!s.manual && !offsets.includes(s.delay ?? Number.NaN))
  ) {
    return false;
  }
  if (
    !between(s.A, 0, end - 1) ||
    !between(s.B, s.A + 1, end) ||
    [s.A, s.B].includes(gapAt(s))
  ) {
    return false;
  }
  if (s.task) {
    if (
      s.manual ||
      s.delay ||
      !between(s.C, s.B + 1, end) ||
      s.C === gapAt(s)
    ) {
      return false;
    }
  } else if (
    s.C !== end ||
    (s.delay !== null &&
      (!Number.isInteger(s.delay) ||
        !between(stop(s), s.A + 1, s.manual ? s.tick : end)))
  ) {
    return false;
  }
  return s.answer === undefined || (ready(s) && answerOk(s, s.answer));
}

export function operate(s: Tape, action: Action): Tape {
  const t = fresh(s);
  switch (action.kind) {
    case 'A':
    case 'B':
    case 'C': {
      if (t.manual) {
        t.delay = null;
      }
      if (s[action.kind] === action.value) {
        return s;
      }
      t[action.kind] = action.value;
      break;
    }
    case 'delay': {
      if (s.task) {
        return s;
      }
      t.manual = false;
      t.delay = action.value;
      break;
    }
    case 'drag':
    case 'load':
    case 'pull': {
      if (s[action.kind] === action.value) {
        return s;
      }
      t[action.kind] = action.value;
      t.tick = 0;
      if (t.manual) {
        t.delay = null;
      }
      break;
    }
    case 'gap': {
      t.gap = !s.gap;
      t.tick = 0;
      if (t.manual) {
        t.delay = null;
      }
      if ([t.A, t.B, t.C].includes(gapAt(t))) {
        const { A, B, C } = prepare(t.task);
        Object.assign(t, { A, B, C });
      }
      break;
    }
    case 'manual': {
      if (s.task) {
        return s;
      }
      t.manual = true;
      t.tick = 0;
      t.delay = null;
      break;
    }
    case 'seek':
    case 'step': {
      const tick = 'value' in action ? action.value : s.tick + 1;
      if (tick === s.tick) {
        return s;
      }
      t.tick = tick;
      if (t.manual && t.tick < stop(s)) {
        t.delay = null;
      }
      if (ready(t)) {
        t.answer = s.answer;
      }
      break;
    }
    case 'standard': {
      if (!s.task) {
        const { A, B } = prepare(0);
        Object.assign(t, { A, B, manual: false, delay: 0 });
        break;
      }
      // 固定待测的 B，在两侧选同样多的计时间隔，避开漏印。
      const radius = Math.min(s.B, end - s.B);
      const preferred = Math.min(radius, Math.round((s.C - s.A) / 2));
      const missing = Math.abs(s.B - gapAt(s));
      let r = preferred;
      if (s.gap && r === missing) {
        r = r > 1 ? r - 1 : r + 1;
      }
      t.A = s.B - r;
      t.C = s.B + r;
      break;
    }
    case 'stopwatch': {
      if (!s.manual || s.delay !== null || s.tick <= s.A) {
        return s;
      }
      t.delay = s.tick - s.B;
      break;
    }
  }
  return valid(t) ? t : s;
}
export function marks(s: Tape) {
  return names.filter((n) => n !== 'C' || !!s.task);
}
export function choices(s: Tape, key: Mark) {
  const options: number[] = [];
  for (let i = 0; i <= end; i++) {
    if (
      i !== gapAt(s) &&
      valid({
        ...s,
        [key]: i,
        delay: s.manual ? null : s.delay,
        answer: undefined,
      })
    ) {
      options.push(i);
    }
  }
  return options;
}
export function grade(s: Tape, a: Answer) {
  return ready(s) && answerOk(s, a) ? { ...s, answer: a } : s;
}
export function verdict(s: Tape) {
  const input = s.answer;
  if (!input) {
    return '';
  }
  const { first, second, result } = input;
  const { ab, bc, ac, apparent, vb, a } = measure(s);
  const close = (x: number, y: number) => Math.abs(x - y) <= 0.01001;
  if (!s.task) {
    if (!close(first, ab.length)) {
      return '用 B 位置减 A 位置，路程按厘米填。';
    }
    if (!close(second, apparent)) {
      if (s.delay && close(second, ab.v)) {
        return '这里先按秒表显示的时间计算，再判断误差。';
      }
      return '厘米换成米，再除以秒表用时。';
    }
    if (result !== 1 - Math.sign(s.delay ?? 0)) {
      return '比较实际过线和停表时刻，路程没有改变。';
    }
  } else if (s.task === 3) {
    if (!close(first, net(s))) {
      return '取向右为正，拉力还要减去阻力。';
    }
    if (!close(second, mass(s))) {
      return '别漏掉空车或随车一起运动的砝码。';
    }
    if (!close(result, a)) {
      return '用合外力除以总质量，注意加速度方向。';
    }
  } else {
    if (first !== ab.ticks || second !== bc.ticks) {
      const missed = gapAt(s);
      if (
        missed > s.A &&
        missed < s.C &&
        ((missed < s.B && first === ab.ticks - 1) ||
          (missed > s.B && second === bc.ticks - 1))
      ) {
        return '有一拍未印出，长空隙里的时间也要算。';
      }
      if (first === ab.ticks + 1 || second === bc.ticks + 1) {
        return '把点数当成间隔数了。两点之间只有一段。';
      }
      return '分别数 AB、BC 的时间间隔，每拍 0.02 s。';
    }
    if (s.task === 1 && !close(result, vb)) {
      if (ab.ticks !== bc.ticks && close(result, ac.v)) {
        return 'B 不是 AC 的中间时刻。试试等时取点。';
      }
      if ([ab.v, bc.v].some((v) => close(v, result))) {
        return '这是一段的平均速度，对应这段的中间时刻。';
      }
      return '等时取点后，用 AC 总路程除以 AC 总时间。';
    }
    if (s.task === 2 && !close(result, a)) {
      // 相邻拍差分会放大末位误差，接受按屏幕显示的位置求得的结果。
      const pos = (n: number) => Number(fixed(cm(s, n), 3)) / 100;
      const fromReadings =
        ((pos(s.C) - pos(s.B)) / bc.time - (pos(s.B) - pos(s.A)) / ab.time) /
        (bc.mid - ab.mid);
      if (close(result, fromReadings)) {
        return '核对正确';
      }
      if (close(result, net(s)) && s.load) {
        return '注意合外力与加速度的单位不同。';
      }
      return '两段平均速度之差，要除以两段中间时刻的时间差。';
    }
  }
  return '核对正确';
}
export function analysis(s: Tape) {
  const { ab, bc, ac, apparent, vb, a, elapsed, dt } = measure(s);
  if (!s.task) {
    return (
      '实际 ' +
      fixed(ab.time) +
      ' s，均速 ' +
      fixed(ab.v) +
      ' m/s。按表 ' +
      fixed(elapsed) +
      ' s，算得 ' +
      fixed(apparent) +
      ' m/s，' +
      readings[1 - Math.sign(s.delay ?? 0)] +
      '。'
    );
  }
  if (s.task === 3) {
    return (
      '合力 ' +
      net(s) +
      ' N ÷ 总质量 ' +
      mass(s) +
      ' kg，a = ' +
      fixed(a) +
      ' m/s²。' +
      (s.drag ? '忽略阻力会高估加速度。' : '改变质量时保持合力不变。')
    );
  }
  const gap = gapAt(s) > s.A && gapAt(s) < s.C ? '虚圈为漏点。' : '';
  const counts = 'AB ' + ab.ticks + ' 拍，BC ' + bc.ticks + ' 拍。';
  if (s.task === 1) {
    return (
      gap +
      counts +
      'AC 均速 ' +
      fixed(ac.v) +
      '，B 点 ' +
      fixed(vb) +
      ' m/s。' +
      (ab.ticks === bc.ticks ? 'B 在中间时刻。' : '两侧不等时，先调取点。')
    );
  }
  return (
    gap +
    counts +
    '(' +
    fixed(bc.v, 3) +
    ' − ' +
    fixed(ab.v, 3) +
    ') ÷ ' +
    fixed(dt) +
    ' ≈ ' +
    fixed(a) +
    ' m/s²。'
  );
}
