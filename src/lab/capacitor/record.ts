import type { Lesson } from '@/api/teaching/model';

import type { Entry, Setup } from './model';

import { experimentPrint } from '../workshop/experiment-print';
import {
  compare,
  direction,
  directions,
  evaluate,
  isSetup,
  isTime,
  modes,
  sample,
} from './model';

export function apparatus(s: Setup): Setup {
  const { resistance, capacitance, initial, switches } = s;
  return {
    resistance,
    capacitance,
    initial,
    switches: switches.map(({ time, mode }) => ({ time, mode })),
  };
}
function valid(row: unknown): row is Entry {
  if (!row || typeof row !== 'object') {
    return false;
  }
  const r = row as Entry;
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
    isTime(r.time)
  );
}
export function restore(text: null | string): Entry[] {
  try {
    const data: unknown = JSON.parse(text ?? '[]');
    if (Array.isArray(data)) {
      return data.filter(valid).map((r) => ({
        ...apparatus(r),
        group: r.group,
        reason: r.reason,
        prediction: r.prediction,
        answer: r.answer,
        time: r.time,
      }));
    }
  } catch {
    // 暂存损坏时从空记录开始，不影响实验操作。
  }
  return [];
}

export function showCurrent(value: number) {
  if (value === 0) {
    return '0.000';
  }
  const text =
    Math.abs(value) < 0.001 ? value.toExponential(1) : value.toFixed(3);
  return (value > 0 ? '+' : '') + text;
}

export function settings(s: Setup) {
  return [
    s.resistance + ' kΩ',
    s.capacitance + ' μF',
    '初压 ' + s.initial + ' V',
    'τ = ' + sample(s, 0).tau + ' s',
  ].join(' · ');
}

export function sequence(s: Setup) {
  return s.switches
    .map((e) => e.time.toFixed(1) + ' s ' + modes[e.mode])
    .join(' → ');
}

export function reading(r: Entry) {
  const obs = sample(r, r.time);
  return (
    r.time.toFixed(1) +
    ' s · ' +
    modes[obs.mode] +
    ' · ' +
    obs.voltage.toFixed(3) +
    ' V · ' +
    showCurrent(obs.current) +
    ' mA'
  );
}

export const explanation =
  '电源为理想 6 V 直流电源。断开时忽略漏电和电表分流，放电经过同一电阻。电流以流入电容器正极板为正。';

export function report(lesson: Lesson, rows: Entry[], pair: Entry[]) {
  const { doc, add } = experimentPrint(
    lesson,
    lesson.title + ' · 充放电实操',
    rows.length,
  );
  add(doc.body, 'p', explanation + '切换时刻按新挡位读电流，电容端电压连续。');
  const [a, b] = pair;
  if (a && b) {
    const box = add(doc.body, 'article');
    add(box, 'h2', '分组对照');
    add(box, 'p', '① ' + a.group + ' · ' + reading(a));
    add(box, 'p', '② ' + b.group + ' · ' + reading(b));
    add(box, 'p', compare(a, b));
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
    add(box, 'p', settings(row));
    add(box, 'p', '开关操作　' + sequence(row));
    add(
      box,
      'p',
      '预测　' +
        row.time.toFixed(1) +
        ' s，' +
        directions[row.prediction] +
        '，端电压 ' +
        row.answer +
        ' V。' +
        row.reason,
    );
    add(
      box,
      'p',
      '实测　' +
        reading(row) +
        ' · ' +
        directions[direction(row, row.time)] +
        '。' +
        result.feedback,
    );
    const table = add(box, 'table');
    const head = add(add(table, 'thead'), 'tr');
    for (const text of [
      '时刻 / s',
      '挡位',
      '端电压 / V',
      '电流 / mA',
      '电荷量 / mC',
    ]) {
      add(head, 'th', text).setAttribute('scope', 'col');
    }
    const body = add(table, 'tbody');
    // 同一电容在开关切换的前后电压相同。由上一个回路的电阻压降给出左极限。
    const times = new Set([
      0,
      1,
      2,
      4,
      6,
      8,
      10,
      row.time,
      ...row.switches.map((e) => e.time),
    ]);
    for (const t of [...times].sort((x, y) => x - y)) {
      const state = sample(row, t);
      const index = row.switches.findIndex((e) => e.time === t);
      const previous = row.switches[index - 1];
      function sampleRow(label: string, mode: string, current: number) {
        const tr = add(body, 'tr');
        add(tr, 'th', label).setAttribute('scope', 'row');
        for (const value of [
          mode,
          state.voltage.toFixed(3),
          showCurrent(current),
          state.charge.toFixed(3),
        ]) {
          add(tr, 'td', value);
        }
      }
      if (previous && previous.mode !== state.mode) {
        const prior = sample(
          { ...row, switches: row.switches.slice(0, index) },
          t,
        );
        sampleRow(t.toFixed(1) + '⁻', modes[prior.mode], prior.current);
      }
      sampleRow(
        t.toFixed(1) + (t === row.time ? '（取样）' : ''),
        modes[state.mode],
        state.current,
      );
    }
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}
