import { numberText } from '../course/topic';

export type Stand = 'lens' | 'screen' | 'source';
export type Mask = 'closed' | 'lower' | 'open' | 'upper';
export const masks: Record<Mask, string> = {
  open: '无遮挡',
  upper: '遮上半片',
  lower: '遮下半片',
  closed: '全部遮住',
};
export const stands: Record<Stand, string> = {
  source: '光源',
  lens: '透镜',
  screen: '光屏',
};
export const exercises = [
  ['自由调焦', '移动光屏，在哪里能接到清晰的倒像？再移动透镜试试。'],
  ['寻找等大像', '移动光源和光屏，怎样得到与发光字母等大的实像？'],
  ['遮挡透镜', '遮住上半片透镜，光屏上的字母会缺一半吗？'],
  ['调节高度', '屏上的字母为什么缺了一块？试着让完整的像回到中央。'],
  ['观察虚像', '光源在焦点以内时，为什么来回移动光屏也找不到清晰的像？'],
  ['测未知焦距', '找到清晰的像，读出物距和像距，算出这片透镜的焦距。'],
] as const;
export const mystery = 5;
export interface Measurement {
  u: number;
  v: number;
  f: number;
}
export interface Rail {
  task: number;
  f: number;
  source: number;
  lens: number;
  screen: number;
  rise: number;
  lift: number;
  mask: Mask;
  rays: boolean;
  virtual?: boolean;
  answer?: Measurement;
}
export const maximum = 100;
export const separation = 5;
export const screenHalf = 6;
export const sourceHalf = 2;
export const radius = 3;
export function initialRail(task = 0): Rail {
  const r: Rail = {
    task,
    source: 20,
    lens: 50,
    screen: 76,
    f: 10,
    mask: 'open',
    rise: 0,
    lift: 0,
    rays: true,
  };
  switch (task) {
    case 1:
      return { ...r, source: 35, screen: 80 };
    case 2:
      return { ...r, source: 30, screen: 70 };
    case 3:
      return { ...r, source: 30, screen: 70, rise: 3, lift: 3 };
    case 4:
      return { ...r, source: 42 };
    case mystery:
      return { ...r, source: 26, screen: 86, f: 12, rays: false };
    default:
      return r;
  }
}
export function limits(r: Rail, stand: Stand): [number, number] {
  switch (stand) {
    case 'lens':
      return [r.source + separation, r.screen - separation];
    case 'screen':
      return [r.lens + separation, maximum];
    case 'source':
      return [0, r.lens - separation];
  }
}
export function place(
  r: Rail,
  stand: Stand,
  position: number,
  height?: number,
): Rail {
  const [low, high] = limits(r, stand);
  if (!Number.isFinite(position)) {
    return r;
  }
  const clip = (n: number, min: number, max: number) =>
    Math.max(min, Math.min(max, Math.round(n * 2) / 2));
  const next = { ...r, [stand]: clip(position, low, high) };
  if (stand !== 'lens' && height !== undefined && Number.isFinite(height)) {
    next[stand === 'source' ? 'rise' : 'lift'] = clip(height, -4, 4);
  }
  if (
    next[stand] === r[stand] &&
    next.rise === r.rise &&
    next.lift === r.lift
  ) {
    return r;
  }
  return { ...next, answer: undefined };
}

