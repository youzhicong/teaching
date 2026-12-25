import type { Lesson } from '@/api/teaching/model';

import type { Entry } from './model';

import { experimentPrint } from '../workshop/experiment-print';
import {
  choices,
  compare,
  evaluate,
  expression,
  lattice,
  outcome,
  prediction,
  structures,
  titles,
  work,
} from './model';

function valid(v: unknown): v is Entry {
  if (!v || typeof v !== 'object') {
    return false;
  }
  const r = v as Entry;
  if (!structures.includes(r.kind)) {
    return false;
  }
  const grid = lattice(r.kind);
  const index = (n: number) =>
    Number.isInteger(n) && n >= 0 && n < grid.sites.length;
  return (
    index(r.focus) &&
    Array.isArray(r.marked) &&
    r.marked.length > 0 &&
    r.marked.length <= grid.sites.length &&
    r.marked.every(index) &&
    new Set(r.marked).size === r.marked.length &&
    Array.isArray(r.divisors) &&
    r.divisors.length === grid.bands.length &&
    r.divisors.every((n) => choices.some((c) => c === n)) &&
    Array.isArray(r.totals) &&
    r.totals.length === grid.species.length &&
    r.totals.every((n) => Number.isFinite(n) && n >= 0) &&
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
        ...work(r),
        slot: r.slot,
        group: r.group,
        totals: r.totals,
        reason: r.reason,
      }));
    }
  } catch {
    // 忽略损坏的记录，不影响学生继续操作。
  }
  return [];
}
export function report(lesson: Lesson, rows: Entry[], pair: Entry[]) {
  const { doc, add } = experimentPrint(
    lesson,
    lesson.title + ' · 晶胞实操',
    rows.length,
  );
  add(
    doc.body,
    'p',
    '立方晶胞按周期平移均摊。顶点、棱中点、面心、体心每颗分别计 1/8、1/4、1/2 和 1。球体切分表示计数份额，粒子本身不被切开。',
  );
  const [a, b] = pair;
  if (a && b) {
    const box = add(doc.body, 'article');
    add(box, 'h2', '两组对照');
    for (const row of [a, b]) {
      add(
        box,
        'p',
        row.group +
          ' · ' +
          titles[row.kind] +
          ' · ' +
          expression(row) +
          ' · ' +
          prediction(row),
      );
    }
    add(box, 'p', compare(a, b));
  }
  for (const [i, row] of rows.entries()) {
    const check = evaluate(row);
    const box = add(doc.body, 'article');
    add(box, 'h2', [i + 1, row.group, titles[row.kind]].join(' · '));
    add(box, 'p', '原答　' + prediction(row) + '　' + row.reason);
    const table = add(box, 'table');
    const head = add(table, 'tr');
    for (const name of [
      '位置',
      '粒子',
      '圈选数',
      '原填共享数',
      '本组折算',
      '参考折算',
    ]) {
      add(head, 'th', name);
    }
    for (const r of check.rows) {
      const tr = add(table, 'tr');
      for (const value of [
        r.place,
        r.species,
        r.n,
        r.divisor,
        r.actual,
        r.members.length + ' ÷ ' + r.share + ' = ' + r.expected,
      ]) {
        add(tr, 'td', String(value));
      }
    }
    if (check.missing.length) {
      add(
        box,
        'p',
        '漏圈坐标（以晶胞中心为原点，半棱长为单位）　' +
          check.missing
            .map((p) => '(' + p.pos.toArray().join(', ') + ')')
            .join('　'),
      );
    }
    add(box, 'p', '参考　' + outcome(row) + '　' + check.feedback);
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
