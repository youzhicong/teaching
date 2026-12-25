import type { Lesson } from '@/api/teaching/model';

import type { Entry } from './model';

import { experimentPrint } from '../workshop/experiment-print';
import {
  compare,
  evaluate,
  evidence,
  prediction,
  range,
  settings,
  setup,
  tick,
  verdict,
} from './model';
function valid(item: unknown): item is Entry {
  if (!item || typeof item !== 'object') {
    return false;
  }
  const r = item as Entry;
  const step = (v: number, min: number, max: number) =>
    Number.isInteger(v) && v >= min && v <= max;
  return (
    step(r.radius * 10, 2, 15) &&
    step(r.tension, 40, 80) &&
    step(r.angle / 5, 0, 24) &&
    step(r.level, 50, 60) &&
    Number.isFinite(r.inner) &&
    r.inner === tick(r.inner) &&
    Number.isFinite(r.outer) &&
    r.outer === tick(r.outer) &&
    [r.estimate, r.answer].every(
      (v) => Number.isFinite(v) && Math.abs(v) <= range,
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
        outer: r.outer,
        inner: r.inner,
        group: r.group,
        slot: r.slot,
        reason: r.reason,
        estimate: r.estimate,
        answer: r.answer,
      }));
    }
  } catch {
    // 忽略损坏的暂存。
  }
  return [];
}
export function report(lesson: Lesson, rows: Entry[], pair: Entry[]) {
  const { doc, add } = experimentPrint(
    lesson,
    lesson.title + ' · 毛细管实操',
    rows.length,
  );
  add(
    doc.body,
    'p',
    'B 管平衡高度差 h = 2γ cos θ/(ρgr)。取 ρ = 1000 kg/m³，g = 9.8 m/s²，以外液面为基准，下降为负。按弯月面中心读数，各游标允许偏差 0.5 mm。忽略弯月面体积。',
  );
  const [a, b] = pair;
  if (a && b) {
    const box = add(doc.body, 'article');
    add(box, 'h2', '双组对照');
    for (const r of [a, b]) {
      add(
        box,
        'p',
        r.group +
          ' · ' +
          settings(r) +
          ' · 槽液位 ' +
          r.level +
          ' mm · ' +
          evidence(r),
      );
    }
    add(box, 'p', compare(a, b));
  }
  for (const [i, r] of rows.entries()) {
    const e = evaluate(r);
    const part = add(doc.body, 'article');
    add(part, 'h2', [i + 1, r.group, settings(r)].join(' · '));
    add(part, 'p', '原答　' + prediction(r) + '　' + r.reason);
    add(
      part,
      'p',
      '游标　内 ' +
        r.inner.toFixed(1) +
        ' − 外 ' +
        r.outer.toFixed(1) +
        ' = ' +
        e.delta.toFixed(1) +
        ' mm',
    );
    add(
      part,
      'p',
      '模拟平衡　管内 ' +
        (r.level + e.h).toFixed(2) +
        ' mm · 槽内液面读数 ' +
        r.level +
        ' mm · ' +
        evidence(r),
    );
    add(
      part,
      'p',
      verdict(r) +
        ' · 填写值与理论值偏差 ' +
        Math.abs(e.error).toFixed(2) +
        ' mm。' +
        e.feedback,
    );
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
