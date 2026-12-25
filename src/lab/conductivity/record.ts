import type { Lesson } from '@/api/teaching/model';

import type { Entry } from './model';

import { experimentPrint } from '../workshop/experiment-print';
import {
  align,
  answers,
  compare,
  detail,
  evaluate,
  lamps,
  limits,
  names,
  reading,
  samples,
  settings,
  snapshot,
  standard,
} from './model';

function valid(row: unknown): row is Entry {
  if (!row || typeof row !== 'object') {
    return false;
  }
  const r = row as Entry;
  if (
    !samples.includes(r.sample) ||
    typeof r.closed !== 'boolean' ||
    typeof r.depth !== 'number' ||
    !Number.isInteger(r.depth * 2) ||
    r.depth < -1 ||
    r.depth > 3 ||
    ![1, 2, 3].includes(r.gap)
  ) {
    return false;
  }
  if (
    ![r.tip, r.carry].every(
      (c) => c === null || (Number.isFinite(c) && c >= 0 && c <= 10),
    )
  ) {
    return false;
  }
  if (r.sample === 'solid' && (r.tip !== null || r.carry !== null)) {
    return false;
  }
  return (
    (r.tip === null || r.depth <= 0) &&
    Number.isSafeInteger(r.slot) &&
    r.slot >= 0 &&
    typeof r.group === 'string' &&
    !!r.group.trim() &&
    typeof r.answer === 'string' &&
    Object.hasOwn(answers, r.answer) &&
    lamps.includes(r.prediction) &&
    typeof r.reason === 'string' &&
    r.reason.length <= 300
  );
}
export function restore(text: null | string): Entry[] {
  try {
    const rows: unknown = JSON.parse(text ?? '[]');
    if (Array.isArray(rows)) {
      return rows.filter(valid).map((r) => ({
        ...snapshot(r),
        slot: r.slot,
        group: r.group,
        reason: r.reason,
        prediction: r.prediction,
        answer: r.answer,
      }));
    }
  } catch {
    // 损坏的暂存不影响新一轮实操。
  }
  return [];
}

export function report(lesson: Lesson, rows: Entry[], pair: Entry[]) {
  const { doc, add } = experimentPrint(
    lesson,
    lesson.title + ' · 导电实操',
    rows.length,
  );
  add(doc.body, 'p', limits);
  add(
    doc.body,
    'p',
    '标准复测使用洁净探头和同种新样，闭合开关，插入 2 cm，板距 2 cm。下表后两列为模型推演，原始测量见各组记录。',
  );
  const [a, b] = pair;
  if (a && b) {
    const box = add(doc.body, 'article');
    add(box, 'h2', '两组对照');
    const table = add(box, 'table');
    const head = add(table, 'tr');
    for (const name of [
      '组别与样品',
      '原读数',
      '统一接线与位置',
      '洁净标准复测',
    ]) {
      add(head, 'th', name);
    }
    for (const row of [a, b]) {
      const tr = add(table, 'tr');
      for (const cell of [
        row.group + ' · ' + names[row.sample],
        reading(row),
        reading(align(row)),
        reading(standard(row.sample)),
      ]) {
        add(tr, 'td', cell);
      }
    }
    add(box, 'p', compare(a, b));
  }
  for (const [i, row] of rows.entries()) {
    const r = evaluate(row);
    const box = add(doc.body, 'article');
    add(
      box,
      'h2',
      [i + 1, row.group, names[row.sample], detail[row.sample]].join(' · '),
    );
    add(box, 'p', settings(row) + ' · ' + reading(row));
    add(
      box,
      'p',
      '原答　' +
        answers[row.answer] +
        ' · 预测标准复测' +
        row.prediction +
        '　' +
        row.reason,
    );
    add(
      box,
      'p',
      r.verdict +
        '　' +
        answers[r.expected] +
        ' · 洁净标准复测 ' +
        reading(r.control),
    );
    add(box, 'p', r.feedback);
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
