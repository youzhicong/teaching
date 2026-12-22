export const prompts = [
  '同样是 10 g 粗盐，怎样尽量收回食盐，又不带入泥沙？',
  '滤液看起来很清，能说明其中没有食盐吗？',
  '溶解后，怎样算盐水的质量分数？泥沙算进分母吗？',
  '加水不足时，多搅拌能让食盐全部溶解吗？',
  '蒸发掉一部分水后，为什么有时还看不到晶体？',
];
export const saltLessons = [
  'filter',
  'purify',
  'solution',
  'solubility',
  'recovery',
];

export type Action =
  | { grams: number; kind: 'add' | 'evaporate' }
  | { kind: 'dish' | 'filter' | 'rest' | 'rinse' | 'stir' | 'tear' };
export interface Batch {
  steps: Action[];
  cursor: number;
  answer?: number;
  recovery?: number;
  purity?: number;
}
export function newBatch(): Batch {
  return { steps: [], cursor: 0 };
}
// 质量以 0.01 g 为单位。与饱和溶液课共用约 20 ℃、100 g 水溶解 36 g 食盐的近似条件。
export const salt = 900;
export const sand = 100;
export const maxWater = 60;
export function grams(value: number) {
  return (value / 100).toFixed(2) + ' g';
}
export function percent(part: number, total: number) {
  return total ? ((100 * part) / total).toFixed(1) + '%' : '—';
}
export interface Tray {
  stage: 'dish' | 'filter' | 'mix';
  water: number;
  vapor: number;
  dissolved: number;
  lost: number;
  trapped: number;
  torn: boolean;
}

function step(t: Tray, a: Action) {
  const mixing = t.stage === 'mix';
  if ('grams' in a && (!Number.isInteger(a.grams) || a.grams < 1)) {
    return false;
  }
  if (a.kind === 'add') {
    if (!mixing || t.water + a.grams * 100 > maxWater * 100) {
      return false;
    }
    t.water += a.grams * 100;
  }
  if (!t.water) {
    return false;
  }
  const capacity = Math.min(salt, t.water * 0.36);
  switch (a.kind) {
    case 'add':
    case 'rest':
    case 'stir': {
      if (!mixing || (a.kind !== 'add' && t.dissolved >= capacity)) {
        return false;
      }
      // 示意溶解进程，搅拌只加快趋近平衡，不会改变饱和限度。
      const amount = a.kind === 'rest' ? capacity : t.dissolved + capacity / 4;
      t.dissolved = Math.min(amount, capacity);
      break;
    }
    case 'dish': {
      if (t.stage === 'dish') {
        return false;
      }
      t.stage = 'dish';
      // 转移后静置至平衡，漏入的未溶食盐仍可继续溶解。
      t.dissolved = Math.min(capacity, salt - t.lost);
      break;
    }
    case 'evaporate': {
      if (t.stage !== 'dish' || a.grams * 100 > t.water) {
        return false;
      }
      t.water -= a.grams * 100;
      t.vapor += a.grams * 100;
      t.dissolved = Math.min(salt - t.lost, Math.round(t.water * 0.36));
      break;
    }
    case 'filter':
    case 'tear': {
      if (!mixing && !(t.stage === 'filter' && t.torn && a.kind === 'filter')) {
        return false;
      }
      t.stage = 'filter';
      t.torn = a.kind === 'tear';
      // 破口情境设定一半悬浮固体漏过，截留量取到 0.01 g。
      const fraction = t.torn ? 0.5 : 1;
      t.lost = Math.round((salt - t.dissolved) * fraction);
      t.trapped = sand * fraction;
      break;
    }
    case 'rinse': {
      if (t.stage !== 'filter' || t.torn || t.water + 500 > maxWater * 100) {
        return false;
      }
      const washed = Math.min(t.lost, 180);
      t.lost -= washed;
      t.dissolved += washed;
      t.water += 500;
      break;
    }
  }
  return true;
}
export function readBatch(batch: Batch) {
  const t: Tray = {
    stage: 'mix',
    water: 0,
    vapor: 0,
    dissolved: 0,
    lost: 0,
    trapped: 0,
    torn: false,
  };
  for (const a of batch.steps.slice(0, batch.cursor)) {
    step(t, a);
  }
  const load = salt - t.lost;
  const dirt = sand - t.trapped;
  const solid = load - t.dissolved;
  const dry = load + dirt;
  const wet = dry + t.water;
  const solution = t.dissolved + t.water;
  return {
    ...t,
    load,
    dirt,
    solid,
    dry,
    wet,
    capacity: Math.round(t.water * 0.36),
    concentration: percent(t.dissolved, solution),
    purity: percent(load, dry),
    recovery: percent(load, salt),
    done: t.stage === 'dish' && !t.water,
  };
}
export type Reading = ReturnType<typeof readBatch>;

export function perform(batch: Batch, action: Action): Batch {
  if (!step(readBatch(batch), action)) {
    return batch;
  }
  return {
    steps: [...batch.steps.slice(0, batch.cursor), action],
    cursor: batch.cursor + 1,
  };
}
export function seek(batch: Batch, cursor: number): Batch {
  if (cursor < 0 || cursor > batch.steps.length || batch.cursor === cursor) {
    return batch;
  }
  return { steps: batch.steps, cursor };
}
export function actionText(action: Action) {
  switch (action.kind) {
    case 'add':
      return '加水 ' + action.grams + ' g';
    case 'dish':
      return '移入蒸发皿';
    case 'evaporate':
      return '蒸发 ' + action.grams + ' g 水';
    case 'filter':
      return '完整滤纸过滤';
    case 'rest':
      return '静置至平衡';
    case 'rinse':
      return '用 5 g 水洗涤滤渣并合并滤液';
    case 'stir':
      return '搅拌';
    case 'tear':
      return '破损滤纸过滤';
  }
}
