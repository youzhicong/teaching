import { fixed } from '../flask/model';

export const tasks = [
  ['回声测距', '同一个回声，为什么两组测出的墙距相差一倍？'],
  ['音调与振幅', '只调大振幅，音调会升高一个八度吗？如果把两秒记成一秒呢？'],
  ['多普勒效应', '听者固定在右侧。把声源的速度方向记反，听起来有什么不同？'],
] as const;
export const modes = [
  ['按往返算', '当成单程'],
  ['按实计时', '只记 1 s'],
  ['原方向', '记反方向'],
] as const;
export const directions = ['估值相符', '估值偏大', '估值偏小', '误差抵消'];
export function firstTask(scene: string) {
  const i = ['echo', 'sound', 'doppler'].indexOf(scene);
  return i < 0 ? undefined : i;
}
export const end = 40;
export const speed = 340;
// 听者初始距声源 340 m。波面每 44 个周期取样一次。
export const reception = 340 / speed;
export const waveStep = (s: Acoustics) => 44 / s.frequency;
export const frequencies = [200, 220, 300, 320, 400, 440, 500, 660, 800];
export const amplitudes = [25, 50, 75, 100];
export const seconds = (n: number) => n / 20;
export const stamp = (s: Acoustics, n = s.tick) => fixed(seconds(n)) + ' s';
export type Key = 'amplitude' | 'distance' | 'mark' | 'tick' | 'velocity';
export type Action =
  | { kind: 'capture' | 'repair' | 'step' }
  | { kind: 'frequency' | 'mode' | Key; value: number };
