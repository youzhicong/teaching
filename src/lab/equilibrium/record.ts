import type { Lesson } from '@/api/teaching/model';

import type { Entry, Setup } from './model';

import {
  compare,
  direction,
  directions,
  evaluate,
  isSetup,
  sample,
} from './model';

export interface Attempt extends Entry {
  moment: null | number;
}

export function apparatus(s: Setup): Setup {
  const { k, addA, addB, volume, catalyst } = s;
  return { k, addA, addB, volume, catalyst };
}

function valid(value: unknown): value is Attempt {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const r = value as Attempt;
  const t = r.moment;
  return (
    isSetup(r) &&
    typeof r.group === 'string' &&
    !!r.group.trim() &&
    typeof r.reason === 'string' &&
    r.reason.length <= 300 &&
    typeof r.prediction === 'string' &&
    Object.hasOwn(directions, r.prediction) &&
    Number.isFinite(r.answer) &&
    r.answer >= 0 &&
    (t === null ||
      t === -1 ||
      (t >= 0 && t <= 12 && Number.isFinite(t) && Number.isInteger(t * 10)))
  );
}

export function restore(text: null | string): Attempt[] {
  try {
    const data: unknown = JSON.parse(text ?? '[]');
    if (Array.isArray(data)) {
      return data.filter(valid).map((r) => ({
        ...apparatus(r),
        moment: r.moment,
        group: r.group,
        answer: r.answer,
        prediction: r.prediction,
        reason: r.reason,
      }));
    }
  } catch {
    // 暂存可能损坏，只从原始操作恢复，不信任缓存的计算结果。
  }
  return [];
}

export function momentName(t: null | number) {
  if (t === null) {
    return '新平衡';
  }
  if (t === -1) {
    return '原平衡';
  }
  return t === 0 ? '操作瞬间' : 't = ' + t.toFixed(1);
}

export function settings(s: Setup) {
  const result = ['K = ' + s.k];
  if (s.addA) {
    result.push('加 A ' + s.addA.toFixed(2) + ' mol');
  }
  if (s.addB) {
    result.push('加 B ' + s.addB.toFixed(2) + ' mol');
  }
  if (s.volume > 1) {
    result.push('加水至 ' + s.volume.toFixed(1) + ' L');
  }
  if (s.catalyst) {
    result.push('加催化剂');
  }
  if (result.length === 1) {
    result.push('保持原样');
  }
  return result.join(' · ');
}

export function conclusion(s: Setup) {
  const q = sample(s, 0).q;
  const sign = direction(s);
  const symbols = { forward: '<', reverse: '>', stay: '=' };
  return (
    'Q = ' +
    q.toFixed(3) +
    ' ' +
    symbols[sign] +
    ' K，' +
    directions[sign] +
    '。新平衡 c(B) = ' +
    sample(s, null).b.toFixed(3) +
    ' mol/L。'
  );
}

export const assumption =
  '恒温下的理想一级可逆反应，补入溶质的体积忽略不计。时间和速率用相对值，微粒数仅作示意。';

export function report(lesson: Lesson, rows: Attempt[], pair: Attempt[]) {
  const title = lesson.title + ' · 平衡实操';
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
    [lesson.stage + lesson.subject, lesson.book, rows.length + ' 次记录'].join(
      ' · ',
    ),
  );
  add(
    doc.body,
    'p',
    'A ⇌ B，原平衡为 1 L，A 和 B 共 1.50 mol。Q = c(B) / c(A)。' + assumption,
  );
  const [left, right] = pair;
  if (left && right) {
    const box = add(doc.body, 'article');
    add(box, 'h2', '分组对照');
    for (const [i, row] of [left, right].entries()) {
      add(box, 'p', i + 1 + ' · ' + row.group + ' · ' + settings(row));
    }
    add(box, 'p', compare(left, right));
  }
  for (const [i, row] of rows.entries()) {
    const box = add(doc.body, 'article');
    const result = evaluate(row);
    add(
      box,
      'h2',
      i +
        1 +
        ' · ' +
        row.group +
        ' · ' +
        (result.correct ? '两项正确' : '建议复测'),
    );
    add(box, 'p', settings(row) + ' · 记录于' + momentName(row.moment));
    add(
      box,
      'p',
      '预测　' +
        directions[row.prediction] +
        '，新平衡 c(B) = ' +
        row.answer +
        ' mol/L。' +
        row.reason,
    );
    const table = add(box, 'table');
    const header = add(add(table, 'thead'), 'tr');
    for (const col of [
      '过程',
      'c(A) / mol·L⁻¹',
      'c(B) / mol·L⁻¹',
      'Q',
      '正速率',
      '逆速率',
    ]) {
      add(header, 'th', col).setAttribute('scope', 'col');
    }
    const body = add(table, 'tbody');
    const times = [...new Set([-1, 0, 1, 2, 4, 8, 12, row.moment ?? 12])].sort(
      (a, b) => a - b,
    );
    for (const t of [...times, null]) {
      const data = sample(row, t);
      const tr = add(body, 'tr');
      add(tr, 'th', momentName(t)).setAttribute('scope', 'row');
      for (const n of [data.a, data.b, data.q, data.forward, data.reverse]) {
        add(tr, 'td', n.toFixed(4));
      }
    }
    add(box, 'p', conclusion(row) + result.feedback);
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
