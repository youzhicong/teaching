import type { Calorimeter, Observation } from './model';

import { fixed } from '../flask/model';
import {
  analysis,
  liquids,
  observe,
  options,
  ready,
  samples,
  stamp,
  tasks,
  trace,
  verdict,
} from './model';

export const calorimeterColumns = [
  '装置与读数时刻',
  '甲乙对照',
  '学生作答',
  '量热核对',
];
export const pointColumns = [
  '时刻',
  '甲 / ℃',
  '乙表显 / ℃',
  '乙装置',
  '取点',
  '乙液温 / ℃',
  '与环境交换 / J',
  '杯体吸热 / J',
];
function setting(s: Calorimeter, separator = ' · ') {
  let kind = samples[s.sample];
  if (s.task === 1) {
    kind = '杯体 ' + s.capacity + ' J/℃';
  }
  if (s.task === 2) {
    kind = liquids[s.liquid] + ' · ' + s.amount + ' J';
  }
  return kind + separator + s.mass + ' g';
}
function status(m: Observation) {
  return (
    (m.open ? '开盖' : '加盖') + ' · ' + (m.lifted ? '探头离液' : '探头浸入')
  );
}
export function pointRows(s: Calorimeter) {
  return trace(s).map((m, n) => [
    stamp(s, n),
    fixed(m.reference),
    fixed(m.sensor),
    status(m),
    s.mark === n ? '标记' : '—',
    fixed(m.liquid),
    fixed(m.loss),
    fixed(m.cup),
  ]);
}
function input(s: Calorimeter) {
  if (!s.answer) {
    return '未作答';
  }
  const { first, second, third } = s.answer;
  return (
    first +
    ' ℃ / ' +
    second +
    (s.task === 1 ? ' kJ' : ' ℃') +
    ' · ' +
    options[s.task]?.[third]
  );
}
function pair(m: Observation) {
  return [fixed(m.reference) + ' ℃', fixed(m.sensor) + ' ℃'];
}
export function calorimeterData(s: Calorimeter) {
  const n = s.mark ?? s.tick;
  const m = observe(s, n);
  return [
    tasks[s.task]?.[0] + ' · ' + setting(s) + ' · ' + stamp(s, n),
    pair(m).join(' / ') + ' · ' + status(m),
    input(s),
    verdict(s) || '只观察',
  ];
}
export function calorimeterDetails(s: Calorimeter) {
  return (
    analysis(s) +
    ' 初始温度和室温均为 20 ℃。交换热量为正表示向外散热，负值表示从环境吸热。'
  );
}
export function calorimeterText(s: Calorimeter) {
  return [
    calorimeterDetails(s),
    ...[pointColumns, ...pointRows(s)].map((row) => row.join(' | ')),
  ].join(' / ');
}
export function calorimeterSummary(rows: { calorimeter?: Calorimeter }[]) {
  const all = rows.flatMap((r) => (r.calorimeter ? [r.calorimeter] : []));
  if (!all.length) {
    return '';
  }
  const answers = all.filter((s) => s.answer);
  const parts = ['量热实操 ' + all.length + ' 次'];
  if (answers.length) {
    parts.push(
      '核对正确 ' +
        answers.filter((s) => verdict(s) === '核对正确').length +
        ' / ' +
        answers.length +
        ' 份',
    );
  }
  const removed = all.filter(
    (s) => ready(s) && observe(s, s.mark).lifted,
  ).length;
  if (removed) {
    parts.push('离液读数 ' + removed + ' 次');
  }
  return parts.join(' · ');
}
export function calorimeterView(s: Calorimeter, n: number) {
  if (!Number.isInteger(n) || n < 0 || n > s.seen) {
    return;
  }
  const mark = s.mark !== undefined && s.mark <= n ? s.mark : undefined;
  const state = {
    ...s,
    tick: n,
    seen: n,
    mark,
    events: s.events.filter((e) => e.tick <= n),
    answer: undefined,
  };
  const m = observe(state);
  const label = mark ? '\n取点 ' + stamp(s, mark) : '';
  return {
    state,
    columns: ['实验条件', '甲温度', '乙表显', '此刻装置'],
    data: [setting(s, '\n'), ...pair(m), status(m) + label],
  };
}
export function calorimeterContrast(a: Calorimeter, b: Calorimeter, n: number) {
  if (n < 0 || n > Math.min(a.seen, b.seen) || a.task !== b.task) {
    return '';
  }
  const start = stamp(a, n) + ' · ';
  const path = (s: Calorimeter, kind: string) =>
    s.events
      .filter((e) => e.kind === kind && e.tick <= n)
      .map((e) => e.tick)
      .join(',');
  const open = path(a, 'lid') !== path(b, 'lid');
  const lifted = path(a, 'probe') !== path(b, 'probe');
  const changes = [
    open,
    lifted,
    a.capacity !== b.capacity,
    a.mass !== b.mass,
    a.sample !== b.sample,
    a.amount !== b.amount,
    a.liquid !== b.liquid,
  ];
  if (changes.filter(Boolean).length > 1) {
    return start + '多项条件不同，能只改变一个条件再试吗？';
  }
  if (open) {
    return start + '两组乙杯从哪一刻开始有温差？盖回去能恢复原温度吗？';
  }
  if (lifted) {
    return start + '探头离开液体后，示数和液温有什么不同？';
  }
  if (a.capacity !== b.capacity) {
    return start + '杯体也吸热，哪组分给溶液的热量更少？';
  }
  if (a.mass !== b.mass) {
    return start + '样品质量不同，可以只用温升判断材料吗？';
  }
  if (a.mark !== b.mark && a.mark && b.mark && n >= Math.max(a.mark, b.mark)) {
    return start + '两组选择了不同的读数时刻，哪个更合适？';
  }
  return (
    start +
    [
      '哪杯升温，哪杯降温？',
      '比较两组读数和 20 s 时的温度。',
      '比较同一时刻的温升。',
    ][a.task]
  );
}
