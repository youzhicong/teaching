import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import {
  compare,
  evaluate,
  fresh,
  move,
  original,
  snapshot,
  standard,
  status,
  valid,
} from '../dilution/model';

describe('高中一元弱酸稀释实操', () => {
  it('以 mol/L 独立解电离平衡方程，逐项核对原课例的 1000 组读数', () => {
    const ka = 1.8e-5;
    for (let stock = 1; stock <= 50; stock++) {
      const start = { ...fresh(), stock };
      let previous = snapshot(start);
      for (let factor = 1; factor <= 20; factor++) {
        const c = stock / (1000 * factor);
        // 设 h 为平衡时氢离子浓度，取 h² + Ka·h − Ka·c = 0 的正根。
        const h = (Math.sqrt(ka ** 2 + 4 * ka * c) - ka) / 2;
        const result = snapshot(move(start, 10 * factor));
        expect(result.degree).toBeCloseTo((100 * h) / c, 10);
        expect(result.hydrogen).toBeCloseTo(1000 * h, 10);
        expect(result.degree).toBeCloseTo(
          topics.dissociation?.read(stock, factor) ?? Number.NaN,
          10,
        );
        expect(result.amount).toBeCloseTo(10 * stock, 10);
        if (factor > 1) {
          expect(result.degree).toBeGreaterThan(previous.degree);
          expect(result.hydrogen).toBeLessThan(previous.hydrogen);
        }
        previous = result;
      }
    }
  });

  it('默认稀释五倍要加 40 mL 水，分次加水与一次到线等效，保留每步起点', () => {
    const start = fresh();
    const first = move(start, 31);
    const last = move(first, 50);
    expect(start).toEqual({ stock: 10, target: 5, steps: [] });
    expect(first.steps).toEqual([{ kind: 'water', ml: 21 }]);
    expect(last.steps).toEqual([...first.steps, { kind: 'water', ml: 19 }]);
    expect(standard(start).steps).toEqual([{ kind: 'water', ml: 40 }]);
    expect(snapshot(last)).toEqual(snapshot(standard(start)));
    expect(snapshot(last)).toMatchObject({
      volume: 50,
      factor: 5,
      concentration: 2,
      amount: 100,
    });
    expect(compare(first, last)).toContain('稀释');
    expect(compare(last, standard(start))).toContain('终态相同');
  });

  it('误加 50 mL 水后倒回刻线会损失溶质，实际仍为六倍稀释', () => {
    const over = move(fresh(), 60);
    const back = move(over, 50);
    const result = snapshot(back);
    expect(back.steps.at(-1)).toEqual({ kind: 'remove', ml: 10 });
    expect(result.volume).toBe(50);
    expect(result.amount).toBeCloseTo(100 * (5 / 6), 10);
    expect(result.factor).toBe(6);
    expect(result.concentration).toBeCloseTo(10 / 6, 10);
    expect(result.degree).toBe(snapshot(over).degree);
    expect(result.hydrogen).toBe(snapshot(over).hydrogen);
    expect(status(over)).toContain('总体积');
    expect(status(back)).toContain('带走');
    expect(compare(over, back)).toContain('体积不同');
    expect(compare(back, standard(back))).toContain('浓度却不同');
    expect(evaluate(back, 9.87, '减小')).toMatchObject({
      degreeOK: true,
      trendOK: true,
      goalOK: false,
      pass: false,
    });
    expect(evaluate(back, 9.05, '减小').message).toContain('目标电离度');
  });

  it('浓度达标但取液后体积不足也需重配，复测保留原液浓度与课堂目标', () => {
    const start = { ...fresh(), stock: 32, target: 8 };
    const wrong = move(standard(start), 40);
    expect(snapshot(wrong)).toMatchObject({ volume: 40, factor: 8 });
    expect(evaluate(wrong, snapshot(wrong).degree, '减小').goalOK).toBe(false);
    expect(original(wrong)).toEqual(start);
    expect(standard(wrong)).toEqual(move(start, 80));
    expect(compare(wrong, fresh())).toContain('相同起点');
  });

  it('分别批改百分数与氢离子浓度趋势，识别沿用原液浓度和漏乘百分数的错误', () => {
    const start = fresh();
    const done = standard(start);
    expect(evaluate(start, 4.15, '不变')).toMatchObject({
      degreeOK: true,
      trendOK: true,
      goalOK: false,
    });
    expect(evaluate(done, 9.05, '减小').pass).toBe(true);
    expect(evaluate(done, 9.04, '减小').pass).toBe(false);
    expect(evaluate(done, 9.05, '增大')).toMatchObject({
      degreeOK: true,
      trendOK: false,
      goalOK: true,
      pass: false,
    });
    expect(evaluate(done, 4.15, '减小').message).toContain('原液浓度');
    expect(evaluate(done, 0.09, '减小').message).toContain('百分数');
    for (const n of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(evaluate(done, n, '减小').degreeOK).toBe(false);
    }
  });

  it('取液再稀释要按剩余溶质算上限，拒绝超出二十倍的整数液位', () => {
    const retained = move(move(fresh(), 60), 50);
    expect(snapshot(retained).limit).toBe(166);
    const last = move(retained, 166);
    expect(valid(last)).toBe(true);
    expect(snapshot(last).factor).toBeCloseTo(19.92, 10);
    expect(snapshot(last).amount).toBeCloseTo(100 * (5 / 6), 10);
    expect(move(retained, 167)).toEqual(retained);
    expect(
      valid({
        ...retained,
        steps: [...retained.steps, { kind: 'water', ml: 117 }],
      }),
    ).toBe(false);
    const half = move(move(fresh(), 20), 10);
    expect(snapshot(half).limit).toBe(100);
    expect(snapshot(move(half, 100)).factor).toBe(20);
  });

  it('拒绝非整数、越界和重复液位，检查每个中间步骤', () => {
    const start = fresh();
    for (const volume of [
      9,
      10,
      10.5,
      201,
      Number.NaN,
      Number.POSITIVE_INFINITY,
    ]) {
      expect(move(start, volume)).toEqual(start);
    }
    for (const bad of [
      null,
      { ...start, stock: 0 },
      { ...start, stock: 51 },
      { ...start, stock: 1.5 },
      { ...start, target: 1 },
      { ...start, target: 21 },
      { ...start, target: 2.5 },
      { ...start, steps: null },
      { ...start, steps: [null] },
      { ...start, steps: [{ kind: 'acid', ml: 10 }] },
      { ...start, steps: [{ kind: 'water', ml: 0 }] },
      { ...start, steps: [{ kind: 'water', ml: 0.5 }] },
      { ...start, steps: [{ kind: 'remove', ml: -1 }] },
      {
        ...start,
        steps: [
          { kind: 'remove', ml: 1 },
          { kind: 'water', ml: 1 },
        ],
      },
      {
        ...start,
        steps: [
          { kind: 'water', ml: 191 },
          { kind: 'remove', ml: 1 },
        ],
      },
    ]) {
      expect(valid(bad)).toBe(false);
    }
    expect(valid(standard({ ...start, stock: 50, target: 20 }))).toBe(true);
    expect(valid(standard({ ...start, stock: 1, target: 2 }))).toBe(true);
  });

  it('满 60 步时停止追加操作，恢复时拒绝超长记录', () => {
    let s = fresh();
    for (let volume = 11; volume <= 70; volume++) {
      s = move(s, volume);
    }
    expect(s.steps).toHaveLength(60);
    expect(valid(s)).toBe(true);
    expect(move(s, 71)).toEqual(s);
    expect(valid({ ...s, steps: [...s.steps, { kind: 'water', ml: 1 }] })).toBe(
      false,
    );
  });
});
