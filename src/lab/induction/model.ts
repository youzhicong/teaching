import { topics } from '../course/catalog';
import { signed } from '../impact/model';

export interface Setup {
  start: number;
  end: number;
  polarity: -1 | 1;
  turns: number;
  closed: boolean;
  duration: number;
}
export const durations = [50, 100, 200, 400, 800];
export const paths = [
  { name: '推入', start: -100, end: 0 },
  { name: '停在中心', start: 0, end: 0 },
  { name: '抽出', start: 0, end: -100 },
  { name: '穿过', start: -100, end: 100 },
];
export const swings = [
  '向左偏',
  '向右偏',
  '先左后右',
  '先右后左',
  '不偏转',
] as const;
export type Swing = (typeof swings)[number];

export interface Entry extends Setup {
  group: string;
  reason: string;
  prediction: Swing;
  answer: number;
}
export function fresh(): Setup {
  return {
    start: -100,
    end: 0,
    turns: 100,
    polarity: 1,
    closed: true,
    duration: 100,
  };
}
// 相对位置 -100 至 100。以向右穿过线圈为正，取对称的每匝磁通量曲线，单位 mWb。
export function flux(position: number, polarity: -1 | 1) {
  if (Math.abs(position) === 100) {
    return 0;
  }
  return 5 * polarity * Math.cos((Math.PI * position) / 200) ** 2;
}
export function delta(s: Setup) {
  return flux(s.end, s.polarity) - flux(s.start, s.polarity);
}
export function average(s: Setup) {
  const change = delta(s);
  if (!change) {
    return 0;
  }
  // 复用课例的 100 ms 读数，按实际用时缩放。
  const standard =
    topics.faraday?.read(change, s.turns) ?? (-change * s.turns) / 100;
  return (standard * 100) / s.duration;
}
// 匀速段用磁通量对时间的解析导数。mWb/ms 与 V 等量。
function moving(s: Setup, x: number) {
  if (!x || Math.abs(x) === 100 || s.start === s.end) {
    return 0;
  }
  return (
    (((s.turns * 5 * s.polarity * Math.PI) / 200) *
      Math.sin((Math.PI * x) / 100) *
      (s.end - s.start)) /
    s.duration
  );
}
export function sample(s: Setup, progress: number) {
  const t = Math.min(1, Math.max(0, progress));
  const position = s.start + (s.end - s.start) * t;
  const emf = t > 0 && t < 1 ? moving(s, position) : 0;
  // 总电阻固定 100 Ω，忽略线圈自感，理想电流表以 mA 为单位。
  return {
    position,
    flux: flux(position, s.polarity),
    emf,
    current: s.closed ? emf * 10 : 0,
  };
}
export function peak(s: Setup) {
  const left = Math.min(s.start, s.end);
  const right = Math.max(s.start, s.end);
  return Math.max(
    ...[left, right, -50, 50]
      .filter((x) => x >= left && x <= right)
      .map((x) => Math.abs(moving(s, x))),
  );
}
export function scale(s: Setup) {
  return [10, 25, 50, 100, 200, 400, 800].find((n) => n >= peak(s) * 10) ?? 800;
}
export function swing(s: Setup): Swing {
  if (!s.closed || s.start === s.end) {
    return '不偏转';
  }
  if (s.start * s.end < 0) {
    return s.polarity > 0 ? '先左后右' : '先右后左';
  }
  return average(s) > 0 ? '向右偏' : '向左偏';
}
export function check(s: Setup, answer: number) {
  const value = average(s);
  const pass =
    Number.isFinite(answer) && Math.abs(answer - value) <= 0.00500001;
  let message = '末值减初值，再乘以 −N 并除以用时。';
  if (s.start === s.end) {
    message = '磁铁保持静止，每匝磁通量不变，感应电动势为零。';
  } else if (!value) {
    message =
      '初末磁通量相同，正负两段面积相消。平均值为零，运动中仍有感应电动势。';
  } else if (!s.closed && answer === 0 && !pass) {
    message = '磁通量仍在变化。合上开关后用同一路径复测。';
  } else if (!pass && value * answer < 0) {
    message = '符号相反。用末值减初值，再检查公式中的负号。';
  } else if (!pass && Math.abs(Math.abs(answer) - peak(s)) <= 0.00500001) {
    message = '峰值只描述一瞬间。求全程平均值要用整段时间内的磁通量变化。';
  } else if (
    !pass &&
    s.duration !== 100 &&
    Math.abs(answer - (value * s.duration) / 100) <= 0.00500001
  ) {
    message =
      '用时已改变，不能沿用 100 ms 的结果。路径相同时，用时加倍，平均电动势的大小减半。';
  } else if (!pass && answer === 0) {
    message = '磁铁停止后表针归零，不能用停止时的读数代替运动过程的平均值。';
  } else if (pass && Math.abs(value) < 0.005) {
    message = '此处电动势很小，保留两位小数会显示为零。';
  }
  return { pass, message };
}
export function evaluate(r: Entry) {
  const numeric = check(r, r.answer);
  const actual = swing(r);
  const matched = actual === r.prediction;
  let note = '';
  if (!r.closed) {
    note = '回路断开，表中没有电流。';
  } else if (r.start * r.end < 0) {
    note = '过中心时磁通量的变化方向反转。';
  } else if (!matched && r.start !== r.end) {
    note = '正电流右偏，负电流左偏。';
  }
  const message = note + numeric.message;
  return {
    pass: numeric.pass && matched,
    matched,
    numeric: numeric.pass,
    actual,
    message,
  };
}
export function settings(s: Setup) {
  return [
    s.start + ' → ' + s.end,
    s.turns + ' 匝',
    s.duration + ' ms',
    s.polarity === 1 ? 'N 极朝右' : 'S 极朝右',
    s.closed ? '闭合' : '断开',
  ].join(' · ');
}
export function reading(s: Setup) {
  return (
    'ΔΦ = ' + signed(delta(s)) + ' mWb，平均电动势 ' + signed(average(s)) + ' V'
  );
}
export function compare(a: Entry, b: Entry) {
  const differences = (
    ['start', 'end', 'polarity', 'closed', 'turns', 'duration'] as const
  ).filter((k) => a[k] !== b[k]);
  if (!differences.length) {
    return '装置条件相同。对照两组的判断和理由，看看分歧出在哪里。';
  }
  if (!peak(a) && !peak(b)) {
    return '两次都保持静止。即使匝数、磁通量或观察时长不同，电动势始终为零。';
  }
  if (differences.every((k) => k === 'start' || k === 'end')) {
    if (a.start === b.end && a.end === b.start) {
      if (!delta(a)) {
        return '对称穿过时，无论从哪边出发，磁通量都先增大再减小或先减小再增大。两条曲线重合，平均电动势都为零。';
      }
      return '沿原路返回，初末磁通量互换，平均电动势反号。';
    }
    if (!delta(a) && !delta(b) && (!peak(a) || !peak(b))) {
      return '两次平均电动势都为零。观察曲线，区分全程静止和正负两段相消。';
    }
    return '运动区间改变了。先比较两次的初末磁通量，再看曲线中的正负面积。';
  }
  if (differences.length > 1) {
    return '多项条件同时改变。恢复一组条件，只改变一个因素再试。';
  }
  switch (differences[0]) {
    case 'closed':
      return '开关只改变电流通路。相同运动下两条电动势曲线重合，开路时电流为零。';
    case 'duration':
      return '路径相同，用时越长，电动势曲线越宽、峰值越低。两次的有符号面积相同。';
    case 'polarity':
      return '只翻转磁极，同一位置的磁通量和运动中的电动势反号。';
    case 'turns':
      return '每匝磁通量相同。运动相同时，感应电动势与匝数成正比。';
    default:
      return '';
  }
}
