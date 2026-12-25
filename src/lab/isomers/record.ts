import type { Lesson } from '@/api/teaching/model';

import type { Entry } from './model';

import { experimentPrint } from '../workshop/experiment-print';
import {
  atoms,
  bondText,
  collected,
  compare,
  evaluate,
  inspect,
  links,
  names,
  pathway,
  prediction,
  sketch,
  titleOf,
} from './model';

function valid(raw: unknown): raw is Entry {
  if (!raw || typeof raw !== 'object') {
    return false;
  }
  const r = raw as Entry;
  return (
    Array.isArray(r.bonds) &&
    r.bonds.length <= 10 &&
    links(r.bonds).length === r.bonds.length &&
    Array.isArray(r.path) &&
    r.path.length <= 5 &&
    r.path.every((i) => atoms.includes(i)) &&
    new Set(r.path).size === r.path.length &&
    names.includes(r.guess) &&
    Number.isSafeInteger(r.slot) &&
    r.slot >= 0 &&
    typeof r.group === 'string' &&
    !!r.group.trim() &&
    typeof r.reason === 'string' &&
    r.reason.length <= 300 &&
    atoms.every((i) => {
      const p = r.dots?.[i];
      return (
        !!p &&
        Number.isFinite(p.x) &&
        p.x >= 55 &&
        p.x <= 765 &&
        Number.isFinite(p.y) &&
        p.y >= 58 &&
        p.y <= 354
      );
    })
  );
}
export function restore(text: null | string): Entry[] {
  try {
    const raw: unknown = JSON.parse(text ?? '[]');
    if (Array.isArray(raw)) {
      return raw.filter(valid).map((r) => ({
        ...sketch(r),
        group: r.group,
        slot: r.slot,
        guess: r.guess,
        path: r.path,
        reason: r.reason,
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
    lesson.title + ' · 碳链拼搭',
    rows.length,
  );
  add(
    doc.body,
    'p',
    '已拼出 ' +
      collected(rows).size +
      ' / 3 种戊烷。只考虑碳碳单键，每个碳以氢补足四价。数字是拼搭时的碳编号，与命名时的位次无关。',
  );
  const [a, b] = pair;
  if (a && b) {
    const box = add(doc.body, 'article');
    add(box, 'h2', '两组对照');
    for (const row of [a, b]) {
      add(
        box,
        'p',
        row.group + ' · ' + bondText(row.bonds) + ' · ' + titleOf(row.bonds),
      );
    }
    add(box, 'p', compare(a, b));
  }
  for (const [i, r] of rows.entries()) {
    const box = add(doc.body, 'article');
    const check = evaluate(r);
    const graph = inspect(r.bonds);
    add(box, 'h2', i + 1 + ' · ' + r.group + ' · ' + titleOf(r.bonds));
    // 从记录重绘连接图，只使用已校验的坐标和编号。
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 820 414');
    svg.setAttribute('width', '340');
    for (const p of links(r.bonds)) {
      const line = doc.createElementNS(svg.namespaceURI, 'line');
      for (const [k, j] of [p.a, p.b].entries()) {
        line.setAttribute('x' + (k + 1), String(r.dots[j].x));
        line.setAttribute('y' + (k + 1), String(r.dots[j].y));
      }
      line.setAttribute('stroke', 'teal');
      line.setAttribute('stroke-width', '8');
      svg.append(line);
    }
    for (const k of atoms) {
      const p = r.dots[k];
      const dot = doc.createElementNS(svg.namespaceURI, 'circle');
      dot.setAttribute('cx', String(p.x));
      dot.setAttribute('cy', String(p.y));
      dot.setAttribute('r', '37');
      dot.setAttribute('fill', 'teal');
      const text = doc.createElementNS(svg.namespaceURI, 'text');
      text.setAttribute('x', String(p.x));
      text.setAttribute('y', String(p.y + 13));
      text.setAttribute('text-anchor', 'middle');
      text.setAttribute('font-size', '38');
      text.setAttribute('fill', 'white');
      text.textContent = String(k);
      svg.append(dot, text);
    }
    box.append(svg);
    add(box, 'p', graph.formula + ' · 碳碳键 ' + bondText(r.bonds));
    add(box, 'p', '原答　' + prediction(r) + '　' + r.reason);
    add(
      box,
      'p',
      (check.correct ? '判断相符' : '需要复核') + ' · ' + check.feedback,
    );
    if (graph.valid) {
      add(box, 'p', '最长链示例　' + pathway(graph.longest));
    }
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
