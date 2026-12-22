import { number } from '../overflow/model';

export const tasks = [
  ['热水测温', '同一杯热水，温度计放在水中、贴壁和碰底时，读数有何不同？'],
  ['低温读数', '红色液柱降到零刻度以下，怎样读数？取出后再读还准确吗？'],
  ['加热观察', '水中出现小气泡就沸腾了吗？持续加热时，温度和气泡怎样变化？'],
] as const;

export type Task = 0 | 1 | 2;
export interface Answer {
  division: number;
  reading: number;
  usable: boolean;
}
export interface Observation extends Answer {
  second: number;
  dial: number;
  location: string;
  result: string;
}
export interface Probe {
  task: Task;
  initial: number;
  division: 1 | 2;
  x: number;
  depth: number;
  elapsed: number;
  sensor: number;
  trace: number[];
  points: Observation[];
  covered: boolean;
  answer?: Answer;
}
export type Operation =
  | { depth: number; kind: 'move'; x: number }
  | { kind: 'cover' }
  | { kind: 'division' | 'initial'; value: number }
  | { kind: 'time'; seconds: number };

export function firstTask(scene: string): Task | undefined {
  if (scene === 'boil') {
    return 2;
  }
  if (['labtools', 'temperature'].includes(scene)) {
    return 0;
  }
}
export const liquidDepth = 31;
export const bulbRadius = 6;
export const middle = 65;
export const room = 20;
export function prepare(task: Task): Probe {
  return {
    task,
    initial: [60, -6, 50][task] ?? 60,
    division: task === 1 ? 2 : 1,
    x: 0,
    depth: task === 2 ? middle : 0,
    elapsed: 0,
    sensor: room,
    trace: [room],
    points: [],
    covered: false,
  };
}
export function range(task: Task): [number, number] {
  if (task === 1) {
    return [-10, 8];
  }
  return task === 2 ? [20, 80] : [30, 80];
}
export function timeText(seconds: number) {
  return (
    Math.floor(seconds / 60) +
    ' 分 ' +
    String(seconds % 60).padStart(2, '0') +
    ' 秒'
  );
}
export function degrees(v: number) {
  return number(v, 1) + ' ℃';
}
export const duration = (s: Probe) => (s.task === 2 ? 1200 : 300);
export const interval = (s: Probe) => (s.task === 2 ? 10 : 2);
export const boilingAt = (s: Probe) => (100 - s.initial) * 12;
// 以球心深度表示位置。玻璃泡的上下极点与液面相交时，介质权重连续变化。
export function position(s: Probe) {
  const fraction = Math.max(
    0,
    Math.min(1, (s.depth - liquidDepth + bulbRadius) / (2 * bulbRadius)),
  );
  if (!fraction) {
    return { name: '离开液面', fraction };
  }
  if (fraction < 1) {
    return { name: '浸入不足', fraction };
  }
  if (s.depth === 100) {
    return { name: '碰到杯底', fraction };
  }
  if (Math.abs(s.x) === 100) {
    return { name: '贴着杯壁', fraction };
  }
  return { name: '液体中央', fraction };
}
export function bath(s: Probe, seconds = s.elapsed) {
  return s.task === 2 ? Math.min(100, s.initial + seconds / 12) : s.initial;
}
// 设热源在杯底，侧壁向室内散热。低温样品用冷浴维持，底部和侧壁受室温影响。
function environment(s: Probe, seconds: number) {
  const value = bath(s, seconds);
  const { name, fraction } = position(s);
  if (name === '碰到杯底') {
    return s.task === 1 ? value + 6 : Math.min(108, value + 15);
  }
  if (name === '贴着杯壁') {
    return s.task === 1 ? value + 4 : Math.max(room, value - 5);
  }
  return room + (value - room) * fraction;
}
export function read(s: Probe) {
  const location = position(s);
  const target = environment(s, s.elapsed);
  const liquid = bath(s);
  const reading = Math.round(s.sensor);
  const changing = s.task === 2 && s.elapsed < boilingAt(s);
  const error = reading - liquid;
  // 升温时示数可以继续上升，按与当前环境相差半度以内判定已跟上温度变化。
  const settled = Math.abs(s.sensor - target) < 0.5;
  const ready = location.name === '液体中央' && settled;
  let state = '恒温水样';
  if (s.task === 1) {
    state = '低温盐水';
  } else if (s.task === 2) {
    state = liquid < 70 ? '水温上升' : '出现小气泡';
    if (!changing) {
      state = '持续沸腾';
    }
  }
  return {
    location,
    target,
    liquid,
    reading,
    changing,
    error,
    settled,
    ready,
    state,
  };
}
function advance(s: Probe, seconds: number) {
  if (!Number.isInteger(seconds) || seconds <= 0 || s.elapsed >= duration(s)) {
    return s;
  }
  const end = Math.min(duration(s), s.elapsed + seconds);
  const trace = [...s.trace];
  let sensor = s.sensor;
  const fraction = position(s).fraction;
  // 每秒取一次中点环境温度，按一阶热响应更新。按秒推进保证快进与逐秒观察一致。
  const retained = Math.exp(-(fraction / 5 + (1 - fraction) / 24));
  for (let i = s.elapsed + 1; i <= end; i++) {
    const target = environment(s, i - 0.5);
    sensor = target + (sensor - target) * retained;
    if (i % interval(s) === 0) {
      trace.push(sensor);
    }
  }
  return { ...s, elapsed: end, sensor, trace, answer: undefined };
}
export function operate(s: Probe, a: Operation): Probe {
  switch (a.kind) {
    case 'cover': {
      return { ...s, covered: !s.covered };
    }
    case 'division': {
      if ((a.value !== 1 && a.value !== 2) || a.value === s.division) {
        return s;
      }
      return { ...s, division: a.value, answer: undefined };
    }
    case 'initial': {
      const [lo, hi] = range(s.task);
      if (
        !Number.isInteger(a.value) ||
        a.value < lo ||
        a.value > hi ||
        a.value === s.initial
      ) {
        return s;
      }
      return {
        ...s,
        initial: a.value,
        elapsed: 0,
        sensor: room,
        trace: [room],
        points: [],
        answer: undefined,
      };
    }
    case 'move': {
      if (
        !Number.isInteger(a.x) ||
        !Number.isInteger(a.depth) ||
        Math.abs(a.x) > 100 ||
        a.depth < 0 ||
        a.depth > 100 ||
        (s.x === a.x && s.depth === a.depth)
      ) {
        return s;
      }
      return { ...s, x: a.x, depth: a.depth, answer: undefined };
    }
    case 'time': {
      return advance(s, a.seconds);
    }
  }
}
function validAnswer(a: Answer) {
  return (
    Number.isFinite(a.division) &&
    a.division > 0 &&
    Number.isInteger(a.reading) &&
    typeof a.usable === 'boolean'
  );
}
export function grade(s: Probe, a: Answer) {
  if (!validAnswer(a)) {
    return s;
  }
  const marked = { ...s, answer: { ...a } };
  const t = read(s);
  const point = {
    ...a,
    second: s.elapsed,
    dial: t.reading,
    location: t.location.name,
    result: assessment(marked),
  };
  // 原地订正只更新该时刻的答案，已保存的课堂记录仍保留原作答。
  return {
    ...marked,
    points: [...s.points.filter((p) => p.second !== s.elapsed), point],
  };
}
export function assessment(s: Probe) {
  const a = s.answer;
  if (!a) {
    return '';
  }
  const t = read(s);
  if (a.division !== s.division) {
    return '分度值有误';
  }
  if (a.reading !== t.reading) {
    if (t.reading < 0 && a.reading === -t.reading) {
      return '漏读负号';
    }
    return '示数有误';
  }
  return a.usable === t.ready ? '判断正确' : '测量条件误判';
}
export function feedback(s: Probe) {
  const status = assessment(s);
  if (!status) {
    return '';
  }
  return {
    分度值有误: '相邻标数之差除以小格数，再看每格几度。',
    漏读负号: '液柱顶端在零刻度下方，记得写负号。',
    示数有误: '从标有数字的刻线数到液柱顶端，估读到最接近的整度。',
    测量条件误判: '读数正确，再判断玻璃泡位置和示数变化。',
    判断正确: '分度值、示数和测量条件均判断正确。',
  }[status];
}
export function advice(s: Probe) {
  const t = read(s);
  switch (t.location.name) {
    case '浸入不足': {
      return '玻璃泡有一部分露出液面。继续下移，使它完全浸入。';
    }
    case '碰到杯底': {
      return '杯底温度与液体主体不同。上提到液体中央，等示数跟上液温。';
    }
    case '离开液面': {
      return '玻璃泡在空气中趋近室温。浸入液体后等待，再留在液体中读数。';
    }
    case '贴着杯壁': {
      return '贴壁测到了局部温度。移开杯壁后重新观察。';
    }
  }
  if (!t.ready) {
    return '玻璃泡位置正确，示数还没跟上液温。让时间继续走。';
  }
  if (t.changing) {
    return '示数已跟上升温趋势。继续加热，对照气泡变化与温度曲线。';
  }
  if (s.task === 2) {
    return '大气泡持续上升，温度曲线出现平台。继续加热再记录一次。';
  }
  return '已在液体中稳定。试试提离液面再等 30 秒，温度会怎样变？';
}
export function analysis(s: Probe) {
  const t = read(s);
  return (
    '示数 ' +
    degrees(t.reading) +
    ' · 液温 ' +
    degrees(t.liquid) +
    ' · ' +
    (t.ready ? '可用' : '需复测')
  );
}
export function valid(s: Probe) {
  if (!s || ![0, 1, 2].includes(s.task)) {
    return false;
  }
  const [lo, hi] = range(s.task);
  const isTemp = (v: number) => Number.isFinite(v) && v >= -10 && v <= 108;
  return (
    Number.isInteger(s.initial) &&
    s.initial >= lo &&
    s.initial <= hi &&
    Number.isInteger(s.elapsed) &&
    s.elapsed >= 0 &&
    s.elapsed <= duration(s) &&
    Number.isInteger(s.depth) &&
    s.depth >= 0 &&
    s.depth <= 100 &&
    Number.isInteger(s.x) &&
    Math.abs(s.x) <= 100 &&
    [1, 2].includes(s.division) &&
    typeof s.covered === 'boolean' &&
    isTemp(s.sensor) &&
    Array.isArray(s.trace) &&
    s.trace.length === Math.floor(s.elapsed / interval(s)) + 1 &&
    s.trace.every(isTemp) &&
    Array.isArray(s.points) &&
    s.points.every(
      (p, i) =>
        p &&
        validAnswer(p) &&
        Number.isInteger(p.second) &&
        p.second >= 0 &&
        p.second <= s.elapsed &&
        p.second > (s.points[i - 1]?.second ?? -1) &&
        isTemp(p.dial) &&
        typeof p.location === 'string' &&
        typeof p.result === 'string',
    ) &&
    (!s.answer || validAnswer(s.answer))
  );
}
