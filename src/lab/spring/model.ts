import { fixed } from '../flask/model';

export const tasks = [
  ['空载调零', '同一组钩码，为什么两组读数不同？先检查空载指针。'],
  ['选择量程', '挂上 600 g 钩码，5 N 测力计能直接测出重力吗？怎样复测？'],
  ['弹力与伸长', '总长还是伸长量？逐次加挂钩码，用弹力图线求劲度系数。'],
] as const;
export type Task = 0 | 1 | 2;
export const masses = [50, 100, 200, 500];
export const natural = 10;
export const travel = 10;
export const capacity = 8;
export const springs = [25, 50, 100];
export const names = ['甲弹簧', '乙弹簧', '丙弹簧'];
export type Answer =
  | { division: number; reading: number; usable: boolean }
  | { extension: number; k?: number; length: number };
export interface Point {
  grams: number;
  input: Answer;
}
export interface Spring {
  task: Task;
  weights: number[];
  k: number;
  // 以 0.1 N 为一格保存零点偏差，实际分度随量程改变。
  bias: number;
  points: Point[];
}
export type Operation =
  | { k: number; kind: 'change' }
  | { kind: 'add'; mass: number }
  | { kind: 'empty' | 'remove' | 'zero' }
  | { kind: 'trim'; step: -1 | 1 };

