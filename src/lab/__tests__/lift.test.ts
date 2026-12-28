// @vitest-environment happy-dom
import type { Entry, Setup } from '../lift/model';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import {
  compare,
  endTick,
  evaluate,
  limit,
  mirror,
  sample,
  setup,
  travel,
  verdict,
} from '../lift/model';

const brake: Entry = {
  mode: 'up',
  mass: 50,
  power: 2,
  tick: 120,
  slot: 0,
  group: '甲组',
  force: 390,
  state: 'light',
  reason: '上行制动时加速度向下',
};
const down: Setup = { ...setup(brake), mode: 'down' };
const fall: Entry = {
  ...brake,
  mode: 'fall',
  tick: 30,
  force: 0,
  state: 'zero',
  reason: '人和秤同时自由下落',
};

describe('升降机分段运动与受力', () => {
  it('同速对照只配对加速和制动的内部时刻，方向相同而合力相反', () => {
    for (const base of [brake, down]) {
      for (let tick = 0; tick <= 160; tick++) {
        const a = { ...base, tick };
        const b = mirror(a);
        if ((tick > 20 && tick < 60) || (tick > 100 && tick < 140)) {
          if (!b) {
            throw new Error('缺少同速对照');
          }
          expect(sample(b).velocity).toBeCloseTo(sample(a).velocity, 10);
          expect(sample(b).acceleration).toBe(-sample(a).acceleration);
          expect(sample(a).force + sample(b).force).toBe(980);
          expect(mirror(b)).toEqual(setup(a));
        } else {
          expect(b).toBeUndefined();
        }
      }
    }
    expect(mirror(fall)).toBeUndefined();
  });
  it('全部质量和加速度档位与原课一致，合力满足牛顿第二定律', () => {
    const topic = topics.weight;
    if (!topic) {
      throw new Error('未找到升降机课例');
    }
    for (let mass = 10; mass <= 80; mass += 5) {
      for (let step = 1; step <= 25; step++) {
        const power = step / 5;
        for (const [tick, a] of [
          [40, power],
          [80, 0],
          [120, -power],
        ] as const) {
          const p = sample({ ...brake, mass, power, tick });
          expect(p.acceleration).toBe(a);
          expect(p.weight).toBeCloseTo(mass * 9.8, 9);
          expect(p.force).toBeCloseTo(topic.read(a, mass), 9);
          expect(p.force - p.weight).toBeCloseTo(mass * a, 9);
        }
      }
      expect(sample({ ...fall, mass }).force).toBe(topic.read(-9.8, mass));
    }
  });

  it('每个分界时刻采用新阶段的加速度，启停时速度为零仍能区分受力', () => {
    for (const [tick, height, velocity, acceleration, force, state] of [
      [0, 0, 0, 0, 490, 'normal'],
      [20, 0, 0, 2, 590, 'heavy'],
      [60, 4, 4, 0, 490, 'normal'],
      [100, 12, 4, -2, 390, 'light'],
      [140, 16, 0, 0, 490, 'normal'],
      [160, 16, 0, 0, 490, 'normal'],
    ] as const) {
      expect(sample(brake, tick)).toMatchObject({
        time: tick / 20,
        height,
        velocity,
        acceleration,
        force,
        state,
      });
    }
    expect(sample(down, 20)).toMatchObject({ velocity: 0, state: 'light' });
    expect(sample(down, 100)).toMatchObject({
      velocity: -4,
      acceleration: 2,
      state: 'heavy',
      force: 590,
    });
  });

  it('从静止到到站逐帧检查位移、速度连续，上行和下行关于中点对称', () => {
    const dt = 0.05;
    for (const power of [0.2, 2, 5]) {
      const up = { ...brake, power };
      const reverse = { ...down, power };
      expect(travel(up)).toBeCloseTo(8 * power, 9);
      expect(endTick(up)).toBe(160);
      let prev = sample(up, 0);
      for (let tick = 1; tick <= endTick(up); tick++) {
        const p = sample(up, tick);
        const q = sample(reverse, tick);
        expect(p.velocity).toBeCloseTo(
          prev.velocity + prev.acceleration * dt,
          9,
        );
        expect(p.height - prev.height).toBeCloseTo(
          ((prev.velocity + p.velocity) * dt) / 2,
          9,
        );
        expect(p.height + q.height).toBeCloseTo(8 * power, 9);
        expect(p.velocity + q.velocity).toBeCloseTo(0, 9);
        expect(p.force + q.force).toBe(2 * p.weight);
        prev = p;
      }
    }
  });

  it('自由落体从释放瞬间完全失重，仍受重力，回放止于首秒末', () => {
    expect(endTick(fall)).toBe(40);
    expect(sample(fall, 19)).toMatchObject({
      height: 4.9,
      force: 490,
      state: 'normal',
    });
    for (let tick = 20; tick <= 40; tick++) {
      const p = sample(fall, tick);
      const t = (tick - 20) / 20;
      expect(p.height).toBeCloseTo(4.9 - 4.9 * t * t, 9);
      expect(p.velocity).toBeCloseTo(-9.8 * t, 9);
      expect(p).toMatchObject({
        acceleration: -9.8,
        weight: 490,
        force: 0,
        state: 'zero',
      });
      expect(sample({ ...fall, power: 5 }, tick)).toEqual(p);
    }
    expect(sample(fall, 41)).toEqual(sample(fall, 40));
    expect(limit(brake, 37.7)).toBe(38);
    expect(limit(brake, -1)).toBe(0);
    expect(limit(brake, 161)).toBe(160);
  });
});

describe('升降机课堂预测与分组比较', () => {
  it('状态和秤示数独立判定，保留半牛的读数容差', () => {
    for (const delta of [-0.5, 0.5]) {
      expect(evaluate({ ...brake, force: 390 + delta }).correct).toBe(true);
    }
    expect(evaluate({ ...brake, force: 390.51 })).toMatchObject({
      stateOK: true,
      forceOK: false,
      correct: false,
    });
    expect(evaluate({ ...brake, state: 'heavy' })).toMatchObject({
      stateOK: false,
      forceOK: true,
      correct: false,
    });
    expect(evaluate(fall).correct).toBe(true);
    expect(evaluate({ ...fall, state: 'light' }).correct).toBe(false);
  });

  it('区分按速度判断、加速度反号、把重力或合力当成支持力', () => {
    const wrong = { ...brake, state: 'heavy' as const, force: 590 };
    expect(verdict(wrong)).toContain('状态与秤示数');
    expect(evaluate(wrong).feedback).toContain('速度方向');
    expect(evaluate(wrong).feedback).toContain('正负号');
    expect(evaluate({ ...brake, force: 490 }).feedback).toContain('填的是重力');
    expect(evaluate({ ...brake, force: 100 }).feedback).toContain('合力');
    expect(evaluate({ ...fall, force: 490 }).feedback).toContain(
      '重力仍为 490',
    );
  });

  it('两组用实测条件比较，能分辨同向异加速度与反向同加速度', () => {
    const start = { ...brake, tick: 40 };
    expect(compare(brake, start)).toContain('运动方向相同');
    expect(compare(brake, { ...start, mode: 'down' })).toContain('秤示数相同');
    expect(compare(brake, { ...brake, state: 'heavy', force: 590 })).toContain(
      '秤示数相同',
    );
    expect(compare(brake, { ...brake, mass: 60 })).toContain('成正比');
    expect(compare(brake, { ...start, mass: 60 })).toContain('固定质量');
    expect(compare(brake, fall)).toContain('完全失重');
  });
});
