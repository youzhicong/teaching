// @vitest-environment happy-dom
import type { Entry } from '../potential/model';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import {
  compare,
  direction,
  evaluate,
  journey,
  potential,
  presets,
  sample,
  setup,
  snap,
  verdict,
} from '../potential/model';

const arc: Entry = {
  ...presets.沿等势线,
  slot: 0,
  group: '甲组',
  reason: '圆弧上电场力垂直于位移',
  voltage: 180,
  work: 0,
};
const detour = { ...arc, ...presets.绕近再回 };
const near = { ...arc, ...presets.终点靠近, voltage: 360, work: -180 };

describe('点电荷电势与电场力做功', () => {
  it('逐段判断两种符号的试探电荷所受电场力与位移的关系', () => {
    const negative = { ...detour, probe: -1 };
    for (const [t, positive, opposite] of [
      [0.1, '反向做负功', '同向做正功'],
      [0.5, '垂直', '垂直'],
      [0.95, '同向做正功', '反向做负功'],
    ] as const) {
      expect(direction(detour, t)).toContain(positive);
      expect(direction(negative, t)).toContain(opposite);
    }
    expect(direction({ ...arc, beta: arc.alpha }, 0)).toContain(
      '位移和功都为零',
    );
    expect(direction(arc, 1)).toContain('垂直');
  });
  it('正电荷逐档匹配原课，负电荷电势反号，场强大小按距离平方反比变化', () => {
    for (let source = 1; source <= 10; source++) {
      for (let r = 5; r <= 40; r++) {
        const s = { ...arc, source, a: r };
        const opposite = { ...s, source: -source };
        const voltage = (900 * source) / r;
        expect(potential(s, r)).toBe(topics.equipotential?.read(r, source));
        expect(potential(s, r)).toBeCloseTo(voltage, 9);
        expect(potential(opposite, r)).toBeCloseTo(-voltage, 9);
        const field = (90_000 * source) / r ** 2;
        expect(sample(s, 0).field).toBeCloseTo(field, 8);
        expect(sample(opposite, 0).field).toBeCloseTo(field, 8);
      }
    }
  });

  it('源电荷决定电势，试探电荷只改变做功，交换起终点使总功反号', () => {
    for (const source of [-4, 4]) {
      for (const probe of [-1, 1]) {
        const s = { ...near, source, probe };
        const sign = Math.sign(source);
        const work = -180 * sign * probe;
        expect(journey(s)).toMatchObject({
          start: 180 * sign,
          end: 360 * sign,
          total: work,
        });
        expect(sample(s, 1).work).toBe(work);
        expect(journey({ ...s, a: s.b, b: s.a }).total).toBe(-work);
      }
    }
    expect(journey(presets.终点远离).total).toBe(60);
  });

  it('等势圆上始终不做功，绕近再回时两段径向功抵消', () => {
    const path = journey(detour);
    expect(sample(detour, path.firstStop)).toMatchObject({
      stage: 0,
      leg: '首段末',
    });
    expect(direction(detour, path.firstStop)).toContain('反向做负功');
    expect(sample(detour, path.secondStop)).toMatchObject({
      stage: 1,
      leg: '圆弧末',
    });
    expect(direction(detour, path.secondStop)).toContain('垂直');
    expect(sample(arc, 1).stage).toBe(1);
    expect(path).toMatchObject({ first: -180, second: 180, total: 0 });
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      expect(sample(arc, t)).toMatchObject({ r: 20, voltage: 180, work: 0 });
      const p = path.firstStop + (path.secondStop - path.firstStop) * t;
      expect(sample(detour, p, path)).toMatchObject({
        r: 10,
        voltage: 360,
        work: -180,
      });
    }
    expect(sample(detour, 1).work).toBe(0);
  });

  it('绕行半径扫过两端内外时，累计功在两处交界连续且总功与路径无关', () => {
    for (let via = 5; via <= 40; via++) {
      const s = { ...near, via, alpha: 355, beta: 5 };
      const path = journey(s);
      expect(path.sweep).toBe(10);
      expect(path.length).toBeCloseTo(
        Math.abs(s.a - via) + Math.abs(s.b - via) + (via * Math.PI) / 18,
      );
      expect(path.first + path.second).toBeCloseTo(-180, 9);
      expect(path.total).toBe(-180);
      for (const stop of [path.firstStop, path.secondStop]) {
        for (const offset of [-1e-10, 0, 1e-10]) {
          const state = sample(s, stop + offset, path);
          expect(state.r).toBeCloseTo(via, 6);
          expect(state.work).toBeCloseTo(180 - 3600 / via, 5);
        }
      }
    }
  });

  it('长弧按逆时针经过，径向位置按路程插值，电势按实际半径计算', () => {
    const s = { ...detour, alpha: 90, beta: 0 };
    const path = journey(s);
    expect(path.sweep).toBe(270);
    expect(path.length).toBeCloseTo(20 + 15 * Math.PI);
    expect(sample(s, path.firstStop / 2)).toMatchObject({
      r: 15,
      angle: 90,
      voltage: 240,
      work: -60,
    });
    expect(sample(s, 0.5).angle).toBeCloseTo(225);
    expect(sample(s, (1 + path.secondStop) / 2).r).toBeCloseTo(15);
  });

  it('同一射线上支持原地、折返、仅首段或仅末段，进度越界时停在端点', () => {
    const still = { ...arc, beta: arc.alpha };
    expect(journey(still)).toMatchObject({
      length: 0,
      firstStop: 0,
      secondStop: 0,
    });
    expect(sample(still, 0.5)).toMatchObject({
      r: 20,
      work: 0,
      leg: '原地静止',
    });
    const back = { ...still, via: 10 };
    expect(journey(back)).toMatchObject({
      length: 20,
      firstStop: 0.5,
      secondStop: 0.5,
    });
    expect(sample(back, 0.5)).toMatchObject({ r: 10, work: -180 });
    for (const via of [10, 20]) {
      const s = { ...still, via, b: 10 };
      expect(sample(s, -1)).toMatchObject({ r: 20, work: 0 });
      expect(sample(s, 0.5)).toMatchObject({ r: 15, work: -60 });
      expect(sample(s, 2)).toMatchObject({ r: 10, work: -180 });
    }
  });

  it('拖动测点时半径限制在课内量程，角度跨过零度后仍按五度吸附', () => {
    expect(snap(0, -6)).toEqual({ r: 5, angle: 355 });
    expect(snap(42, 358)).toEqual({ r: 40, angle: 0 });
    expect(snap(19.6, 367)).toEqual({ r: 20, angle: 5 });
  });
});

