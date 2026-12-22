export const lessons = ['buoyancy', 'hydro', 'netforce'];
export const tasks = [
  ['验证浮力', '把方柱逐渐浸入液体。测力计减少的示数和接到的液重相等吗？'],
  ['改变深度', '缓慢下放方柱，观察上下表面的液体压强分别如何变化。'],
  ['压力差', '完全浸没后继续下移，上下表面的压力差会增大吗？'],
  ['水没装满', '起初液面低于溢水口，完全浸没后接到的液体会少多少？'],
  ['漏接液体', '先浸入一半再放回小杯。还能用杯中液重代表浮力吗？'],
  ['忘记去皮', '小杯自重也算进去了。怎样用天平示数算出接到的液重？'],
] as const;
export const liquids = [
  { name: '水', density: 1000, color: 'rgb(72,178,223)' },
  { name: '模拟油液', density: 800, color: 'rgb(224,159,52)' },
  { name: '盐水', density: 1200, color: 'rgb(55,183,162)' },
];
export const area = 10;
export const blockHeight = 10;
export const tankArea = 50;
export const levels = [0, 0.5, 1, 1.5, 2];
export const weight = 2.7;
export const cupMass = 40;
export interface Values {
  force: number;
  comparison: number;
}
export function byPressure(o: Overflow) {
  return [1, 2].includes(o.task);
}
export interface Overflow {
  task: number;
  fluid: number;
  depth: number;
  shortfall: number;
  caught: number;
  lost: number;
  cup: boolean;
  tare: boolean;
  answer?: Values;
}
export function prepare(task = 0, fluid = 0): Overflow {
  return {
    task,
    fluid,
    depth: -2,
    shortfall: task === 3 ? tankArea : 0,
    caught: 0,
    lost: 0,
    cup: task !== 4,
    tare: task !== 5,
  };
}
const restrict = (d: number) => Math.max(0, Math.min(d, blockHeight));
export function canSetLevel(o: Overflow) {
  return o.depth <= 0 && !o.caught && !o.lost;
}
export function spilling(o: Overflow, before: Overflow) {
  return (
    o.task === before.task &&
    o.fluid === before.fluid &&
    o.cup === before.cup &&
    o.shortfall === before.shortfall &&
    o.depth > before.depth &&
    o.caught + o.lost > before.caught + before.lost
  );
}
export function setLevel(o: Overflow, gap: number) {
  if (!canSetLevel(o) || !levels.includes(gap)) {
    return o;
  }
  return { ...o, shortfall: tankArea * gap, answer: undefined };
}
export function moveBlock(o: Overflow, depth: number): Overflow {
  if (!Number.isFinite(depth)) {
    return o;
  }
  const d = Math.max(-2, Math.min(19, Math.round(depth * 2) / 2));
  if (d === o.depth) {
    return o;
  }
  // 只有方柱在溢水口以下的体积超过余量时才溢出。提起方柱不会自动回流。
  const spill = Math.max(
    0,
    area * restrict(d) - o.shortfall - o.caught - o.lost,
  );
  return {
    ...o,
    depth: d,
    caught: o.caught + (o.cup ? spill : 0),
    lost: o.lost + (o.cup ? 0 : spill),
    answer: undefined,
  };
}

