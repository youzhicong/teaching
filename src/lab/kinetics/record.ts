import type { Kinetics } from './model';

import { fixed } from '../flask/model';
import {
  actual,
  analysis,
  digits,
  leaking,
  options,
  reading,
  sample,
  stamp,
  tasks,
  temp,
  time,
  unit,
  verdict,
} from './model';
export const kineticsColumns = [
  '条件与时刻',
  '测量记录',
  '学生作答',
  '速率核对',
];
export const pointColumns = [
  '时刻',
  '甲读数',
  '乙读数',
  '该点条件',
  '观测标记',
];
export function setting(s: Kinetics) {
  switch (s.task) {
    case 0:
      return '乙速率常数 ×' + s.factor + ' · 用量 ×' + s.dose;
    case 1:
      return (
        '乙设定 ' +
        s.temperature +
        ' ℃ · 每 10 ℃ ×' +
        s.coefficient +
        ' · ' +
        (s.steady ? '已恒温' : '从 20 ℃ 开始')
      );
    case 2:
      return '乙 k = ' + s.constant + ' s⁻¹ · ' + sampling(s);
    default:
      return (
        '乙样品 ' +
        s.life / 5 +
        ' · P ' +
        stamp(s, s.p) +
        ' · Q ' +
        stamp(s, s.q)
      );
  }
}
export function sampling(s: Kinetics) {
  if (!s.shift) {
    return '准时取样';
  }
  return s.shift > 0 ? '晚取 1 s' : '早取 1 s';
}
function condition(s: Kinetics, n: number) {
  if (!s.task) {
    return leaking(s, n) ? '接头松动' : '接头密合';
  }
  if (s.task === 1) {
    return '乙 ' + fixed(temp(s, time(s, n)), 1) + ' ℃';
  }
  if (s.task === 2) {
    return '乙 k = ' + s.constant + ' s⁻¹';
  }
  return '乙样品 ' + s.life / 5;
}
function tag(s: Kinetics, n: number) {
  if (!s.task) {
    const m = reading(s, n);
    return (
      '乙生成 ' + fixed(m.made, 1) + ' mL · 逸出 ' + fixed(m.lost, 1) + ' mL'
    );
  }
  if (s.task === 1) {
    return n ? '—' : '起始温度';
  }
  const names = [];
  if (n === s.p) {
    names.push('P');
  }
  if (n === s.q) {
    names.push('Q');
  }
  if (s.task === 2 && n === actual(s) && s.shift) {
    names.push('实际取样');
  }
  return names.join(' · ') || '—';
}
function pair(s: Kinetics, n: number) {
  const m = reading(s, n);
  return [m.a, m.b].map((v) => fixed(v, digits(s)) + ' ' + unit(s));
}
export function pointRows(s: Kinetics) {
  return Array.from({ length: s.seen + 1 }, (_, i) => [
    stamp(s, i),
    ...pair(s, i),
    condition(s, i),
    tag(s, i),
  ]);
}
function input(s: Kinetics) {
  if (!s.answer) {
    return '未作答';
  }
  const { first, second, third } = s.answer;
  const answer = options[s.task]?.[third];
  switch (s.task) {
    case 0:
      return first + ' / ' + second + ' mL · ' + answer;
    case 1:
      return first + ' ℃ · ' + second + ' 倍 · ' + answer;
    case 2:
      return first + ' mol/L · ' + second + ' mol/(L·s) · ' + answer;
    default:
      return first + ' min · ' + second + '% · ' + answer;
  }
}
export function kineticsData(s: Kinetics) {
  const m = reading(s);
  let row = '甲 / 乙 · ' + pair(s, s.tick).join(' / ');
  if (!s.task) {
    row += ' · 逸出 ' + fixed(m.lost, 1) + ' mL';
  }
  if (s.task === 1) {
    row += ' · ' + condition(s, s.tick);
  }
  if (s.task >= 2) {
    const r = sample(s);
    row =
      'P ' +
      stamp(s, s.p) +
      ' · Q ' +
      stamp(s, s.q) +
      ' · 实际 ' +
      stamp(s, actual(s)) +
      ' · ' +
      fixed(r.start, digits(s)) +
      ' → ' +
      fixed(r.finish, digits(s)) +
      ' ' +
      unit(s);
  }
  return [
    tasks[s.task]?.[0] + ' · ' + setting(s) + ' · ' + stamp(s),
    row,
    input(s),
    verdict(s) || '只观察',
  ];
}
export function kineticsDetails(s: Kinetics) {
  const setup = [
    '比较同浓度样品，按相同温压折算。接头漏气时仅收集该段产气的一半。',
    '温度系数为演示设定，未恒温时乙样品用 20 s 达到目标温度。',
    '一级反应初始浓度均为 1 mol/L。',
    '一级反应按初始量的百分比读数。',
  ];
  return setup[s.task] + analysis(s);
}
export function kineticsText(s: Kinetics) {
  return [
    kineticsDetails(s),
    ...[pointColumns, ...pointRows(s)].map((row) => row.join(' | ')),
  ].join(' / ');
}
export function kineticsSummary(rows: { kinetics?: Kinetics }[]) {
  const all = rows.flatMap((row) => (row.kinetics ? [row.kinetics] : []));
  if (!all.length) {
    return '';
  }
  const answers = all.filter((s) => s.answer);
  const issues = all.filter(
    (s) => s.events.length || s.dose !== 1 || !s.steady || s.shift,
  ).length;
  const parts = ['速率实操 ' + all.length + ' 次'];
  if (answers.length) {
    parts.push(
      '核对正确 ' +
        answers.filter((s) => verdict(s) === '核对正确').length +
        ' / ' +
        answers.length +
        ' 份',
    );
  }
  if (issues) {
    parts.push('含对照或取样偏差 ' + issues + ' 次');
  }
  return parts.join(' · ');
}
export function kineticsView(s: Kinetics, n: number) {
  if (!Number.isInteger(n) || n < 0 || n > s.seen) {
    return;
  }
  const state = {
    ...s,
    tick: n,
    seen: n,
    events: s.events.filter((k) => k <= n),
    answer: undefined,
  };
  let detail = condition(state, n);
  if (!s.task) {
    detail += ' · 逸出 ' + fixed(reading(state).lost, 1) + ' mL';
  }
  if (s.task >= 2) {
    detail += ' · ' + tag(state, n);
  }
  return {
    state,
    columns: ['实验条件', '甲读数', '乙读数', '当前观测'],
    data: [setting(s), ...pair(s, n), detail],
  };
}
export function kineticsContrast(a: Kinetics, b: Kinetics, n: number) {
  if (n < 0 || n > Math.min(a.seen, b.seen) || a.task !== b.task) {
    return '';
  }
  const start = stamp(a, n) + ' · ';
  const events = (s: Kinetics) => s.events.filter((t) => t <= n).join(',');
  const changes = [
    a.factor !== b.factor,
    a.dose !== b.dose,
    events(a) !== events(b),
    a.temperature !== b.temperature,
    a.steady !== b.steady,
    a.coefficient !== b.coefficient,
    a.constant !== b.constant,
    a.shift !== b.shift,
    a.life !== b.life,
    a.p !== b.p || a.q !== b.q,
  ];
  if (changes.filter(Boolean).length > 1) {
    return start + '多项条件同时改变，怎样只改一项再试？';
  }
  if (events(a) !== events(b)) {
    return (
      start + '比较两组乙瓶的收集量。重新接好后，之前逸出的气体能收回来吗？'
    );
  }
  if (a.dose !== b.dose) {
    return start + '样品用量不同，能把差异归因于催化剂吗？';
  }
  if (a.steady !== b.steady) {
    return start + '设定温度相同，两组开始时的样品温度相同吗？';
  }
  if (a.shift !== b.shift) {
    return start + '两组都把浓度记在 Q，实际取样时刻一样吗？';
  }
  if (!changes.some(Boolean)) {
    return start + '两组操作一致，比较两组读数和解释。';
  }
  return (
    start +
    [
      '比较乙瓶曲线的陡峭程度和最终平台。',
      '哪组初速较大？能直接用累计体积之比代替初速比吗？',
      '取相同的时间段，比较乙瓶浓度减少量。',
      '比较乙瓶降到 50% 和 25% 的时刻。',
    ][a.task]
  );
}
