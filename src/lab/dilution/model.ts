import { dissociationDegree } from '../course/reactionTopics';
import { numberText } from '../course/topic';

export interface Step {
  kind: 'remove' | 'water';
  ml: number;
}
export interface Setup {
  stock: number;
  target: number;
  steps: Step[];
}

export const trends = ['增大', '不变', '减小'] as const;
export type Trend = (typeof trends)[number];
export interface Entry extends Setup {
  group: string;
  answer: number;
  trend: Trend;
  reason: string;
}
export const maxSteps = 60;
export const originalVolume = 10;
const maxFactor = 20;
const epsilon = 1e-9;
export function fresh(): Setup {
  return { stock: 10, target: 5, steps: [] };
}
export function show(value: number) {
  return numberText(value);
}
export function targetVolume(s: Setup) {
  return s.target * originalVolume;
}
export function summary(step: Step) {
  const verb = step.kind === 'water' ? '加水' : '取出混合液';
  return verb + ' ' + step.ml + ' mL';
}
// 每步后视为已混匀。取出一部分溶液会等比例带走溶质，只有加水才会改变浓度。
function advance(volume: number, factor: number, step: Step) {
  if (step.kind === 'water') {
    const next = volume + step.ml;
    return { volume: next, factor: (factor * next) / volume };
  }
  return { volume: volume - step.ml, factor };
}
export function snapshot(s: Setup) {
  let volume = originalVolume;
  let factor = 1;
  for (const step of s.steps) {
    ({ volume, factor } = advance(volume, factor, step));
  }
  const concentration = s.stock / factor;
  const degree = dissociationDegree(s.stock, factor);
  // 总体积和实际稀释倍数都受课例范围限制，取液后可再加水的上限会降低。
  const limit = Math.min(
    200,
    Math.floor((volume * maxFactor) / factor + epsilon),
  );
  return {
    volume,
    factor,
    concentration,
    degree,
    hydrogen: (concentration * degree) / 100,
    amount: concentration * volume,
    limit,
  };
}
export function valid(s: unknown): s is Setup {
  if (!s || typeof s !== 'object') {
    return false;
  }
  const { stock, target, steps } = s as Setup;
  if (
    !Number.isInteger(stock) ||
    stock < 1 ||
    stock > 50 ||
    !Number.isInteger(target) ||
    target < 2 ||
    target > maxFactor ||
    !Array.isArray(steps) ||
    steps.length > maxSteps
  ) {
    return false;
  }
  let volume = originalVolume;
  let factor = 1;
  for (const step of steps) {
    if (
      !step ||
      !['remove', 'water'].includes(step.kind) ||
      !Number.isInteger(step.ml) ||
      step.ml < 1
    ) {
      return false;
    }
    ({ volume, factor } = advance(volume, factor, step));
    if (
      volume < originalVolume ||
      volume > 200 ||
      factor > maxFactor + epsilon
    ) {
      return false;
    }
  }
  return true;
}
export function move(s: Setup, volume: number): Setup {
  const current = snapshot(s);
  if (
    !Number.isInteger(volume) ||
    volume < originalVolume ||
    volume > current.limit ||
    volume === current.volume ||
    s.steps.length >= maxSteps
  ) {
    return s;
  }
  const change = volume - current.volume;
  const step: Step = {
    kind: change > 0 ? 'water' : 'remove',
    ml: Math.abs(change),
  };
  return { ...s, steps: [...s.steps, step] };
}
export function original(s: Setup): Setup {
  return { stock: s.stock, target: s.target, steps: [] };
}
export function standard(s: Setup) {
  return move(original(s), targetVolume(s));
}
export function status(s: Setup) {
  const { volume, factor } = snapshot(s);
  const atLine = volume === targetVolume(s);
  const correct = Math.abs(factor - s.target) < epsilon;
  const lost = s.steps.some((step) => step.kind === 'remove');
  if (atLine && correct) {
    return '配制达标。加水后电离比例增大，但单位体积内的 H⁺ 减少。';
  }
  if (lost) {
    if (atLine) {
      return '液面回到刻线，浓度仍偏低。取液也带走了溶质，剩下的溶液浓度不变。';
    }
    return '取液会带走溶质，只靠加水无法同时达到目标体积和浓度。请重新取原液。';
  }
  if (volume > targetVolume(s)) {
    return (
      '超过刻线。目标是总体积 ' +
      targetVolume(s) +
      ' mL，包含原液的 10 mL。试着取出多余混合液，再核对浓度。'
    );
  }
  return (
    '还差 ' +
    (targetVolume(s) - volume) +
    ' mL 水。稀释倍数看总体积与原液体积之比。'
  );
}
export function evaluate(s: Setup, answer: number, trend: Trend) {
  const { degree, factor, volume } = snapshot(s);
  const degreeOK =
    Number.isFinite(answer) &&
    answer >= 0 &&
    Math.abs(answer - degree) <= 0.005 + epsilon;
  const trendOK = trend === (factor > 1 ? '减小' : '不变');
  const goalOK =
    volume === targetVolume(s) && Math.abs(factor - s.target) < epsilon;
  let hint = '';
  if (!degreeOK) {
    if (Math.abs(answer - degree / 100) <= 0.005) {
      hint = '注意将小数换成百分数。';
    } else if (
      factor > 1 &&
      Math.abs(answer - dissociationDegree(s.stock, 1)) <= 0.005 + epsilon
    ) {
      hint = '你用的是原液浓度，请代入操作后的实际浓度。';
    } else if (
      !goalOK &&
      Math.abs(answer - dissociationDegree(s.stock, s.target)) <=
        0.005 + epsilon
    ) {
      hint = '这是目标电离度，请按实际浓度重算。';
    } else {
      hint = '用实际浓度 c 代入 Kₐ = cα²/(1−α)。';
    }
  }
  if (!trendOK) {
    hint +=
      factor > 1
        ? 'c(H⁺) = cα，要同时考虑浓度和电离度。'
        : '尚未加水，浓度没有改变。';
  }
  return {
    degreeOK,
    trendOK,
    goalOK,
    pass: degreeOK && trendOK && goalOK,
    message: hint + status(s),
  };
}
export function compare(a: Setup, b: Setup) {
  if (a.stock !== b.stock || a.target !== b.target) {
    return '原液浓度或目标不同。用相同起点复测，才能单独比较操作的影响。';
  }
  const x = snapshot(a);
  const y = snapshot(b);
  const same = Math.abs(x.factor - y.factor) < epsilon;
  if (x.volume === y.volume && !same) {
    return '液面一样高，实际浓度却不同。比较剩余溶质的量，看看哪一步带走了弱酸。';
  }
  if (same && x.volume !== y.volume) {
    return '两组体积不同，浓度和电离度却相同。取出混匀液只改变剩余溶液的量。';
  }
  if (same) {
    return '终态相同。比较加水步骤和两组预测，检查是否把电离比例和离子浓度混淆。';
  }
  return '比较实际稀释倍数。稀释越多，电离程度越大，单位体积内的 H⁺ 越少。';
}
