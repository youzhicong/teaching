import type { Lesson } from '@/api/teaching/model';

import type { Entry } from './model';

import { experimentPrint } from '../workshop/experiment-print';
import {
  compare,
  edge,
  evaluate,
  evidence,
  outcomes,
  prediction,
  settings,
  setup,
  tolerance,
} from './model';

function valid(row: unknown): row is Entry {
  if (!row || typeof row !== 'object') {
    return false;
  }
  const r = row as Entry;
  if (
    !Number.isInteger(r.volts) ||
    r.volts < 0 ||
    r.volts > 200 ||
    r.volts % 5 !== 0 ||
    typeof r.reversed !== 'boolean' ||
    !Number.isInteger(r.speed) ||
    r.speed < 10 ||
    r.speed > 30 ||
    !Number.isInteger(r.height) ||
    Math.abs(r.height) > 18
  ) {
    return false;
  }
  if (typeof r.outcome !== 'string' || !Object.hasOwn(outcomes, r.outcome)) {
    return false;
  }
  const markOK =
    r.outcome === 'screen'
      ? typeof r.mark === 'number' &&
        Number.isFinite(r.mark) &&
        Math.abs(r.mark) <= edge
      : r.mark === null;
  return (
    markOK &&
    Number.isSafeInteger(r.slot) &&
    r.slot >= 0 &&
    typeof r.group === 'string' &&
    !!r.group.trim() &&
    typeof r.reason === 'string' &&
    r.reason.length <= 300
  );
}
export function restore(text: null | string): Entry[] {
  try {
    const rows: unknown = JSON.parse(text ?? '[]');
    if (Array.isArray(rows)) {
      return rows.filter(valid).map((r) => ({
        ...setup(r),
        group: r.group,
        slot: r.slot,
        mark: r.mark,
        outcome: r.outcome,
        reason: r.reason,
      }));
    }
  } catch {
    // 损坏的暂存不影响新实验。
  }
  return [];
}
export function report(lesson: Lesson, rows: Entry[], pair: Entry[]) {
  const { doc, add } = experimentPrint(
    lesson,
    lesson.title + ' · 电子束实操',
    rows.length,
  );
  add(
    doc.body,
    'p',
    '水平入射，板长、板距均为 40 mm，板端至屏 60 mm。以中线为零，向上为正。只统计 ±20 mm 内的光点，落点允许误差 ±' +
      tolerance +
      ' mm。忽略重力、边缘场和相对论效应。',
  );
  const [a, b] = pair;
  if (a && b) {
    const box = add(doc.body, 'article');
    add(box, 'h2', '双组轨迹对照');
    for (const r of [a, b]) {
      add(box, 'p', r.group + ' · ' + settings(r) + '　' + evidence(r));
    }
    add(box, 'p', compare(a, b));
  }
  for (const [i, row] of rows.entries()) {
    const check = evaluate(row);
    const section = add(doc.body, 'article');
    add(section, 'h2', [i + 1, row.group, settings(row)].join(' · '));
    add(section, 'p', '原答　' + prediction(row) + '　' + row.reason);
    add(
      section,
      'p',
      '模拟　' +
        evidence(row) +
        ' · 用时 ' +
        check.result.duration.toFixed(2) +
        ' ns',
    );
    let verdict = check.correct ? '预测相符' : '需要复测';
    if (check.error !== null) {
      verdict += ' · 落点误差 ' + check.error.toFixed(2) + ' mm';
    }
    add(section, 'p', verdict + '　' + check.feedback);
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
