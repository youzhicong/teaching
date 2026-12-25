// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { Entry, State } from '../conductivity/model';

import { describe, expect, it } from 'vitest';

import {
  align,
  change,
  compare,
  concentration,
  evaluate,
  lower,
  observation,
  reading,
  samples,
  snapshot,
  standard,
  status,
  wash,
} from '../conductivity/model';
import { report, restore } from '../conductivity/record';

const salt = standard('salt');
const sugar = standard('sugar');
const dilute = standard('dilute');
const dry = standard('solid');
const wet = change(salt, 'sugar');
const dirty = lower(wet, 2);
function attempt(v: State): Entry {
  return {
    ...v,
    group: '第一组',
    slot: 0,
    reason: '观察电流',
    answer: 'ions',
    prediction: '明亮',
  };
}

describe('交流导电测试台', () => {
  it('五种样品的电流与灯态独立判断。水的微弱电流被仪表舍入，不能当作绝对零', () => {
    expect(samples.map((k) => reading(standard(k)))).toEqual([
      '0.000 mA · 不亮',
      '2.400 mA · 明亮',
      '0.024 mA · 不亮',
      '0.000 mA · 不亮',
      '0.000 mA · 不亮',
    ]);
    expect(observation(dry).current).toBe(0);
    expect(observation(sugar).current).toBeGreaterThan(0);
    expect(observation(sugar)).toEqual(observation(standard('water')));
  });
  it('深度、板距与电流满足平行板近似，断开、未接触或干盐都没有持续电流', () => {
    for (const sample of samples) {
      for (const gap of [1, 2, 3]) {
        for (let depth = -1; depth <= 3; depth += 0.5) {
          const s = lower({ ...standard(sample), gap }, depth);
          expect(observation({ ...s, closed: false }).current).toBe(0);
          const current = observation(standard(sample)).current;
          expect(observation(s).current).toBeCloseTo(
            (current * Math.max(depth, 0)) / gap,
            10,
          );
        }
      }
    }
    expect(lower(salt, -5).depth).toBe(-1);
    expect(lower(salt, 5).depth).toBe(3);
    expect(lower(salt, 1.74).depth).toBe(1.5);
    expect(lower(salt, Number.NaN)).toEqual(salt);
  });
  it('极稀盐水调深或减小板距能越过指示灯阈值', () => {
    expect(observation(dilute).conducting).toBe(true);
    expect(reading(lower(dilute, 2.5))).toBe('0.030 mA · 微亮');
    expect(reading(lower(dilute, 3))).toBe('0.036 mA · 微亮');
    expect(reading({ ...dilute, gap: 1 })).toBe('0.048 mA · 微亮');
    expect(
      evaluate({ ...attempt(dilute), prediction: '不亮' }).feedback,
    ).toContain('亮灯阈值');
  });
  it('切换样品先提起带液探头，首次接触按残液占比混合，来回提放不反复加盐', () => {
    expect(status(wet)).toBe('探头带盐液');
    expect(wet.tip).toBe(10);
    expect(concentration(lower(wet, 0))).toBe(0);
    expect(concentration(dirty)).toBeCloseTo(0.2);
    expect(observation(dirty).display).toBe('0.048');
    expect(lower(lower(dirty, -1), 2)).toEqual(dirty);
    expect(lower(wash(wet), 2)).toEqual(sugar);
    expect(change(salt, 'solid').tip).toBeNull();
    expect(concentration(lower(change(sugar, 'salt'), 2))).toBeCloseTo(9.8);
  });
  it('只洗探头不能清除杯中盐，单独换样也会再次带液，断电不阻止残液混入', () => {
    expect(lower(wash(dirty), 2)).toEqual(dirty);
    expect(concentration(lower(change(dirty, 'sugar'), 2))).toBeCloseTo(0.004);
    expect(lower(change(wash(dirty), 'sugar'), 2)).toEqual(sugar);
    const off = lower({ ...wet, closed: false }, 2);
    expect(off.carry).toBe(10);
    expect(observation(off).current).toBe(0);
    expect(align(off)).toEqual(dirty);
    expect(align(wet)).toEqual(dirty);
    expect(align(lower(dirty, -1))).toEqual(dirty);
  });
});

describe('分组判断、复测与导出', () => {
  it('先排查证据有效性，分别核对判断与预测', () => {
    expect(evaluate(attempt(salt)).correct).toBe(true);
    expect(
      evaluate({ ...attempt(dry), answer: 'fixed', prediction: '不亮' })
        .correct,
    ).toBe(true);
    expect(
      evaluate({ ...attempt(sugar), answer: 'neutral', prediction: '不亮' })
        .correct,
    ).toBe(true);
    expect(evaluate(attempt(standard('water'))).expected).toBe('blank');
    expect(evaluate(attempt({ ...salt, closed: false })).verdict).toContain(
      '原样判断',
    );
    expect(evaluate(attempt(lower(salt, 0))).expected).toBe('invalid');
    expect(evaluate(attempt(dilute)).verdict).toContain('复测预测');
    const row = attempt(dirty);
    expect(evaluate(row)).toMatchObject({
      correct: false,
      expected: 'invalid',
      control: sugar,
      predicted: '不亮',
    });
    expect(
      evaluate({ ...row, answer: 'invalid', prediction: '不亮' }).correct,
    ).toBe(true);
    expect(snapshot(row)).toEqual(dirty);
  });
  it('对照先排故，再检查残液与位置，最后讨论样品差异', () => {
    expect(compare(wet, sugar)).toContain('开关和接触');
    expect(compare(dirty, sugar)).toContain('残液');
    expect(compare({ ...salt, gap: 3 }, salt)).toContain('统一位置');
    expect(compare(dry, salt)).toContain('能否自由移动');
    expect(compare(dilute, salt)).toContain('启动阈值');
  });
  it('坏记录和不可能的探头状态不恢复，清除派生读数，保留原组座位编号', () => {
    const good = attempt(dirty);
    const bad = [
      { slot: -1 },
      { tip: 5 },
      { carry: -1 },
      { carry: 100 },
      { sample: 'solid' },
      { sample: 'other' },
      { depth: 0.1 },
      { gap: 5 },
      { answer: '?错' },
      { prediction: '起火' },
      { reason: 1 },
    ];
    expect(restore(null)).toEqual([]);
    expect(restore('损坏')).toEqual([]);
    expect(
      restore(
        JSON.stringify([
          null,
          ...bad.map((p) => ({ ...good, ...p })),
          { ...good, current: -100 },
        ]),
      ),
    ).toEqual([good]);
  });
  it('报告按原条件推演，转义学生理由和教材版本，保留不同的实测值与复测值', () => {
    const lesson: Lesson = {
      lessonId: 1,
      stage: '高中',
      subject: '化学',
      title: '电解质的电离与导电',
      scene: 'electrolyte',
      published: true,
      book: '学校<必修>',
      summary: '',
    };
    const pair = [
      { ...attempt(dirty), reason: '<script>原答</script>' },
      attempt(sugar),
    ];
    const html = report(lesson, pair, pair);
    for (const word of [
      '0.048 mA',
      '0.000 mA',
      '统一接线与位置',
      '洁净标准复测',
      '残液',
      '学校&lt;必修&gt;',
      '&lt;script&gt;原答',
    ]) {
      expect(html).toContain(word);
    }
    expect(html).not.toContain('<script>');
  });
});
