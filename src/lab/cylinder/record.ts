import type { Cylinder } from './model';

import { sight } from '../flask/model';
import {
  advice,
  analysis,
  assessment,
  bias,
  feedback,
  ml,
  read,
  unitDensity,
} from './model';

export const cylinderColumns = [
  '条件 / 视角',
  '初读或目标',
  '终读与实际值',
  '结果与作答',
];
export function cylinderData(c: Cylinder) {
  const t = read(c);
  const a = c.answer;
  if (c.mode === 'liquid') {
    return [
      (c.aligned === undefined ? '手动调水' : sight(c.aligned) + '量取') +
        ' · ' +
        sight(c.eye) +
        '读数',
      '目标 ' + ml(c.target),
      '视读 ' + ml(t.visible) + ' · 实际 ' + ml(t.level),
      bias(c) +
        (a
          ? ' · 填 ' + a.reading + ' / ' + a.volume + ' mL · ' + assessment(c)
          : ''),
    ];
  }
  let status = '未入水';
  if (t.fraction > 0) {
    status = t.fraction < 1 ? '部分浸入' : '完全浸没';
  }
  return [
    [status, c.bubbles ? '有气泡' : '', c.lost ? '溢出 ' + ml(c.lost) : '']
      .filter(Boolean)
      .join(' · '),
    c.first ? sight(c.first.eye) + ' ' + ml(c.first.value) : '缺初读',
    t.inRange
      ? sight(c.eye) +
        ' ' +
        ml(t.visible) +
        (t.delta === undefined ? '' : ' · 差 ' + ml(t.delta))
      : '超量程',
    [
      t.density === undefined ? '' : unitDensity(t.density),
      bias(c),
      a?.density === undefined ? '' : '填 ' + a.density + ' g/cm³',
      assessment(c),
    ]
      .filter(Boolean)
      .join(' · '),
  ];
}
export function cylinderDetails(c: Cylinder) {
  const t = read(c);
  const a = c.answer;
  const lines = [...cylinderData(c)];
  if (c.mode === 'density') {
    lines.push(
      c.proof
        ? '天平实操 ' +
            c.proof.weights +
            ' g + ' +
            c.proof.rider +
            ' g = ' +
            c.proof.mass +
            ' g'
        : '已知质量 ' + t.mass + ' g',
      '起始水量 ' + ml(c.water),
      '实际占水体积 ' + ml(t.displaced),
      '参考密度 ' + unitDensity(t.reference),
    );
  }
  if (a) {
    lines.push('学生读数 ' + a.reading + ' mL', '学生体积 ' + a.volume + ' mL');
    if (a.density !== undefined) {
      lines.push('学生密度 ' + a.density + ' g/cm³');
    }
  }
  return [...new Set([...lines, advice(c), analysis(c), feedback(c)])]
    .filter(Boolean)
    .join(' · ');
}
export function cylinderSummary(rows: Cylinder[]) {
  if (!rows.length) {
    return '';
  }
  const complete = rows.filter((s) => read(s).complete);
  const partial = rows.filter(
    (s) => s.mode === 'density' && read(s).fraction > 0 && read(s).fraction < 1,
  );
  const bubbles = rows.filter((s) => s.bubbles && read(s).fraction > 0);
  const tilted = rows.filter((s) => s.eye || s.aligned || s.first?.eye);
  const spills = rows.filter((s) => s.lost);
  const submitted = rows.filter((s) => s.answer);
  const right = submitted.filter((s) => assessment(s) === '数值正确');
  const retry = right.filter((s) => !read(s).complete);
  return [
    '量筒 · 操作达标 ' + complete.length + ' / ' + rows.length + ' 次',
    partial.length ? '部分浸入 ' + partial.length + ' 次' : '',
    bubbles.length ? '带气泡 ' + bubbles.length + ' 次' : '',
    tilted.length ? '有斜视 ' + tilted.length + ' 次' : '',
    spills.length ? '溢水 ' + spills.length + ' 次' : '',
    submitted.length
      ? '数值正确 ' + right.length + ' / ' + submitted.length + ' 份'
      : '',
    retry.length ? '其中操作需复测 ' + retry.length + ' 份' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