// 像距保留符号，物体在焦面时不把无穷远当成可用读数。
export function conjugate(u: number, screen: number, f: number) {
  const v = u === f ? null : (u * f) / (u - f);
  const offset = v !== null && v > 0 ? screen - v : null;
  return {
    v,
    offset,
    focused: offset !== null && Math.abs(offset) <= 0.250001,
  };
}
// 近轴薄透镜。光线从高度 y 出发，在透镜处经过高度 h，折射后继续传播 d。
export function ray(y: number, h: number, u: number, f: number, d: number) {
  return h + d * ((h - y) / u - h / f);
}
export function pupil(mask: Mask): [number, number] {
  switch (mask) {
    case 'closed':
      return [0, 0];
    case 'lower':
      return [0, radius];
    case 'upper':
      return [-radius, 0];
    default:
      return [-radius, radius];
  }
}
export function observe(r: Rail) {
  const u = r.lens - r.source;
  const s = r.screen - r.lens;
  const { v, offset, focused } = conjugate(u, s, r.f);
  const m = v === null ? null : -v / u;
  const out = v !== null && v > maximum - r.lens + 0.25;
  const [a, b] = pupil(r.mask);
  const low =
    Math.min(
      ray(r.rise + sourceHalf, a, u, r.f, s),
      ray(r.rise + sourceHalf, b, u, r.f, s),
    ) - r.lift;
  const high =
    Math.max(
      ray(r.rise - sourceHalf, a, u, r.f, s),
      ray(r.rise - sourceHalf, b, u, r.f, s),
    ) - r.lift;
  const missed = low >= screenHalf || high <= -screenHalf;
  const clipped = low < -screenHalf - 1e-6 || high > screenHalf + 1e-6;
  const covered = r.mask === 'closed';
  const measurable = focused && !covered && !clipped;
  const centered = Math.abs((r.rise * s) / u + r.lift) < 0.01;
  let nature = '像在无穷远';
  if (v !== null && v < 0) {
    nature = '正立放大虚像';
  } else if (v !== null) {
    nature = '倒立等大实像';
    if (u > 2 * r.f) {
      nature = '倒立缩小实像';
    } else if (u < 2 * r.f) {
      nature = '倒立放大实像';
    }
  }
  let state = '离焦 · 光斑模糊';
  if (covered) {
    state = '光路被遮断';
  } else if (missed) {
    state = '光斑偏离屏面';
  } else if (u <= r.f) {
    state = '屏上没有清晰像';
  } else if (focused) {
    state = '清晰完整';
    if (clipped) {
      state = '已对焦 · 像不完整';
    } else if (r.mask !== 'open') {
      state = '清晰完整 · 亮度降低';
    } else if (!centered) {
      state = '清晰 · 偏离中央';
    }
  }
  return {
    u,
    s,
    v,
    m,
    canCompare: v !== null && v < 0 && !covered && r.task !== mystery,
    offset,
    focused,
    measurable,
    centered,
    out,
    clipped,
    missed,
    nature,
    state,
  };
}
export function cm(value: number) {
  return numberText(Number(value.toFixed(2))) + ' cm';
}
export function explain(r: Rail) {
  const t = observe(r);
  if (r.mask === 'closed') {
    return '透镜被完全遮挡。去掉挡板，再用半片挡板做一次对照。';
  }
  if (t.v === null) {
    return '每个物点发出的光经透镜后各自成为平行光束，有限距离的光屏接不到清晰像。';
  }
  if (t.v < 0) {
    return (
      '虚像在透镜左侧 ' +
      cm(-t.v) +
      ' 处。虚线是出射光线的反向延长线，右侧光屏接不到这个像。'
    );
  }
  if (t.out) {
    return (
      '理想像面在 ' +
      cm(r.lens + t.v) +
      ' 刻度，超出了导轨。试着增大物距，或将装置整体左移。'
    );
  }
  if (!t.focused) {
    return (
      '把光屏向' +
      ((t.offset ?? 0) > 0 ? '左' : '右') +
      '移，靠近 ' +
      cm(r.lens + t.v) +
      ' 刻度。像距从透镜中心量起。'
    );
  }
  if (t.clipped || !t.centered) {
    if ((t.s * sourceHalf) / t.u > screenHalf) {
      return '像比光屏还大。增大物距，再调焦，看看能否接到完整的像。';
    }
    return '已经对焦。将光源和光屏中心调到透镜主轴的高度，观察像的位置。';
  }
  if (r.mask !== 'open') {
    return '每个物点仍有光线通过另一半透镜。像保持完整，透过的光减少了。';
  }
  return '对焦时屏距接近像距。比较物距与两倍焦距，观察像的大小如何变化。';
}
export function evaluate(r: Rail): { estimate?: number; note: string } {
  const t = observe(r);
  if (!r.answer || !t.measurable) {
    return { note: '' };
  }
  const { u, v, f } = r.answer;
  if (Math.abs(u - t.u) > 0.01) {
    return { note: '再量物距，用透镜刻度减去光源刻度。' };
  }
  if (Math.abs(v - t.s) > 0.01) {
    return { note: '再量像距，用光屏刻度减去透镜刻度。' };
  }
  const estimate = (u * v) / (u + v);
  if (Math.abs(f - estimate) > 0.050001) {
    return { note: '读数正确。用物距与像距的乘积除以两者之和，再算一次。' };
  }
  return {
    estimate,
    note: '测量正确 · 计算值 ' + cm(estimate) + '，标称焦距 ' + cm(r.f),
  };
}
export function assess(r: Rail) {
  return evaluate(r).note;
}
