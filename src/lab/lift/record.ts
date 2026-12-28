import type { Lesson } from '@/api/teaching/model';

import type { Entry } from './model';

import { signed } from '../impact/model';
import { experimentPrint } from '../workshop/experiment-print';
import {
  compare,
  endTick,
  evaluate,
  evidence,
  gravity,
  modes,
  prediction,
  sample,
  settings,
  setup,
  states,
  verdict,
} from './model';

function valid(item: unknown): item is Entry {
  if (!item || typeof item !== 'object') {
    return false;
  }
  const r = item as Entry;
  return (
    typeof r.mode === 'string' &&
    Object.hasOwn(modes, r.mode) &&
    typeof r.state === 'string' &&
    Object.hasOwn(states, r.state) &&
    Number.isInteger(r.mass) &&
    r.mass >= 10 &&
    r.mass <= 80 &&
    r.mass % 5 === 0 &&
    Number.isFinite(r.power) &&
    Number.isInteger(r.power * 5) &&
    r.power >= 0.2 &&
    r.power <= 5 &&
    Number.isInteger(r.tick) &&
    r.tick >= 0 &&
    r.tick <= endTick(r) &&
    Number.isFinite(r.force) &&
    r.force >= 0 &&
    r.force <= 2000 &&
    Number.isSafeInteger(r.slot) &&
    r.slot >= 0 &&
    typeof r.group === 'string' &&
    !!r.group.trim() &&
    typeof r.reason === 'string' &&
    r.reason.length <= 300
  );
}

export function restore(text: null | string): Entry[] {
  try {
    const raw: unknown = JSON.parse(text ?? '[]');
    if (Array.isArray(raw)) {
      // 保留每次预测和当时的条件，核对时按模型重新计算。
      return raw.filter(valid).map((r) => ({
        ...setup(r),
        group: r.group,
        slot: r.slot,
        reason: r.reason,
        state: r.state,
        force: r.force,
      }));
    }
  } catch {
    // 损坏的暂存不影响后续实操。
  }
  return [];
}

function conditions(row: Entry) {
  const speed = signed(sample(row).velocity);
  return settings(row) + ' · v ' + speed + ' m/s';
}

export function report(lesson: Lesson, rows: Entry[], pair: Entry[]): string {
  const { doc, add } = experimentPrint(
    lesson,
    lesson.title + ' · 升降机实操',
    rows.length,
  );
  add(
    doc.body,
    'p',
    `取向上为正，g = ${gravity} m/s²。支持力 N = m(g + a)，秤示数预测允许误差 ±0.5 N。自由落体只展示开始下落后的 1 秒，不演示碰撞。`,
  );
  const [a, b] = pair;
  if (a && b) {
    const box = add(doc.body, 'article');
    add(box, 'h2', '双组对照');
    for (const row of [a, b]) {
      add(box, 'p', [row.group, conditions(row), evidence(row)].join(' · '));
    }
    add(box, 'p', compare(a, b));
  }
  for (const [i, row] of rows.entries()) {
    const part = add(doc.body, 'article');
    add(part, 'h2', [i + 1, row.group, conditions(row)].join(' · '));
    if (row.mode !== 'fall') {
      add(part, 'p', '加速与制动时的加速度大小　' + row.power + ' m/s²');
    }
    add(part, 'p', '原答　' + prediction(row) + '　' + row.reason);
    add(part, 'p', '核对　' + evidence(row));
    add(part, 'p', verdict(row) + ' · ' + evaluate(row).feedback);
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
