// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { Entry } from '../transformer/model';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import {
  compare,
  evaluate,
  presets,
  readings,
  sample,
  setup,
} from '../transformer/model';
import { report, restore } from '../transformer/record';

const normal: Entry = {
  ...presets.降压,
  time: 5,
  voltage: 3,
  current: 50,
  group: '甲组',
  reason: '匝数减半',
};
const wrong: Entry = {
  ...normal,
  ...presets.电表错挡,
  voltage: 0,
  current: 0,
  group: '乙组',
  reason: '看到零就以为没有电流',
};
const open: Entry = { ...normal, ...presets.负载断开, current: 0 };
const reverse: Entry = { ...normal, ...presets.副边反接 };

describe('理想变压器与电表判读', () => {
  it('320 组匝数与课程读数一致，原边副边功率相同', () => {
    for (let primary = 50; primary <= 200; primary += 10) {
      for (let secondary = 10; secondary <= 200; secondary += 10) {
        const state = { ...normal, primary, secondary };
        const v = readings(state);
        expect(v.rms).toBe(topics.transformer?.read(secondary, primary));
        expect(v.watts).toBeCloseTo(v.rms ** 2 / 60, 11);
        expect(v.primaryCurrent * 6).toBeCloseTo(v.rms * v.current, 10);
        expect(v.meter).toBe(v.rms);
      }
    }
  });
  it('整周期平均值为零，均方根等于交流挡读数，过零时电表仍有示数', () => {
    for (const row of [normal, reverse, open, wrong]) {
      const data = Array.from(
        { length: 40 },
        (_, i) => sample(row, i / 2).output,
      );
      expect(data.reduce((a, b) => a + b, 0) / data.length).toBeCloseTo(0, 10);
      expect(
        Math.sqrt(data.reduce((a, b) => a + b ** 2, 0) / data.length),
      ).toBeCloseTo(3, 10);
      expect(sample(row, 10)).toEqual({ source: 0, output: 0, load: 0 });
      expect(sample(row, 5).output).toBeCloseTo(sample(row, 25).output, 10);
      expect(readings(row).meter).toBe(row.ac ? 3 : 0);
    }
  });
  it('错挡只改变电表读数，断开负载后电压不变、两侧电流为零', () => {
    expect(readings(wrong)).toEqual({ ...readings(normal), meter: 0 });
    expect(readings(open)).toMatchObject({
      meter: 3,
      rms: 3,
      current: 0,
      primaryCurrent: 0,
      watts: 0,
    });
    expect(sample(open, 5).output).toBeCloseTo(3 * Math.SQRT2);
    expect(sample(open, 5).load).toBe(0);
    expect(evaluate(wrong)).toMatchObject({
      voltageOK: true,
      currentOK: false,
      correct: false,
    });
    expect(evaluate(open).correct).toBe(true);
    expect(compare(normal, wrong)).toContain('平均值');
    expect(compare(normal, open)).toContain('断开');
  });
  it('副边反接等效于相移半周期，电压与负载电流同相，功率不变', () => {
    for (let t = 0; t <= 30; t += 0.5) {
      const a = sample(normal, t);
      const b = sample(reverse, t);
      expect(b.source).toBe(a.source);
      expect(b.output).toBeCloseTo(-a.output, 10);
      expect(b.load).toBeCloseTo(sample(normal, t + 10).load, 10);
      expect(a.output * a.load).toBeCloseTo(b.output * b.load, 10);
    }
    expect(readings(reverse)).toEqual(readings(normal));
    expect(compare(reverse, normal)).toContain('相位');
  });
  it('保留负数误答，区分峰值、瞬时值、匝数比写反和电流单位', () => {
    expect(evaluate({ ...reverse, voltage: -3 }).feedback).toContain('负号');
    expect(evaluate({ ...normal, voltage: 4.24 }).feedback).toContain('峰值');
    expect(evaluate({ ...normal, time: 10, voltage: 0 }).feedback).toContain(
      '瞬时值',
    );
    expect(evaluate({ ...normal, voltage: 12 }).feedback).toContain(
      '匝数比写反',
    );
    expect(evaluate({ ...normal, current: 0.05 }).feedback).toContain('1000');
    expect(evaluate({ ...normal, voltage: 3.005 }).correct).toBe(true);
    expect(evaluate({ ...normal, current: 50.0051 }).correct).toBe(false);
    expect(
      compare(normal, { ...normal, primary: 200, secondary: 100 }),
    ).toContain('匝数比相同');
    expect(compare(open, reverse)).toContain('多项');
  });
  it('恢复记录仅接收量程内有效配置，恢复操作不带旧组答案', () => {
    const negative = { ...normal, current: -50 };
    const invalid = [
      null,
      { ...normal, time: 4.2 },
      { ...normal, primary: 10 },
      { ...normal, secondary: 45 },
      { ...normal, closed: 'false' },
      { ...normal, reason: '长'.repeat(301) },
      { ...normal, voltage: '3' },
    ];
    expect(
      restore(
        JSON.stringify([...invalid, negative, { ...normal, actual: 888 }]),
      ),
    ).toEqual([negative, normal]);
    expect(setup(negative)).toEqual(presets.降压);
    expect(restore('坏数据')).toEqual([]);
  });
  it('报告保留两组原答、采样值、可编辑教材与判断，转义输入', () => {
    const lesson: Lesson = {
      lessonId: 1,
      stage: '高中',
      subject: '物理',
      title: '理想变压器的匝数比',
      scene: 'transformer',
      published: true,
      book: '本校 <选修>',
      summary: '',
    };
    const html = report(
      lesson,
      [{ ...normal, reason: '<script>学生</script>', time: 7.5 }, wrong],
      [wrong, normal],
    );
    expect(html).toContain('本校 &lt;选修&gt;');
    expect(html).toContain('7.5（取样）');
    expect(html).toContain('&lt;script&gt;学生&lt;/script&gt;');
    expect(html).toContain('4.243');
    expect(html).toContain(wrong.reason);
    expect(html.indexOf('乙组')).toBeLessThan(html.indexOf('甲组'));
  });
});
