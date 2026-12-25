import { signed } from '../beam/model';
import { topics } from '../course/catalog';

export interface Setup {
  radius: number;
  tension: number;
  angle: number;
  level: number;
}
export interface Marks {
  outer: number;
  inner: number;
}
export interface Entry extends Marks, Setup {
  group: string;
  slot: number;
  estimate: number;
  answer: number;
  reason: string;
}
export const presets = {
  标准管: { radius: 0.5, tension: 72, angle: 0, level: 55 },
  细管: { radius: 0.3, tension: 72, angle: 0, level: 55 },
  粗管: { radius: 1, tension: 72, angle: 0, level: 55 },
  直角: { radius: 0.5, tension: 72, angle: 90, level: 55 },
  疏水管: { radius: 0.5, tension: 72, angle: 120, level: 55 },
} satisfies Record<string, Setup>;
export function setup(s: Setup): Setup {
  const { radius, tension, angle, level } = s;
  return { radius, tension, angle, level };
}
export const tolerance = 0.5;
export const range = 150;
export function tick(v: number) {
  return Math.min(range, Math.max(0, Math.round(v * 2) / 2));
}
export function wetting(s: Setup) {
  if (s.angle === 90) {
    return 0;
  }
  return Math.cos((s.angle * Math.PI) / 180);
}
// 复用原课在完全润湿下的平衡高度，接触角在液相内测量。
export function rise(s: Setup) {
  const topic = topics.capillary;
  if (!topic) {
    throw new Error('未找到毛细管课例');
  }
  return topic.read(s.radius, s.tension) * wetting(s);
}
export function reference(s: Setup) {
  return rise({ ...setup(s), radius: 0.5, angle: 0 });
}
export function aligned(s: Setup, offset = 0): Marks {
  return {
    outer: tick(s.level + offset),
    inner: tick(s.level + rise(s) + offset),
  };
}
export function difference(m: Marks) {
  return m.inner - m.outer;
}
export function settings(s: Setup) {
  return (
    'r ' +
    s.radius.toFixed(1) +
    ' mm · ' +
    s.tension +
    ' mN/m · ' +
    s.angle +
    '°'
  );
}
export function evidence(s: Setup) {
  const h = rise(s);
  if (!h) {
    return '持平 · h = 0.00 mm';
  }
  return (h > 0 ? '上升' : '下降') + ' · h = ' + signed(h) + ' mm';
}
export function prediction(row: Entry) {
  return (
    '预测 ' + signed(row.estimate) + ' · 实测填 ' + signed(row.answer) + ' mm'
  );
}
export function evaluate(row: Entry) {
  const h = rise(row);
  const delta = difference(row);
  const inside = row.inner - row.level - h;
  const outside = row.outer - row.level;
  const error = row.answer - h;
  const outerOK = Math.abs(outside) <= tolerance;
  const innerOK = Math.abs(inside) <= tolerance + 1e-9;
  const readOK = Math.abs(row.answer - delta) < 0.051;
  const estimateOK = Math.abs(row.estimate - h) <= tolerance + 1e-9;
  const measureOK = outerOK && innerOK && readOK;
  const hints: string[] = [];
  if (!outerOK && !innerOK && Math.abs(inside - outside) <= tolerance) {
    hints.push('两线同向偏移，差值接近正确。要分别对准两个液面。');
  } else {
    if (!outerOK) {
      hints.push('外标对准槽中远离管壁的平液面。');
    }
    if (!innerOK) {
      if (row.angle === 90) {
        hints.push('管内外齐平，两标应等高。');
      } else if (h > 0) {
        hints.push('内标对准 B 管凹液面的最低点。');
      } else {
        hints.push('内标对准 B 管凸液面的最高点。');
      }
    }
  }
  if (!readOK) {
    if (Math.abs(row.answer - row.inner) < 0.051) {
      hints.push('只填了内标读数，还要减去外标。');
    } else if (Math.abs(row.answer + delta) < 0.051) {
      hints.push('检查正负号。用内标减外标，下降为负。');
    } else {
      hints.push('按内标减外标重新计算。');
    }
  }
  if (!estimateOK) {
    if (Math.abs(h) > 2 && Math.abs(row.estimate - h / 2) <= tolerance) {
      hints.push('预测约为理论值的一半。检查是否把内径当成了半径。');
    } else if (h < 0 && row.estimate >= 0) {
      hints.push('接触角大于 90°，表面张力沿管壁的分量向下。');
    } else if (!h) {
      hints.push('接触角为 90°，表面张力没有竖直分量。');
    } else {
      hints.push('预测时核对内半径和接触角的余弦。');
    }
  }
  if (!hints.length) {
    hints.push('两标读数与计算相符。改变槽内液位，看看高度差是否变化。');
  }
  return {
    outerOK,
    innerOK,
    readOK,
    estimateOK,
    measureOK,
    correct: measureOK && estimateOK,
    error,
    delta,
    h,
    feedback: hints.join(''),
  };
}
export function verdict(row: Entry) {
  const e = evaluate(row);
  if (!e.outerOK || !e.innerOK) {
    return '重新对准游标';
  }
  if (!e.readOK) {
    return '重新计算高度差';
  }
  if (!e.estimateOK) {
    return '测量正确，复核预测';
  }
  return '预测与测量相符';
}
export function compare(a: Entry, b: Entry) {
  const diff = (['level', 'angle', 'radius', 'tension'] as const).filter(
    (k) => a[k] !== b[k],
  );
  if (diff.length > 1) {
    return '两组同时改变了多个条件。恢复一组，固定其他条件再测。';
  }
  if (!diff.length) {
    if (![a, b].every((r) => evaluate(r).measureOK)) {
      return '条件相同。对照两组的标线位置和减法，排查读数偏差。';
    }
    return '条件相同。核对两次读数与预测，讨论半毫米读尺精度的影响。';
  }
  if (diff[0] === 'level') {
    return '槽内液面升降，管内液面随之移动。平衡高度差 h 不变。';
  }
  if (diff[0] === 'angle') {
    return '接触角改变时，竖直分量随 cos θ 改变。跨过 90°，上升变为下降。';
  }
  if (a.angle === 90) {
    return '接触角为 90°，两组管内外都齐平。';
  }
  if (diff[0] === 'radius') {
    return '其他条件相同，管越细，液面高度差的绝对值越大。两组 r × h 应相等。';
  }
  return '同半径、同接触角下，高度差的绝对值与表面张力成正比。';
}
