// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { Entry, Setup } from '../capacitor/model';

import { describe, expect, it } from 'vitest';

import {
  capacitances,
  compare,
  direction,
  evaluate,
  fresh,
  initials,
  isSetup,
  isTime,
  resistances,
  sample,
  toggle,
} from '../capacitor/model';
import { apparatus, report, restore, showCurrent } from '../capacitor/record';
import { topics } from '../course/catalog';

const charging = fresh();
const isolated: Entry = {
  ...toggle(charging, 2, 'open'),
  group: '第一组',
  time: 4,
  prediction: 'zero',
  answer: 3.79,
  reason: '断开后没有放电通路',
};
const draining: Entry = {
  ...isolated,
  ...toggle(charging, 2, 'drain'),
  group: '第二组',
  prediction: 'out',
  answer: 1.4,
  reason: '电流反向',
};
const lesson: Lesson = {
  stage: '高中',
  subject: '物理',
  scene: 'capacitor',
  title: '电容器充电曲线',
  lessonId: 1,
  book: '本校实验讲义 · 第三章',
  summary: '',
  published: true,
};

describe('高中物理电容器充放电', () => {
  it('时间常数和量纲正确，零初压时与原课例一致', () => {
    expect(sample(charging, 0)).toEqual({
      voltage: 0,
      current: 3,
      charge: 0,
      mode: 'charge',
      tau: 2,
    });
    for (const resistance of resistances) {
      for (const capacitance of capacitances) {
        const s = { ...charging, resistance, capacitance };
        const tau = (resistance * capacitance) / 1000;
        for (const t of [0, 0.1, 0.55, 2, 9.9, 10]) {
          const state = sample(s, t);
          expect(state.voltage).toBeCloseTo(
            topics.capacitor?.read(t, tau) ?? Number.NaN,
            12,
          );
          expect(state.charge).toBeCloseTo(
            (capacitance * state.voltage) / 1000,
            12,
          );
          expect(state.current * resistance + state.voltage).toBeCloseTo(6, 12);
        }
      }
    }
  });

  it('开关切换瞬间电压与电荷量连续，电流按新挡位读取', () => {
    const initial = sample(charging, 2);
    expect(initial.voltage).toBeCloseTo(3.79272335, 7);
    for (const s of [isolated, draining]) {
      expect(sample(s, 1.999999)).toEqual(sample(charging, 1.999999));
      expect(sample(s, 2).voltage).toBe(initial.voltage);
      expect(sample(s, 2).charge).toBe(initial.charge);
    }
    expect(sample(isolated, 2).current).toBe(0);
    expect(sample(isolated, 10)).toEqual(sample(isolated, 2));
    expect(sample(draining, 2).current).toBeCloseTo(-initial.voltage / 2, 12);
    const at4 = sample(draining, 4);
    expect(at4.voltage).toBeCloseTo(1.39526495, 7);
    expect(at4.current).toBeCloseTo(-0.69763247, 7);
    expect(direction(isolated, 4)).toBe('zero');
    expect(direction(draining, 4)).toBe('out');
  });

  it('可在任意刻度插入、覆盖和恢复挡位，重复挡位不重置电压', () => {
    const plan = toggle(isolated, 6, 'charge');
    const repeated = toggle(plan, 4, 'open');
    expect(repeated.switches.map((s) => s.time)).toEqual([0, 2, 4, 6]);
    expect(sample(repeated, 7)).toEqual(sample(plan, 7));
    const s = toggle(repeated, 2, 'drain');
    expect(s.switches.map((e) => e.mode)).toEqual([
      'charge',
      'drain',
      'open',
      'charge',
    ]);
    expect(sample(s, 5).voltage).toBe(sample(draining, 4).voltage);
    expect(sample(s, 6).current).toBeGreaterThan(0);
    expect(sample(s, 7).voltage).toBeCloseTo(
      6 - (6 - sample(draining, 4).voltage) * Math.exp(-0.5),
      12,
    );
    expect(toggle(s, 0.1 + 0.2, 'open').switches[1]?.time).toBe(0.3);
    expect(toggle(s, 10, 'drain').switches.at(-1)).toEqual({
      time: 10,
      mode: 'drain',
    });
    expect(isolated.switches).toEqual([
      { time: 0, mode: 'charge' },
      { time: 2, mode: 'open' },
    ]);
    expect(plan.switches[0]).not.toBe(repeated.switches[0]);
  });

  it('辨认未带电放电、已有初压和极微弱电流，舍入不改变方向', () => {
    for (const initial of initials) {
      const s = { ...charging, initial };
      expect(sample(s, 0).current).toBe((6 - initial) / 2);
      expect(sample(s, 1).voltage).toBeCloseTo(
        6 - (6 - initial) * Math.exp(-0.5),
        12,
      );
      expect(sample(toggle(s, 0, 'open'), 10).voltage).toBe(initial);
    }
    expect(direction({ ...charging, initial: 6 }, 1)).toBe('zero');
    expect(direction(toggle(charging, 0, 'drain'), 1)).toBe('zero');
    const fast = { ...charging, resistance: 0.5, capacitance: 500 };
    const current = sample(fast, 10).current;
    expect(current).toBeGreaterThan(0);
    expect(current / (12 * Math.exp(-40))).toBeCloseTo(1, 12);
    expect(showCurrent(current)).not.toBe('0.000');
    expect(direction(fast, 10)).toBe('in');
    const reverse = toggle({ ...fast, initial: 6 }, 0, 'drain');
    expect(direction(reverse, 10)).toBe('out');
    expect(sample(reverse, 10).current).toBeCloseTo(-current, 22);
  });

  it('按电流方向与端电压两项核对，提示误把断开当放电和过早取样', () => {
    expect(evaluate(isolated).correct).toBe(true);
    expect(evaluate(draining).correct).toBe(true);
    expect(evaluate({ ...draining, answer: 1.39 }).correct).toBe(false);
    expect(evaluate({ ...isolated, prediction: 'out' }).correct).toBe(false);
    expect(evaluate({ ...isolated, answer: 0 }).feedback).toContain('保留');
    expect(evaluate({ ...draining, time: 2, answer: 3.79 }).feedback).toContain(
      '瞬间',
    );
    const row: Entry = {
      ...isolated,
      ...charging,
      answer: 6,
      prediction: 'in',
    };
    expect(evaluate(row).feedback).toContain('过早');
    expect(evaluate({ ...row, initial: 3 }).feedback).toContain('残压');
    expect(evaluate({ ...row, initial: 6, prediction: 'zero' }).correct).toBe(
      true,
    );
  });

  it('分组比较识别断开与放电、接入时机和单一变量', () => {
    expect(compare(isolated, draining)).toContain('放电回路');
    expect(compare(draining, isolated)).toContain('断开');
    expect(compare(isolated, { ...draining, time: 3 })).toContain('取样时刻');
    expect(compare(isolated, { ...isolated, resistance: 1 })).toContain(
      '只改变电阻',
    );
    expect(compare(isolated, { ...isolated, capacitance: 500 })).toContain(
      '只改变电容',
    );
    expect(compare(isolated, { ...isolated, initial: 3 })).toContain(
      '初始电压',
    );
    expect(
      compare(isolated, { ...isolated, ...toggle(isolated, 5, 'charge') }),
    ).toContain('相同');
    expect(compare(isolated, { ...draining, resistance: 5 })).toContain(
      '多项条件',
    );
    expect(
      compare(
        { ...isolated, ...toggle(charging, 0, 'open') },
        { ...draining, ...toggle(charging, 0, 'drain') },
      ),
    ).toContain('未带电');
  });
});

