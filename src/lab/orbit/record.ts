import type { Lesson } from '@/api/teaching/model';

import type { Entry } from './model';

import { experimentPrint } from '../workshop/experiment-print';
import {
  compare,
  detectors,
  evaluate,
  evidence,
  inRange,
  prediction,
  settings,
  setup,
  tolerance,
  verdict,
} from './model';

function valid(row: unknown): row is Entry {
  if (!row || typeof row !== 'object') {
    return false;
  }
  const r = row as Entry;
  const step = (v: number, min: number, max: number) =>
    Number.isFinite(v) && Number.isInteger(v * 2) && v >= min && v <= max;
  return (
    step(r.speed, 1, 8) &&
    step(r.field, 2, 10) &&
    Number.isInteger(r.height) &&
    r.height >= 10 &&
    r.height <= 22 &&
    typeof r.powered === 'boolean' &&
    typeof r.outward === 'boolean' &&
    typeof r.edge === 'string' &&
    Object.hasOwn(detectors, r.edge) &&
    inRange(r, r) &&
    (r.radius === null || (Number.isFinite(r.radius) && r.radius > 0)) &&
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
        edge: r.edge,
        at: r.at,
        radius: r.radius,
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
    lesson.title + ' · 磁轨实操',
    rows.length,
  );
  add(
    doc.body,
    'p',
    '质子沿 +y 方向垂直进入匀强磁场，首次触及探测板即停止。下沿、上沿标 x，侧壁标 y。标记需在正确的边上且偏差不超过 ' +
      tolerance +
      ' cm，半径允许偏差 0.05 cm。取 m/q ≈ 1.044 × 10⁻⁸ kg/C，忽略重力和边缘场。',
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
        ' μs',
    );
    add(
      section,
      'p',
      verdict(row) +
        ' · 撞点偏差 ' +
        check.error.toFixed(2) +
        ' cm　' +
        check.feedback,
    );
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
