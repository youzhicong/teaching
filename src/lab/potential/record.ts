import type { Lesson } from '@/api/teaching/model';

import type { Entry } from './model';

import { signed } from '../beam/model';
import { experimentPrint } from '../workshop/experiment-print';
import {
  compare,
  evaluate,
  evidence,
  journey,
  prediction,
  settings,
  setup,
  verdict,
} from './model';

function valid(item: unknown): item is Entry {
  if (!item || typeof item !== 'object') {
    return false;
  }
  const r = item as Entry;
  return (
    Number.isInteger(r.source) &&
    r.source !== 0 &&
    Math.abs(r.source) <= 10 &&
    [-1, 1].includes(r.probe) &&
    [r.a, r.b, r.via].every((v) => Number.isInteger(v) && v >= 5 && v <= 40) &&
    [r.alpha, r.beta].every(
      (v) => Number.isInteger(v) && v >= 0 && v < 360 && v % 5 === 0,
    ) &&
    [r.voltage, r.work].every(
      (v) => Number.isFinite(v) && Math.abs(v) <= 9999,
    ) &&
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
        voltage: r.voltage,
        work: r.work,
      }));
    }
  } catch {
    // 忽略损坏的暂存，保留新一轮实验的操作入口。
  }
  return [];
}

function pathLabel(row: Entry) {
  return settings(row) + ' · 路程 ' + journey(row).length.toFixed(2) + ' cm';
}

export function report(lesson: Lesson, rows: Entry[], pair: Entry[]): string {
  const { doc, add } = experimentPrint(
    lesson,
    lesson.title + ' · 电势实操',
    rows.length,
  );
  add(
    doc.body,
    'p',
    '以无穷远为零电势，φ = kQ/r。试探电荷沿指定路径移动，电场力做功 W = q(φA − φB)。q 用 pC、电势用 V，功用 pJ。两项预测的允许误差分别为 0.5 V 和 0.5 pJ。',
  );
  add(
    doc.body,
    'p',
    '分段功按起点径向、逆时针圆弧、终点径向的顺序列出，箭头后是总功。',
  );
  const [a, b] = pair;
  if (a && b) {
    const box = add(doc.body, 'article');
    add(box, 'h2', '双组对照');
    for (const r of [a, b]) {
      add(box, 'p', [r.group, pathLabel(r), evidence(r)].join(' · '));
    }
    add(box, 'p', compare(a, b));
  }
  for (const [i, r] of rows.entries()) {
    const path = journey(r);
    const part = add(doc.body, 'article');
    add(part, 'h2', [i + 1, r.group, pathLabel(r)].join(' · '));
    add(part, 'p', '原答　' + prediction(r) + '　' + r.reason);
    add(
      part,
      'p',
      `核对　φA ${signed(path.start)} V · 绕行圆电势 ${signed(path.middle)} V · ${evidence(r)}`,
    );
    add(part, 'p', verdict(r) + ' · ' + evaluate(r).feedback);
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