describe('充放电记录与讲评', () => {
  it('只恢复有效器材、连续量程内的合法开关计划和原始作答', () => {
    const full = Array.from({ length: 101 }, (_, i) => ({
      time: i / 10,
      mode: 'open' as const,
    }));
    expect(full.every((step) => isTime(step.time))).toBe(true);
    expect(isSetup({ ...charging, switches: full })).toBe(true);
    const bad = [
      { resistance: 0 },
      { capacitance: 100 },
      { initial: 7 },
      { switches: [] },
      { switches: null },
      { switches: [null] },
      { switches: [{ time: 1, mode: 'open' }] },
      { switches: [{ time: 0, mode: 'toString' }] },
      { switches: [...isolated.switches, { time: 1, mode: 'open' }] },
      ...[2, 2.05, 10.1, '3'].map((time) => ({
        switches: [...isolated.switches, { time, mode: 'open' }],
      })),
    ];
    for (const patch of bad) {
      expect(isSetup({ ...isolated, ...patch } as Setup)).toBe(false);
    }
    const invalid = [
      ...bad,
      { answer: -1 },
      { time: 0.5 + 0.01 },
      { group: '' },
      { prediction: 'invalid' },
      { reason: '甲'.repeat(301) },
    ];
    const wrong = { ...isolated, prediction: 'out', answer: 0 };
    expect(
      restore(
        JSON.stringify([
          wrong,
          ...invalid.map((patch) => ({ ...isolated, ...patch })),
          draining,
        ]),
      ),
    ).toEqual([wrong, draining]);
    expect(restore('{')).toEqual([]);
    expect(apparatus(isolated).switches[0]).not.toBe(isolated.switches[0]);
  });

  it('导出对照和拨挡左右极限，保留教材编辑及纯文本作答', () => {
    const left = { ...isolated, reason: '<em>预测断开</em>' };
    const html = report(lesson, [left, draining], [draining, left]);
    expect(html).toContain(lesson.book);
    expect(html).toContain('① 第二组');
    expect(html).toContain('放电回路');
    expect(html).toContain('2.0⁻');
    expect(html).toContain('+1.104');
    expect(html).toContain('-1.896');
    expect(html).toContain('4.0（取样）');
    expect(html).toContain('&lt;em&gt;预测断开&lt;/em&gt;');
    expect(html).not.toContain('<em>预测断开</em>');
  });
});
