import { MathUtils, Vector3 } from 'three';

export const molecules = {
  co2: {
    name: '二氧化碳',
    formula: 'CO₂',
    center: 'C',
    end: 'O',
    angle: 180,
    count: 2,
    dir: 1,
  },
  water: {
    name: '水',
    formula: 'H₂O',
    center: 'O',
    end: 'H',
    angle: 104.5,
    count: 2,
    dir: -1,
  },
  ammonia: {
    name: '氨',
    formula: 'NH₃',
    center: 'N',
    end: 'H',
    angle: 107,
    count: 3,
    dir: -1,
  },
} as const;
export type Kind = keyof typeof molecules;
export type Direction = -1 | 0 | 1;
export interface Setup {
  kind: Kind;
  angle: number;
  directions: Direction[];
}
export interface Entry extends Setup {
  group: string;
  slot: number;
  reason: string;
  polar: boolean;
  estimate: null | number;
}
export function fresh(kind: Kind, blank = false): Setup {
  const m = molecules[kind];
  return {
    kind,
    angle: m.angle,
    directions: Array.from({ length: m.count }, () => (blank ? 0 : m.dir)),
  };
}
export function setup(s: Setup): Setup {
  return { kind: s.kind, angle: s.angle, directions: [...s.directions] };
}
export function maximum(k: Kind) {
  return k === 'ammonia' ? 120 : 180;
}
export function distorted(k: Kind) {
  return k === 'co2' ? 120 : maximum(k);
}
export function shape(s: Setup) {
  if (s.kind === 'ammonia') {
    return s.angle === 120 ? '平面三角形' : '三角锥形';
  }
  return s.angle === 180 ? '直线形' : '折线形';
}
export function settings(s: Setup) {
  return molecules[s.kind].formula + ' · ' + shape(s) + ' · ' + s.angle + '°';
}
// 每根键等长。氨的三个氢在水平面上相隔 120°，任意两根键的点积为 cos θ。
export function axes(kind: Kind, angle: number) {
  const theta = MathUtils.degToRad(angle);
  if (kind !== 'ammonia') {
    const x = Math.sin(theta / 2);
    const y = angle === 180 ? 0 : -Math.cos(theta / 2);
    return [new Vector3(-x, y, 0), new Vector3(x, y, 0)];
  }
  const h =
    angle === 120 ? 0 : Math.sqrt(Math.max(0, (1 + 2 * Math.cos(theta)) / 3));
  const r = Math.sqrt(1 - h * h);
  return [
    new Vector3((-r * Math.sqrt(3)) / 2, -h, -r / 2),
    new Vector3((r * Math.sqrt(3)) / 2, -h, -r / 2),
    new Vector3(0, -h, r),
  ];
}
export function cycle(s: Setup, i: number) {
  const next = setup(s);
  const v = next.directions[i];
  if (v === undefined) {
    return next;
  }
  if (!v) {
    next.directions[i] = 1;
  } else {
    next.directions[i] = v === 1 ? -1 : 0;
  }
  return next;
}
export function label(kind: Kind, d: Direction) {
  const m = molecules[kind];
  if (!d) {
    return '未画';
  }
  return d === 1 ? m.center + ' → ' + m.end : m.end + ' → ' + m.center;
}
export function chain(s: Setup) {
  const points = [new Vector3()];
  const sum = new Vector3();
  for (const [i, v] of axes(s.kind, s.angle).entries()) {
    sum.addScaledVector(v, s.directions[i] ?? 0);
    points.push(sum.clone());
  }
  const magnitude = sum.length() < 1e-9 ? 0 : sum.length();
  const complete =
    s.directions.length === molecules[s.kind].count &&
    Array.from(s.directions).every((d) => [-1, 1].includes(d));
  return { points, sum, magnitude, complete, polar: magnitude > 0 };
}
export function word(polar: boolean) {
  return polar ? '极性' : '非极性';
}
export function evidence(s: Setup) {
  const t = chain(s);
  if (!t.complete) {
    return '未画全 · 仅显示已画箭头';
  }
  return (
    (t.polar ? '未抵消' : '完全抵消') + ' · 合量 ' + t.magnitude.toFixed(2)
  );
}
export function prediction(r: Entry) {
  return word(r.polar) + (r.estimate === null ? '' : ' · 合量 ' + r.estimate);
}
export const explanation: Record<Kind, string> = {
  co2: '两个碳氧键均有极性，等大反向，合量为零。',
  water: '两个氢氧键的横向分量抵消，沿角平分线仍有合量。',
  ammonia: '三个水平分量抵消，沿锥轴的分量同向相加。',
};
export function evaluate(row: Entry) {
  const ref = fresh(row.kind);
  const target = chain(ref);
  const trial = chain(row);
  const angleOK = row.angle === ref.angle;
  const wrong = ref.directions.flatMap((d, i) =>
    d === row.directions[i] ? [] : [i + 1],
  );
  const arrowsOK = trial.complete && !wrong.length;
  const claimOK = row.polar === target.polar;
  const estimateOK =
    row.estimate === null ||
    Math.abs(row.estimate - target.magnitude) <= 0.05 + 1e-9;
  const correct = angleOK && arrowsOK && claimOK && estimateOK;
  const hints: string[] = [];
  if (!angleOK) {
    if (row.kind === 'water') {
      hints.push('氧有两对孤电子，水为折线形，键角约 104.5°。');
    } else if (row.kind === 'ammonia') {
      hints.push('氮有一对孤电子，氨为三角锥形，键角约 107°。');
    } else {
      hints.push('CO₂ 应为直线形，两条 C=O 键夹角为 180°。');
    }
  }
  if (!arrowsOK) {
    const dir = label(row.kind, molecules[row.kind].dir);
    const subject = wrong.length
      ? '复核第 ' + wrong.join('、') + ' 根箭头'
      : '复核箭头数量';
    hints.push(subject + '，电子云偏向应为 ' + dir + '。');
    if (trial.complete && Math.abs(trial.magnitude - target.magnitude) < 1e-8) {
      hints.push('合量大小相同也要核对方向。');
    }
  }
  if (!claimOK || correct) {
    hints.push(explanation[row.kind]);
  }
  if (
    !estimateOK &&
    row.estimate !== null &&
    trial.complete &&
    Math.abs(row.estimate - trial.magnitude) <= 0.05
  ) {
    hints.push('估计值符合你画的图，请按常见模型重新合成。');
  } else if (!estimateOK && row.estimate === 0) {
    hints.push('投影闭合时，换个视角检查垂直于屏幕的分量。');
  } else if (!estimateOK) {
    hints.push('用首尾相接后的起终点距离，不能直接相加箭头长度。');
  }
  return {
    angleOK,
    arrowsOK,
    claimOK,
    estimateOK,
    correct,
    trial,
    target,
    feedback: hints.join(''),
  };
}
export function verdict(r: Entry) {
  const e = evaluate(r);
  if (e.correct) {
    return '构型与判断相符';
  }
  if (!e.angleOK || !e.arrowsOK) {
    return e.claimOK ? '判断正确，模型待修正' : '模型与判断待修正';
  }
  return e.claimOK ? '重新核算合量' : '重新判断分子极性';
}
export function compare(a: Entry, b: Entry) {
  if (a.kind !== b.kind) {
    return '比较空间构型与箭头是否抵消。不同分子的单位箭头不能用来比较实际偶极矩大小。';
  }
  const different = a.directions.some((d, i) => d !== b.directions[i]);
  if (a.angle !== b.angle) {
    if (different) {
      return '两组的键角和偏向都不同。先统一箭头，再只改变键角。';
    }
    if (!evaluate(a).arrowsOK) {
      return '两组箭头相同，但偏向有误。先修正箭头再比较构型。';
    }
    if (a.kind === 'ammonia') {
      return '把三角锥压平到 120° 会使三个箭头抵消。恢复锥形后观察轴向合量。';
    }
    return '两根等长的键偏向箭头只有在夹角为 180° 时才完全抵消。';
  }
  if (different) {
    return '键角相同，逐根对照箭头。全部反向时，合量大小也可能不变。';
  }
  return '两组模型相同。核对学生的判断和理由，再转动模型检验投影。';
}
