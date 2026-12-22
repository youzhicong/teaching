import type { Probe } from './model';

import {
  advice,
  assessment,
  bath,
  degrees,
  feedback,
  read,
  tasks,
  timeText,
} from './model';

export const probeColumns = [
  '测温条件',
  '时间与现象',
  '示数 / 液温',
  '测量条件与作答',
];
export const pointColumns = [
  '时间',
  '玻璃泡',
  '每格 / ℃',
  '填报 / ℃',
  '示数 / ℃',
  '液温 / ℃',
  '学生判断',
  '核对',
];
export function pointRows(s: Probe) {
  return s.points.map((p) => [
    timeText(p.second),
    p.location,
    String(p.division),
    String(p.reading),
    String(p.dial),
    String(Number(bath(s, p.second).toFixed(1))),
    p.usable ? '可用' : '需复测',
    p.result,
  ]);
}
export function pointText(s: Probe) {
  if (!s.points.length) {
    return '';
  }
  return [pointColumns, ...pointRows(s)]
    .map((row) => row.join(' | '))
    .join('   /   ');
}
export function probeData(s: Probe) {
  const t = read(s);
  const a = s.answer;
  let outcome = t.ready ? '可用' : '需复测';
  if (a) {
    outcome += ' · 填 ' + a.reading + ' ℃ · ' + assessment(s);
  }
  return [
    tasks[s.task][0] + ' · ' + t.location.name,
    timeText(s.elapsed) + ' · ' + t.state,
    degrees(t.reading) + ' / ' + degrees(t.liquid),
    outcome,
  ];
}
export function probeDetails(s: Probe) {
  const t = read(s);
  const a = s.answer;
  return [
    '样品初温 ' + degrees(s.initial),
    '分度值 ' + degrees(s.division),
    '局部温度 ' + degrees(t.target),
    '示数减液温 ' + degrees(t.error),
    a
      ? '学生填写每格 ' +
        a.division +
        ' ℃，示数 ' +
        a.reading +
        ' ℃，判断' +
        (a.usable ? '可用' : '需复测')
      : '',
    feedback(s),
    advice(s),
  ]
    .filter(Boolean)
    .join(' · ');
}
export function probeSummary(rows: { probe?: Probe }[]) {
  const samples = rows.flatMap((r) => (r.probe ? [r.probe] : []));
  if (!samples.length) {
    return '';
  }
  const proper = samples.filter((s) => read(s).ready);
  const written = samples.filter((s) => s.answer);
  const right = written.filter((s) => assessment(s) === '判断正确');
  const counts = new Map<string, number>();
  for (const s of samples) {
    const t = read(s);
    if (!t.ready) {
      const name =
        t.location.name === '液体中央' ? '未跟上液温' : t.location.name;
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  return [
    '温度计 · 测量可用 ' + proper.length + ' / ' + samples.length + ' 次',
    ...[...counts].map(([name, n]) => name + ' ' + n + ' 次'),
    written.length
      ? '作答正确 ' + right.length + ' / ' + written.length + ' 份'
      : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
