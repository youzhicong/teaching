import type { Lesson } from '@/api/teaching/model';

import type { Entry } from './model';

import { experimentPrint } from '../workshop/experiment-print';
import {
  compare,
  evaluate,
  evidence,
  fresh,
  molecules,
  prediction,
  settings,
  setup,
  shapes,
  verdict,
} from './model';

// 只检查可操作的范围，欠键、超价、目标不符等错答也要留给老师讲评。
function valid(item: unknown): item is Entry {
  if (!item || typeof item !== 'object') {
    return false;
  }
  const r = item as Entry;
  return (
    typeof r.kind === 'string' &&
    Object.hasOwn(molecules, r.kind) &&
    [1, 2, 3].includes(r.order) &&
    [r.left, r.right].every((n) => Number.isInteger(n) && n >= 0 && n <= 3) &&
    Number.isInteger(r.twist) &&
    r.twist >= 0 &&
    r.twist <= 180 &&
    r.twist % 5 === 0 &&
    (r.order === 1 || r.twist === 0) &&
    Number.isFinite(r.angle) &&
    r.angle >= 0 &&
    r.angle <= 180 &&
    typeof r.shape === 'string' &&
    Object.hasOwn(shapes, r.shape) &&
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
    const raw: unknown = JSON.parse(text ?? '[]');
    if (Array.isArray(raw)) {
      return raw.filter(valid).map((r) => ({
        ...setup(r),
        group: r.group,
        slot: r.slot,
        reason: r.reason,
        angle: r.angle,
        shape: r.shape,
      }));
    }
  } catch {
    // 暂存损坏时仍可继续搭建。
  }
  return [];
}

export function report(lesson: Lesson, rows: Entry[], pair: Entry[]) {
  const { doc, add } = experimentPrint(
    lesson,
    lesson.title + ' · 碳键实操',
    rows.length,
  );
  add(
    doc.body,
    'p',
    '双键按两根、三键按三根计数。两端的碳都满足四价后，还要检查分子式。欠键或超价的草图只用于检查成键数。H–C–C 键角按目标分子的理想构型核对，允许误差 ±1°。',
  );
  const [a, b] = pair;
  if (a && b) {
    const box = add(doc.body, 'article');
    add(box, 'h2', '双组对照');
    for (const row of [a, b]) {
      add(
        box,
        'p',
        [row.group, '目标' + settings(row), '核对　' + evidence(row)].join(
          ' · ',
        ),
      );
    }
    add(box, 'p', compare(a, b));
  }
  for (const [i, row] of rows.entries()) {
    const target = molecules[row.kind];
    const ref = fresh(row.kind);
    const part = add(doc.body, 'article');
    add(
      part,
      'h2',
      [i + 1, row.group, '目标' + target.name + ' ' + target.formula].join(
        ' · ',
      ),
    );
    add(part, 'p', '原答　' + prediction(row) + '　' + row.reason);
    add(part, 'p', '目标与搭建　' + settings(row));
    add(part, 'p', '实际搭建结果　' + evidence(row));
    add(part, 'p', '参考模型　' + settings(ref) + ' · ' + evidence(ref));
    add(part, 'p', verdict(row) + ' · ' + evaluate(row).feedback);
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
