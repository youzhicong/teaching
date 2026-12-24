import type { Lesson } from '@/api/teaching/model';

import type { Entry, Setup } from './model';

import {
  evaluate,
  original,
  show,
  snapshot,
  standard,
  summary,
  trends,
  valid,
} from './model';

export function apparatus(s: Setup): Setup {
  const steps = s.steps.map(({ kind, ml }) => ({ kind, ml }));
  return { stock: s.stock, target: s.target, steps };
}

function isEntry(value: unknown): value is Entry {
  if (!valid(value)) {
    return false;
  }
  const { group, reason, answer, trend } = value as Entry;
  return (
    typeof group === 'string' &&
    group.trim().length > 0 &&
    typeof reason === 'string' &&
    reason.length <= 300 &&
    Number.isFinite(answer) &&
    answer >= 0 &&
    trends.includes(trend)
  );
}

export function restore(text: null | string): Entry[] {
  try {
    const data: unknown = JSON.parse(text ?? '[]');
    if (!Array.isArray(data)) {
      return [];
    }
    // 允许保留学生的误答，只恢复原始操作和作答，讲评时重新计算。
    return data.filter(isEntry).map((row) => ({
      ...apparatus(row),
      group: row.group,
      reason: row.reason,
      answer: row.answer,
      trend: row.trend,
    }));
  } catch {
    return [];
  }
}

const printStyle = [
  'body{font:16px/1.6 "Microsoft YaHei",sans-serif;max-width:940px;margin:24px auto;overflow-wrap:anywhere}',
  'article{border-top:1px solid currentColor;padding:.55em 0;break-inside:avoid}',
  'h2{font-size:1.15em;color:rgb(5 107 96);margin:.3em 0;break-after:avoid}',
  'p{margin:.35em 0;white-space:pre-wrap}',
  'table{width:100%;border-collapse:collapse;text-align:center;font-variant-numeric:tabular-nums}',
  'tr{break-inside:avoid}th,td{border:1px solid rgb(150 158 148);padding:4px}',
  'thead th{white-space:pre-line}tbody th{text-align:left;font-weight:400}',
  '@page{size:A4;margin:16mm}@media print{body{margin:0;font-size:11pt}}',
].join('\n');

export function report(lesson: Lesson, entries: Entry[]) {
  const title = lesson.title + ' · 稀释实操';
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
    `${lesson.stage}${lesson.subject} · ${lesson.book} · ${entries.length} 次记录`,
  );
  add(
    doc.body,
    'p',
    '一元弱酸模型取 Kₐ = 1.8×10⁻⁵，忽略水的电离。每步均已混匀，取液会同时带走溶质。实际稀释倍数按原液浓度与当前浓度之比计算。',
  );
  for (const [i, entry] of entries.entries()) {
    const result = evaluate(entry, entry.answer, entry.trend);
    const goal = snapshot(standard(entry));
    const box = add(doc.body, 'article');
    add(
      box,
      'h2',
      `${i + 1} · ${entry.group} · ${result.pass ? '三项正确' : '待订正'}`,
    );
    add(
      box,
      'p',
      `配制目标　稀释到原体积的 ${entry.target} 倍，共 ${goal.volume} mL，目标浓度 ${show(goal.concentration)} mmol/L。`,
    );
    add(
      box,
      'p',
      `小组预测　最终电离度 ${entry.answer}%，c(H⁺) 与原液相比${entry.trend}。`,
    );
    if (entry.reason) {
      add(box, 'p', '小组解释　' + entry.reason);
    }
    const table = add(box, 'table');
    const head = add(add(table, 'thead'), 'tr');
    for (const label of [
      '操作',
      '体积\nmL',
      '实际稀释\n倍数',
      '弱酸总量\nμmol',
      '弱酸浓度\nmmol/L',
      '电离度\n%',
      'c(H⁺)\nmmol/L',
    ]) {
      add(head, 'th', label).setAttribute('scope', 'col');
    }
    const body = add(table, 'tbody');
    const state = original(entry);
    function addStep(label: string) {
      const { volume, factor, amount, concentration, degree, hydrogen } =
        snapshot(state);
      const row = add(body, 'tr');
      add(row, 'th', label).setAttribute('scope', 'row');
      for (const n of [
        volume,
        factor,
        amount,
        concentration,
        degree,
        hydrogen,
      ]) {
        add(row, 'td', show(n));
      }
    }
    addStep('原液');
    for (const [j, step] of entry.steps.entries()) {
      state.steps.push(step);
      addStep(`${j + 1} · ${summary(step)}`);
    }
    const verdict = [
      result.goalOK ? '配制达标' : '配制未达标',
      result.degreeOK ? '电离度正确' : '电离度待订正',
      result.trendOK ? '浓度趋势正确' : '浓度趋势待订正',
    ];
    add(box, 'p', '核对结果　' + verdict.join(' · '));
    add(box, 'p', result.message);
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
