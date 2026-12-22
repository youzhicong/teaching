import type { Apparatus } from './apparatus';
import type { Experiment } from './experiment';
import type { Inquiry } from './inquiry';

import { measure, readings } from './apparatus';
import { inquiryData, plans } from './inquiry';
import { describeModel } from './observation';

export interface Trial {
  group: string;
  question: string;
  prediction: string;
  thought: string;
  note: string;
  rig: Apparatus;
  model: Experiment;
  inquiry?: Inquiry;
}
export function entryData(trial: Trial) {
  if (trial.inquiry) {
    return inquiryData(trial.inquiry);
  }
  if (trial.model.geometry) {
    const { label, setting, result } = describeModel(trial.model);
    const cut =
      trial.model.direction === 'oblique'
        ? setting + ' · 斜率 ' + trial.model.slope / 100
        : setting;
    return [cut, '棱长 ' + trial.model.length + ' cm', label, result];
  }
  const { left, right, difference } = readings(trial.rig);
  let label = '水平平衡';
  if (difference) {
    label = difference > 0 ? '左端下沉' : '右端下沉';
  }
  return [
    left.force + ' N × ' + left.distance + ' cm',
    right.force + ' N × ' + right.distance + ' cm',
    label,
    left.moment +
      ' ' +
      ['<', '=', '>'][Math.sign(difference) + 1] +
      ' ' +
      right.moment +
      ' N·cm',
  ];
}

function quoteCell(text: string) {
  const safe = /^\s*[=+@-]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}
export function experimentTable(trials: Trial[], geometry: boolean) {
  const inquiry = trials[0]?.inquiry;
  const fields =
    (inquiry && plans[inquiry.scene]?.columns) ??
    (geometry
      ? ['切法和偏移', '棱长', '截面', '面积']
      : [
          '左侧力（N）',
          '左侧刻度（cm）',
          '右侧力（N）',
          '右侧刻度（cm）',
          '观察',
          '水平位置力矩对比',
        ]);
  const rows = trials.map((t) => {
    let data = entryData(t);
    if (!geometry && !t.inquiry) {
      const a = measure(t.rig.left);
      const b = measure(t.rig.right);
      data = [
        ...[a.force, a.distance, b.force, b.distance].map(String),
        ...data.slice(2),
      ];
    }
    return [t.group, t.question, t.prediction, ...data, t.thought, t.note];
  });
  return [
    ['小组', '课堂问题', '猜想', ...fields, '学生解释', '老师点评'],
    ...rows,
  ]
    .map((row) => row.map(quoteCell).join(','))
    .join('\r\n');
}
export function saveTable(trials: Trial[], title: string, geometry: boolean) {
  const url = URL.createObjectURL(
    new Blob(['\uFEFF', experimentTable(trials, geometry)], {
      type: 'text/csv;charset=utf-8',
    }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = title + '-课堂记录.csv';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
