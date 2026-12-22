import type { Corrosion } from './model';

import { fixed } from '../flask/model';
import {
  analysis,
  conditions,
  delta,
  estimate,
  faults,
  grams,
  judgments,
  mass,
  pairs,
  rusty,
  samples,
  scopes,
  signed,
  tasks,
  tubes,
  used,
  verdict,
  volume,
} from './model';
export const corrosionColumns = [
  '实验条件',
  '观察结果',
  '学生作答',
  '核对与复测',
];
export function dailyColumns(s: Corrosion) {
  return (
    [
      ['天数', '甲管', '乙管', '丙管', '已有锈斑'],
      ['天数', '初温下体积 / mL', '本次读数温度下 / mL', '表观占比'],
      ['天数', '整套 / g', '反应包 / g', '气体 / g', '耗氧 / mL'],
    ][s.task] ?? []
  );
}
export function dailyRows(s: Corrosion) {
  return Array.from({ length: s.day + 1 }, (_, day) => {
    const label = '第 ' + day + ' 天';
    if (!s.task) {
      const row = s.past[day - 1];
      return [
        label,
        ...tubes.map((_, i) =>
          row ? (conditions[row[i] ?? 0] ?? '') : '新铁钉',
        ),
        rusty(s, day).join('、') || '无',
      ];
    }
    if (s.task === 1) {
      const v = volume(s, day);
      return [
        label,
        fixed(volume(s, day, 20)),
        fixed(v),
        fixed(estimate(s, v)) + '%',
      ];
    }
    return [
      label,
      ...scopes.map((_, i) => (mass(s, i, day) / 1000).toFixed(3)),
      fixed(used(s, day)),
    ];
  });
}

// 两组按相同的观察日回看，截去未来的环境和最终作答。
export function dailyView(s: Corrosion, day: number) {
  if (!Number.isInteger(day) || day < 1 || day > s.day) {
    return;
  }
  const state = {
    ...s,
    day,
    rack: s.past[day - 1] ?? s.rack,
    past: s.past.slice(0, day),
    answer: undefined,
  };
  const columns = dailyColumns(state).slice(1);
  const data = (dailyRows(state)[day] ?? []).slice(1);
  if (s.task === 1) {
    columns.unshift('样品与温度');
    data.unshift(samples[s.sample] + ' · ' + s.temp + ' ℃');
  }
  return { state, columns, data };
}
export function setup(s: Corrosion) {
  if (!s.task) {
    return tubes
      .map((n, i) => {
        const history = s.past.map((r) => r[i]);
        const changes = history.filter(
          (flag, j) => j === 0 || flag !== history[j - 1],
        );
        if (!changes.length) {
          changes.push(s.rack[i]);
        }
        return n + changes.map((flag) => conditions[flag ?? 0]).join('→');
      })
      .join(' · ');
  }
  if (s.task === 1) {
    return (
      samples[s.sample] + ' · ' + s.initial + ' mL · 20 → ' + s.temp + ' ℃'
    );
  }
  return scopes[s.before] + ' → ' + scopes[s.after];
}
function input(s: Corrosion) {
  const a = s.answer;
  if (!a) {
    return '未作答';
  }
  let value = signed(a.value);
  if (!s.task) {
    value =
      a.value +
      ' 管 · ' +
      (pairs[a.pair ?? 0] ?? pairs[0]).map((i) => tubes[i]).join('');
  }
  if (s.task === 1) {
    value = a.value + ' mL · ' + a.percent + '%';
  }
  return value + ' · ' + judgments[s.task]?.[a.choice];
}
export function corrosionData(s: Corrosion) {
  let observation = '有锈斑 ' + (rusty(s).join('、') || '无');
  if (s.task === 1) {
    observation = fixed(volume(s)) + ' mL · ' + fixed(estimate(s)) + '%';
  }
  if (s.task === 2) {
    observation =
      grams(mass(s, s.before, 0)) +
      ' → ' +
      grams(mass(s, s.after)) +
      ' · ' +
      signed(delta(s));
  }
  return [
    tasks[s.task]?.[0] + ' · 第 ' + s.day + ' 天 · ' + setup(s),
    observation,
    input(s),
    verdict(s) || '只观察',
  ];
}
export function corrosionDetails(s: Corrosion) {
  return (
    analysis(s) +
    ' ' +
    [
      '表中条件按每天实际经历记录，换环境只影响下一天。',
      '初温 20 ℃，恒压密闭，按本次读数温度折算各天体积。',
      '虚拟分项称量，密闭不拆包，外壳 98.000 g。',
    ][s.task]
  );
}
export function corrosionText(s: Corrosion) {
  return [
    corrosionDetails(s),
    ...[dailyColumns(s), ...dailyRows(s)].map((r) => r.join(' | ')),
  ].join(' / ');
}
export function corrosionSummary(rows: { corrosion?: Corrosion }[]) {
  const desks = rows.flatMap((r) => (r.corrosion ? [r.corrosion] : []));
  if (!desks.length) {
    return '';
  }
  const answers = desks.filter((s) => s.answer);
  const retest = desks.filter((s) => s.task === 1 && faults(s).length).length;
  return [
    '锈蚀 · ' + desks.length + ' 次实验',
    answers.length
      ? '核对正确 ' +
        answers.filter((s) => verdict(s) === '核对正确').length +
        ' / ' +
        answers.length +
        ' 份'
      : '',
    retest ? '测氧需复测 ' + retest + ' 次' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
