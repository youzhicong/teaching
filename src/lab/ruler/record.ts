import type { RecordRow } from './model';

import { cm, diagnose, measure, samples, views, width } from './model';

export function describe(r: RecordRow) {
  const d = diagnose(r, r);
  const m = measure(r);
  return {
    sample: samples[r.sample] ?? '',
    placement:
      (r.worn ? '磨损尺' : '完整尺') + ' · 从 ' + cm(r.start) + ' cm 起',
    eyes: views[r.left + 1] + ' / ' + views[r.right + 1],
    projection: m.missing ? '无法读数' : cm(m.start) + ' → ' + cm(m.end),
    actual: cm(width(r)),
    answer: r.length
      ? r.end + ' − ' + r.begin + ' = ' + r.length
      : '未提交数值',
    status: d.title,
    advice: d.hint,
    pass: d.pass,
  };
}

export function compare(a: RecordRow, b: RecordRow) {
  if (a.sample !== b.sample) {
    return '两次使用了不同样条，不能直接用长度差判断测量误差。';
  }
  const left = measure(a);
  const right = measure(b);
  if (left.missing || right.missing) {
    return '有一次刻线不可读。将同一样条移到清晰刻线处，才能比较。';
  }
  const diff = right.distance - left.distance;
  if (diff) {
    return (
      '同一样条因视线不同，两次投影长度相差 ' +
      cm(Math.abs(diff)) +
      ' cm。正视后再比较。'
    );
  }
  if (a.left || a.right || b.left || b.right) {
    return '两次投影长度一样，但有斜视。两端偏移相同时，误差可能抵消。';
  }
  if (!diagnose(a, a).pass || !diagnose(b, b).pass) {
    return '两次实际长度一致。检查是否把终点当成长度、漏读刻线或写错估读位。';
  }
  return (
    '两次都完成了正视读数。样条长度不随起点改变，两次填写的长度相差 ' +
    cm(Math.round(Math.abs(Number(a.length) - Number(b.length)) * 100)) +
    ' cm。'
  );
}

export function report(title: string, book: string, rows: RecordRow[]) {
  const doc = document.implementation.createHTMLDocument(title + ' · 读尺记录');
  const meta = doc.createElement('meta');
  meta.setAttribute('charset', 'utf-8');
  doc.head.prepend(meta);
  function add(parent: HTMLElement, tag: string, value: string) {
    const el = doc.createElement(tag);
    el.textContent = value;
    parent.append(el);
    return el;
  }
  add(
    doc.head,
    'style',
    'body{max-width:900px;margin:2em auto;font:16px/1.5 "Microsoft YaHei",sans-serif;overflow-wrap:anywhere}article{break-inside:avoid;border-top:1px solid currentColor}h2{font-size:1.15em}p{margin:.4em 0}@page{size:A4;margin:16mm}',
  );
  add(doc.body, 'h1', title + ' · 读尺记录');
  add(
    doc.body,
    'p',
    book +
      '　分度值 1 mm，长度单位 cm。两端各允许一位估读误差，长度需与本人读数之差一致。',
  );
  for (const [i, r] of rows.entries()) {
    const d = describe(r);
    const part = add(doc.body, 'article', '');
    add(
      part,
      'h2',
      i + 1 + ' · ' + r.group + ' · 样条' + d.sample + ' · ' + d.status,
    );
    add(part, 'p', d.placement + '　两端观察位置 ' + d.eyes);
    add(part, 'p', '投影读数 ' + d.projection + '　模型长度 ' + d.actual);
    add(part, 'p', '学生填写 ' + d.answer);
    if (r.reason) {
      add(part, 'p', '学生解释 ' + r.reason);
    }
    add(part, 'p', d.advice);
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
