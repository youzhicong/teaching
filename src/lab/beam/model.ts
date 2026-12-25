import { topics } from '../course/catalog';

export interface Setup {
  volts: number;
  speed: number;
  height: number;
  reversed: boolean;
}
export const outcomes = {
  screen: '击中荧光屏',
  top: '撞上极板',
  bottom: '撞下极板',
  high: '越过屏上沿',
  low: '越过屏下沿',
};
export type Outcome = keyof typeof outcomes;
export interface Guess {
  outcome: Outcome;
  mark: null | number;
}
export interface Entry extends Guess, Setup {
  group: string;
  slot: number;
  reason: string;
}
export const presets = {
  居中入射: { volts: 100, speed: 20, height: 0, reversed: false },
  入射减速: { volts: 100, speed: 10, height: 0, reversed: false },
  靠近上板: { volts: 200, speed: 10, height: 16, reversed: false },
  提高电压: { volts: 200, speed: 10, height: 0, reversed: false },
} satisfies Record<string, Setup>;

export const plate = 40;
export const screen = 100;
export const edge = 20;
export const tolerance = 0.2;
export function setup(s: Setup): Setup {
  const { volts, speed, height, reversed } = s;
  return { volts, speed, height, reversed };
}
export function signed(n: number) {
  const value = Number(n.toFixed(2));
  return (value > 0 ? '+' : '') + value.toFixed(2);
}
export function polarity(s: Setup) {
  if (!s.volts) {
    return '电场关闭';
  }
  return s.reversed ? '上负下正' : '上正下负';
}
export function settings(s: Setup) {
  return [
    s.volts + ' V',
    polarity(s),
    s.speed + ' × 10⁶ m/s',
    '入射 ' + signed(s.height) + ' mm',
  ].join(' · ');
}
// 横坐标用 mm，时间用 ns，速度用 10⁶ m/s，因此 x = vt。纵坐标向上为正。
export function flight(s: Setup) {
  const lesson = topics.electron;
  if (!lesson) {
    throw new Error('缺少电子束课的计算模型');
  }
  const shift = lesson.read(s.volts, s.speed) * (s.reversed ? -1 : 1);
  const sign = Math.sign(shift);
  const room = edge - sign * s.height;
  if (sign && Math.abs(shift) >= room - 1e-10) {
    // 碰到板端也按撞板处理，不再向无场区延伸。
    const x = Math.min(plate, plate * Math.sqrt(room / Math.abs(shift)));
    const outcome: Outcome = sign > 0 ? 'top' : 'bottom';
    return {
      shift,
      x,
      y: sign * edge,
      outcome,
      duration: x / s.speed,
      exit: null,
    };
  }
  const exit = s.height + shift;
  // 出板时的斜率为 2Δy/L，无场区沿切线匀速运动。
  const y = exit + (2 * shift * (screen - plate)) / plate;
  let outcome: Outcome = 'screen';
  if (y > edge + 1e-10) {
    outcome = 'high';
  }
  if (y < -edge - 1e-10) {
    outcome = 'low';
  }
  return { shift, x: screen, y, outcome, duration: screen / s.speed, exit };
}
// 每次调低一挡，保留其余条件，取能打到屏上的最高电压。
export function adjustment(s: Setup) {
  let volts = s.volts;
  while (volts > 0 && flight({ ...s, volts }).outcome !== 'screen') {
    volts -= 5;
  }
  return volts;
}
export function sample(s: Setup, ns: number) {
  const f = flight(s);
  const t = Math.max(0, Math.min(f.duration, ns));
  const done = t >= f.duration;
  const x = done ? f.x : t * s.speed;
  const fraction = Math.min(1, x / plate);
  const inField = s.height + f.shift * fraction ** 2;
  const y = done
    ? f.y
    : inField + (2 * f.shift * Math.max(0, x - plate)) / plate;
  const slope = (2 * f.shift * fraction) / plate;
  return { x, y, slope, done, t, inside: x < plate && !done };
}
export function prediction(r: Guess) {
  if (r.outcome !== 'screen' || r.mark === null) {
    return outcomes[r.outcome];
  }
  return outcomes.screen + ' ' + signed(r.mark) + ' mm';
}
export function evidence(s: Setup) {
  const f = flight(s);
  const result = outcomes[f.outcome];
  if (f.exit === null) {
    return result + ' · 距入口 ' + f.x.toFixed(2) + ' mm';
  }
  return (
    '出板 ' + signed(f.exit) + ' mm · ' + result + ' ' + signed(f.y) + ' mm'
  );
}
export function evaluate(row: Entry) {
  const f = flight(row);
  const matched = f.outcome === row.outcome;
  const error =
    matched && row.mark !== null && f.outcome === 'screen'
      ? Math.abs(f.y - row.mark)
      : null;
  const correct =
    matched &&
    (f.outcome !== 'screen' || (error !== null && error <= tolerance + 1e-10));
  let feedback = '';
  if (f.exit === null) {
    feedback =
      '到板面的间隙只有 ' +
      (edge - Math.abs(row.height)).toFixed(2) +
      ' mm。电子提前撞板，屏上没有光点。把枪口移回中线再试。';
  } else if (f.outcome !== 'screen') {
    feedback =
      '电子已出板，但在无场区沿切线继续偏离，经过屏所在平面时超出 ±20 mm。降低电压再试。';
  } else if (!row.volts) {
    feedback = '板间没有电场，电子沿入射高度直线运动。';
  } else if (correct) {
    feedback =
      '板间是抛物线，出板后沿切线匀速直飞。保持电压不变，比较不同速度下的偏移。';
  } else if (row.mark !== null && Math.abs(row.mark - f.exit) <= tolerance) {
    feedback = '你标的是出板位置。离开电场后竖直速度仍在，电子继续沿切线运动。';
  } else if (
    row.mark !== null &&
    row.height !== 0 &&
    Math.abs(row.mark - (f.y - row.height)) <= tolerance
  ) {
    feedback = '偏移量还要加上枪口高度。纵轴零点在两板中线。';
  } else if (row.mark !== null && (row.mark - row.height) * f.shift < 0) {
    feedback = '电子带负电，受力与电场方向相反，向正极板偏转。';
  } else {
    feedback =
      '板间偏移与电压成正比，与入射速度的平方成反比。屏上坐标为入射高度加 4 倍板间偏移。';
  }
  return { correct, feedback, error, result: f };
}
export function compare(a: Setup, b: Setup) {
  const diffs = (['height', 'volts', 'speed', 'reversed'] as const).filter(
    (k) => a[k] !== b[k],
  );
  if (!diffs.length) {
    return '两组设置相同。对照靶标位置和预测理由，检查是否把出板位置当成了屏上落点。';
  }
  if (diffs.length > 1) {
    return '两组改变了多个条件。恢复一组后只调一项，区分电压、极性、速度与入射高度的作用。';
  }
  if (diffs[0] === 'height') {
    return '枪口高度改变了电子到极板的间隙。对照两束电子能否都离开极板。';
  }
  if (diffs[0] === 'reversed') {
    return a.volts
      ? '交换两板极性，偏转方向反转。比较相对入射线的偏移量。'
      : '两板间电压为零，交换接线不改变轨迹。';
  }
  if (diffs[0] === 'volts') {
    return '同一位置入射，速度一定时，板间偏移随电压增大而增大。先看有没有撞板。';
  }
  return '同一电场中，速度加倍，板间飞行时间减半，未撞板时的出板偏移变为原来的四分之一。';
}