export interface Answer {
  first: number;
  second: number;
  third: number;
}
export interface Acoustics {
  task: number;
  distance: number;
  frequency: number;
  amplitude: number;
  velocity: number;
  mode: number;
  tick: number;
  seen: number;
  mark?: number;
  answer?: Answer;
}
export function prepare(task: number): Acoustics {
  return {
    task,
    distance: 85,
    frequency: 440,
    amplitude: 50,
    velocity: 60,
    mode: 0,
    tick: 0,
    seen: 0,
  };
}
export function fresh(s: Acoustics): Acoustics {
  return { ...s, mark: undefined, answer: undefined };
}
// 墙距每格 17 m，对应往返时间 0.10 s。所有回波恰好落在采样点上。
export function arrival(s: Acoustics) {
  return (s.distance * 2 * 20) / speed;
}
export function ready(s: Acoustics) {
  if (s.task === 0) {
    return s.mark !== undefined && s.mark <= s.tick && s.tick >= arrival(s);
  }
  return seconds(s.tick) >= (s.task === 1 ? 0.5 : reception);
}
function integer(n: number, min: number, max: number) {
  return Number.isInteger(n) && n >= min && n <= max;
}
function validAnswer(s: Acoustics, a: Answer) {
  const max = s.task === 0 ? 3 : 2;
  return (
    !!a &&
    ready(s) &&
    [a.first, a.second].every(
      (n) => Number.isFinite(n) && Math.abs(n) <= 10000,
    ) &&
    integer(a.third, 0, max)
  );
}
export function valid(s: Acoustics) {
  return (
    !!s &&
    integer(s.task, 0, 2) &&
    integer(s.mode, 0, 1) &&
    integer(s.seen, 0, end) &&
    integer(s.tick, 0, s.seen) &&
    integer(s.distance / 17, 2, 16) &&
    (s.task === 0 || s.distance === 85) &&
    integer(s.velocity / 5, -24, 24) &&
    (s.task === 2 || s.velocity === 60) &&
    amplitudes.includes(s.amplitude) &&
    (s.task === 1 || s.amplitude === 50) &&
    frequencies.includes(s.frequency) &&
    (s.task > 0 || s.frequency === 440) &&
    (s.mark === undefined || (s.task === 0 && integer(s.mark, 1, s.seen))) &&
    (s.answer === undefined || validAnswer(s, s.answer))
  );
}
export function operate(s: Acoustics, a: Action): Acoustics {
  switch (a.kind) {
    case 'capture':
    case 'repair': {
      if (a.kind === 'capture' && s.task) {
        return s;
      }
      const goal =
        [arrival(s), ready(s) ? s.tick : end, reception * 20][s.task] ?? end;
      const next = operate(s, { kind: 'tick', value: Math.max(s.tick, goal) });
      return {
        ...next,
        mark: s.task === 0 ? goal : undefined,
        mode: a.kind === 'repair' ? 0 : s.mode,
        answer: undefined,
      };
    }
    case 'mark': {
      if (s.task || !integer(a.value, 1, s.seen) || s.mark === a.value) {
        return s;
      }
      return {
        ...s,
        mark: a.value,
        tick: Math.max(a.value, s.tick),
        answer: undefined,
      };
    }
    case 'step':
      return operate(s, { kind: 'tick', value: s.tick + 1 });
    case 'tick': {
      if (!integer(a.value, 0, end) || s.tick === a.value) {
        return s;
      }
      const next = { ...s, tick: a.value, seen: Math.max(a.value, s.seen) };
      if (!ready(next) || s.task === 1) {
        next.answer = undefined;
      }
      return next;
    }
    default: {
      if (s[a.kind] === a.value) {
        return s;
      }
      let next = { ...s, [a.kind]: a.value, answer: undefined };
      if (a.kind !== 'mode') {
        next = { ...next, mark: undefined, seen: 0, tick: 0 };
      }
      return valid(next) ? next : s;
    }
  }
}
export function pulse(s: Acoustics, n = s.tick) {
  const travelled = (speed / 20) * n;
  const x = Math.max(0, s.distance - Math.abs(travelled - s.distance));
  let phase = '去程';
  if (n === 0) {
    phase = '发声';
  } else if (n >= arrival(s)) {
    phase = '已接收';
  } else if (travelled === s.distance) {
    phase = '反射';
  } else if (travelled > s.distance) {
    phase = '回程';
  }
  return { phase, x };
}
export function heard(s: Acoustics, v = s.velocity) {
  return (s.frequency * speed) / (speed - v);
}
export function cycles(s: Acoustics, n = s.tick) {
  return (s.frequency / 20) * n;
}
export function measured(s: Acoustics) {
  if (s.task === 0) {
    return s.distance;
  }
  return s.task === 1 ? s.frequency : heard(s);
}
export function estimate(s: Acoustics) {
  if (s.task === 0) {
    return (speed * seconds(s.mark ?? s.tick)) / (s.mode ? 1 : 2);
  }
  if (s.task === 1) {
    return s.mode ? cycles(s) : s.frequency;
  }
  return heard(s, s.mode ? -s.velocity : s.velocity);
}
export function expected(s: Acoustics): Answer {
  const first = [seconds(s.mark ?? s.tick), cycles(s), heard(s)][s.task] ?? 0;
  const second = estimate(s);
  const diff = second - measured(s);
  let third = 0;
  if (diff > 1e-7) {
    third = 1;
  } else if (diff < -1e-7) {
    third = 2;
  } else if (!s.task && s.mode) {
    third = 3;
  }
  return { first, second, third };
}
export function grade(s: Acoustics, a: Answer) {
  return validAnswer(s, a) ? { ...s, answer: { ...a } } : s;
}
export function verdict(s: Acoustics) {
  if (!s.answer) {
    return '';
  }
  const a = s.answer;
  const e = expected(s);
  if (Math.abs(a.first - e.first) > 0.0050001) {
    return (
      [
        '先读蓝色计时游标的秒数。',
        '数完整振动，别把波峰和波谷各算一次。',
        '实收频率要用现场速度，向右为正。',
      ][s.task] ?? '请核对读数。'
    );
  }
  if (Math.abs(a.second - e.second) > 0.0050001) {
    if (!s.task) {
      return s.mode
        ? '先按这组的单程记录计算 340 × 计时，再判断偏差。'
        : '回声经历两个单程，按计时算 340 × t ÷ 2。';
    }
    if (s.task === 1) {
      return s.mode
        ? '这组只记了 1 秒，试算次数 ÷ 1。'
        : '用计数除以实际用时，振幅不会改变周期。';
    }
    return '用记录的速度代入 340f ÷ (340 − v)，注意正负号。';
  }
  if (a.third !== e.third) {
    if (e.third === 3) {
      return '取点早了一半，又漏除以二。两个错误恰好抵消。';
    }
    return (
      [
        '比较计时游标和回波，再数单程数。',
        '比较实际计时与记录时长，试着听两遍。',
        '先确定听者在哪边，再比较记录速度和真实速度。',
      ][s.task] ?? '请比较结果。'
    );
  }
  return '核对正确';
}
export function mode(s: Acoustics) {
  return modes[s.task]?.[s.mode] ?? '';
}
export function reading(s: Acoustics, n = s.tick) {
  if (!s.task) {
    return pulse(s, n).phase;
  }
  if (s.task === 1) {
    return Math.round(cycles(s, n)) + ' 次';
  }
  return seconds(n) >= reception ? '听者已接收' : '尚未传到';
}
export function analysis(s: Acoustics) {
  if (!s.task) {
    const offset = seconds((s.mark ?? s.tick) - arrival(s));
    let timing = '对准回声';
    if (offset !== 0) {
      timing =
        (offset < 0 ? '停早 ' : '停晚 ') + fixed(Math.abs(offset)) + ' s';
    }
    return (
      '实距 ' +
      s.distance +
      ' m，往返 ' +
      stamp(s, arrival(s)) +
      '。' +
      timing +
      '，按记录估得 ' +
      fixed(estimate(s)) +
      ' m。'
    );
  }
  if (s.task === 1) {
    return (
      '现场 ' +
      s.frequency +
      ' Hz，记录推算 ' +
      fixed(estimate(s)) +
      ' Hz。调振幅会改变声音强弱。'
    );
  }
  return (
    '现场 ' +
    fixed(heard(s)) +
    ' Hz，记录推算 ' +
    fixed(estimate(s)) +
    ' Hz。靠近时前方波面更密。'
  );
}
