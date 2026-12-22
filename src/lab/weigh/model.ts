import type { Cylinder } from '../cylinder/model';

import { prepare as cylinder, prompts } from '../cylinder/model';

export const tasks = [
  ['未知物称量', '能否只看指针，选好砝码，再用游码称出样品质量？'],
  ['左右放反', '指针在中央，物体却在右盘。游码该加还是减？'],
  ['调零有误', '空盘时指针在中央，就一定调好零了吗？'],
  ['测矿石密度', '先称出矿石质量，再用量筒测体积。怎样避免读数误差？'],
  ['液体差量法', '向量筒倒入不同体积的液体，两次称量求出的密度会变吗？'],
  ...prompts,
] as const;
export const weights = [50, 20, 20, 10, 5] as const;
export const positions = ['架上', '左盘', '右盘'] as const;
export type Place = 0 | 1 | 2;
export interface Answer {
  mass: number;
  density?: number;
  rider?: number;
}
// 游码和螺母的等效偏置均用 0.2 g 的整数格计算，避免接近平衡时误判。
export interface Weighing {
  task: number;
  cylinder?: Cylinder;
  weighingQuestion?: string;
  blind?: boolean;
  variant?: number;
  sample: Place;
  pans: Place[];
  rider: number;
  trim: number;
  before?: number;
  poured?: number;
  answer?: Answer;
}
export type Action =
  | { direction: -1 | 1; kind: 'nut' }
  | { index: number; kind: 'move'; to: Place }
  | { kind: 'blind' | 'empty' | 'swap' | 'zero' }
  | { kind: 'pour'; volume?: number }
  | { kind: 'rider'; ticks: number };
