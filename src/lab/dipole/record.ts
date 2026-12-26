import type { Lesson } from '@/api/teaching/model';

import type { Entry, Setup } from './model';

import { experimentPrint } from '../workshop/experiment-print';
import {
  compare,
  evaluate,
  evidence,
  fresh,
  label,
  maximum,
  molecules,
  prediction,
  settings,
  setup,
  verdict,
  word,
} from './model';

function valid(item: unknown): item is Entry {
  if (!item || typeof item !== 'object') {
    return false;
  }
  const r = item as Entry;
  if (typeof r.kind !== 'string' || !Object.hasOwn(molecules, r.kind)) {
    return false;
  }
  const { count } = molecules[r.kind];
  return (
    Number.isFinite(r.angle) &&
    Number.isInteger(r.angle * 2) &&
    r.angle >= 90 &&
    r.angle <= maximum(r.kind) &&
    Array.isArray(r.directions) &&
    r.directions.length === count &&
    r.directions.every((d) => [-1, 0, 1].includes(d)) &&
    typeof r.polar === 'boolean' &&
    (r.estimate === null ||
      (Number.isFinite(r.estimate) &&
        r.estimate >= 0 &&
        r.estimate <= count)) &&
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
        polar: r.polar,
        estimate: r.estimate,
      }));
    }
  } catch {
    // 损坏的记录不影响新一轮实验。
  }
  return [];
}

function arrows(s: Setup) {
  return s.directions
    .map((d, i) => `键 ${i + 1}　${label(s.kind, d)}`)
    .join('　');
}

export function report(lesson: Lesson, rows: Entry[], pair: Entry[]) {
  const { doc, add } = experimentPrint(
    lesson,
    lesson.title + ' · 极性实操',
    rows.length,
  );
  add(
    doc.body,
    'p',
    '箭头指向电子云偏向的一端。每根箭头取单位长度，合量用于判断是否抵消，不能比较不同分子的实际偶极矩。按常见构型核对判断，选填的合量允许偏差 0.05。',
  );
  const [a, b] = pair;
  if (a && b) {
    const box = add(doc.body, 'article');
    add(box, 'h2', '双组对照');
    for (const r of [a, b]) {
      add(box, 'p', [r.group, settings(r), arrows(r), evidence(r)].join(' · '));
    }
    add(box, 'p', compare(a, b));
  }
  for (const [i, r] of rows.entries()) {
    const ref = fresh(r.kind);
    const { target, feedback } = evaluate(r);
    const part = add(doc.body, 'article');
    add(part, 'h2', [i + 1, r.group, molecules[r.kind].name].join(' · '));
    add(part, 'p', '原答　' + prediction(r) + '　' + r.reason);
    add(
      part,
      'p',
      '学生模型　' + [settings(r), arrows(r), evidence(r)].join(' · '),
    );
    add(
      part,
      'p',
      '常见构型　' +
        [settings(ref), arrows(ref), evidence(ref), word(target.polar)].join(
          ' · ',
        ),
    );
    add(part, 'p', verdict(r) + ' · ' + feedback);
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
