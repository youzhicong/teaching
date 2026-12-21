import { describe, expect, it } from 'vitest';

import { balance, tasks } from '../workshop/balance';
import { clipFace, cut, directions, faces } from '../workshop/section';

describe('正方体的截面', () => {
  it('体对角线垂面的临界点去重，并识别正六边形', () => {
    const regular = cut(directions.diagonal, 0, 2);
    expect(regular.regular).toBe(true);
    expect(regular.area).toBeCloseTo(3 * Math.sqrt(3), 9);
    expect(regular.radius).toBeCloseTo(Math.sqrt(3), 9);
    for (const p of regular.points) {
      expect(p.length()).toBeCloseTo(Math.sqrt(2));
    }
    expect(cut(directions.diagonal, 100 / 3, 2).points).toHaveLength(3);
    expect(cut(directions.diagonal, 33, 2).regular).toBe(false);
    expect(cut(directions.diagonal, 33, 2).points).toHaveLength(6);
  });
  it('自由斜切可以依次出现六、五、四、三边形', () => {
    expect(
      [0, 20, 49, 80].map((v) => cut(directions.oblique, v, 2).points.length),
    ).toEqual([6, 5, 4, 3]);
  });
  it('两块在同一圈交点处分离，过顶点时不会重复连边', () => {
    for (const n of Object.values(directions)) {
      for (const offset of [-80, -100 / 3, 0, 20, 100 / 3, 65]) {
        const section = cut(n, offset, 2);
        for (const side of [-1, 1]) {
          const points = faces.flatMap((face) => {
            const vs = clipFace(face, section, side);
            for (const [i, v] of vs.entries()) {
              expect(side * (n.dot(v) - section.offset)).toBeGreaterThanOrEqual(
                -1e-9,
              );
              expect(vs.slice(i + 1).every((q) => q.distanceTo(v) > 1e-9)).toBe(
                true,
              );
            }
            return vs;
          });
          for (const p of section.points) {
            expect(points.some((q) => q.distanceTo(p) < 1e-9)).toBe(true);
          }
        }
      }
    }
  });
  it('三种切法的所有整数位置都落在棱上，面积对称且随棱长平方变化', () => {
    for (const n of Object.values(directions)) {
      for (let i = -92; i <= 92; i++) {
        const s = cut(n, i, 2);
        expect(s.points.length).toBeGreaterThanOrEqual(3);
        expect(s.points.length).toBeLessThanOrEqual(6);
        expect(s.area).toBeGreaterThan(0);
        expect(cut(n, -i, 4).area).toBeCloseTo(4 * s.area, 8);
        for (const p of s.points) {
          expect(p.dot(n)).toBeCloseTo(s.offset, 8);
          expect(
            p.toArray().filter((v) => Math.abs(v) === 1).length,
          ).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });
});
describe('杠杆挑战', () => {
  it('每题都能在右侧刻度找到唯一平衡位置', () => {
    for (const { left, right } of tasks) {
      expect(balance(left, right).difference).not.toBe(0);
      const positions = [1, 2, 3, 4, 5, 6].filter(
        (distance) => balance(left, { ...right, distance }).angle === 0,
      );
      expect(positions.length).toBe(1);
      expect(positions[0]).toBe((left.count * left.distance) / right.count);
    }
  });
});
