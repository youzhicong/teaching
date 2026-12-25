import type { Lesson } from '@/api/teaching/model';

import type { Entry, Shot } from './model';

import { experimentPrint } from '../workshop/experiment-print';
import {
  answers,
  evaluate,
  evidence,
  observation,
  phase,
  samples,
  setting,
  state,
  title,
} from './model';

function validShot(s: Shot) {
  return (
    !!s &&
    typeof s.lit === 'boolean' &&
    typeof s.screen === 'boolean' &&
    Number.isInteger(s.level) &&
    s.level >= 20 &&
    s.level <= 100 &&
    s.level % 5 === 0
  );
}
function valid(row: unknown): row is Entry {
  if (!row || typeof row !== 'object') {
    return false;
  }
  const r = row as Entry;
  return (
    validShot(r) &&
    [r.before, r.after].every((v) => v === null || validShot(v)) &&
    Number.isInteger(r.progress) &&
    r.progress >= 0 &&
    r.progress <= 100 &&
    samples.includes(r.sample) &&
    Number.isSafeInteger(r.blind) &&
    r.blind >= 0 &&
    typeof r.answer === 'string' &&
    Object.hasOwn(answers, r.answer) &&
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
        ...state(r),
        answer: r.answer,
        group: r.group,
        reason: r.reason,
      }));
    }
  } catch {
    // 忽略损坏的课堂暂存数据。
  }
  return [];
}
export function report(lesson: Lesson, rows: Entry[], pair: Entry[]) {
  const { doc, add } = experimentPrint(
    lesson,
    lesson.title + ' · 散射实操',
    rows.length,
  );
  add(
    doc.body,
    'p',
    '模型限定食盐水、胶体和悬浊液三种样品。杯底为 0，液面为 75。亮度、粒径和静置过程仅作定性示意。',
  );
  if (pair.length === 2) {
    const box = add(doc.body, 'article');
    add(box, 'h2', '两组观察对照');
    for (const r of pair) {
      add(
        box,
        'p',
        r.group +
          ' · ' +
          title(r) +
          '　' +
          evidence(r) +
          '　原答 ' +
          answers[r.answer],
      );
    }
  }
  for (const [i, row] of rows.entries()) {
    const result = evaluate(row);
    const box = add(doc.body, 'article');
    add(
      box,
      'h2',
      [
        i + 1,
        row.group,
        title(row),
        result.correct ? '符合证据' : '建议复测',
      ].join(' · '),
    );
    add(box, 'p', '提交画面　' + phase(row.progress) + ' · ' + setting(row));
    const table = add(box, 'table');
    const head = add(add(table, 'thead'), 'tr');
    for (const text of ['取样时刻', '观察条件', '记录现象']) {
      add(head, 'th', text).setAttribute('scope', 'col');
    }
    const body = add(table, 'tbody');
    for (const n of [0, 100] as const) {
      const tr = add(body, 'tr');
      const snap = n === 0 ? row.before : row.after;
      add(tr, 'th', phase(n)).setAttribute('scope', 'row');
      add(tr, 'td', snap ? setting(snap) : '—');
      add(tr, 'td', observation(row, n));
    }
    add(box, 'p', '原答　' + answers[row.answer] + '　' + row.reason);
    add(box, 'p', '核对　' + answers[result.answer] + '。' + result.feedback);
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
