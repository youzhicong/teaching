import type { Entry, Setup } from '../induction/model';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import {
  average,
  check,
  compare,
  delta,
  evaluate,
  flux,
  fresh,
  peak,
  sample,
  scale,
  swing,
} from '../induction/model';
import { apparatus, restore } from '../induction/record';

describe('高中电磁感应实操', () => {
  it('双组对照区分静止、对称穿过和反向复测', () => {
    const first: Entry = {
      ...fresh(),
      prediction: '向左偏',
      group: '甲组',
      answer: -5,
      reason: '',
    };
    const still = { ...first, start: 0 };
    const through = { ...first, end: 100 };
    expect(compare(still, { ...still, duration: 200 })).toContain('保持静止');
    expect(compare(still, through)).toContain('全程静止');
    expect(compare(through, { ...through, start: 100, end: -100 })).toContain(
      '曲线重合',
    );
    expect(compare(through, { ...through, start: -50, end: 50 })).not.toContain(
      '静止',
    );
    expect(compare(first, { ...first, start: 0, end: -100 })).toContain('反号');
    expect(compare(first, { ...first, closed: false })).toContain('电流为零');
  });
  it('恢复摆法不带学生答案，损坏的运动区间和预测不能进入历史', () => {
    const r: Entry = {
      ...fresh(),
      group: '第一组',
      reason: '线圈中磁通量增加',
      prediction: '向左偏',
      answer: -5,
    };
    expect(apparatus(r)).toEqual(fresh());
    expect(restore('{')).toEqual([]);
    expect(
      restore(
        JSON.stringify([
          null,
          r,
          { ...r, start: 1 },
          { ...r, end: 105 },
          { ...r, duration: 0 },
          { ...r, turns: 300 },
          { ...r, answer: '-5' },
          { ...r, prediction: '无效' },
          { ...r, polarity: 0 },
        ]),
      ),
    ).toEqual([r]);
  });
  it('用单匝磁通量和绕组匝数复现原课例的 100 ms 读数', () => {
    const s = fresh();
    expect(s).toMatchObject({
      start: -100,
      end: 0,
      polarity: 1,
      turns: 100,
      duration: 100,
      closed: true,
    });
    expect(flux(-100, 1)).toBeCloseTo(0);
    expect(flux(-50, 1)).toBeCloseTo(2.5);
    expect(flux(0, 1)).toBeCloseTo(5);
    expect(flux(50, -1)).toBeCloseTo(-2.5);
    expect(delta(s)).toBeCloseTo(5);
    expect(average(s)).toBeCloseTo(-5);
    for (const turns of [10, 100, 200]) {
      for (const polarity of [-1, 1] as const) {
        expect(topics.faraday?.read(polarity * 5, turns)).toBeCloseTo(
          average({ ...s, turns, polarity }),
        );
      }
    }
  });

  it('推入与抽出偏转相反，互换磁极也能反转电动势', () => {
    const s = fresh();
    const pull = { ...s, start: 0, end: -100 };
    const flipped: Setup = { ...s, polarity: -1 };
    const mid = sample(s, 0.5);
    expect(mid.position).toBe(-50);
    expect(mid.flux).toBeCloseTo(2.5);
    expect(mid.emf).toBeCloseTo(-2.5 * Math.PI, 8);
    expect(mid.current).toBeCloseTo(-25 * Math.PI, 8);
    expect(swing(s)).toBe('向左偏');
    for (const setup of [pull, flipped]) {
      expect(average(setup)).toBeCloseTo(5);
      expect(sample(setup, 0.5).current).toBeCloseTo(-mid.current);
      expect(swing(setup)).toBe('向右偏');
    }
    expect(average({ ...pull, polarity: -1 })).toBeCloseTo(-5);
  });

  it('对称穿过时两段电动势抵消，指针仍会先后向两边偏转', () => {
    for (const start of [-100, 100]) {
      const s = { ...fresh(), start, end: -start };
      expect(average(s)).toBeCloseTo(0);
      expect(peak(s)).toBeCloseTo(5 * Math.PI, 8);
      expect(sample(s, 0.25).emf).toBeCloseTo(-5 * Math.PI, 8);
      expect(sample(s, 0.5).emf).toBeCloseTo(0);
      expect(sample(s, 0.75).emf).toBeCloseTo(5 * Math.PI, 8);
      expect(swing(s)).toBe('先左后右');
      expect(swing({ ...s, polarity: -1 })).toBe('先右后左');
      expect(check(s, 0).pass).toBe(true);
    }
    const offCenter = { ...fresh(), start: -50, end: 100 };
    expect(average(offCenter)).toBeCloseTo(2.5);
    expect(swing(offCenter)).toBe('先左后右');
  });

  it('开路时仍有感应电动势，静止时即使在线圈中心也无感应电动势', () => {
    const s = fresh();
    const open = { ...s, closed: false };
    expect(average(open)).toBeCloseTo(-5);
    expect(sample(open, 0.5).emf).toBeCloseTo(sample(s, 0.5).emf);
    expect(sample(open, 0.5).current).toBe(0);
    expect(swing(open)).toBe('不偏转');
    expect(check(open, 0).pass).toBe(false);
    for (const start of [0, -50, 85]) {
      const still = { ...s, start, end: start };
      expect(sample(still, 0.5).flux).toBeGreaterThan(0);
      expect(average(still)).toBeCloseTo(0);
      expect(peak(still)).toBeCloseTo(0);
      expect(sample(still, 0.5).current).toBeCloseTo(0);
      expect(swing(still)).toBe('不偏转');
    }
  });

  it('缩短用时或增加匝数会放大平均值和峰值，最大电流仍在量程内', () => {
    const s = fresh();
    for (const duration of [50, 100, 200, 400, 800]) {
      for (const turns of [10, 100, 200]) {
        const setup = { ...s, duration, turns };
        expect(average(setup)).toBeCloseTo((-5 * turns) / duration);
        expect(peak(setup)).toBeCloseTo((2.5 * Math.PI * turns) / duration);
        const crossing = { ...setup, end: 100 };
        expect(scale(crossing)).toBeGreaterThanOrEqual(
          Math.abs(sample(crossing, 0.25).current),
        );
      }
    }
  });

  it('短行程的峰值取决于实际经过的区间，首尾静止读数为零', () => {
    const s = { ...fresh(), start: -25, end: -5 };
    expect(sample(s, 0).emf).toBe(0);
    expect(sample(s, 1).emf).toBe(0);
    expect(peak(s)).toBeCloseTo(Math.PI / (2 * Math.SQRT2), 8);
    expect(peak({ ...s, start: -5, end: -25 })).toBeCloseTo(peak(s));
    expect(sample(s, 0.01).emf).toBeLessThan(sample(s, 0.99).emf);
  });

  it('瞬时电动势曲线的有符号面积等于负的磁链变化量', () => {
    const n = 4096;
    for (const segment of [
      { start: -85, end: 40, duration: 200 },
      { start: 60, end: 15, duration: 50 },
      { start: -100, end: 100, duration: 800 },
    ]) {
      const s: Setup = { ...fresh(), ...segment, turns: 130, polarity: -1 };
      // 用中点积分避开起停瞬间，面积单位 V·s，磁通量从 mWb 换为 Wb。
      let area = 0;
      for (let i = 0; i < n; i++) {
        area += (sample(s, (i + 0.5) / n).emf * s.duration) / n / 1000;
      }
      expect(area).toBeCloseTo((-s.turns * delta(s)) / 1000, 7);
      expect(area).toBeCloseTo((average(s) * s.duration) / 1000, 7);
    }
  });

  it('两位小数可通过，反号、误填峰值、沿用旧时长和停表读数可被识别', () => {
    const s = fresh();
    const partial = { ...s, end: -25 };
    expect(check(partial, -4.27).pass).toBe(true);
    expect(check(partial, -4.26).pass).toBe(false);
    const wrong = [
      check(s, 5),
      check(s, -7.85),
      check({ ...s, duration: 200 }, -5),
      check(s, 0),
      check({ ...s, closed: false }, 0),
    ];
    for (const verdict of wrong) {
      expect(verdict.pass).toBe(false);
      expect(verdict.message.trim()).toBeTruthy();
    }
    expect(new Set(wrong.map((v) => v.message)).size).toBe(wrong.length);
    expect(check(s, Number.NaN).pass).toBe(false);
  });

  it('分开核对表针预测和平均值，零均值不等同于无偏转', () => {
    const r: Entry = {
      ...fresh(),
      end: 100,
      group: '甲组',
      prediction: '不偏转',
      answer: 0,
      reason: '只比较了首尾磁通量',
    };
    expect(evaluate(r)).toMatchObject({
      matched: false,
      numeric: true,
      pass: false,
    });
    expect(
      evaluate({ ...r, prediction: '先左后右', answer: -5 }),
    ).toMatchObject({
      matched: true,
      numeric: false,
      pass: false,
    });
    expect(evaluate({ ...r, prediction: '先左后右' }).pass).toBe(true);
  });
});
