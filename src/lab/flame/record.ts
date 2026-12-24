import type { Lesson } from '@/api/teaching/model';

import type { Entry } from './model';

import { experimentPrint } from '../workshop/experiment-print';
import { answers, evaluate, evidence, isSetup, setup, title } from './model';

function valid(row: unknown): row is Entry {
  if (!isSetup(row)) {
    return false;
  }
  const { group, answer, reason } = row as Partial<Entry>;
  return (
    typeof group === 'string' &&
    !!group.trim() &&
    typeof answer === 'string' &&
    Object.hasOwn(answers, answer) &&
    typeof reason === 'string' &&
    reason.length <= 300
  );
}

export function restore(text: null | string): Entry[] {
  try {
    const rows: unknown = JSON.parse(text ?? '[]');
    if (Array.isArray(rows)) {
      return rows.filter(valid).map((row) => ({
        ...setup(row),
        group: row.group,
        answer: row.answer,
        reason: row.reason,
      }));
    }
  } catch {
    // 损坏的暂存记录不影响新一轮操作。
  }
  return [];
}

function conditions(row: Entry) {
  return [
    row.dirty ? '铂丝残钠' : '洁净铂丝',
    row.loaded ? '已蘸样' : '未蘸样',
    row.inserted ? '已入焰' : '未入焰',
    '钴玻璃位置 ' + row.glass + '%',
  ].join(' · ');
}

export function report(lesson: Lesson, rows: Entry[], pair: Entry[]): string {
  const { doc, add } = experimentPrint(
    lesson,
    lesson.title + ' · 焰色实操',
    rows.length,
  );
  add(
    doc.body,
    'p',
    '颜色仅作示意。判断限于本课模拟的四种候选样品，真实样品不能单凭焰色确定组成。',
  );
  add(
    doc.body,
    'p',
    '操作条件按提交时的位置记录。钴玻璃在 0% 时移开，50% 时半遮，100% 时遮住火焰。核对时只用已记录的现象。',
  );
  const [a, b] = pair;
  if (a && b) {
    const box = add(doc.body, 'article');
    add(box, 'h2', '分组对照');
    const table = add(box, 'table');
    const head = add(add(table, 'thead'), 'tr');
    for (const label of ['对照项目', '① ' + a.group, '② ' + b.group]) {
      add(head, 'th', label).setAttribute('scope', 'col');
    }
    const body = add(table, 'tbody');
    const line = (label: string, read: (row: Entry) => string) => {
      const tr = add(body, 'tr');
      add(tr, 'th', label).setAttribute('scope', 'row');
      add(tr, 'td', read(a));
      add(tr, 'td', read(b));
    };
    line('样品', title);
    line('条件', conditions);
    line('观察', evidence);
    line('原答', (row) => answers[row.answer]);
  }
  for (const [i, row] of rows.entries()) {
    const box = add(doc.body, 'article');
    const result = evaluate(row);
    add(
      box,
      'h2',
      [
        i + 1,
        row.group,
        title(row),
        result.correct ? '判断正确' : '建议复测',
      ].join(' · '),
    );
    add(box, 'p', '条件　' + conditions(row));
    add(box, 'p', '观察　' + evidence(row));
    add(box, 'p', '原答　' + answers[row.answer]);
    if (row.reason) {
      add(box, 'p', '理由　' + row.reason);
    }
    add(box, 'p', '核对　' + result.feedback);
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
