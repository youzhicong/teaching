import type { Setup } from '../polarization/model';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import {
  brightness,
  compare,
  equation,
  evaluate,
  fresh,
  levels,
  output,
  series,
} from '../polarization/model';

describe('高中偏振实操', () => {
  it('按光实际通过的相邻透振轴写出计算过程，空架跳过，自然光只减半一次', () => {
    const s = { ...fresh(), middle: 30, natural: true };
    expect(equation(s)).toBe('I = 8 × ½ × cos²(90°) ≈ 0');
    expect(equation({ ...s, placement: 'between' })).toBe(
      'I = 8 × ½ × cos²(30°) × cos²(60°) ≈ 0.75',
    );
    expect(equation({ ...s, placement: 'after' })).toBe(
      'I = 8 × ½ × cos²(90°) × cos²(60°) ≈ 0',
    );
  });
  it('不插附加片时复现原课例全部角度与光源强度的读数', () => {
    expect(fresh()).toMatchObject({
      angle: 90,
      middle: 45,
      placement: 'out',
      source: 8,
      natural: false,
    });
    for (let source = 1; source <= 10; source++) {
      for (let angle = 0; angle <= 180; angle += 5) {
        const s = { ...fresh(), angle, source };
        const intensity = output(s);
        expect(intensity).toBeCloseTo(
          topics.polarization?.read(angle, source) ?? Number.NaN,
          10,
        );
        expect(levels(s)).toEqual([source, source, source, intensity]);
        expect(output({ ...s, middle: 90 })).toBe(intensity);
      }
    }
  });

  it('平行轴与反向轴等效，转到 45° 光强减半，正交时严格消光', () => {
    for (const angle of [0, 180]) {
      const s = { ...fresh(), angle };
      expect(output(s)).toBe(8);
      expect(brightness(s)).toBe('不变');
    }
    for (const angle of [45, 135]) {
      const s = { ...fresh(), angle };
      expect(output(s)).toBeCloseTo(4, 10);
      expect(brightness(s)).toBe('减弱');
    }
    expect(output(fresh())).toBe(0);
    expect(brightness(fresh())).toBe('熄灭');
  });

  it('在正交两片之间插入 45° 片可透光，放在检偏片之后仍然全暗', () => {
    const inserted: Setup = { ...fresh(), placement: 'between' };
    const behind: Setup = { ...fresh(), placement: 'after' };
    const path = levels(inserted);
    expect(path[2]).toBeCloseTo(4, 10);
    expect(path[3]).toBeCloseTo(2, 10);
    expect(output(inserted)).toBe(path[3]);
    expect(brightness(inserted)).toBe('减弱');
    expect(levels(behind)).toEqual([8, 8, 0, 0]);
    expect(brightness(behind)).toBe('熄灭');
    for (const middle of [0, 90, 180]) {
      expect(output({ ...inserted, middle })).toBe(0);
    }
  });

  it('自然光在起偏片后只折半一次，亮度判断以起偏片后为基准', () => {
    const parallel = { ...fresh(), natural: true, angle: 0 };
    expect(levels(parallel)).toEqual([8, 4, 4, 4]);
    expect(brightness(parallel)).toBe('不变');
    for (const placement of ['out', 'between', 'after'] as const) {
      const s = { ...fresh(), placement, angle: 60, middle: 30 };
      const path = levels(s);
      const natural = levels({ ...s, natural: true });
      expect(natural[0]).toBe(s.source);
      for (const [i, level] of path.entries()) {
        if (i > 0) {
          expect(natural[i]).toBeCloseTo(level / 2, 10);
        }
      }
    }
    expect(
      output({ ...fresh(), placement: 'between', natural: true }),
    ).toBeCloseTo(1, 10);
  });

  it('交换两片只改变其先后顺序，必须按相邻两轴夹角逐片计算', () => {
    const s: Setup = {
      ...fresh(),
      placement: 'between',
      angle: 60,
      middle: 30,
    };
    expect(output(s)).toBeCloseTo(4.5, 10);
    expect(output({ ...s, placement: 'after' })).toBeCloseTo(1.5, 10);
    expect(
      output({ ...s, angle: 30, middle: 60, placement: 'after' }),
    ).toBeCloseTo(4.5, 10);
    expect(output({ ...s, middle: 150 })).toBe(0);
    expect(output({ ...s, angle: 120, middle: 30 })).toBe(0);
  });

  it('正交时 45° 和 135° 均达到最大光强，钝角时取等效锐角的平分方向', () => {
    for (const [angle, maximum, peaks] of [
      [60, 4.5, [30]],
      [90, 2, [45, 135]],
      [120, 4.5, [150]],
    ] as const) {
      const maxima: number[] = [];
      for (let middle = 0; middle <= 180; middle++) {
        const s: Setup = { ...fresh(), placement: 'between', angle, middle };
        const value = output(s);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(maximum + 1e-10);
        if (Math.abs(value - maximum) < 1e-10) {
          maxima.push(middle);
        }
        expect(
          output({ ...s, angle: 180 - angle, middle: 180 - middle }),
        ).toBeCloseTo(value, 10);
      }
      expect(maxima).toEqual(peaks);
    }
  });

  it('逐度扫描两片时各有 181 个采样点，包含轴线两端且不改变当前摆法', () => {
    const s: Setup = { ...fresh(), placement: 'between' };
    const initial = { ...s };
    const extra = series(s, 'middle');
    const analyser = series(s, 'angle');
    expect(extra).toHaveLength(181);
    expect(analyser).toHaveLength(181);
    // 固定两端正交时扫中间片，和固定 45° 中间片扫检偏片，分别用倍角公式校验。
    for (let degree = 0; degree <= 180; degree++) {
      const sin = Math.sin((degree * Math.PI) / 90);
      expect(extra[degree]).toBeCloseTo(2 * sin ** 2, 10);
      expect(analyser[degree]).toBeCloseTo(2 * (1 + sin), 10);
    }
    expect(s).toEqual(initial);
  });

  it('接近正交的微弱光即使显示为 0.00 也有别于消光', () => {
    for (const angle of [89, 91]) {
      const s = { ...fresh(), angle };
      expect(output(s)).toBeGreaterThan(0);
      expect(output(s)).toBeLessThan(0.005);
      expect(brightness(s)).toBe('减弱');
      expect(evaluate(s, output(s), '减弱').pass).toBe(true);
      expect(evaluate(s, 0, '减弱').pass).toBe(true);
      expect(evaluate(s, 0, '熄灭').pass).toBe(false);
    }
  });

  it('分别核对光斑判断与数值，接受两位小数，拒绝不合理的输入', () => {
    const s = { ...fresh(), angle: 37 };
    expect(evaluate(s, 5.1, '减弱').pass).toBe(true);
    expect(evaluate(s, 5.11, '减弱')).toMatchObject({
      pass: false,
      amountOK: false,
      predictionOK: true,
    });
    expect(evaluate(s, 5.1, '不变')).toMatchObject({
      pass: false,
      amountOK: true,
      predictionOK: false,
    });
    for (const answer of [Number.NaN, Number.POSITIVE_INFINITY, -0.001, 80]) {
      expect(evaluate(fresh(), answer, '熄灭').amountOK).toBe(false);
    }
    expect(
      evaluate({ ...s, angle: 0, natural: true }, 4.001, '不变').amountOK,
    ).toBe(false);
    const inserted: Setup = { ...fresh(), placement: 'between' };
    for (const verdict of [
      evaluate(inserted, 0, '熄灭'),
      evaluate({ ...inserted, placement: 'after' }, 2, '减弱'),
      evaluate({ ...inserted, natural: true }, 2, '减弱'),
      evaluate({ ...fresh(), angle: 45 }, Math.sqrt(32), '减弱'),
    ]) {
      expect(verdict.pass).toBe(false);
      expect(verdict.message.trim()).toBeTruthy();
    }
  });

  it('对照支持同一摆法、等亮异角及插片位置不同，保留各组原始摆法', () => {
    const a: Setup = { ...fresh(), placement: 'between' };
    const b = { ...a, middle: 135 };
    const c: Setup = { ...a, placement: 'after' };
    const initial = [{ ...a }, { ...b }, { ...c }];
    expect(output(a)).toBeCloseTo(output(b), 10);
    expect(output(c)).toBe(0);
    for (const other of [a, b, c]) {
      expect(compare(a, other).trim()).toBeTruthy();
    }
    expect(compare(a, b)).not.toBe(compare(a, c));
    expect([a, b, c]).toEqual(initial);
  });
});
