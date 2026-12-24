import type { Lesson } from '@/api/teaching/model';

// 课堂报告只写入纯文本，老师编辑的教材和学生输入都按原文保留。
export function experimentPrint(lesson: Lesson, title: string, count: number) {
  const doc = document.implementation.createHTMLDocument(title);
  doc.documentElement.lang = 'zh-CN';
  function add(parent: HTMLElement, tag: string, text = '') {
    const node = doc.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  }
  add(doc.head, 'meta').setAttribute('charset', 'utf-8');
  add(
    doc.head,
    'style',
    [
      'body{max-width:900px;margin:2em auto;font:16px/1.55 "Microsoft YaHei",sans-serif;overflow-wrap:anywhere}',
      'p{white-space:pre-wrap;margin:.4em 0}article{break-inside:avoid;padding:.8em 0;border-top:1px solid rgb(143 165 151)}',
      'h2{font-size:1.15em;color:rgb(6 95 85);margin:0}h1{font-size:1.45em}',
      'table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}th,td{border:1px solid rgb(151 169 158);text-align:center;padding:.3em}',
      '@media print{body{margin:0;font-size:11pt}}@page{size:A4;margin:15mm}',
    ].join('\n'),
  );
  add(doc.body, 'h1', title);
  add(
    doc.body,
    'p',
    [lesson.stage + lesson.subject, lesson.book, count + ' 次记录'].join(' · '),
  );
  return { add, doc };
}
