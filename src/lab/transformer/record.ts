import type { Lesson } from '@/api/teaching/model';

import type { Entry } from './model';

import { experimentPrint } from '../workshop/experiment-print';
import {
  compare,
  evaluate,
  evidence,
  readings,
  sample,
  settings,
  setup,
} from './model';

function valid(row: unknown): row is Entry {
  if (!row || typeof row !== 'object') {
    return false;
  }
  const r = row as Entry;
  return (
    [r.ac, r.closed, r.reversed].every((v) => typeof v === 'boolean') &&
    [r.primary, r.secondary].every(
      (n) => Number.isInteger(n) && n >= 10 && n <= 200 && n % 10 === 0,
    ) &&
    r.primary >= 50 &&
    Number.isFinite(r.time) &&
    Number.isInteger(r.time * 2) &&
    r.time >= 0 &&
    r.time <= 40 &&
    [r.voltage, r.current].every(Number.isFinite) &&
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
        time: r.time,
        group: r.group,
        voltage: r.voltage,
        current: r.current,
        reason: r.reason,
      }));
    }
  } catch {
    // 忽略损坏的本地记录，仍可继续上课。
  }
  return [];
}
export function report(lesson: Lesson, rows: Entry[], pair: Entry[]) {
  const { doc, add } = experimentPrint(
    lesson,
    lesson.title + ' · 变压器实操',
    rows.length,
  );
  add(
    doc.body,
    'p',
    '原边 6 V 有效值，50 Hz 正弦电源。电压表跨接副边，交流挡读有效值，直流挡读整周期平均值。负载为 60 Ω 纯电阻。理想模型忽略损耗、励磁电流与开关暂态。',
  );
  const [a, b] = pair;
  if (a && b) {
    const box = add(doc.body, 'article');
    add(box, 'h2', '分组对照');
    for (const r of [a, b]) {
      add(box, 'p', r.group + ' · ' + settings(r) + ' · ' + evidence(r));
    }
    add(box, 'p', compare(a, b));
  }
  for (const [i, r] of rows.entries()) {
    const box = add(doc.body, 'article');
    const result = evaluate(r);
    const value = readings(r);
    add(
      box,
      'h2',
      [i + 1, r.group, result.correct ? '两项正确' : '建议复测'].join(' · '),
    );
    add(box, 'p', settings(r));
    add(
      box,
      'p',
      '预测　表显 ' + r.voltage + ' V · 负载 ' + r.current + ' mA　' + r.reason,
    );
    add(
      box,
      'p',
      '核对　' +
        evidence(r) +
        ' · 原边电流 ' +
        value.primaryCurrent.toFixed(2) +
        ' mA · 负载功率 ' +
        value.watts.toFixed(3) +
        ' W',
    );
    add(box, 'p', result.feedback);
    const table = add(box, 'table');
    const head = add(add(table, 'thead'), 'tr');
    for (const label of [
      '时刻 / ms',
      '输入瞬时值 / V',
      '输出瞬时值 / V',
      '负载瞬时值 / mA',
    ]) {
      add(head, 'th', label).setAttribute('scope', 'col');
    }
    const body = add(table, 'tbody');
    for (const t of [...new Set([0, 5, 10, 15, 20, r.time])].sort(
      (x, y) => x - y,
    )) {
      const tr = add(body, 'tr');
      const p = sample(r, t);
      add(tr, 'th', t + (r.time === t ? '（取样）' : '')).setAttribute(
        'scope',
        'row',
      );
      for (const n of [p.source, p.output, p.load]) {
        add(tr, 'td', n.toFixed(3));
      }
    }
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
