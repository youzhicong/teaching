import { signed } from '../beam/model';
import { topics } from '../course/catalog';

export interface Setup {
  speed: number;
  field: number;
  outward: boolean;
  powered: boolean;
  height: number;
}
export const detectors = {
  base: '下沿',
  left: '左壁',
  top: '上沿',
  right: '右壁',
};
export type Edge = keyof typeof detectors;
export interface Aim {
  edge: Edge;
  at: number;
}
export interface Entry extends Aim, Setup {
  radius: null | number;
  group: string;
  slot: number;
  reason: string;
}
export const halfWidth = 24;
export const tolerance = 0.3;
export const presets = {
  低速: { speed: 2, field: 4, height: 16, outward: false, powered: true },
  标准: { speed: 4, field: 4, height: 16, outward: false, powered: true },
  弱场: { speed: 4, field: 3, height: 16, outward: false, powered: true },
  更弱场: { speed: 4, field: 2, height: 16, outward: false, powered: true },
} satisfies Record<string, Setup>;
export function setup(s: Setup): Setup {
  const { speed, field, height, outward, powered } = s;
  return { speed, field, height, outward, powered };
}
export function horizontal(edge: Edge) {
  return ['base', 'top'].includes(edge);
}
export function position(s: Setup, m: Aim) {
  if (horizontal(m.edge)) {
    return { x: m.at, y: m.edge === 'base' ? 0 : s.height };
  }
  return { x: m.edge === 'left' ? -halfWidth : halfWidth, y: m.at };
}
export function inRange(s: Setup, m: Aim) {
  if (!Number.isFinite(m.at)) {
    return false;
  }
  return horizontal(m.edge)
    ? Math.abs(m.at) <= halfWidth
    : m.at >= 0 && m.at <= s.height;
}
export function fieldText(s: Setup) {
  if (!s.powered) {
    return '磁场关闭';
  }
  return s.field + ' mT ' + (s.outward ? '⊙ 向外' : '× 向里');
}
export function settings(s: Setup) {
  return [s.speed + ' 万 m/s', fieldText(s), '高 ' + s.height + ' cm'].join(
    ' · ',
  );
}
// 以入口为原点，x 向右，y 向上。速度单位 10⁴ m/s 恰为 cm/μs。
export function flight(s: Setup) {
  const lesson = topics.magpath;
  if (!lesson) {
    throw new Error('缺少带电粒子课的半径模型');
  }
  const sign = s.outward ? 1 : -1;
  if (!s.powered) {
    const hit: Aim = { edge: 'top', at: 0 };
    return { radius: null, sign, angle: 0, hit, duration: s.height / s.speed };
  }
  const r = lesson.read(s.speed, s.field);
  let angle = Math.PI;
  let hit: Aim = { edge: 'base', at: sign * 2 * r };
  // 探测器吸收首次接触的质子。上沿最高 22 cm，小于入口到侧壁的 24 cm。
  if (r >= s.height) {
    angle = Math.asin(s.height / r);
    hit = { edge: 'top', at: sign * r * (1 - Math.cos(angle)) };
  } else if (2 * r > halfWidth) {
    angle = Math.acos(1 - halfWidth / r);
    hit = { edge: s.outward ? 'right' : 'left', at: r * Math.sin(angle) };
  }
  return { radius: r, sign, angle, hit, duration: (angle * r) / s.speed };
}
export function sample(s: Setup, time: number) {
  const f = flight(s);
  const t = Math.min(f.duration, Math.max(0, time));
  const done = t >= f.duration;
  const theta = (f.angle * t) / f.duration;
  const sin = Math.sin(theta);
  const cos = Math.cos(theta);
  const point = { x: 0, y: t * s.speed };
  if (f.radius !== null) {
    point.x = f.sign * f.radius * (1 - cos);
    point.y = f.radius * sin;
  }
  if (done) {
    Object.assign(point, position(s, f.hit));
  }
  const vx = f.sign * sin;
  const vy = cos;
  // 返回速度和入射至碰撞前一瞬的受力单位方向。
  return {
    ...point,
    chord: Math.hypot(point.x, point.y),
    t,
    done,
    vx,
    vy,
    fx: s.powered ? f.sign * vy : 0,
    fy: s.powered ? -sin : 0,
  };
}
export function correction(s: Setup) {
  // 保持入口、板高与速率不变，只调磁场，找到能使质子回到下沿的第一挡。
  for (let field = 2; field <= 10; field += 0.5) {
    const fixed = { ...setup(s), powered: true, field };
    if (flight(fixed).hit.edge === 'base') {
      return fixed;
    }
  }
  throw new Error('超出可复测范围');
}
export function targetText(m: Aim) {
  return (
    detectors[m.edge] +
    (horizontal(m.edge) ? ' x = ' : ' y = ') +
    signed(m.at) +
    ' cm'
  );
}
export function radiusText(r: null | number) {
  return r === null ? '直线运动' : 'r = ' + Number(r.toFixed(2)) + ' cm';
}
export function evidence(s: Setup) {
  const f = flight(s);
  return targetText(f.hit) + ' · ' + radiusText(f.radius);
}
export function prediction(row: Entry) {
  return targetText(row) + ' · ' + radiusText(row.radius);
}
export function evaluate(row: Entry) {
  const f = flight(row);
  const a = position(row, row);
  const b = position(row, f.hit);
  const error = Math.hypot(a.x - b.x, a.y - b.y);
  const markOK = row.edge === f.hit.edge && error <= tolerance + 1e-9;
  const radiusOK =
    f.radius === null
      ? row.radius === null
      : row.radius !== null && Math.abs(row.radius - f.radius) <= 0.05 + 1e-9;
  const correct = markOK && radiusOK;
  const hints: string[] = [];
  if (f.radius === null) {
    hints.push('关闭磁场后洛伦兹力为零，质子沿入射方向直飞上沿。');
  } else {
    if (a.x * b.x < 0) {
      hints.push('质子带正电。初速向上时，磁场向里则向左偏，向外则向右偏。');
    }
    if (row.radius === null) {
      hints.push('这里速度与磁场垂直，质子会受到洛伦兹力，沿圆弧运动。');
    }
    if (f.hit.edge === 'base') {
      if (row.radius !== null && Math.abs(row.radius - 2 * f.radius) <= 0.05) {
        hints.push('你填的是直径。只有走完半圆，入口到撞点的距离才等于 2r。');
      } else if (
        !markOK &&
        Math.abs(Math.abs(row.at) - f.radius) <= tolerance &&
        row.edge === 'base'
      ) {
        hints.push('半径只到圆心。沿下沿再走一个半径才到撞点。');
      } else {
        hints.push('质子走完半圆，入口与撞点间距等于直径，半径为间距的一半。');
      }
    } else if (f.hit.edge === 'top') {
      hints.push(
        '圆弧在最高点之前或恰在最高点触及上沿，不能把水平距离当直径。',
      );
    } else {
      hints.push('轨迹最高点低于上沿，但直径超过 24 cm，质子先到侧壁。');
    }
    if (!radiusOK && f.hit.edge !== 'base') {
      const chord = Math.hypot(b.x, b.y);
      if (row.radius !== null && Math.abs(row.radius - chord / 2) <= 0.05) {
        hints.push('你算的是弦长的一半。点“画半径”对照弦和半径。');
      } else {
        hints.push('用 r = mv/(qB) 计算完整圆的半径。');
      }
    }
  }
  return {
    correct,
    markOK,
    radiusOK,
    error,
    feedback: hints.join(''),
    result: f,
  };
}
export function verdict(row: Entry) {
  const { correct, markOK, radiusOK } = evaluate(row);
  if (correct) {
    return '预测相符';
  }
  if (markOK) {
    return '撞点正确，核对半径';
  }
  if (radiusOK) {
    return '半径正确，核对撞点';
  }
  return '撞点和半径都需复测';
}
export function compare(a: Setup, b: Setup) {
  const diff = (
    ['speed', 'height', 'outward', 'powered', 'field'] as const
  ).filter((k) => a[k] !== b[k]);
  if (!diff.length) {
    return '条件相同。核对两组的靶标、半径和预测理由。';
  }
  if (diff.length > 1) {
    return '两组改变了多个条件。恢复原条件后只改一项再比较。';
  }
  if (diff[0] === 'powered') {
    return '关闭磁场后轨迹变直。磁场力改变速度方向，不改变速率。';
  }
  if (!a.powered) {
    return '两组均关闭磁场，质子沿直线运动。';
  }
  if (diff[0] === 'height') {
    return '改变上沿位置不改变圆轨道半径，但可能使质子提前被探测器吸收。';
  }
  if (diff[0] === 'outward') {
    return '磁场反向，左右偏转互换。半径和到达探测器的用时不变。';
  }
  if (diff[0] === 'field') {
    return '同一速率下，磁场越弱，半径越大。注意哪一面最先截住轨迹。';
  }
  if ([a, b].every((s) => flight(s).hit.edge === 'base')) {
    return '两组都走完半圆。速率越大半径越大，但用时相同，均为半个回旋周期。';
  }
  return '同一磁场下半径与速率成正比。提前撞壁时，不能用飞行时间直接比较周期。';
}
