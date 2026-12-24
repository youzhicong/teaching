import type { Lesson } from '@/api/teaching/model';

import type { Entry, Setup } from './model';

import {
  brightness,
  equation,
  evaluate,
  levels,
  placements,
  predictions,
  settings,
  show,
} from './model';

export function apparatus(r: Setup): Setup {
  const { angle, middle, placement, source, natural } = r;
  return { angle, middle, placement, source, natural };
}

function valid(value: unknown): value is Entry {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const r = value as Entry;
  return (
    typeof r.group === 'string' &&
    r.group.trim().length > 0 &&
    typeof r.reason === 'string' &&
    r.reason.length <= 300 &&
    Number.isFinite(r.answer) &&
    r.answer >= 0 &&
    predictions.includes(r.prediction) &&
    placements.some((p) => p.key === r.placement) &&
    typeof r.natural === 'boolean' &&
    Number.isInteger(r.source) &&
    r.source >= 1 &&
    r.source <= 10 &&
    [r.angle, r.middle].every((v) => Number.isInteger(v) && v >= 0 && v <= 180)
  );
}

export function restore(text: null | string): Entry[] {
  try {
    const data: unknown = JSON.parse(text ?? '[]');
    if (!Array.isArray(data)) {
      return [];
    }
    // 只恢复实验需要的字段。误答也是课堂记录，交给讲评环节重新核对。
    return data.filter(valid).map((r) => ({
      ...apparatus(r),
      group: r.group,
      reason: r.reason,
      prediction: r.prediction,
      answer: r.answer,
    }));
  } catch {
    return [];
  }
}

const printStyle = [
  'body{font:16px/1.6 "Microsoft YaHei",sans-serif;max-width:860px;margin:24px auto;overflow-wrap:anywhere}',
  'article{break-inside:avoid;padding:.6em 0;border-top:1px solid currentColor}',
  'h2{font-size:1.15em;color:rgb(5 107 96);margin:.3em 0}',
  'p{margin:.35em 0;white-space:pre-wrap}',
  'table{width:100%;border-collapse:collapse;text-align:center;table-layout:fixed;font-variant-numeric:tabular-nums}',
  'th,td{border:1px solid rgb(150 158 148);padding:4px}',
  '@page{size:A4;margin:16mm}@media print{body{margin:0;font-size:11pt}}',
].join('\n');

function stations(r: Setup) {
  const analyzer = '检偏片 ' + r.angle + '°';
  const extra = '附加片 ' + r.middle + '°';
  const names = ['光源', '起偏片 0°'];
  switch (r.placement) {
    case 'after':
      return [...names, analyzer, extra];
    case 'between':
      return [...names, extra, analyzer];
    case 'out':
      return [...names, '空架', analyzer];
  }
}

export function report(lesson: Lesson, entries: Entry[]) {
  const title = lesson.title + ' · 偏振实操';
  const doc = document.implementation.createHTMLDocument(title);
  doc.documentElement.lang = 'zh-CN';
  function add(parent: HTMLElement, tag: string, text = '') {
    const node = doc.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  }
  add(doc.head, 'meta').setAttribute('charset', 'utf-8');
  add(doc.head, 'style', printStyle);
  add(doc.body, 'h1', title);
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
    '表中给出各位置后的相对光强。亮度判断以起偏片后的光强为基准。理想起偏片使自然光强度减半，水平线偏振光通过水平起偏片时强度不变。',
  );
  for (const [i, r] of entries.entries()) {
    const result = evaluate(r, r.answer, r.prediction);
    const box = add(doc.body, 'article');
    add(
      box,
      'h2',
      i + 1 + ' · ' + r.group + ' · ' + (result.pass ? '两项正确' : '待订正'),
    );
    add(box, 'p', settings(r));
    add(box, 'p', '小组预测　' + r.prediction + '，透射强度 ' + r.answer);
    if (r.reason) {
      add(box, 'p', '小组解释　' + r.reason);
    }
    const table = add(box, 'table');
    const head = add(add(table, 'thead'), 'tr');
    const body = add(add(table, 'tbody'), 'tr');
    for (const label of stations(r)) {
      add(head, 'th', label).setAttribute('scope', 'col');
    }
    const intensities = levels(r);
    for (const n of intensities) {
      add(body, 'td', show(n));
    }
    add(
      box,
      'p',
      '模拟结果　' + brightness(r) + '，透射强度 ' + show(intensities[3]),
    );
    add(box, 'p', equation(r));
    add(box, 'p', result.message);
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
