import type { Answer, Ray, Setup } from './model';

import { fixed } from '../flask/model';
import {
  assessment,
  critical,
  degree,
  description,
  feedback,
  medium,
  outcomes,
  pairOf,
  point,
  ratio,
  rotation,
  tasks,
  trace,
} from './model';
export const rayColumns = [
  '装置与量角起点',
  '入射角与出射光',
  '学生读数',
  '判断与核对',
];
export const measurementColumns = [
  '介质或镜面',
  '量角起点',
  '实际光路',
  '学生读数',
  '核对',
];
export function base(s: Setup) {
  return s.surface ? '界面起量' : '法线起量';
}
export function analysis(s: Setup) {
  return '入射角 ' + degree(trace(s).incident) + ' · ' + description(s);
}
function input(a: Answer) {
  const values = [degree(a.incident)];
  if (a.output !== undefined) {
    values.push(degree(a.output));
  } else {
    values.push(outcomes[a.kind]);
  }
  if (a.index !== undefined) {
    values.push('n = ' + a.index);
  }
  if (a.rotation !== undefined) {
    values.push('转 ' + degree(a.rotation));
  }
  return values.join(' / ');
}
export function extra(s: Setup) {
  const c = critical(s);
  if (s.task === 0) {
    return (
      '光源 ' +
      degree(s.source) +
      ' · 镜面转 ' +
      degree(s.turn) +
      ' · 反射光转 ' +
      degree(rotation(s))
    );
  }
  if (s.task === 3) {
    return '样品折射率 ' + fixed(pairOf(s)[3]);
  }
  if (c !== undefined) {
    return '临界角 ' + degree(c);
  }
  return '当前方向不发生全反射';
}
export function measurementRows(s: Ray) {
  return s.points.map((p) => [
    medium(p),
    base(p),
    analysis(p) + (p.turn ? ' · 光束转 ' + degree(rotation(p)) : ''),
    input(p.answer),
    assessment(p),
  ]);
}
export function rayData(s: Ray) {
  const p = point(s);
  return [
    medium(s) + ' · ' + base(s),
    analysis(s),
    p ? input(p.answer) : '未作答',
    (p ? assessment(p) : '观察') + ' · ' + s.points.length + ' 个测点',
  ];
}
export function rayDetails(s: Ray) {
  const p = point(s);
  const notes = [tasks[s.task]?.[0], extra(s)];
  if (p) {
    notes.push(feedback(p));
    if (p.task === 3) {
      const n = ratio(p.answer);
      if (n !== undefined) {
        notes.push('按填写角度计算 n = ' + fixed(n, 3));
      }
    }
  }
  return notes.join(' · ');
}
export function rayText(s: Ray) {
  const content = [rayDetails(s)];
  if (s.points.length) {
    content.push(
      [measurementColumns, ...measurementRows(s)]
        .map((row) => row.join(' | '))
        .join('   /   '),
    );
  }
  return content.join(' · ');
}
export function raySummary(rows: { ray?: Ray }[]) {
  const desks = rows.flatMap((r) => (r.ray ? [r.ray] : []));
  if (!desks.length) {
    return '';
  }
  const points = desks.flatMap((s) => s.points);
  const right = points.filter((p) => assessment(p) === '作答正确').length;
  const complement = points.filter(
    (p) => assessment(p) === '从界面量角',
  ).length;
  const total = desks.filter((s) => trace(s).kind === 'total').length;
  return [
    '光路 · ' + desks.length + ' 次实验',
    points.length ? '测点正确 ' + right + ' / ' + points.length + ' 份' : '',
    complement ? '误读余角 ' + complement + ' 份' : '',
    total ? '全反射 ' + total + ' 次' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
