import type { Axis, Topic } from '../course/topic';
import type { Item } from './special';

import { topics } from '../course/catalog';
import { numberText, shown } from '../course/topic';
import { science } from './science';
import { special } from './special';
import { transfer } from './transfer';

export interface Question {
  kind: string;
  stem: string;
  options: string[];
  correct: number;
  explain: string;
  material?: string;
  headers?: string[];
  rows?: string[][];
  samples?: [number, number][];
}
export const letters = ['A', 'B', 'C'];
type Trio<T> = [T, T, T];
type Position = 0 | 1 | 2;
function arrange<T>(values: Trio<T>, seed: number): Trio<T> {
  const [a, b, c] = values;
  const orders: Trio<T>[] = [
    [a, b, c],
    [c, b, a],
    [b, c, a],
    [b, a, c],
    [c, a, b],
    [a, c, b],
  ];
  return orders[seed % 6] ?? values;
}
function make(
  kind: string,
  [stem, answer, b, c, explain]: Item,
  seed: number,
): Question {
  const options = arrange([answer, b, c], seed);
  return { kind, stem, options, correct: options.indexOf(answer), explain };
}

function interpret(
  t: Topic,
  evidence: NonNullable<Topic['evidence']>,
  seed: number,
) {
  const { names, clues, results } = evidence;
  const [a, b, c] = arrange<Position>([0, 1, 2], seed);
  const link = (i: number) => names[i] + ' · ' + clues[i] + ' → ' + results[i];
  const first = make(
    '辨线索',
    [
      '按本课材料，哪一项与这条线索相符？',
      results[a],
      results[b],
      results[c],
      link(a) + '。' + t.principle,
    ],
    seed + 3,
  );
  first.material = names[a] + ' · ' + clues[a];
  const second = make(
    '找依据',
    [
      '要支持这个判断，应当引用哪条材料？',
      clues[b],
      clues[c],
      clues[a],
      link(b) + '。' + t.principle,
    ],
    seed + 5,
  );
  second.material = results[b];
  const custom = transfer[t.scene] ?? science[t.scene];
  if (!custom) {
    throw new Error('请补充材料课迁移题 ' + t.scene);
  }
  return [first, second, make('换个情境', custom, seed + 8)];
}

// 对照值取自模型的可用刻度，差值按投影中实际展示的读数计算。
function alternate([, , min, max, start, step = 1]: Axis) {
  const last = min + Math.floor((max - min) / step + 1e-8) * step;
  return start - min > last - start ? min : Number(last.toFixed(8));
}
function measure(t: Topic, seed: number) {
  const { x, y, unit, output } = t;
  const x0 = x[4];
  const y0 = y[4];
  const x1 = alternate(x);
  const y1 = alternate(y);
  const samples = arrange<[number, number]>(
    [
      [x0, y0],
      [x1, y0],
      [x1, y1],
    ],
    seed,
  );
  const trials = ['甲', '乙', '丙'];
  const pairs: [Position, Position][] = [
    [0, 1],
    [0, 2],
    [1, 2],
  ];
  const options = pairs.map(([i, j]) => trials[i] + ' 和 ' + trials[j]);
  const correct = pairs.findIndex(([i, j]) => samples[i][1] === samples[j][1]);
  const rows = samples.map(([a, b], i) => [
    trials[i] ?? '',
    shown(a, x[1]),
    shown(b, y[1]),
  ]);
  const headers = ['组别', x[0], y[0]];
  const first: Question = {
    kind: '选对照',
    stem: '只改变' + x[0] + '来研究' + output + '，该比较哪两组？',
    options,
    correct,
    headers,
    rows,
    samples,
    explain:
      options[correct] +
      '的' +
      y[0] +
      '均为 ' +
      shown(y0, y[1]) +
      '，只有' +
      x[0] +
      '不同。',
  };
  const read = ([a, b]: [number, number]) => Number(numberText(t.read(a, b)));
  const [i, j] = pairs[correct] ?? [0, 1];
  const left = read(samples[i]);
  const right = read(samples[j]);
  const diff = Math.abs(left - right);
  const deltaUnit = unit === '%' ? '个百分点' : unit;
  const delta = shown(diff, deltaUnit);
  const alternatives = [
    Math.abs(left) + Math.abs(right),
    diff / 2,
    diff * 2,
    Math.abs(left),
    0,
    1,
    2,
  ].map((v) => shown(v, deltaUnit));
  const wrong = [...new Set(alternatives)].filter((label) => label !== delta);
  const second = make(
    '读数据',
    [
      '按表中读数，' + options[correct] + '的' + output + '相差多少？',
      delta,
      wrong[0] ?? shown(1, deltaUnit),
      wrong[1] ?? shown(2, deltaUnit),
      '取两次读数之差的绝对值。| ' +
        numberText(left) +
        ' − (' +
        numberText(right) +
        ') | = ' +
        delta +
        '。',
    ],
    seed + 4,
  );
  second.headers = [...headers, output];
  second.samples = samples;
  second.rows = samples.map((sample, k) => [
    ...(rows[k] ?? []),
    shown(read(sample), unit),
  ]);
  const custom = transfer[t.scene];
  if (custom) {
    return [first, second, make('换个情境', custom, seed + 9)];
  }
  const after = Number(numberText(t.read(x0, y1)));
  const before = Number(numberText(t.read(x0, y0)));
  const moves = ['变小', '不变', '变大'];
  const third: Question = {
    samples: [
      [x0, y0],
      [x0, y1],
    ],
    kind: '作预测',
    material:
      x[0] +
      '固定为 ' +
      shown(x0, x[1]) +
      '，' +
      y[0] +
      '从 ' +
      shown(y0, y[1]) +
      ' 改为 ' +
      shown(y1, y[1]) +
      '。',
    stem: '按本课模型，' + output + '的显示值会怎样变化？',
    options: moves,
    correct: 1 + Math.sign(after - before),
    explain:
      output +
      '从 ' +
      shown(before, unit) +
      ' 变为 ' +
      shown(after, unit) +
      '。' +
      t.principle,
  };
  return [first, second, third];
}

export function questionsFor(scene: string): Question[] {
  const seed = [...scene].reduce(
    (sum, c, i) => sum + c.charCodeAt(0) * (i + 1),
    0,
  );
  const fixed = special[scene];
  if (Array.isArray(fixed)) {
    return fixed.map((item, i) =>
      make(
        ['想一想', '找依据', '换个情境'][i] ?? '随堂练习',
        item,
        seed + i * 5,
      ),
    );
  }
  const t = topics[scene];
  if (!t?.x) {
    return [];
  }
  return t.evidence ? interpret(t, t.evidence, seed) : measure(t, seed);
}