export function read(o: Overflow) {
  const fluid = liquids[o.fluid] ?? liquids[0];
  const density = fluid?.density ?? 1000;
  const deficit = o.shortfall + o.caught + o.lost;
  // 液面低于溢水口 h 时，A池 h + A柱 × 浸入高度 = 缺液体积。
  const immersion = restrict(
    (tankArea * o.depth - deficit) / (tankArea - area),
  );
  const displaced = immersion * area;
  const gap = (deficit - displaced) / tankArea;
  const bottom = Math.max(0, o.depth - gap);
  const top = Math.max(0, bottom - blockHeight);
  const pressure = density / 10;
  const force = (displaced * density) / 100000;
  const mass = (o.caught * density) / 1000;
  const liquid = mass / 100;
  const scale = mass + (o.tare ? 0 : cupMass);
  const tension = weight - force;
  let stage = '部分浸入';
  if (!immersion) {
    stage = '未浸入';
  } else if (immersion >= blockHeight) {
    stage = '完全浸没';
  }
  return {
    density,
    name: fluid?.name ?? '水',
    color: fluid?.color ?? 'skyblue',
    force,
    tension,
    mass,
    scale,
    liquid,
    gap,
    immersion,
    displaced,
    top,
    bottom,
    upper: top * pressure,
    lower: bottom * pressure,
    stage,
  };
}
export function number(n: number, digits = 2) {
  return String(Number(n.toFixed(digits)));
}
export function newtons(n: number) {
  return n.toFixed(3) + ' N';
}
export function notes(o: Overflow) {
  const t = read(o);
  if (
    o.task === 4 &&
    !o.cup &&
    !o.shortfall &&
    !o.caught &&
    t.immersion < blockHeight
  ) {
    if (!o.lost) {
      return '暂时不要放回小杯。把方柱下放至 5 cm，看看溢出的液体流到了哪里。';
    }
    return (
      '漏接 ' +
      number(o.lost) +
      ' mL。放回小杯，继续下放至 10 cm。能补回漏接的部分吗？'
    );
  }
  const issues = collectionIssues(o);
  if (issues.length) {
    return issues.join('，') + '。点「补满重测」，从方柱入液前开始收集。';
  }
  if (!o.cup) {
    return '小杯没有放在出水口下方，溢出的液体不会被收集。把杯子放回，再试着下放方柱。';
  }
  if (!o.tare) {
    return '天平还计入了 40 g 空杯。先扣除杯重再换算，或换空杯去皮后重新实验。';
  }
  if (!t.immersion) {
    return '记下空气中的重力示数。向下拖动方柱，观察测力计和小杯的变化。';
  }
  if (t.immersion < blockHeight) {
    return '只有浸入部分排开液体。继续下放，看看方柱完全浸没后测力计是否还在变化。';
  }
  return '完全浸没后排液体积保持不变。继续下移，上下表面压强都增大，但压强差保持不变。';
}
export function collectionIssues(o: Overflow) {
  const reasons: string[] = [];
  if (o.shortfall) {
    reasons.push('初始缺液 ' + number(o.shortfall) + ' mL，液面先上升再溢出');
  }
  if (o.lost) {
    reasons.push('漏接 ' + number(o.lost) + ' mL');
  }
  if (o.caught + o.lost > 0 && read(o).gap > 0) {
    reasons.push('提起方柱后溢出的液体没有回流');
  }
  return reasons;
}
export function grade(o: Overflow) {
  if (!o.answer) {
    return '';
  }
  const t = read(o);
  const { force, comparison } = o.answer;
  if (byPressure(o)) {
    if (Math.abs(comparison - (t.lower - t.upper)) > 0.50001) {
      return '用下表面压强减去上表面压强，单位为 Pa。';
    }
    if (Math.abs(force - t.force) > 0.00551) {
      return '将底面积 10 cm² 换为 0.001 m²，再乘压强差求浮力。';
    }
    return '两项正确 · 压强差乘底面积等于浮力';
  }
  if (Math.abs(force - t.force) > 0.00551) {
    return '再算浮力，用空气中示数减去当前拉力。';
  }
  if (Math.abs(comparison - t.liquid) > 0.00501) {
    if (!o.tare) {
      return '再算液重，先扣除 40 g 空杯质量。';
    }
    return '再算液重，将克换成千克后乘 10。';
  }
  if (Math.abs(t.force - t.liquid) > 1e-7) {
    return '两项正确 · 两个力不相等';
  }
  if (!t.displaced) {
    return '两项正确 · 还没有排开液体，请继续下放';
  }
  if (collectionIssues(o).length) {
    return '两项正确 · 读数碰巧相等，仍需重测';
  }
  return '两项正确 · 两个力相等';
}