describe('电势实操预测与分组比较', () => {
  it('两项独立判定，允许末位取整，区分读错位置、试探电荷和功的符号', () => {
    expect(evaluate({ ...near, voltage: 359.5, work: -179.5 }).correct).toBe(
      true,
    );
    expect(evaluate({ ...near, work: -179.49 })).toMatchObject({
      correct: false,
      voltageOK: true,
      workOK: false,
    });
    expect(evaluate({ ...near, voltage: 360.51 }).voltageOK).toBe(false);
    expect(evaluate({ ...near, voltage: 180 }).feedback).toContain('绕行圆');
    expect(evaluate({ ...near, work: 180 }).feedback).toContain('电势能');
    const wrong = { ...near, voltage: -360, work: 180 };
    expect(evaluate(wrong).feedback).toContain('源电荷');
    expect(verdict(wrong)).toContain('电势与做功');
    expect(evaluate({ ...detour, work: 360 }).feedback).toContain('绝对值之和');
    expect(evaluate({ ...arc, work: 360 }).feedback).toContain('全程沿等势线');
    expect(evaluate({ ...arc, beta: arc.alpha, work: 360 }).feedback).toContain(
      '没有移动',
    );
    expect(evaluate(arc).feedback).toContain('垂直');
  });

  it('对照只比较实验条件，分清等势、探针反号、源电荷变化与多变量干扰', () => {
    expect(setup(arc)).toEqual(presets.沿等势线);
    expect(compare(arc, { ...arc, group: '乙组', work: 20 })).toContain(
      '条件相同',
    );
    expect(compare(arc, detour)).toContain('总功相同');
    expect(compare(arc, { ...arc, probe: -1 })).toContain('都为零');
    expect(compare(near, { ...near, probe: -1 })).toContain('总功反号');
    expect(compare(near, { ...near, source: 8 })).toContain('正比');
    expect(compare(arc, near)).toContain('终点');
    expect(compare(detour, near)).toContain('多个条件');
  });
});
