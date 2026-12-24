import type { Lesson } from '@/api/teaching/model';

import type { Dose, Entry } from './model';

import { evaluate, labels, options, reading, state, validSteps } from './model';

export function restore(text: null | string): Entry[] {
  try {
    const items: Entry[] = JSON.parse(text ?? '[]');
    if (!Array.isArray(items)) {
      return [];
    }
    return items.filter(
      (r) =>
        r &&
        validSteps(r.steps) &&
        r.steps.length > 0 &&
        typeof r.reason === 'string' &&
        r.reason.length <= 300 &&
        typeof r.group === 'string' &&
        options.includes(r.excess) &&
        Number.isFinite(r.answer) &&
        r.answer >= 0,
    );
  } catch {
    return [];
  }
}
export function describeDose(step: Dose) {
  return labels[step.ion] + ' +' + step.amount;
}
export function review(r: Entry) {
  return evaluate(r.steps, r.answer, r.excess);
}
export function report(lesson: Lesson, items: Entry[]) {
  const doc = document.implementation.createHTMLDocument(
    lesson.title + ' · 沉淀实操',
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
    'body{font:16px/1.6 "Microsoft YaHei",sans-serif;max-width:900px;margin:24px auto;overflow-wrap:anywhere}article{border-top:1px solid currentColor;break-before:auto}h2{font-size:1.14em;color:rgb(5 107 96)}tr{break-inside:avoid}p{margin:.3em 0}table{border-collapse:collapse;width:100%;text-align:center}td,th{border:1px solid rgb(150 158 148);padding:4px}@page{size:A4;margin:16mm}',
  );
  add(doc.body, 'h1', lesson.title + ' · 沉淀实操');
  add(
    doc.body,
    'p',
    lesson.stage +
      lesson.subject +
      ' · ' +
      lesson.book +
      ' · ' +
      items.length +
      ' 次记录',
  );
  add(
    doc.body,
    'p',
    'Ag⁺ + Cl⁻ → AgCl↓　采用完全沉淀近似，忽略微量溶解。表中物质的量单位均为 mmol。',
  );
  for (const [i, r] of items.entries()) {
    const current = review(r);
    const section = add(doc.body, 'article', '');
    add(
      section,
      'h2',
      i + 1 + ' · ' + r.group + ' · ' + (current.pass ? '两项正确' : '待订正'),
    );
    add(
      section,
      'p',
      '学生填写　沉淀总量 ' + r.answer + ' mmol，剩余离子 ' + r.excess,
    );
    if (r.reason) {
      add(section, 'p', '学生解释　' + r.reason);
    }
    const table = add(section, 'table', '');
    const head = add(add(table, 'thead', ''), 'tr', '');
    for (const label of [
      '步骤',
      '加入',
      '新增沉淀',
      '沉淀总量',
      '余 Ag⁺',
      '余 Cl⁻',
    ]) {
      add(head, 'th', label);
    }
    const body = add(table, 'tbody', '');
    for (const [j, dose] of r.steps.entries()) {
      const data = state(r.steps.slice(0, j + 1));
      const row = add(body, 'tr', '');
      for (const v of [
        j + 1,
        describeDose(dose),
        data.lastGain,
        data.solid,
        data.freeSilver,
        data.freeChloride,
      ]) {
        add(row, 'td', String(v));
      }
    }
    add(section, 'p', '模拟结果　' + reading(r.steps));
    add(section, 'p', current.message);
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