export function firstTask(scene: string) {
  if (scene === 'elastic') {
    return 0;
  }
  return scene === 'hooke' ? 2 : undefined;
}
export function prepare(task: Task): Spring {
  return { task, weights: [], k: 50, bias: task === 0 ? 5 : 0, points: [] };
}
export function mass(s: Spring) {
  return s.weights.reduce((a, b) => a + b, 0);
}
export function instrument(s: Spring) {
  return s.task === 2
    ? (names[springs.indexOf(s.k)] ?? '弹簧')
    : s.k / 10 + ' N 测力计';
}
export function read(s: Spring, grams = mass(s)) {
  const hooke = s.task === 2;
  const force = grams / 100;
  const limit = (s.k * travel) / 100;
  const division = limit / 50;
  const raw = (grams / 10 + s.bias) / 10;
  const overload = force > limit;
  const offScale = !hooke && (raw < 0 || raw > limit);
  const extension = grams / s.k;
  const length = natural + extension;
  const blocked = overload || offScale;
  const usable = !blocked && !s.bias;
  let status = '可用';
  if (overload) {
    status = hooke ? '超出标定范围' : '超量程';
  } else if (offScale) {
    status = '指针越界';
  } else if (s.bias) {
    status = '零点偏移';
  }
  return {
    hooke,
    grams,
    force,
    limit,
    division,
    overload,
    offScale,
    blocked,
    usable,
    status,
    position: Math.min(extension, travel),
    length: overload ? undefined : length,
    extension: overload ? undefined : extension,
    reading: blocked || hooke ? undefined : raw,
  };
}
export function canAdd(s: Spring, item: number) {
  return (
    masses.includes(item) &&
    s.weights.length < capacity &&
    mass(s) + item <= 1000 &&
    !read(s).overload
  );
}
export function operate(s: Spring, a: Operation): Spring {
  switch (a.kind) {
    case 'add': {
      return canAdd(s, a.mass) ? { ...s, weights: [...s.weights, a.mass] } : s;
    }
    case 'change': {
      const options = s.task === 2 ? springs : springs.slice(1);
      if (s.weights.length || !options.includes(a.k) || a.k === s.k) {
        return s;
      }
      return { ...s, k: a.k, bias: 0, points: [] };
    }
    case 'empty': {
      return s.weights.length ? { ...s, weights: [] } : s;
    }
    case 'remove': {
      return s.weights.length ? { ...s, weights: s.weights.slice(0, -1) } : s;
    }
    case 'trim':
    case 'zero': {
      if (s.task === 2 || s.weights.length) {
        return s;
      }
      const next = a.kind === 'trim' ? s.bias + (a.step * s.k) / 50 : 0;
      if (Math.abs(next) > s.k / 10 || next === s.bias) {
        return s;
      }
      return { ...s, bias: next, points: [] };
    }
  }
}
// 以静平衡位置为中心的欠阻尼响应。空载复位按临界阻尼处理，末端有机械限位。
export function displacement(s: Spring, from: number, seconds: number) {
  const t = read(s);
  const omega = Math.sqrt(s.k / Math.max(0.05, t.grams / 1000));
  const phase = Math.max(0, seconds) * omega;
  if (phase >= 12 || from === t.position) {
    return t.position;
  }
  const response =
    t.grams && !t.overload
      ? Math.exp(-0.6 * phase) *
        (Math.cos(0.8 * phase) + 0.75 * Math.sin(0.8 * phase))
      : Math.exp(-phase) * (1 + phase);
  return Math.min(
    travel,
    Math.max(0, t.position + (from - t.position) * response),
  );
}
export function point(s: Spring) {
  const grams = mass(s);
  return s.points.find((p) => p.grams === grams);
}
function inBounds(value: number, max: number) {
  return Number.isFinite(value) && value >= 0 && value <= max;
}
function acceptable(s: Spring, p: Point) {
  const a = p?.input;
  if (
    !a ||
    typeof a !== 'object' ||
    !Number.isInteger(p.grams) ||
    p.grams < 0 ||
    p.grams % 50 ||
    read(s, p.grams).blocked
  ) {
    return false;
  }
  if (s.task === 2) {
    return (
      'length' in a &&
      !('reading' in a) &&
      inBounds(a.length, 30) &&
      inBounds(a.extension, 30) &&
      (p.grams ? a.k !== undefined && inBounds(a.k, 10000) : a.k === undefined)
    );
  }
  return (
    'reading' in a &&
    typeof a.usable === 'boolean' &&
    inBounds(a.reading, 20) &&
    inBounds(a.division, 10)
  );
}
export function grade(s: Spring, input: Answer): Spring {
  const p = { grams: mass(s), input: { ...input } };
  if (!acceptable(s, p)) {
    return s;
  }
  return {
    ...s,
    points: [...s.points.filter((row) => row.grams !== p.grams), p].sort(
      (a, b) => a.grams - b.grams,
    ),
  };
}
export function assessment(s: Spring, p = point(s)) {
  if (!p) {
    return '';
  }
  const t = read(s, p.grams);
  const a = p.input;
  if ('reading' in a) {
    if (a.division !== t.division) {
      return '分度值有误';
    }
    if (a.reading !== t.reading) {
      return s.bias && a.reading === t.force ? '混淆示数与重力' : '示数有误';
    }
    return a.usable === t.usable ? '作答正确' : '漏查零点';
  }
  if (a.length !== t.length) {
    return '总长有误';
  }
  if (a.extension !== t.extension) {
    return a.extension === a.length ? '未扣原长' : '伸长量有误';
  }
  if (p.grams && a.k !== s.k) {
    return a.k === s.k / 100 ? '厘米未换米' : '劲度系数有误';
  }
  return '作答正确';
}
export function feedback(s: Spring) {
  const result = assessment(s);
  if (!result) {
    return '';
  }
  if (result === '作答正确') {
    return s.bias
      ? '作答正确，示数需校零后复测。'
      : '作答正确，再换一组钩码试试。';
  }
  return {
    分度值有误: '数相邻标数间的小格，用示数差除以格数。',
    混淆示数与重力: '填写指针实际所指的数值，注意空载偏差。',
    示数有误: '看放大刻度，沿指针水平读数。',
    漏查零点: '再检查空载时指针是否对准零刻度。',
    总长有误: '刻度尺的零点在悬点，读到弹簧下端。',
    未扣原长: '把总长当成了伸长量，先减去空载原长。',
    伸长量有误: '用负载后的总长减去空载原长。',
    厘米未换米: '计算 N/m 时，先把厘米换成米。',
    劲度系数有误: '用重力除以伸长量，注意质量和长度的单位。',
  }[result];
}
export function advice(s: Spring) {
  const t = read(s);
  if (t.overload) {
    return t.hooke
      ? '超出弹簧标定范围，模拟限位已生效。卸下钩码，改用更硬的弹簧。'
      : '超量程，模拟限位已生效。不可把末端刻度当示数，卸下钩码再换大量程。';
  }
  if (t.offScale) {
    return '指针越界。卸下钩码，检查空载零点，调零后再测。';
  }
  if (t.hooke) {
    return t.grams
      ? '比较总长和原长。用不同质量描点，观察图线斜率。'
      : '先量空载原长。空载时不能用 0 除以 0 求劲度系数。';
  }
  if (t.grams && s.bias) {
    return '先记下示数，卸下钩码，空载调零，再挂同样的钩码。';
  }
  return t.grams
    ? '对照分度值，判断示数能否直接代表重力。'
    : '检查零点，再把托盘里的钩码拖到挂钩上。';
}
export function analysis(s: Spring) {
  const t = read(s);
  const force = '重力 ' + fixed(t.force, 1) + ' N';
  if (t.blocked) {
    return force + ' · ' + t.status;
  }
  if (t.hooke) {
    return force + ' · 伸长 ' + t.extension + ' cm · k = ' + s.k + ' N/m';
  }
  return force + ' · 示数 ' + fixed(t.reading ?? 0, 1) + ' N · ' + t.status;
}
export function valid(s: Spring) {
  if (
    !s ||
    ![0, 1, 2].includes(s.task) ||
    !springs.includes(s.k) ||
    !Number.isInteger(s.bias) ||
    !Array.isArray(s.weights) ||
    !Array.isArray(s.points) ||
    s.points.length > 21
  ) {
    return false;
  }
  if (
    s.task === 2
      ? s.bias !== 0
      : s.k < 50 || Math.abs(s.bias) > s.k / 10 || s.bias % (s.k / 50) !== 0
  ) {
    return false;
  }
  let test = { ...s, weights: [] as number[] };
  for (const w of s.weights) {
    if (!canAdd(test, w)) {
      return false;
    }
    test = operate(test, { kind: 'add', mass: w });
  }
  return s.points.every(
    (p, i) =>
      acceptable(s, p) &&
      (!i || (s.points[i - 1]?.grams ?? Infinity) < p.grams),
  );
}