export function available(scene: string) {
  if (scene === 'meniscus') {
    return [6];
  }
  if (!['balance', 'density', 'labtools', 'liquiddensity'].includes(scene)) {
    return [];
  }
  const choices = [0, 1, 2];
  if (scene === 'density') {
    choices.unshift(3, 5);
  }
  if (scene === 'labtools') {
    choices.push(6);
  }
  if (scene === 'liquiddensity') {
    choices.unshift(4);
  }
  return choices;
}
export function prepare(task = 0): Weighing {
  const s: Weighing = {
    task,
    sample: 0,
    pans: weights.map(() => 0),
    rider: 0,
    trim: 0,
  };
  if (task === 1) {
    s.pans[0] = 1;
    s.sample = 2;
    s.rider = 12;
  }
  if (task === 2) {
    s.rider = 5;
    s.trim = -5;
  }
  if ([5, 6].includes(task)) {
    s.cylinder = cylinder(task === 5 ? 'density' : 'liquid');
  }
  return s;
}
const samples = [262, 193, 366];
export function specimen(s: Weighing) {
  if (s.task === 0) {
    return '样品 ' + (['A', 'B', 'C'][s.variant ?? 0] ?? 'A');
  }
  if (s.task === 4) {
    return s.before === undefined ? '盛液烧杯' : '余液和杯';
  }
  return s.task === 3 ? '矿石' : '样品';
}
export function grams(ticks: number) {
  return (ticks / 5).toFixed(1) + ' g';
}
export function weightName(i: number) {
  const suffix = ['', '甲', '乙', '', ''][i] ?? '';
  return weights[i] + ' g' + suffix;
}
export function read(s: Weighing) {
  // 起始总质量 80 g。液体每 1 mL 对应 1.2 g，即 6 格。
  const mass = [samples[s.variant ?? 0], 238, 262, 390, 400][s.task] ?? 262;
  const actual = mass - (s.poured ?? 0) * 6;
  function on(pan: Place) {
    return weights.reduce(
      (total, w, i) => total + (s.pans[i] === pan ? w * 5 : 0),
      0,
    );
  }
  const left = on(1);
  const right = on(2);
  const loadLeft = left + (s.sample === 1 ? actual : 0);
  const loadRight = right + (s.sample === 2 ? actual : 0);
  const difference = loadRight + s.rider + s.trim - loadLeft;
  const empty = !loadLeft && !loadRight;
  const level = difference === 0;
  const standard = s.sample === 1 && left === 0 && !s.trim && level;
  const value = (right + s.rider - left) * (s.sample === 2 ? -1 : 1);
  const reading = s.sample && level ? value : undefined;
  const net = s.before === undefined ? actual : s.before - actual;
  let volume = 0;
  if (s.task === 3) {
    volume = 40 - 30;
  } else if (s.before !== undefined) {
    volume = s.poured ?? 0;
  }
  const density = volume ? net / (5 * volume) : undefined;
  const complete = standard && (s.task !== 4 || s.before !== undefined);
  return {
    left,
    right,
    empty,
    level,
    difference,
    standard,
    actual,
    reading,
    net,
    volume,
    density,
    complete,
  };
}
export function angle(s: Weighing) {
  return Math.tanh(read(s).difference / 6) * 0.12;
}
export function canRead(s: Weighing) {
  return (
    !s.cylinder &&
    read(s).reading !== undefined &&
    (s.task !== 4 || s.before !== undefined)
  );
}
export function operate(s: Weighing, action: Action): Weighing {
  if (s.cylinder) {
    return s;
  }
  if (action.kind === 'blind') {
    return canRead(s) ? { ...s, blind: !s.blind } : s;
  }
  if (s.blind) {
    return s;
  }
  const next = { ...s, answer: undefined };
  switch (action.kind) {
    case 'empty': {
      if (read(s).empty) {
        return s;
      }
      next.sample = 0;
      next.pans = weights.map(() => 0);
      break;
    }
    case 'move': {
      const { index, to } = action;
      if (![0, 1, 2].includes(to)) {
        return s;
      }
      if (index === -1) {
        return to === s.sample ? s : { ...next, sample: to };
      }
      if (weights[index] === undefined || s.pans[index] === to) {
        return s;
      }
      next.pans = s.pans.map((place, i) => (i === index ? to : place));
      break;
    }
    case 'nut': {
      const trim = s.trim + action.direction;
      if (Math.abs(trim) > 10) {
        return s;
      }
      next.trim = trim;
      break;
    }
    case 'pour': {
      const t = read(s);
      const volume = action.volume ?? 50;
      if (
        s.task !== 4 ||
        s.before !== undefined ||
        !t.standard ||
        !Number.isInteger(volume) ||
        volume < 10 ||
        volume > 50
      ) {
        return s;
      }
      next.before = t.reading;
      next.poured = volume;
      break;
    }
    case 'rider': {
      const { ticks } = action;
      if (
        !Number.isInteger(ticks) ||
        ticks < 0 ||
        ticks > 25 ||
        ticks === s.rider
      ) {
        return s;
      }
      next.rider = ticks;
      break;
    }
    case 'swap': {
      if (s.task !== 0 || !read(s).empty) {
        return s;
      }
      next.variant = ((s.variant ?? 0) + 1) % samples.length;
      break;
    }
    case 'zero': {
      if (!read(s).empty || s.rider || !s.trim) {
        return s;
      }
      next.trim = 0;
      break;
    }
  }
  return next;
}
export function direction(s: Weighing) {
  const { level, difference } = read(s);
  if (level) {
    return '指针居中';
  }
  return difference > 0 ? '右盘下沉' : '左盘下沉';
}
export function advice(s: Weighing) {
  const t = read(s);
  if (t.empty) {
    if (s.rider) {
      return (
        '游码还在 ' + grams(s.rider) + '。把游码左边缘移到 0，再检查空盘。'
      );
    }
    if (!t.level) {
      return (
        direction(s) +
        '，向' +
        (s.trim > 0 ? '左' : '右') +
        '调平衡螺母，也可以点「空盘调平」。'
      );
    }
    return '空盘已调平。把' + specimen(s) + '放左盘，从较重砝码开始试放。';
  }
  if (!s.sample) {
    return '样品还在架上。先清空两盘，游码归零，检查指针。';
  }
  if (s.trim) {
    return '零点有偏差。清空两盘，游码归零，空盘调平后重新称量。';
  }
  if (s.sample === 2) {
    return '样品在右盘，游码也相当于加在右盘。请将样品移到左盘、砝码移到右盘再称。';
  }
  if (t.left) {
    return '左盘混入了砝码。把它移到右盘，再观察指针。';
  }
  if (!t.level) {
    if (t.difference > 0) {
      return s.rider
        ? '右盘偏重。先减小游码，必要时换轻砝码。'
        : '右盘偏重。取下较重砝码，换小砝码或移游码。';
    }
    return s.rider === 25
      ? '游码已到末端。归零后增加砝码再试。'
      : '左盘偏重。增加砝码或向右移游码。';
  }
  if (s.task === 4 && s.before === undefined) {
    return '可倒出 10～50 mL 整数体积，之后再称烧杯和余液。';
  }
  if (s.task === 4) {
    return '用两次示数之差求倒出液体的质量，再除以 ' + t.volume + ' mL。';
  }
  if (s.task === 3) {
    return '核对质量后点「转入量筒」实测体积。例题密度可留空。';
  }
  return '读砝码总质量和游码左边缘的刻度，每小格 0.2 g。';
}
export function analysis(s: Weighing) {
  const t = read(s);
  if (t.reading === undefined) {
    return direction(s) + ' · ' + (t.empty ? '空盘检查' : '未完成称量');
  }
  const first = s.sample === 2 ? t.left : t.right;
  const extra = s.sample === 2 ? t.right : t.left;
  let formula =
    grams(first) + (s.sample === 2 ? ' − ' : ' + ') + grams(s.rider);
  if (extra) {
    formula += ' − ' + grams(extra);
  }
  formula += ' = ' + grams(t.reading);
  if (s.trim) {
    const bias = t.reading > t.actual ? '偏大' : '偏小';
    return formula + '，零点使示数' + bias + ' ' + grams(Math.abs(s.trim));
  }
  if (s.before !== undefined) {
    return formula + '。倒出 ' + grams(t.net) + '，密度 ' + t.density + ' g/mL';
  }
  if (s.task === 3 && s.answer?.density !== undefined) {
    return formula + '。例题体积 10 cm³，密度 ' + t.density + ' g/cm³';
  }
  return formula;
}
export function judge(s: Weighing, a: Answer) {
  const t = read(s);
  if (
    !canRead(s) ||
    (s.blind && (!Number.isFinite(a.rider) || (a.rider ?? 0) < 0)) ||
    !Number.isFinite(a.mass) ||
    a.mass < 0 ||
    (t.volume &&
      (s.task !== 3 || a.density !== undefined) &&
      (!Number.isFinite(a.density) || (a.density ?? 0) < 0))
  ) {
    return s;
  }
  return { ...s, answer: { ...a } };
}
export function response(s: Weighing) {
  const { answer: a } = s;
  const t = read(s);
  if (!a || t.reading === undefined) {
    return '';
  }
  if (a.rider !== undefined && a.rider !== s.rider / 5) {
    return (
      '游码读数偏' +
      (a.rider > s.rider / 5 ? '大' : '小') +
      '。从左边缘对线，每小格是 0.2 g。'
    );
  }
  const correct = a.mass === t.net / 5;
  if (s.trim) {
    return (
      (correct ? '质量数值相符，仍需调零复测。' : '零点异常，读数不可靠。') +
      analysis(s)
    );
  }
  if (!correct) {
    if (s.sample === 2 && a.mass === (t.left + s.rider) / 5) {
      return '游码加反了。左盘砝码要减去游码示数。';
    }
    if (
      s.before !== undefined &&
      [s.before / 5, t.actual / 5].includes(a.mass)
    ) {
      return '只用了其中一次示数。请扣除烧杯和余液的质量。';
    }
    if (s.rider && a.mass === t.right / 5 && s.sample === 1) {
      return '漏读游码，少算了 ' + grams(s.rider) + '。';
    }
    return '质量还需复核。' + analysis(s);
  }
  if (t.volume && a.density !== undefined && a.density !== t.density) {
    return '质量正确。密度用质量除以体积，再核对体积和单位。';
  }
  if (!t.standard) {
    return '计算正确，摆放不规范。请换盘复测。';
  }
  if (s.task === 3 && a.density === undefined) {
    return '质量正确。点「转入量筒」测体积。';
  }
  return t.volume ? '质量和密度均正确。' : '称量正确。';
}
