import { topics } from '../course/catalog';

export type Ion = 'chloride' | 'silver';
export interface Dose {
  ion: Ion;
  amount: number;
}
export const labels = { silver: 'Ag⁺', chloride: 'Cl⁻' };
export const options = ['Ag⁺', 'Cl⁻', '均无剩余'] as const;
export type Excess = (typeof options)[number];
export interface Entry {
  group: string;
  steps: Dose[];
  answer: number;
  excess: Excess;
  reason: string;
}
export const presets: { name: string; steps: Dose[] }[] = [
  { name: '空白杯', steps: [] },
  {
    name: 'Ag⁺ 4 / Cl⁻ 6',
    steps: [
      { ion: 'silver', amount: 4 },
      { ion: 'chloride', amount: 6 },
    ],
  },
  {
    name: 'Ag⁺ 6 / Cl⁻ 4',
    steps: [
      { ion: 'chloride', amount: 4 },
      { ion: 'silver', amount: 6 },
    ],
  },
  {
    name: 'Ag⁺ 4 / Cl⁻ 4',
    steps: [
      { ion: 'silver', amount: 4 },
      { ion: 'chloride', amount: 4 },
    ],
  },
];
// 严格沿用课例中 1∶1 完全沉淀的近似，单位均为 mmol。
function precipitate(silver: number, chloride: number) {
  return (
    topics.precipitate?.read(silver, chloride) ?? Math.min(silver, chloride)
  );
}
export function state(steps: Dose[]) {
  let silver = 0;
  let chloride = 0;
  for (const step of steps) {
    if (step.ion === 'silver') {
      silver += step.amount;
    } else {
      chloride += step.amount;
    }
  }
  const solid = precipitate(silver, chloride);
  const last = steps.at(-1);
  const before = precipitate(
    silver - (last?.ion === 'silver' ? last.amount : 0),
    chloride - (last?.ion === 'chloride' ? last.amount : 0),
  );
  return {
    silver,
    chloride,
    solid,
    freeSilver: silver - solid,
    freeChloride: chloride - solid,
    lastGain: solid - before,
  };
}
export function validSteps(steps: Dose[]) {
  if (!Array.isArray(steps) || steps.length > 40) {
    return false;
  }
  const totals = { silver: 0, chloride: 0 };
  for (const step of steps) {
    if (
      !step ||
      !['chloride', 'silver'].includes(step.ion) ||
      !Number.isFinite(step.amount) ||
      step.amount <= 0 ||
      !Number.isInteger(2 * step.amount)
    ) {
      return false;
    }
    totals[step.ion] += step.amount;
    if (totals[step.ion] > 10) {
      return false;
    }
  }
  return true;
}
export function canAdd(steps: Dose[], dose: Dose) {
  return validSteps([...steps, dose]);
}
export function remaining(steps: Dose[]): Excess {
  const s = state(steps);
  if (s.freeSilver) {
    return 'Ag⁺';
  }
  if (s.freeChloride) {
    return 'Cl⁻';
  }
  return '均无剩余';
}
export function correction(steps: Dose[]): Dose | undefined {
  const s = state(steps);
  if (s.freeSilver) {
    return { amount: s.freeSilver, ion: 'chloride' };
  }
  if (s.freeChloride) {
    return { amount: s.freeChloride, ion: 'silver' };
  }
}
export function observation(steps: Dose[]) {
  const s = state(steps);
  const last = steps.at(-1);
  if (!last) {
    return '杯中只有水。选择每次加入量，点击上方任一滴管。';
  }
  const prefix = '加入 ' + last.amount + ' mmol ' + labels[last.ion] + '，';
  if (s.lastGain) {
    return prefix + '出现白色浑浊，静置后白色固体沉到底部。';
  }
  if (!s.solid) {
    return prefix + '液体仍澄清，尚未遇到另一种反应离子。';
  }
  return prefix + '没有新沉淀，原有白色固体仍留在杯底。';
}
export function explanation(steps: Dose[]) {
  const s = state(steps);
  const last = steps.at(-1);
  if (!last) {
    return '暂无反应。';
  }
  if (!s.lastGain) {
    const other = last.ion === 'silver' ? 'Cl⁻' : 'Ag⁺';
    return (
      '杯内没有可继续配对的 ' +
      other +
      '。再加 ' +
      labels[last.ion] +
      ' 只会使它剩得更多。'
    );
  }
  if (s.lastGain < last.amount) {
    return (
      '这次只有 ' +
      s.lastGain +
      ' mmol 能配对，另有 ' +
      (last.amount - s.lastGain) +
      ' mmol ' +
      labels[last.ion] +
      ' 留在溶液中。'
    );
  }
  if (!s.freeSilver && !s.freeChloride) {
    return '两种反应离子恰好按 1∶1 配对。旁观离子仍留在溶液中。';
  }
  return (
    '本次加入的 ' +
    labels[last.ion] +
    ' 全部参与反应，沉淀增加 ' +
    s.lastGain +
    ' mmol。'
  );
}
export function evaluate(steps: Dose[], answer: number, excess: Excess) {
  const s = state(steps);
  const amountOK = Number.isFinite(answer) && Math.abs(answer - s.solid) < 1e-7;
  const excessOK = remaining(steps) === excess;
  let hint = '';
  if (!amountOK) {
    if (answer === s.silver + s.chloride) {
      hint = '1 份 Ag⁺ 和 1 份 Cl⁻ 只生成 1 份 AgCl，不能把两者相加。';
    } else if (answer === s.lastGain) {
      hint = '你算的是这次新增量，还要计入杯中原有的沉淀。';
    } else if (answer === Math.max(s.silver, s.chloride)) {
      hint = '沉淀量由能配成的对数决定，多余的离子留在溶液中。';
    } else {
      hint = '分别累计两种离子的加入量，再按 1∶1 配对。';
    }
  } else if (!excessOK) {
    hint = '从每种离子的累计量中各减去生成的 AgCl 的量，看看谁还有剩余。';
  }
  return {
    pass: amountOK && excessOK,
    amountOK,
    excessOK,
    message: hint + explanation(steps),
  };
}
export function reading(steps: Dose[]) {
  const s = state(steps);
  return (
    'AgCl ' +
    s.solid +
    ' mmol · 余 Ag⁺ ' +
    s.freeSilver +
    '，余 Cl⁻ ' +
    s.freeChloride +
    ' mmol'
  );
}
export function compare(a: Dose[], b: Dose[]) {
  const x = state(a);
  const y = state(b);
  if (
    a.length === b.length &&
    a.every((v, i) => v.ion === b[i]?.ion && v.amount === b[i]?.amount)
  ) {
    return '操作一致。比较两组对沉淀总量和剩余离子的判断。';
  }
  if (x.silver === y.silver && x.chloride === y.chloride) {
    return '两杯最终加入量相同。即使顺序或分次方式不同，完全反应后的沉淀总量也相同。';
  }
  if (x.solid === y.solid) {
    return '两杯生成的沉淀一样多。对照剩余离子，判断哪些加入量没有转化为沉淀。';
  }
  const delta = Math.abs(x.solid - y.solid);
  if (x.silver === y.silver || x.chloride === y.chloride) {
    return (
      '只有一种离子的累计量不同，两杯沉淀相差 ' +
      delta +
      ' mmol。找一找哪一步开始没有新的配对。'
    );
  }
  return (
    '两杯沉淀相差 ' +
    delta +
    ' mmol。逐步对照两次加液，找出每一步能配对的离子。'
  );
}
// 进度单位为加液次数。液滴到达后反应，随后白色固体逐渐沉降。动画时长不代表实际反应时间。
export function frame(steps: Dose[], progress: number) {
  const time = Math.max(0, Math.min(steps.length, progress));
  const count = Math.floor(time);
  const phase = Number((time - count).toFixed(8));
  const active = steps[count];
  const done = count + Number(phase >= 0.4);
  const seen = steps.slice(0, done);
  const current = state(seen);
  const settling = phase >= 0.4 ? (1 - phase) / 0.6 : 0;
  const suspended = settling * current.lastGain;
  return {
    ...current,
    done,
    phase,
    drop: phase > 0 && active ? active.ion : null,
    suspended,
    seen,
  };
}
