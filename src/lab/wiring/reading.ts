import type { Measurement } from './solve';

import { numberText } from '../course/topic';

export interface Estimate {
  A: string;
  V: string;
  checked: boolean;
}
export function freshEstimate(): Estimate {
  return { A: '', V: '', checked: false };
}
export function dials(m: Measurement, estimate: Estimate) {
  return (['A', 'V'] as const).map((unit) => {
    const amp = unit === 'A';
    const name = amp ? '电流表' : '电压表';
    const max = amp ? 1.5 : 6;
    const step = max / 30;
    const value = amp ? m.ammeter : m.voltmeter;
    let unavailable = '';
    if (m.short) {
      unavailable = '模拟保护已断开';
    } else if (value === null) {
      unavailable = '无有效测量回路';
    } else if (value < -1e-8) {
      unavailable = '指针反偏，请先排查极性';
    } else if (value > max + 1e-8) {
      unavailable = '超出表盘量程';
    }
    const answer = estimate[unit].trim();
    const filled = answer !== '' && Number.isFinite(Number(answer));
    const delta = Number(answer) - (value ?? 0);
    const valid =
      !unavailable &&
      filled &&
      Number(answer) >= 0 &&
      Number(answer) <= max &&
      Math.abs(delta) <= step / 2 + 1e-8;
    let comment = unavailable || '待估读';
    if (estimate.checked && !unavailable && filled) {
      comment = '填写 ' + answer + ' ' + unit + ' · ';
      if (valid) {
        comment += '在半格以内';
      } else if (Number(answer) < 0 || Number(answer) > max) {
        comment += '超出表盘刻度';
      } else {
        comment +=
          (delta > 0 ? '偏高 ' : '偏低 ') +
          numberText(Math.abs(delta)) +
          ' ' +
          unit;
      }
    }
    return {
      unit,
      name,
      max,
      step,
      unavailable,
      filled,
      valid,
      comment,
      value,
    };
  });
}
export function readingNote(m: Measurement, estimate?: Estimate) {
  if (!estimate?.checked) {
    return '';
  }
  return dials(m, estimate)
    .filter((d) => !d.unavailable)
    .map((d) => d.name + ' ' + d.comment)
    .join('，');
}
