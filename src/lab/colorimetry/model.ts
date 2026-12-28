import { topics } from '../course/catalog';
import { fixed } from '../flask/model';

export const tasks = [
  ['三杯盲测', '只看酚酞无色，能确定是哪杯吗？用石蕊和 pH 试纸补充证据。'],
  ['逐级稀释', '原液、稀释 10 倍和 100 倍后，pH 色阶分别怎样变化？'],
  ['盐类水解', '三杯盐溶液呈现不同颜色，哪种离子发生了明显水解？'],
] as const;
export const cups = ['甲', '乙', '丙'] as const;
export const agents = {
  paper: 'pH 试纸',
  litmus: '石蕊',
  phenol: '酚酞',
} as const;
export const properties = ['酸性', '中性', '碱性'] as const;
export const ions = ['铵根离子', '均可忽略', '乙酸根离子'] as const;
// 样品顺序与原课一致。用于比色的预设 pH 和水解选项分别给出。
const salts = [
  { ph: 7, ion: 1 },
  { ph: 5, ion: 0 },
  { ph: 9, ion: 2 },
] as const;
export type Task = 0 | 1 | 2;
export type Index = 0 | 1 | 2;
export type Target = keyof typeof agents;
export interface Answer {
  band: number;
  property: Index;
  usable: boolean;
  ion?: Index;
}
export interface Sample {
  ph: number;
  tainted: boolean;
}
export interface Cup {
  wet: boolean;
  paper?: Sample & { previous?: number };
  litmus?: Sample;
  phenol?: Sample;
  answer?: Answer;
}
export interface Desk {
  task: Task;
  initial: number;
  order: Index[];
  selected: Index;
  tip?: Sample;
  shared: boolean;
  rows: [Cup, Cup, Cup];
}
export type Operation =
  | { index: Index; kind: 'take' }
  | { index: Index; kind: 'test'; target: Target }
  | { initial: number; kind: 'acid' }
  | { kind: 'clean' | 'renew' | 'retry' | 'share' | 'wet' }
  | { kind: 'shuffle'; order: Index[] };
