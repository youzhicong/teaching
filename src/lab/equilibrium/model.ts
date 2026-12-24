export interface Setup {
  k: number;
  addA: number;
  addB: number;
  volume: number;
  catalyst: boolean;
}
export const directions = {
  forward: '正向移动',
  reverse: '逆向移动',
  stay: '不移动',
};
export type Direction = keyof typeof directions;
export interface Entry extends Setup {
  group: string;
  prediction: Direction;
  answer: number;
  reason: string;
}
export const constants = [0.5, 1, 2, 4];
export function fresh(scene: string): Setup {
  return {
    k: scene === 'equilibriumconstant' ? 1 : 2,
    addA: 0.6,
    addB: 0,
    volume: 1,
    catalyst: false,
  };
}
function onScale(value: number, factor: number) {
  return (
    Number.isFinite(value) &&
    Math.abs(value * factor - Math.round(value * factor)) < 1e-9
  );
}
export function isSetup(s: Setup) {
  return (
    constants.includes(s.k) &&
    typeof s.catalyst === 'boolean' &&
    [s.addA, s.addB].every((n) => onScale(n, 20) && n >= 0 && n <= 1.5) &&
    onScale(s.volume, 10) &&
    s.volume >= 1 &&
    s.volume <= 2
  );
}

// 原平衡 A + B 共 1.50 mol。理想一级反应在扰动后按指数规律趋近新平衡。
// -1 表示操作前，0 表示混合瞬间，null 单独取极限，避免把有限时间当平衡。
export function sample(s: Setup, time: null | number) {
  const before = time !== null && time < 0;
  const volume = before ? 1 : s.volume;
  const total = (1.5 + (before ? 0 : s.addA + s.addB)) / volume;
  const end = (total * s.k) / (1 + s.k);
  const initial = ((1.5 * s.k) / (1 + s.k) + s.addB) / volume;
  const rate = (!before && s.catalyst ? 1.8 : 0.6) / (1 + s.k);
  let b = end;
  if (!before && time !== null) {
    b = end + (initial - end) * Math.exp(-rate * (1 + s.k) * time);
  }
  const a = total - b;
  return { a, b, volume, q: b / a, forward: rate * s.k * a, reverse: rate * b };
}

export function direction(s: Setup): Direction {
  const diff = sample(s, 0).q - s.k;
  if (Math.abs(diff) < 1e-10) {
    return 'stay';
  }
  return diff < 0 ? 'forward' : 'reverse';
}

export function evaluate(r: Entry) {
  const now = sample(r, 0);
  const end = sample(r, null);
  const dir = direction(r);
  const amount = Math.abs(end.b - r.answer) <= 0.005 + 1e-10;
  let feedback = '';
  if (dir === 'reverse') {
    feedback =
      '操作瞬间 Q 大于 K，随后 B 的浓度下降。要从混合瞬间开始判断，不能只看加料前后。';
  } else if (dir === 'forward') {
    feedback = '操作后 Q 小于 K，正速率大于逆速率，B 逐渐增多。';
  } else if (r.volume > 1 && !r.addA && !r.addB) {
    feedback =
      '两种浓度同比例降低，Q 不变。对这个 1∶1 反应，稀释不改变平衡组成比。';
  } else if (r.catalyst) {
    feedback = '催化剂同时增大正逆速率，K 不变。原本平衡的体系仍然平衡。';
  } else {
    feedback = '正逆速率相等，反应仍在进行。浓度比等于 K，两种浓度不必相等。';
  }
  if (!amount) {
    if (Math.abs(r.answer - now.b) <= 0.005 + 1e-10) {
      feedback += '你记录的是操作瞬间的浓度。';
    } else {
      feedback += '用总浓度乘 K/(1+K)，注意最终体积。';
    }
  }
  return { correct: amount && r.prediction === dir, feedback };
}

export function compare(a: Entry, b: Entry) {
  const changed = (['k', 'addA', 'addB', 'volume', 'catalyst'] as const).filter(
    (key) => a[key] !== b[key],
  );
  if (!changed.length) {
    return '实验条件相同，比较两组预测和判断依据。';
  }
  if (changed.length === 1 && changed.includes('catalyst')) {
    return direction(a) === 'stay'
      ? '两组都保持平衡。加催化剂后，正逆速率同时增大，浓度不变。'
      : '催化剂只改变到达平衡的快慢。拖到 t = 1 比较，再看两条曲线的终点。';
  }
  if (changed.length === 1 && changed.includes('volume')) {
    return '两组用水量不同。Q 和移动方向相同，但体积越大，新平衡浓度越低。';
  }
  const signs = [direction(a), direction(b)];
  if (
    a.k === b.k &&
    a.volume === b.volume &&
    Math.abs(a.addA + a.addB - b.addA - b.addB) < 1e-9 &&
    signs.includes('forward') &&
    signs.includes('reverse')
  ) {
    return '两组总量、体积和 K 相同，终点相同。操作瞬间的 Q 分别在 K 两侧，所以移动方向相反。';
  }
  if (changed.length === 1) {
    return '只改变了一项条件。先比较 Q 与 K，再观察浓度从操作瞬间到新平衡怎样变化。';
  }
  return '两组改变了多项条件。可以恢复一组条件，只改变加料种类或催化剂再验证。';
}
