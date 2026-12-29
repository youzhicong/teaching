import type { Axis } from '../course/topic';
import type { Trial } from './trials';

import { topics } from '../course/catalog';
import { numberText, shown } from '../course/topic';
import { activities, period } from '../lessons';
import { plans } from '../workshop/inquiry';
import { cut, directions } from '../workshop/section';
import { kit } from './kits';
import { trials } from './trials';

export interface Reading {
  a: number;
  b: number;
  condition: string;
  result: string;
  clue: string;
  value?: number;
}

export function snap(axis: Axis, v: number) {
  const [, , min, max, initial, step = 1] = axis;
  if (!Number.isFinite(v)) {
    return initial;
  }
  return Number(
    Math.max(
      min,
      Math.min(max, min + Math.round((v - min) / step) * step),
    ).toFixed(8),
  );
}

const specialty: Record<string, [Axis, Axis?]> = {
  water: [['模型拆分', '%', 0, 100, 0, 5]],
  cell: [['结构分离', '%', 0, 100, 10, 5]],
  square: [['直角边 a', '格', 1, 5, 3]],
  lever: [['右侧力臂', '格', 1, 6, 4]],
  bridge: [['示意水位', '%', 0, 100, 25, 5]],
  pendulum: [
    ['摆长', 'm', 0.25, 1.5, 1, 0.05],
    ['摆球质量', 'g', 50, 300, 100, 25],
  ],
  cone: [
    ['圆锥的高', 'cm', 1, 5, 4, 0.1],
    ['底面半径', 'cm', 1, 3, 2, 0.25],
  ],
  slice: [
    ['切面偏移', '%', -90, 90, 0, 5],
    ['棱长', 'cm', 1, 10, 2, 0.5],
  ],
  methane: [['辅助棱线可见度', '%', 0, 100, 80, 5]],
  dna: [['显示碱基对', '对', 3, 20, 14]],
};

function specialResult(scene: string, a: number, b: number) {
  switch (scene) {
    case 'cone': {
      const value = (Math.PI * b * b * a) / 3;
      return {
        result:
          '圆锥 ' + shown(value, 'cm³') + ' · 圆柱 ' + shown(value * 3, 'cm³'),
        value,
      };
    }
    case 'dna':
      return { result: '两条链共 ' + 2 * a + ' 个碱基', value: 2 * a };
    case 'pendulum': {
      const value = period(a);
      return {
        result:
          '周期 ' + shown(value, 's') + ' · 5 次 ' + shown(5 * value, 's'),
        value,
      };
    }
    case 'slice': {
      const s = cut(directions.diagonal, a, b);
      return { result: s.name + ' · ' + shown(s.area, 'cm²'), value: s.area };
    }
    default:
      return { result: activities[scene]?.result(a) ?? '' };
  }
}

// 初中沿用各课原有活动、变量刻度和课堂提问，避免另设一套读数。
function lessonTrial(scene: string): Trial {
  if (Object.hasOwn(trials, scene) && trials[scene]) {
    return trials[scene];
  }
  const activity = activities[scene];
  const plan = plans[scene];
  const topic = topics[scene];
  if (!activity || !Object.hasOwn(activities, scene) || !kit(scene).length) {
    throw new Error('找不到实验方案');
  }
  const first = activity.min;
  let second = activity.max;
  if (topic?.evidence) {
    second = 1;
  } else if (
    activity.initial > first &&
    activity.result(activity.initial) !== activity.result(first)
  ) {
    second = activity.initial;
  }
  if (scene === 'lever') {
    second = 4;
  }
  return [
    first,
    second,
    topic?.question ?? plan?.task ?? activity.question,
    plan?.prompts[1] ?? activity.explain(second),
  ];
}

export function experiment(scene: string) {
  const [from, to, task, check, axis] = lessonTrial(scene);
  const t = topics[scene];
  const activity = activities[scene];
  const special = specialty[scene];
  const x: Axis = t?.x ??
    special?.[0] ?? [
      activity?.control ?? '观察点',
      '',
      0,
      activity?.max ?? 2,
      0,
    ];
  const y = t?.evidence ? undefined : (t?.y ?? special?.[1]);
  let options: string[] | undefined = t?.evidence?.names;
  if (!t && !special && activity) {
    options = Array.from({ length: activity.max + 1 }, (_, i) =>
      activity.value(i),
    );
  }
  function measure(first: number, second: number): Reading {
    const a = snap(x, first);
    const b = y ? snap(y, second) : 0;
    let condition = options?.[a] ?? x[0] + ' ' + shown(a, x[1]);
    if (y) {
      condition += ' · ' + y[0] + ' ' + shown(b, y[1]);
    }
    const base = { a, b, condition, clue: t?.evidence?.clues[a] ?? '' };
    if (!t) {
      return { ...base, ...specialResult(scene, a, b) };
    }
    if (t.evidence) {
      return { ...base, result: t.evidence.results[a] ?? '' };
    }
    const value = t.read(a, b);
    return { ...base, value, result: t.output + ' ' + shown(value, t.unit) };
  }
  function preset(v: number) {
    if (y && axis === 'y') {
      return measure(x[4], v);
    }
    return measure(v, y?.[4] ?? 0);
  }
  const pointA = preset(from);
  const pointB = preset(to);
  const principle: Record<string, string> = {
    cone: '等底等高时，圆锥体积是圆柱的三分之一。圆锥体积等于 πr²h / 3。',
    slice:
      '切面垂直于体对角线。偏移以中心到顶点的距离为基准，经过中心时得到正六边形。',
    pendulum:
      '小角度、忽略阻力时，T ≈ 2π√(L/g)。这里取 g = 9.8 m/s²，换摆球质量不改变周期。',
  };
  const units: Record<string, string> = {
    slice: 'cm²',
    cone: 'cm³',
    pendulum: 's',
    dna: '个',
  };
  const field: Record<string, string> = {
    slice: '截面积',
    cone: '圆锥体积',
    pendulum: '周期',
    dna: '碱基总数',
  };
  const output = t?.output ?? field[scene];
  const unit = t?.unit ?? units[scene] ?? '';
  function compare(before: Reading, after: Reading) {
    if (before.value === undefined || after.value === undefined) {
      return before.result + ' → ' + after.result;
    }
    const d =
      Number(numberText(after.value)) - Number(numberText(before.value));
    if (Math.abs(d) < 1e-12) {
      return '按当前读数精度，两次结果相同';
    }
    return output + (d > 0 ? '增加 ' : '减少 ') + shown(Math.abs(d), unit);
  }
  const quiz = activity ?? {
    question: '垂直于体对角线并过中心的截面是什么形状？',
    choices: ['正三角形', '正方形', '正六边形'],
    correct: 2,
  };
  return {
    scene,
    x,
    y,
    output,
    unit,
    options,
    measure,
    compare,
    pointA,
    pointB,
    task,
    check,
    quiz,
    gear: kit(scene),
    principle: principle[scene] ?? activity?.explain(pointB.a) ?? '',
    axis,
  };
}

export function readPlan(hash: string) {
  const [, scene = '', a, b] = hash.split('/');
  if (!kit(scene).length) {
    return;
  }
  const model = experiment(scene);
  if (!a || !b || ![Number(a), Number(b)].every(Number.isFinite)) {
    return { scene };
  }
  return { scene, point: model.measure(Number(a), Number(b)) };
}