export function firstTask(scene: string) {
  if (scene === 'indicator') {
    return 0;
  }
  if (scene === 'acidscale') {
    return 1;
  }
  return scene === 'saltph' ? 2 : undefined;
}
export function prepare(task: Task): Desk {
  return {
    task,
    initial: 2,
    order: [0, 1, 2],
    selected: 0,
    shared: task === 0,
    rows: [{ wet: false }, { wet: false }, { wet: false }],
  };
}
export function label(i: Index) {
  return cups[i] + '杯';
}
function saltEvidence() {
  const evidence = topics.saltph?.evidence;
  if (!evidence) {
    throw new Error('缺少盐类水解课的样品');
  }
  return evidence;
}
export function hydrolysis(i: Index) {
  return saltEvidence().results[i];
}
export function sampleAt(s: Desk, i: Index = s.selected) {
  if (s.task === 1) {
    const factor = 10 ** i;
    const model = topics.acidscale;
    if (!model) {
      throw new Error('缺少稀释模型');
    }
    return {
      name: i ? factor + ' 倍' : '原液',
      ph: model.read(factor, s.initial),
    };
  }
  if (s.task === 2) {
    return { name: saltEvidence().names[i], ph: salts[i].ph };
  }
  const samples = [
    { name: '酸性样品', ph: 2 },
    { name: '中性样品', ph: 7 },
    { name: '碱性样品', ph: 12 },
  ] as const;
  return samples[s.order[i] ?? i];
}
// 25 ℃ 的强酸、强碱和水按净酸当量守恒。先算过量离子，避免直接平均 pH。
function charge(ph: number) {
  return 10 ** -ph - 10 ** (ph - 14);
}
export function mix(ph: number, residue: number) {
  const net = (9 * charge(ph) + charge(residue)) / 10;
  return phFromNet(net);
}
export function phFromNet(net: number) {
  const d = Math.abs(net);
  const majority = (d + Math.hypot(d, 2e-7)) / 2;
  const result = -Math.log10(majority);
  return net < 0 ? 14 - result : result;
}
export function bandOf(ph: number) {
  return Math.round(ph);
}
export function propertyOf(band: number): Index {
  if (band < 7) {
    return 0;
  }
  return band > 7 ? 2 : 1;
}
export function usable(c: Cup) {
  return (
    !!c.paper && !c.wet && !c.paper.tainted && c.paper.previous === undefined
  );
}
export function status(c: Cup) {
  if (!c.paper) {
    return c.wet ? '湿纸待测' : '未滴样';
  }
  const errors = [];
  if (c.wet) {
    errors.push('试纸预湿');
  }
  if (c.paper.tainted) {
    errors.push('滴管带液');
  }
  if (c.paper.previous !== undefined) {
    errors.push('重复滴样');
  }
  return errors.join('、') || '试纸可用';
}
export function canAnswer(c: Cup) {
  return !!c.paper && c.paper.previous === undefined;
}
export function tested(c: Cup) {
  return !!(c.paper || c.litmus || c.phenol);
}
function take(s: Desk, i: Index): Desk {
  if (i === s.selected && s.tip) {
    return s;
  }
  const ph = sampleAt(s, i).ph;
  let tip: Sample = { ph, tainted: false };
  if (s.shared && s.tip) {
    tip = { ph: mix(ph, s.tip.ph), tainted: true };
  }
  return { ...s, selected: i, tip };
}
function setRow(s: Desk, c: Cup): Desk {
  const rows: Desk['rows'] = [...s.rows];
  rows[s.selected] = c;
  return { ...s, rows };
}
function index(n: number): n is Index {
  return [0, 1, 2].includes(n);
}
function permutation(order: Index[]) {
  return (
    Array.isArray(order) &&
    order.length === 3 &&
    order.every(index) &&
    new Set(order).size === 3
  );
}
export function nextOrder(s: Desk): Index[] {
  const choices: Index[][] = [
    [0, 1, 2],
    [1, 2, 0],
    [2, 0, 1],
    [0, 2, 1],
    [2, 1, 0],
    [1, 0, 2],
  ];
  const others = choices.filter((a) => a.some((v, i) => s.order[i] !== v));
  return others[Math.floor(Math.random() * others.length)] ?? [0, 1, 2];
}
export function operate(s: Desk, a: Operation): Desk {
  const c = s.rows[s.selected];
  switch (a.kind) {
    case 'acid': {
      if (
        s.task !== 1 ||
        ![1, 2, 3].includes(a.initial) ||
        s.initial === a.initial
      ) {
        return s;
      }
      return { ...prepare(1), initial: a.initial, shared: s.shared };
    }
    case 'clean': {
      return take({ ...s, tip: undefined }, s.selected);
    }
    case 'renew': {
      return setRow(s, {
        ...c,
        wet: false,
        paper: undefined,
        answer: undefined,
      });
    }
    case 'retry': {
      return setRow(take({ ...s, tip: undefined }, s.selected), { wet: false });
    }
    case 'share': {
      if (s.task === 2) {
        return s;
      }
      return { ...s, shared: !s.shared, tip: undefined };
    }
    case 'shuffle': {
      return s.task === 0 && permutation(a.order)
        ? { ...prepare(0), order: [...a.order], shared: s.shared }
        : s;
    }
    case 'take': {
      return index(a.index) ? take(s, a.index) : s;
    }
    case 'test': {
      if (!index(a.index)) {
        return s;
      }
      const picked = take(s, a.index);
      const row = picked.rows[a.index];
      const sample = picked.tip;
      if (!sample) {
        return s;
      }
      if (a.target === 'paper') {
        const ph = row.wet ? mix(7, sample.ph) : sample.ph;
        return setRow(picked, {
          ...row,
          paper: { ...sample, ph, previous: row.paper?.ph },
          answer: undefined,
        });
      }
      if (row[a.target]) {
        return s;
      }
      return setRow(picked, { ...row, [a.target]: { ...sample } });
    }
    case 'wet': {
      return s.task === 2 || c.paper || c.wet
        ? s
        : setRow(s, { ...c, wet: true });
    }
  }
}
function validAnswer(s: Desk, a: Answer) {
  return (
    Number.isInteger(a.band) &&
    a.band >= 0 &&
    a.band <= 14 &&
    index(a.property) &&
    typeof a.usable === 'boolean' &&
    (s.task === 2 ? index(a.ion ?? -1) : a.ion === undefined)
  );
}
export function grade(s: Desk, a: Answer) {
  const c = s.rows[s.selected];
  if (!canAnswer(c) || !validAnswer(s, a)) {
    return s;
  }
  return setRow(s, { ...c, answer: { ...a } });
}
export function assessment(s: Desk, i: Index = s.selected) {
  const c = s.rows[i];
  const a = c.answer;
  if (!a || !c.paper) {
    return '';
  }
  if (a.band !== bandOf(c.paper.ph)) {
    return '色阶有误';
  }
  if (a.property !== propertyOf(a.band)) {
    return '酸碱性误判';
  }
  if (a.usable !== usable(c)) {
    return '操作判断有误';
  }
  if (s.task === 2 && a.ion !== salts[i].ion) {
    return '水解判断有误';
  }
  return '作答正确';
}
export function feedback(s: Desk) {
  const tag = assessment(s);
  if (!tag) {
    return '';
  }
  if (tag === '作答正确') {
    return usable(s.rows[s.selected])
      ? '作答正确，比较另外两杯的证据。'
      : '作答正确，已识别本次试纸需要复测。';
  }
  return {
    色阶有误: '按纸面实际颜色找最接近的色阶，再核对操作。',
    酸碱性误判: '比较色卡读数和 7，判断这次纸面显示的酸碱性。',
    操作判断有误: '检查纸是否干燥、滴管是否混有上一杯残液。',
    水解判断有误: '比较盐中两种离子的水解倾向。',
  }[tag];
}
export function advice(s: Desk) {
  const c = s.rows[s.selected];
  if (c.paper?.previous !== undefined) {
    return '同一张纸上重复滴样，斑点重叠。更换新试纸后再测。';
  }
  if (c.paper?.tainted || (c.paper && c.wet)) {
    return '先记录，再点「重做本杯」换净滴管和干纸复测。';
  }
  if (s.tip?.tainted) {
    return '滴管混入上一杯残液。可继续观察，或点「洁净重取」。';
  }
  if (c.wet) {
    return '湿纸有水膜，想一想它会怎样影响液滴。';
  }
  if (c.litmus?.tainted || c.phenol?.tainted) {
    return '指示剂孔中带入了其他样品，重做本杯再对照。';
  }
  if (!c.paper) {
    return '在杯下点试纸，或从杯中拖一滴到试纸上。';
  }
  return '点色卡或输入整数，再判断操作是否可靠。';
}
export function analysis(s: Desk, i: Index = s.selected) {
  const c = s.rows[i];
  const first = sampleAt(s, i);
  let text = first.name + ' pH ' + fixed(first.ph);
  if (s.task === 2) {
    return text + ' · ' + hydrolysis(i);
  }
  if (canAnswer(c) && c.paper) {
    text += ' · 纸面 ' + fixed(c.paper.ph);
  }
  return text + ' · ' + status(c);
}
function validSample(t: Sample) {
  return (
    !!t &&
    Number.isFinite(t.ph) &&
    t.ph >= 0 &&
    t.ph <= 14 &&
    typeof t.tainted === 'boolean'
  );
}
export function valid(s: Desk) {
  if (
    !s ||
    !index(s.task) ||
    !index(s.selected) ||
    ![1, 2, 3].includes(s.initial) ||
    !permutation(s.order) ||
    typeof s.shared !== 'boolean' ||
    (s.task === 2 && s.shared) ||
    !Array.isArray(s.rows) ||
    s.rows.length !== 3 ||
    (s.tip !== undefined && !validSample(s.tip))
  ) {
    return false;
  }
  return s.rows.every(
    (c) =>
      c &&
      typeof c.wet === 'boolean' &&
      !(s.task === 2 && c.wet) &&
      [c.paper, c.litmus, c.phenol].every(
        (v) => v === undefined || validSample(v),
      ) &&
      (c.paper?.previous === undefined ||
        (Number.isFinite(c.paper.previous) &&
          c.paper.previous >= 0 &&
          c.paper.previous <= 14)) &&
      (c.answer === undefined ||
        (!!c.answer && canAnswer(c) && validAnswer(s, c.answer))),
  );
}
