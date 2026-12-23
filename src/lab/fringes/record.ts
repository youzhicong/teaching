import type { Entry } from './model';

import { check, extent, lights, source, span, valid } from './model';

export function restore(text: null | string, single: boolean): Entry[] {
  try {
    const rows: Entry[] = JSON.parse(text ?? '[]');
    if (Array.isArray(rows)) {
      return rows.filter(
        (r) =>
          r &&
          r.single === single &&
          typeof r.group === 'string' &&
          typeof r.reason === 'string' &&
          typeof r.covered === 'boolean' &&
          (!single || !r.covered) &&
          Number.isInteger(r.light) &&
          lights[r.light] &&
          [r.left, r.right, r.distance, r.slit, r.answer, r.count].every(
            Number.isFinite,
          ) &&
          r.left >= -extent &&
          r.right <= extent &&
          r.left < r.right &&
          r.distance >= 0.8 &&
          r.distance <= 1.5 &&
          r.slit >= (single ? 0.1 : 0.25) &&
          r.slit <= (single ? 0.4 : 0.8) &&
          valid(r, String(r.answer), String(r.count)),
      );
    }
  } catch {
    // 读取旧版本或损坏记录时保留空白实验台。
  }
  return [];
}
export function setting(r: Entry) {
  const unit = r.single ? '缝宽' : '缝距';
  return [
    source(r).name,
    unit + ' ' + r.slit.toFixed(2) + ' mm',
    '屏距 ' + r.distance.toFixed(1) + ' m',
    r.covered ? '遮住一缝' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
export function reading(r: Entry) {
  if (r.covered) {
    return '遮挡后没有可量的双缝干涉条纹';
  }
  const count = r.single ? '中央全宽' : r.count + ' 个间隔';
  return (
    'A ' +
    r.left.toFixed(2) +
    '，B ' +
    r.right.toFixed(2) +
    '，跨度 ' +
    span(r).toFixed(2) +
    ' mm · ' +
    count +
    ' · 填报 ' +
    r.answer +
    ' nm'
  );
}
export function report(title: string, book: string, rows: Entry[]) {
  const doc = document.implementation.createHTMLDocument(title + ' · 光屏测量');
  const meta = doc.createElement('meta');
  meta.setAttribute('charset', 'utf-8');
  doc.head.prepend(meta);
  function add(parent: HTMLElement, tag: string, text: string) {
    const el = doc.createElement(tag);
    el.textContent = text;
    parent.append(el);
    return el;
  }
  add(
    doc.head,
    'style',
    'body{max-width:850px;margin:24px auto;font:16px/1.6 "Microsoft YaHei",sans-serif;overflow-wrap:anywhere}article{border-top:1px solid currentColor;break-inside:avoid}h2{font-size:1.15em}p{margin:.4em 0}@page{size:A4;margin:16mm}',
  );
  add(doc.body, 'h1', title + ' · 光屏测量');
  add(doc.body, 'p', book + '　理想单色光，远场小角度近似。光屏颜色为示意。');
  for (const [i, r] of rows.entries()) {
    const part = add(doc.body, 'article', '');
    const d = check(r);
    add(part, 'h2', i + 1 + ' · ' + r.group + ' · ' + d.title);
    add(part, 'p', setting(r) + ' · 设定波长 ' + source(r).nm + ' nm');
    add(part, 'p', reading(r));
    if (r.reason) {
      add(part, 'p', '学生解释 ' + r.reason);
    }
    add(part, 'p', d.note);
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
