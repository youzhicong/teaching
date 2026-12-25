// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { Entry, Setup } from '../film/model';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import {
  area,
  compare,
  coverage,
  diameter,
  dilutions,
  drops,
  evaluate,
  grid,
  height,
  initial,
  sampleVolume,
  setup,
  sizes,
  tally,
  width,
} from '../film/model';
import { report, restore } from '../film/record';

const paper = grid(initial);
const good: Entry = {
  ...initial,
  slot: 0,
  marked: paper.reference,
  volume: 50,
  diameter: 1.08,
  reason: '边缘覆盖至少一半时计入',
  group: '第一组',
};
const under: Entry = {
  ...good,
  marked: paper.cells.filter((c) => c.ratio === 1).map((c) => c.i),
  diameter: 1.74,
};
const over: Entry = {
  ...good,
  marked: paper.cells.filter((c) => c.ratio > 0).map((c) => c.i),
  diameter: 0.65,
  group: '第二组',
};

describe('油膜几何与单位换算', () => {
  it('裁剪三角形得到半格，擦边不计，逆序不改变面积', () => {
    const triangle = [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 0, y: 4 },
    ];
    expect(coverage(triangle, 0, 0, 4)).toBe(0.5);
    expect(coverage(triangle.toReversed(), 0, 0, 2)).toBe(1);
    expect(coverage(triangle, 2, 2, 2)).toBe(0);
    expect(coverage(triangle, 8, 8, 2)).toBe(0);
  });
  it('所有滴数、稀释比例、铺展状态和格纸下的油膜都在盘内，各格相交面积之和守恒', () => {
    for (const count of drops) {
      for (const dilution of dilutions) {
        for (const early of [true, false]) {
          for (const size of sizes) {
            const s: Setup = { count, dilution, early, size };
            const g = grid(s);
            expect(
              g.points.every(
                (p) => p.x >= 0 && p.y >= 0 && p.x <= width && p.y <= height,
              ),
            ).toBe(true);
            const total = area(g.points);
            expect(
              g.cells.reduce((sum, c) => sum + c.ratio * size * size, 0),
            ).toBeCloseTo(total, 7);
            expect(total).toBeCloseTo(
              (1e7 / (count * dilution)) * (early ? 0.5 : 1),
              8,
            );
            expect(diameter(sampleVolume(s), total)).toBeCloseTo(
              early ? 2 : 1,
              8,
            );
            expect(g.reference.length).toBeGreaterThan(0);
          }
        }
      }
    }
  });
  it('粗细格纸共享轮廓，网格估算与理想单层厚度有差别', () => {
    const finer = grid({ ...initial, size: 2 });
    expect(finer.points).toEqual(paper.points);
    expect(tally(initial, [], paper).estimate).toBeNull();
    expect(topics.film?.read(50, 500)).toBe(1);
    expect(evaluate(good)).toMatchObject({
      correct: true,
      expected: 464,
      volume: 50,
    });
    const result = evaluate({
      ...good,
      size: 2,
      marked: finer.reference,
      diameter: 1.02,
    });
    expect(result).toMatchObject({
      correct: true,
      expected: 492,
      measured: 492,
    });
    expect(result.reference).toBeCloseTo(topics.film?.read(50, 492) ?? 0, 8);
  });
});

describe('课堂判读与复测', () => {
  it('整格法和沾边法的误差方向相反，算对所标厚度不代表数格正确', () => {
    expect(evaluate(under)).toMatchObject({
      measured: 288,
      computedOK: true,
      correct: false,
    });
    expect(evaluate(under).missing).toHaveLength(11);
    expect(evaluate(under).feedback).toContain('厚度偏大');
    expect(evaluate(over)).toMatchObject({
      measured: 768,
      computedOK: true,
      correct: false,
    });
    expect(evaluate(over).extra).toHaveLength(19);
    expect(evaluate(over).feedback).toContain('厚度偏小');
  });
  it('错格互换不能蒙对，空白处不计', () => {
    const swapped = { ...good, marked: [0, ...good.marked.slice(1)] };
    expect(evaluate(swapped)).toMatchObject({
      measured: 464,
      computedOK: true,
      gridOK: false,
      extra: [0],
      missing: good.marked.slice(0, 1),
    });
    expect(evaluate(swapped).feedback).toContain('抵消');
  });
  it('区分一滴溶液、纯油体积、格数和面积，接受两位小数', () => {
    expect(
      evaluate({ ...good, volume: 20000, diameter: 431.03 }).feedback,
    ).toContain('一滴溶液');
    expect(
      evaluate({ ...good, volume: 20000, diameter: 431.03 }).feedback,
    ).toContain('代入方法正确');
    expect(evaluate({ ...good, diameter: 17.24 }).feedback).toContain('平方');
    expect(evaluate({ ...good, diameter: 1.07 }).computedOK).toBe(false);
    const other: Setup = { ...initial, count: 60, dilution: 625 };
    const marked = grid(other).reference;
    const d = diameter(sampleVolume(other), marked.length * 16);
    expect(
      evaluate({
        ...good,
        ...other,
        marked,
        volume: 26.67,
        diameter: Number(d.toFixed(2)),
      }).correct,
    ).toBe(true);
  });
  it('未充分铺开即使数格与换算都正确也不能推断分子直径，对照要先排除条件差异', () => {
    const s = { ...initial, early: true };
    const marked = grid(s).reference;
    const early = {
      ...good,
      ...s,
      marked,
      diameter: 500 / (16 * marked.length),
    };
    expect(evaluate(early)).toMatchObject({
      computedOK: true,
      gridOK: true,
      correct: false,
    });
    expect(evaluate(early).feedback).toContain('不能当作分子直径');
    expect(compare(good, early)).toContain('未充分铺展');
    expect(compare(good, { ...early, count: 80 })).toContain('先固定');
    expect(compare(good, { ...good, size: 2 })).toContain('每格面积不同');
    expect(setup(good)).toEqual(initial);
  });
  it('只恢复合法原始输入，丢弃重复、越界或损坏的格号，报告重新核算并转义文本', () => {
    expect(restore(null)).toEqual([]);
    expect(restore('坏数据')).toEqual([]);
    const bad = [
      { marked: [] },
      { slot: -1 },
      { marked: [0, 0] },
      { marked: [112] },
      { marked: [1.2] },
      { count: 0 },
      { dilution: 0 },
      { early: 'false' },
      { volume: 0 },
      { diameter: -2 },
      { size: 3 },
      { group: '' },
    ];
    expect(
      restore(
        JSON.stringify([
          ...bad.map((v) => ({ ...good, ...v })),
          { ...good, expected: -1 },
        ]),
      ),
    ).toEqual([good]);
    const lesson: Lesson = {
      lessonId: 1,
      stage: '高中',
      subject: '物理',
      title: '油膜法估算分子直径',
      scene: 'film',
      published: true,
      book: '学校<必修>',
      summary: '',
    };
    const html = report(
      lesson,
      [{ ...under, reason: '<script>原答</script>' }, over],
      [under, over],
    );
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;原答');
    expect(html).toContain('学校&lt;必修&gt;');
    expect(html.match(/<svg/g)).toHaveLength(2);
    for (const text of [
      '漏计 11 格',
      '多计 19 格',
      '两组对照',
      '464 cm²',
      '模型面积 500.00 cm²',
    ]) {
      expect(html).toContain(text);
    }
  });
});
