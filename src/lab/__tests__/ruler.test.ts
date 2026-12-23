// @vitest-environment happy-dom
import type { RecordRow } from '../ruler/model';

import { describe, expect, it } from 'vitest';

import {
  blank,
  cm,
  diagnose,
  fresh,
  lengths,
  limit,
  measure,
  restore,
  size,
  valid,
} from '../ruler/model';
import { compare, report } from '../ruler/record';

function row(): RecordRow {
  return {
    ...fresh(),
    begin: '1.00',
    end: '7.34',
    length: '6.34',
    group: '第 1 组',
    reason: '扣除起点',
  };
}
describe('双窗读尺', () => {
  it('4 根样条移动到任一刻度，正视时长度都不变', () => {
    for (const [sample, length] of lengths.entries()) {
      const s = { ...fresh(), sample };
      expect(limit(s, -5)).toBe(0);
      expect(limit(s, 5000)).toBe(size - length);
      for (let n = 0; n <= size - length; n++) {
        s.start = n;
        const r = measure(s);
        expect(r.distance).toBe(length);
        expect(r.missing).toBe(false);
        expect(
          diagnose(s, { begin: cm(n), end: cm(n + length), length: cm(length) })
            .pass,
        ).toBe(true);
      }
    }
  });
  it('分别改变两端视线，偏差有正有负，等量偏移抵消但不能判作正视', () => {
    for (const left of [-1, 0, 1]) {
      for (const right of [-1, 0, 1]) {
        const r = { ...row(), left, right, start: 200 };
        const m = measure(r);
        expect(m.start).toBe(200 - left * 12);
        expect(m.end).toBe(834 - right * 12);
        expect(m.bias).toBe(12 * (left - right));
        const d = diagnose(r, {
          begin: cm(m.start),
          end: cm(m.end),
          length: cm(m.distance),
        });
        expect(d.pass).toBe(!(left || right));
        if (m.bias !== 0) {
          expect(d.hint).toContain(m.bias > 0 ? '偏大' : '偏小');
        } else if (left) {
          expect(d.hint).toContain('碰巧不变');
        }
      }
    }
  });
  it('区分尺外、磨损、把终点当长度、估读和计算错误', () => {
    const s = row();
    expect(diagnose({ ...s, start: 0, left: 1 }, blank()).title).toContain(
      '超出量程',
    );
    expect(diagnose({ ...s, start: 99, worn: true }, blank()).title).toContain(
      '磨损',
    );
    expect(diagnose({ ...s, worn: true }, s).pass).toBe(true);
    expect(diagnose(s, { ...s, length: '7.34' }).hint).toContain(
      '多计 1.00 cm',
    );
    expect(diagnose(s, { ...s, begin: '1' }).title).toContain('估读位');
    expect(diagnose(s, { ...s, end: '7.35', length: '6.35' }).pass).toBe(true);
    expect(diagnose(s, { ...s, end: '7.36', length: '6.36' }).pass).toBe(false);
    expect(diagnose(s, { ...s, length: '6.33' }).title).toContain('差值');
    expect(diagnose(s, { ...s, begin: '7.34', end: '1.00' }).title).toContain(
      '写反',
    );
    for (const value of [
      '1e3',
      '-0',
      'Infinity',
      'NaN',
      '1.2.3',
      '3.3333',
      '',
    ]) {
      expect(valid(value)).toBe(false);
    }
  });
  it('恢复记录、成对复评及纯文本导出', () => {
    const first = row();
    const second = {
      ...first,
      group: '第 2 组',
      right: -1,
      reason: '<script>斜视</script>',
    };
    const third = { ...first, ...blank(), worn: true, start: 0 };
    expect(compare(first, second)).toContain('0.12 cm');
    expect(compare(first, third)).toContain('刻线不可读');
    expect(compare(first, { ...second, sample: 2 })).toContain('不同样条');
    expect(compare(first, first)).toContain('0.00 cm');
    expect(restore('bad')).toEqual([]);
    expect(
      restore(
        JSON.stringify([
          first,
          second,
          third,
          { ...first, begin: 'x' },
          { ...first, start: 799 },
        ]),
      ),
    ).toEqual([first, second, third]);
    const html = report('读尺', '初中物理', [first, second, third]);
    expect(html).toContain('7.34 − 1.00 = 6.34');
    expect(html).toContain('起点刻线已磨损');
    expect(html).toContain('偏大 0.12 cm');
    expect(html).toContain('&lt;script&gt;斜视');
    expect(html).not.toContain('<script>');
  });
});
