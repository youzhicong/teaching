import type { Lesson } from '@/api/teaching/model';

import type { Entry, Sheet } from './model';

import { experimentPrint } from '../workshop/experiment-print';
import {
  compare,
  dilutions,
  drops,
  evaluate,
  grid,
  height,
  pathOf,
  settings,
  setup,
  sizes,
  width,
} from './model';

function valid(row: unknown): row is Entry {
  if (!row || typeof row !== 'object') {
    return false;
  }
  const r = row as Entry;
  if (
    typeof r.early !== 'boolean' ||
    !sizes.includes(r.size) ||
    !drops.includes(r.count) ||
    !dilutions.includes(r.dilution)
  ) {
    return false;
  }
  const limit = (width * height) / (r.size * r.size);
  return (
    Number.isSafeInteger(r.slot) &&
    r.slot >= 0 &&
    Array.isArray(r.marked) &&
    r.marked.length > 0 &&
    r.marked.length <= limit &&
    r.marked.every((n) => Number.isInteger(n) && n >= 0 && n < limit) &&
    new Set(r.marked).size === r.marked.length &&
    [r.volume, r.diameter].every((n) => Number.isFinite(n) && n > 0) &&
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
        slot: r.slot,
        marked: r.marked,
        reason: r.reason,
        group: r.group,
        volume: r.volume,
        diameter: r.diameter,
      }));
    }
  } catch {
    // 忽略损坏的记录，保留可正常使用的实验台。
  }
  return [];
}
function diagram(doc: Document, box: HTMLElement, row: Entry, sheet: Sheet) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = doc.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute(
    'style',
    'display:block;width:65%;max-width:470px;margin:auto',
  );
  svg.setAttribute('aria-label', '油膜标格与核对');
  const path = (d: string, fill: string, stroke: string, w: number) => {
    const p = doc.createElementNS(ns, 'path');
    p.setAttribute('d', d);
    p.setAttribute('fill', fill);
    p.setAttribute('stroke', stroke);
    p.setAttribute('stroke-width', String(w));
    svg.append(p);
  };
  const n = row.size;
  path(pathOf(sheet.points), 'rgb(254 230 169)', 'rgb(166 92 21)', 0.13);
  const selected = new Set(row.marked);
  const ink = 'rgb(9 105 93)';
  for (const c of sheet.cells) {
    const { x, y, i } = c;
    path(
      'M' + x + ' ' + y + 'h' + n + 'v' + n + 'h-' + n + 'Z',
      'none',
      'rgb(91 121 120)',
      0.055,
    );
    const origin = 'M' + (x + n / 2) + ' ' + (y + n / 2);
    if (selected.has(i) && c.include) {
      path(origin + 'm-.55 0 .4 .42 .8 -.9', 'none', ink, 0.23);
    } else if (c.include) {
      path(origin + 'm-.6 0h1.2m-.6 -.6v1.2', 'none', 'rgb(0 79 170)', 0.23);
    } else if (selected.has(i)) {
      path(origin + 'm-.5 -.5l1 1m-1 0l1 -1', 'none', 'rgb(189 42 29)', 0.23);
    }
  }
  box.append(svg);
}
export function report(lesson: Lesson, rows: Entry[], pair: Entry[]) {
  const { doc, add } = experimentPrint(
    lesson,
    lesson.title + ' · 油膜实操',
    rows.length,
  );
  add(
    doc.body,
    'p',
    '一滴溶液中的纯油体积 V = 10⁶ ÷ 每毫升滴数 × 体积分数（nL）。按覆盖至少半格计入，面积 S = 格数 × 边长²（cm²），d = 10V/S（nm）。',
  );
  add(
    doc.body,
    'p',
    '模型按 1 nm 单分子层生成油膜，提前描边时取最终面积的一半。网格参考值保留边界估算误差。✓ 已计正确，＋ 漏计，× 多计。',
  );
  const [a, b] = pair;
  if (a && b) {
    const section = add(doc.body, 'article');
    add(section, 'h2', '两组对照');
    for (const row of [a, b]) {
      const r = evaluate(row);
      add(
        section,
        'p',
        row.group +
          ' · ' +
          settings(row) +
          ' · ' +
          r.measured +
          ' cm² · 按实际纯油量估算 ' +
          r.estimate?.toFixed(2) +
          ' nm',
      );
    }
    add(section, 'p', compare(a, b));
  }
  for (const [i, row] of rows.entries()) {
    const box = add(doc.body, 'article');
    const sheet = grid(row);
    const r = evaluate(row, sheet);
    add(box, 'h2', [i + 1, row.group, settings(row)].join(' · '));
    add(
      box,
      'p',
      '原答　' +
        row.volume +
        ' nL · ' +
        row.marked.length +
        ' 格 · ' +
        r.measured +
        ' cm² · ' +
        row.diameter +
        ' nm　' +
        row.reason,
    );
    diagram(doc, box, row, sheet);
    add(
      box,
      'p',
      '核对　' +
        r.volume.toFixed(2) +
        ' nL · 漏计 ' +
        r.missing.length +
        ' 格 · 多计 ' +
        r.extra.length +
        ' 格 · 按所标面积计算 ' +
        r.estimate?.toFixed(2) +
        ' nm',
    );
    add(
      box,
      'p',
      '半格规则　' +
        sheet.reference.length +
        ' 格 · ' +
        r.expected +
        ' cm² · ' +
        r.reference.toFixed(2) +
        ' nm · 模型面积 ' +
        r.modelArea.toFixed(2) +
        ' cm²',
    );
    add(box, 'p', r.feedback);
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
