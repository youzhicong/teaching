import type { Lesson } from '@/api/teaching/model';

import type { Entry, Setup } from './model';

import { experimentPrint } from '../workshop/experiment-print';
import { changes, compare, evaluate, isSetup, sample } from './model';

export function apparatus(s: Setup): Setup {
  const { scene, pressure, volume, target, amount, fast, locked } = s;
  return { scene, pressure, volume, target, amount, fast, locked };
}
function valid(row: unknown, scene: string): row is Entry {
  if (!row || typeof row !== 'object') {
    return false;
  }
  const r = row as Entry;
  return (
    r.scene === scene &&
    isSetup(r) &&
    (r.time === null ||
      (Number.isFinite(r.time) &&
        r.time >= 0 &&
        r.time <= 10 &&
        Number.isInteger(r.time * 10))) &&
    typeof r.group === 'string' &&
    !!r.group.trim() &&
    typeof r.reason === 'string' &&
    r.reason.length <= 300 &&
    typeof r.prediction === 'string' &&
    Object.hasOwn(changes, r.prediction) &&
    Number.isFinite(r.answer) &&
    r.answer >= 0
  );
}
export function restore(text: null | string, scene: string): Entry[] {
  try {
    const rows: unknown = JSON.parse(text ?? '[]');
    if (Array.isArray(rows)) {
      return rows
        .filter((r): r is Entry => valid(r, scene))
        .map((r) => ({
          ...apparatus(r),
          time: r.time,
          group: r.group,
          reason: r.reason,
          prediction: r.prediction,
          answer: r.answer,
        }));
    }
  } catch {
    // 恢复原始操作与作答，不沿用旧读数。
  }
  return [];
}

export function instant(time: null | number) {
  return time === null ? '充分稳定' : time.toFixed(1) + ' s';
}
export function unit(r: Setup) {
  return r.scene === 'idealvolume' ? 'L/mol' : 'kPa';
}
export function settings(s: Setup) {
  switch (s.scene) {
    case 'boyle':
      return [
        s.fast ? '快速调节' : '缓慢调节',
        '初压 ' + s.pressure + ' kPa',
        '50 → ' + s.volume + ' mL',
      ].join(' · ');
    case 'charles':
      return [
        s.locked ? '锁定活塞' : '松开活塞',
        '初压 ' + s.pressure + ' kPa',
        '300 → ' + s.target + ' K',
      ].join(' · ');
    default:
      return [
        s.amount + ' mol',
        s.pressure + ' kPa',
        '300 → ' + s.target + ' K',
      ].join(' · ');
  }
}
export const notes = {
  boyle: '快速调节按绝热近似，随后与 300 K 环境换热。缓慢调节视为等温。',
  charles: '锁定时保持 50 mL，松开时维持初压。气体与恒温环境逐渐达到热平衡。',
  idealvolume:
    '忽略活塞摩擦，内外压强相等。R 取 8.314 L·kPa/(mol·K)，计算时使用实际气温。',
};
export function evidence(s: Setup, t: null | number) {
  const { temp, p, v, vm } = sample(s, t);
  if (s.scene === 'idealvolume') {
    return (
      v.toFixed(3) + ' L ÷ ' + s.amount + ' mol ≈ ' + vm.toFixed(3) + ' L/mol'
    );
  }
  return (
    temp.toFixed(2) + ' K · ' + v.toFixed(2) + ' mL · ' + p.toFixed(2) + ' kPa'
  );
}

export function report(lesson: Lesson, rows: Entry[], pair: Entry[]) {
  const { doc, add } = experimentPrint(
    lesson,
    lesson.title + ' · 气体实操',
    rows.length,
  );
  const [a, b] = pair;
  const first = rows[0];
  if (first) {
    add(
      doc.body,
      'p',
      '理想气体，初温 300 K。' +
        notes[first.scene] +
        '换热过程按时间常数 2 s 的指数变化示意。',
    );
  }
  if (a && b) {
    const box = add(doc.body, 'article');
    add(box, 'h2', '分组对照');
    for (const [i, row] of [a, b].entries()) {
      add(
        box,
        'p',
        i +
          1 +
          ' · ' +
          row.group +
          ' · ' +
          settings(row) +
          ' · ' +
          instant(row.time) +
          ' · ' +
          evidence(row, row.time),
      );
    }
    add(box, 'p', compare(a, b));
  }
  for (const [i, row] of rows.entries()) {
    const box = add(doc.body, 'article');
    const result = evaluate(row);
    const chem = row.scene === 'idealvolume';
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
    add(box, 'p', settings(row) + ' · ' + instant(row.time) + '取样');
    add(
      box,
      'p',
      '预测　' +
        (chem ? '摩尔体积' : '压强') +
        changes[row.prediction] +
        '，' +
        row.answer +
        ' ' +
        unit(row) +
        '。' +
        row.reason,
    );
    add(box, 'p', '核对　' + evidence(row, row.time) + '。' + result.feedback);
    const table = add(box, 'table');
    const head = add(add(table, 'thead'), 'tr');
    for (const label of [
      '时刻',
      '气温 / K',
      '压强 / kPa',
      chem ? '总体积 / L' : '体积 / mL',
      chem ? '摩尔体积 / (L/mol)' : 'pV/T',
    ]) {
      add(head, 'th', label).setAttribute('scope', 'col');
    }
    const body = add(table, 'tbody');
    const times = [...new Set([0, 1, 2, 4, 6, 8, 10, row.time ?? 10])].sort(
      (x, y) => x - y,
    );
    for (const t of [...times, null]) {
      const { p, v, temp, vm } = sample(row, t);
      const tr = add(body, 'tr');
      add(
        tr,
        'th',
        instant(t) + (t === row.time ? '（取样）' : ''),
      ).setAttribute('scope', 'row');
      for (const value of [temp, p, v, chem ? vm : (p * v) / temp]) {
        add(tr, 'td', value.toFixed(3));
      }
    }
    if (!chem) {
      add(box, 'p', 'pV/T 的单位为 kPa·mL/K，同一份气体在各时刻的值相同。');
    }
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
