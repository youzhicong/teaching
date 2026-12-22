import type { Burette } from './model';

import { fixed } from '../flask/model';
import {
  advice,
  assessment,
  feedback,
  ml,
  properties,
  read,
  tasks,
} from './model';

export const buretteColumns = [
  '酸样与管尖',
  '初读 → 终读',
  '读数差 / 入瓶量',
  '混合状态与作答',
];
// 统一报告的读数位数，学生多填的小数位照原值保留，便于辨认舍入错误。
function submittedValue(n: number, digits = 2) {
  const formatted = fixed(n, digits);
  return Number(formatted) === n ? formatted : String(n);
}
export function buretteData(s: Burette) {
  const t = read(s);
  const ph = t.ph === undefined ? '待混匀' : 'pH ' + fixed(t.ph);
  const result = [t.color, ph];
  if (t.equal) {
    result.push('恰好等量');
  }
  const a = s.answer;
  if (a) {
    if (a.property !== undefined) {
      result.push('填写' + properties[a.property]);
    }
    if (a.concentration !== undefined) {
      result.push('填写 ' + submittedValue(a.concentration, 4) + ' mol/L');
    }
    result.push(assessment(s));
  }
  return [
    ml(s.acid) + (s.air ? ' · 初始有气泡' : ' · 管尖已充满'),
    ml(s.initial) + ' → ' + ml(t.end),
    ml(s.passed) + ' / ' + ml(t.actual),
    result.join(' · '),
  ];
}
export function estimate(s: Burette) {
  const t = read(s);
  let bias = t.reliable ? '与参考一致' : '数值巧合，尚未等量';
  if (s.passed !== s.acid) {
    bias = s.passed > s.acid ? '偏高' : '偏低';
  }
  return '按等量假设反算 ' + fixed(t.concentration, 4) + ' mol/L · ' + bias;
}
export function buretteDetails(s: Burette) {
  const a = s.answer;
  const t = read(s);
  return [
    tasks[s.task][0],
    s.auto ? '边滴边摇' : '手动振荡',
    t.used ? '管尖补液 ' + ml(t.used) : '',
    t.pending ? '尚有 ' + ml(t.pending) + ' 待混匀' : t.status,
    s.basic || !s.passed || t.pending ? '' : estimate(s),
    a
      ? '学生终读 ' +
        submittedValue(a.reading) +
        ' mL · 学生读数差 ' +
        submittedValue(a.volume) +
        ' mL'
      : '',
    a?.concentration === undefined
      ? ''
      : '填写浓度 ' + submittedValue(a.concentration, 4) + ' mol/L',
    a?.property === undefined ? '' : '学生判断 ' + properties[a.property],
    feedback(s),
    advice(s),
  ]
    .filter(Boolean)
    .join(' · ');
}
export function buretteSummary(rows: { burette?: Burette }[]) {
  const samples = rows.flatMap((r) => (r.burette ? [r.burette] : []));
  if (!samples.length) {
    return '';
  }
  const proper = samples.filter((s) => read(s).reliable);
  const bubbles = samples.filter((s) => read(s).used);
  const unmixed = samples.filter((s) => read(s).pending);
  const excess = samples.filter((s) => !read(s).pending && read(s).excess > 0);
  const submitted = samples.filter((s) => s.answer);
  const right = submitted.filter((s) => assessment(s) === '作答正确');
  return [
    '滴定 · 排气且等量 ' + proper.length + ' / ' + samples.length + ' 次',
    bubbles.length ? '管尖补液 ' + bubbles.length + ' 次' : '',
    unmixed.length ? '未混匀 ' + unmixed.length + ' 次' : '',
    excess.length ? '碱过量 ' + excess.length + ' 次' : '',
    submitted.length
      ? '作答正确 ' + right.length + ' / ' + submitted.length + ' 份'
      : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
