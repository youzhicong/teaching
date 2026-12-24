import type { Entry, Setup } from '../photoelectric/model';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import {
  compare,
  evaluate,
  expected,
  fresh,
  isSetup,
  observe,
} from '../photoelectric/model';

function attempt(change: Partial<Entry> = {}): Entry {
  return {
    ...fresh(),
    group: '第一组',
    answer: 0,
    prediction: 'below',
    reason: '',
    ...change,
  };
}

describe('高中光电效应实操', () => {
  it('初始低频光无法使电子逸出，把光强调到最大也无效', () => {
    expect(fresh()).toEqual({
      frequency: 450,
      work: 2,
      intensity: 5,
      voltage: 1,
      shutter: false,
    });
    const dim = observe(fresh());
    const bright = observe({ ...fresh(), intensity: 10 });
    expect(dim.threshold).toBeCloseTo(483.559, 3);
    expect(dim.photon).toBeCloseTo(1.8612, 10);
    expect(bright).toMatchObject({
      phase: 'below',
      photon: dim.photon,
      flux: 2 * dim.flux,
      kinetic: 0,
      fraction: 0,
      current: 0,
    });
    expect(evaluate(attempt()).correct).toBe(true);
    expect(evaluate(attempt({ prediction: 'flow' })).feedback).toContain(
      '484 THz',
    );
  });

  it('原课例的全部频率和逸出功组合与实操的动能上限一致', () => {
    for (let w = 10; w <= 40; w++) {
      for (let f = 400; f <= 1000; f += 10) {
        const setup = { ...fresh(), work: w / 10, frequency: f };
        const r = observe(setup);
        expect(r.kinetic).toBeCloseTo(
          topics.photoelectric?.read(f, w / 10) ?? Number.NaN,
          12,
        );
        expect(r.phase).toBe(f < r.threshold ? 'below' : 'flow');
      }
    }
  });

  it('接近截止频率时，四舍五入得到零仍要判断逸出', () => {
    const near = attempt({ frequency: 484, prediction: 'flow' });
    expect(observe(near).kinetic).toBeCloseTo(0.001824, 10);
    expect(evaluate(near).correct).toBe(true);
    expect(evaluate(near).feedback).toContain('0.00');
    expect(evaluate({ ...near, prediction: 'below' }).correct).toBe(false);
    expect(observe({ ...near, frequency: 483 }).phase).toBe('below');
    expect(observe({ ...near, work: 2.1 }).phase).toBe('below');
  });

  it('同样是零电流，遮光、能量不足和反压遏止的阴极现象不同', () => {
    const s = { ...fresh(), frequency: 800 };
    const dark = { ...s, shutter: true };
    const stopped = { ...s, voltage: -1.31 };
    expect(observe(dark)).toMatchObject({ phase: 'dark', current: 0 });
    expect(observe(fresh())).toMatchObject({ phase: 'below', current: 0 });
    expect(observe(stopped)).toMatchObject({ phase: 'stopped', current: 0 });
    expect(expected(dark)).toBe(0);
    expect(expected(stopped)).toBeCloseTo(1.3088, 10);
    expect(evaluate(attempt({ ...dark, prediction: 'dark' })).correct).toBe(
      true,
    );
    expect(
      evaluate(attempt({ ...stopped, prediction: 'stopped' })).correct,
    ).toBe(false);
    expect(
      evaluate(attempt({ ...stopped, prediction: 'stopped', answer: 1.31 }))
        .correct,
    ).toBe(true);
    expect(evaluate(attempt(stopped)).feedback).toContain('有电子逸出');
  });

  it('遏止条件按未舍入的能量判断，逐步降低反压后电流再次出现', () => {
    const s = { ...fresh(), frequency: 800 };
    const at = (voltage: number) => observe({ ...s, voltage });
    expect(at(-4).current).toBe(0);
    expect(at(-1.3088).phase).toBe('stopped');
    expect(at(-1.3).phase).toBe('flow');
    expect(at(-1.3).current).toBeCloseTo(2.5 * (1 - 1.3 / 1.3088), 10);
    expect(at(-0.6544).fraction).toBeCloseTo(0.5, 10);
    expect(at(0)).toMatchObject({ current: 2.5, fraction: 1 });
    expect(at(2).current).toBe(at(0).current);
  });

  it('固定频率时光强翻倍，电流翻倍，初动能和截止频率不变', () => {
    const dim = { ...fresh(), frequency: 800, voltage: -1 };
    const bright = { ...dim, intensity: 10 };
    const a = observe(dim);
    expect(observe(bright)).toMatchObject({
      current: a.current * 2,
      kinetic: a.kinetic,
      threshold: a.threshold,
      fraction: a.fraction,
    });
    expect(observe({ ...bright, frequency: 400 }).flux).toBe(10);
  });

  it('区分光子能量和初动能，容差为 0.005 eV，两个判断都正确才通过', () => {
    const s = attempt({ frequency: 800, prediction: 'flow' });
    for (const answer of [1.3038, 1.31, 1.3138]) {
      expect(evaluate({ ...s, answer }).correct).toBe(true);
    }
    for (const answer of [Number.NaN, -0.001, Infinity, 1.3037, 1.3139]) {
      expect(evaluate({ ...s, answer }).correct).toBe(false);
    }
    expect(
      evaluate({ ...s, prediction: 'stopped', answer: 1.31 }).correct,
    ).toBe(false);
    expect(evaluate({ ...s, answer: 3.31 }).feedback).toContain('减去逸出功');
    expect(evaluate({ ...s, answer: 2.31 }).feedback).toContain('电场做的功');
    expect(evaluate(attempt({ answer: -0.001 })).correct).toBe(false);
  });

  it('对照时先辨别多个变量，再针对光强、频率、材料、电压和遮挡给建议', () => {
    const low = attempt();
    const lit = attempt({ frequency: 800 });
    const stopped = { ...lit, voltage: -2 };
    const dark = { ...lit, shutter: true };
    expect(compare(low, low)).toContain('条件相同');
    expect(compare(low, stopped)).toContain('多个条件');
    expect(compare(low, stopped)).toContain('B 组有电子逸出');
    expect(compare(stopped, low)).toContain('A 组有电子逸出');
    expect(compare(low, { ...low, intensity: 10 })).toContain('光强');
    expect(compare(low, lit)).toContain('截止频率');
    expect(compare(lit, { ...lit, work: 4 })).toContain('逸出功');
    expect(compare(lit, { ...lit, intensity: 10 })).toContain('成正比');
    expect(compare(lit, stopped)).toContain('反向电压');
    expect(compare(lit, { ...lit, voltage: 2 })).toContain('饱和');
    expect(compare(lit, dark)).toContain('移开挡板');
    expect(compare(dark, { ...dark, work: 4 })).toContain('都挡住了光');
  });

  it('只接受仪器支持的步长和范围，兼容浮点尾差', () => {
    const valid = (change: Partial<Setup>) =>
      isSetup({ ...fresh(), ...change });
    expect(valid({ frequency: 400, work: 1, intensity: 1, voltage: -4 })).toBe(
      true,
    );
    expect(valid({ frequency: 1000, work: 4, intensity: 10, voltage: 2 })).toBe(
      true,
    );
    expect(valid({ work: 3 * 0.1 + 1, voltage: -1.15 })).toBe(true);
    for (const patch of [
      { frequency: 399 },
      { frequency: 1001 },
      { frequency: 450.5 },
      { intensity: 0 },
      { intensity: 11 },
      { intensity: 1.5 },
      { work: 0.9 },
      { work: 4.1 },
      { work: 1.01 },
      { voltage: -4.01 },
      { voltage: 2.01 },
      { voltage: 0.001 },
      { voltage: Number.NaN },
      { voltage: '-1' },
      { shutter: 0 },
    ]) {
      expect(valid(patch as Partial<Setup>)).toBe(false);
    }
  });
});
