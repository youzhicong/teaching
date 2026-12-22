import { describe, expect, it } from 'vitest';

import {
  advance,
  atRest,
  detach,
  hang,
  initialBench,
  readings,
  stopAngle,
} from '../workshop/apparatus';
import { experimentTable } from '../workshop/lesson-log';

const rest = { angle: 0, speed: 0 };
describe('讲台杠杆实验', () => {
  it('先装杆并调平才能挂钩码，空杆调平后指针回零', () => {
    const bare = initialBench(true);
    expect(hang(bare, 'left', 2)).toBe(bare);
    const installed = { ...bare, mounted: true };
    expect(hang(installed, 'left', 2)).toBe(installed);
    const tilted = advance(installed, rest, 6);
    expect(tilted.angle).toBeGreaterThan(0);
    expect(tilted.angle).toBeLessThan(stopAngle);
    expect(advance({ ...installed, trim: 0 }, tilted, 6)).toEqual(rest);
    expect(advance({ ...installed, trim: 1 }, rest, 6).angle).toBeLessThan(0);
  });
  it('扶平瞬间和错误一侧的限位都不能被误判为停稳', () => {
    const rig = initialBench();
    expect(atRest(rig, rest)).toBe(false);
    expect(atRest(rig, { angle: -stopAngle, speed: 0 })).toBe(false);
    const result = advance(rig, { angle: -stopAngle, speed: 0 }, 4);
    expect(atRest(rig, result)).toBe(true);
    expect(result.angle).toBe(stopAngle);
  });
  it('挂孔有范围，钩码能叠加、换位、逐个取下', () => {
    const bench = initialBench();
    for (const distance of [0, 11, 1.5]) {
      expect(hang(bench, 'left', distance)).toBe(bench);
    }
    let changed = bench;
    for (let i = 0; i < 6; i++) {
      changed = hang(changed, 'left', 3);
    }
    expect(changed.left.count).toBe(4);
    expect(hang(changed, 'left', 8, true).left).toEqual({
      count: 4,
      distance: 8,
    });
    expect(detach(detach(bench, 'right'), 'right').right.count).toBe(0);
    expect(bench.left.count).toBe(2);
  });
  it('2 个钩码挂在 6 厘米处与 1 个挂在 12 厘米处平衡', () => {
    const bench = initialBench();
    const tilted = advance(bench, rest, 2);
    expect(tilted.angle).toBeCloseTo(stopAngle);
    const balanced = hang(bench, 'right', 6, true);
    expect(readings(balanced)).toMatchObject({
      left: { force: 1, distance: 6, moment: 6 },
      right: { force: 0.5, distance: 12, moment: 6 },
      level: true,
    });
    expect(advance(balanced, tilted, 0.25).angle).toBeLessThan(tilted.angle);
    expect(advance(balanced, tilted, 8)).toEqual(rest);
    expect(advance(hang(bench, 'right', 7), rest, 2).angle).toBeCloseTo(
      -stopAngle,
    );
  });
  it('不同负载在两侧限位处能停稳，调换左右侧后倾角对称', () => {
    for (let left = 1; left <= 10; left++) {
      for (let right = 1; right <= 10; right++) {
        const setup = {
          mounted: true,
          trim: 0,
          left: { distance: left, count: 4 },
          right: { distance: right, count: 2 },
        };
        const swap = { ...setup, left: setup.right, right: setup.left };
        const motion = advance(setup, rest, 5);
        expect(motion.speed).toBe(0);
        expect(motion.angle).toBeCloseTo(-advance(swap, rest, 5).angle);
        expect(Math.abs(motion.angle)).toBeLessThanOrEqual(stopAngle);
        expect(Math.sign(motion.angle)).toBe(
          Math.sign(readings(setup).difference),
        );
      }
    }
  });
  it('导出数据保留组名、引号、两侧实测值和点评，将公式形式的回答按文字保存', () => {
    const csv = experimentTable(
      [
        {
          group: '甲"组',
          question: '会平衡吗？',
          prediction: '=1+2',
          thought: '左端下沉',
          note: '比较力矩',
          rig: initialBench(),
          model: {
            geometry: false,
            position: 0,
            length: 2,
            direction: 'horizontal',
            slope: 0,
            open: false,
            split: false,
            sphere: false,
            labels: false,
            arrows: false,
            left: { count: 0, distance: 1 },
            right: { count: 0, distance: 1 },
            yaw: 0,
            pitch: 0,
            zoom: 1,
          },
        },
      ],
      false,
    );
    expect(csv).toContain('"甲""组"');
    expect(csv).toContain('"\'=1+2"');
    expect(csv).toContain('"1","6","0.5","8"');
    expect(csv).toContain('比较力矩');
  });
});
