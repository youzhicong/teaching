import type { Lesson } from '@/api/teaching/model';

import type { Entry, Setup } from './model';

import { signed } from '../impact/model';
import { durations, evaluate, peak, reading, settings, swings } from './model';

export function apparatus(r: Setup): Setup {
  const { start, end, closed, polarity, duration, turns } = r;
  return { start, end, closed, polarity, duration, turns };
}
export function restore(text: null | string): Entry[] {
  try {
    const entries: Entry[] = JSON.parse(text ?? '[]');
    if (!Array.isArray(entries)) {
      return [];
    }
    return entries.filter(
      (r) =>
        r &&
        typeof r.group === 'string' &&
        typeof r.reason === 'string' &&
        r.reason.length <= 300 &&
        Number.isFinite(r.answer) &&
        swings.includes(r.prediction) &&
        typeof r.closed === 'boolean' &&
        [-1, 1].includes(r.polarity) &&
        durations.includes(r.duration) &&
        [r.start, r.end].every(
          (x) => Number.isInteger(x) && Math.abs(x) <= 100 && x % 5 === 0,
        ) &&
        Number.isInteger(r.turns) &&
        r.turns >= 10 &&
        r.turns <= 200 &&
        r.turns % 10 === 0,
    );
  } catch {
    return [];
  }
}
export function report(lesson: Lesson, entries: Entry[]) {
  const doc = document.implementation.createHTMLDocument(
    lesson.title + ' · 电磁感应实操',
  );
  const meta = doc.createElement('meta');
  meta.setAttribute('charset', 'utf-8');
  doc.head.prepend(meta);
  function add(parent: HTMLElement, tag: string, value: string) {
    const node = doc.createElement(tag);
    node.textContent = value;
    parent.append(node);
    return node;
  }
  add(
    doc.head,
    'style',
    'body{font:16px/1.65 "Microsoft YaHei",sans-serif;max-width:860px;margin:26px auto;overflow-wrap:anywhere}p{margin:.3em 0}article{break-inside:avoid;border-top:1px solid currentColor;padding:.7em 0}h2{font-size:1.15em;color:rgb(5 107 96)}@page{size:A4;margin:16mm}',
  );
  add(doc.body, 'h1', lesson.title + ' · 电磁感应实操');
  add(
    doc.body,
    'p',
    lesson.stage +
      lesson.subject +
      ' · ' +
      lesson.book +
      ' · ' +
      entries.length +
      ' 次记录',
  );
  add(
    doc.body,
    'p',
    '相对位置 0 为线圈中心，向右为磁通正方向。线圈总电阻按 100 Ω 计算，忽略自感和表针惯性。正电流使指针右偏。',
  );
  for (const [i, r] of entries.entries()) {
    const result = evaluate(r);
    const box = add(doc.body, 'article', '');
    add(
      box,
      'h2',
      i + 1 + ' · ' + r.group + ' · ' + (result.pass ? '两项正确' : '待订正'),
    );
    add(box, 'p', settings(r));
    add(
      box,
      'p',
      '学生预测　' + r.prediction + '，平均电动势 ' + signed(r.answer) + ' V',
    );
    if (r.reason) {
      add(box, 'p', '学生解释　' + r.reason);
    }
    add(
      box,
      'p',
      '模拟结果　' +
        result.actual +
        '。' +
        reading(r) +
        '，电动势峰值大小 ' +
        peak(r).toFixed(2) +
        ' V。',
    );
    add(box, 'p', result.message);
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
