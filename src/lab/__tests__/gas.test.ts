// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { Entry, Setup } from '../gas/model';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import {
  change,
  compare,
  evaluate,
  fresh,
  isSetup,
  sample,
} from '../gas/model';
import { apparatus, report, restore } from '../gas/record';

const piston: Entry = {
  ...fresh('boyle'),
  time: 0,
  group: '快压组',
  reason: '立即取样',
  answer: 263.9,
  prediction: 'higher',
};
const bath: Entry = {
  ...piston,
  ...fresh('charles'),
  time: null,
  answer: 150,
  group: '恒容组',
};
const gas: Entry = {
  ...piston,
  ...fresh('idealvolume'),
  time: null,
  answer: 24.94,
  prediction: 'same',
  group: '室温组',
};
const standard: Entry = {
  ...gas,
  pressure: 101.325,
  target: 273.15,
  answer: 22.41,
  prediction: 'lower',
  group: '标准状况组',
};

describe('气体实操', () => {
  it('三节原课的整套刻度与稳定值逐一对应', () => {
    for (let pressure = 80; pressure <= 120; pressure++) {
      for (let volume = 20; volume <= 100; volume += 5) {
        const s = { ...piston, pressure, volume };
        expect(sample(s, null).value).toBeCloseTo(
          topics.boyle?.read(volume, pressure) ?? Number.NaN,
          10,
        );
      }
      for (let target = 200; target <= 500; target += 5) {
        const s = { ...bath, pressure, target };
        expect(sample(s, null).value).toBeCloseTo(
          topics.charles?.read(target, pressure) ?? Number.NaN,
          10,
        );
      }
    }
    for (let pressure = 80; pressure <= 200; pressure += 5) {
      for (let target = 250; target <= 400; target += 5) {
        const s = { ...gas, pressure, target };
        expect(sample(s, null).value).toBeCloseTo(
          topics.idealvolume?.read(target, pressure) ?? Number.NaN,
          10,
        );
      }
    }
  });
  it('快压升温、快拉降温，充分换热后才与慢调读数重合', () => {
    const initial = sample(piston, 0);
    const transient = sample(piston, 2);
    const slow = { ...piston, fast: false };
    const expand = { ...piston, volume: 100 };
    expect(initial.p).toBeCloseTo(263.901582, 6);
    expect(transient.temp - 300).toBeCloseTo((initial.temp - 300) / Math.E, 10);
    expect(sample(piston, 10).p).toBeGreaterThan(200);
    expect(sample(piston, null)).toEqual(sample(slow, 0));
    expect(sample(slow, 0).p).toBe(200);
    expect(sample(expand, 0).p).toBeLessThan(50);
    expect(sample(expand, null).p).toBe(50);
    expect(change(expand, 0)).toBe('lower');
    expect(change({ ...piston, volume: 50 }, 0)).toBe('same');
    expect(evaluate(piston).correct).toBe(true);
    expect(evaluate({ ...piston, answer: 200 }).feedback).toContain('升温');
    expect(evaluate(expand).feedback).toContain('降温');
    expect(compare(slow, piston)).toContain('快速');
    expect(compare({ ...piston, time: null }, piston)).toContain('时刻');
  });
  it('锁定活塞保持体积，松开活塞保持压强，均满足同一份气体的 pV/T 守恒', () => {
    const released = { ...bath, locked: false };
    const cool = { ...bath, target: 200 };
    expect(sample(released, null)).toMatchObject({ p: 100, v: 75 });
    expect(sample(bath, null)).toMatchObject({ p: 150, v: 50 });
    expect(change(bath, 0)).toBe('same');
    expect(change(cool, null)).toBe('lower');
    expect(change(released, 5)).toBe('same');
    expect(evaluate(released).feedback).toContain('未锁定');
    expect(evaluate(bath).correct).toBe(true);
    expect(evaluate({ ...bath, time: 1 }).feedback).toContain('目标温度');
    expect(
      evaluate({ ...bath, answer: (100 * (450 - 273.15)) / (300 - 273.15) })
        .feedback,
    ).toContain('摄氏温度');
    expect(compare(bath, released)).toContain('锁定');
    for (const s of [
      bath,
      released,
      cool,
      piston,
      { ...piston, volume: 100 },
    ]) {
      for (const time of [0, 0.1, 1.7, 4, 10, null]) {
        const { p, v, temp } = sample(s, time);
        expect((p * v) / temp).toBeCloseTo((100 * 50) / 300, 10);
      }
    }
  });
  it('标准状况与室温对照，分辨总体积、摩尔体积和一位小数近似', () => {
    const two = { ...gas, amount: 2 };
    expect(sample(standard, null).vm).toBeCloseTo(22.4127224, 7);
    expect(sample(standard, 0).temp).toBe(300);
    expect(change(standard, 0)).toBe('same');
    expect(sample(two, null).v).toBeCloseTo(49.884, 9);
    expect(sample(two, null).vm).toBeCloseTo(24.942, 9);
    expect(evaluate(standard).correct).toBe(true);
    expect(evaluate({ ...standard, answer: 22.4 }).feedback).toContain('22.41');
    expect(evaluate({ ...gas, answer: 22.4 }).feedback).toContain('101.325');
    expect(evaluate({ ...two, answer: 49.88 }).feedback).toContain('总体积');
    expect(
      evaluate({ ...gas, answer: (8.314 * (300 - 273.15)) / 100 }).feedback,
    ).toContain('摄氏');
    expect(compare(two, gas)).toContain('用量');
    expect(compare(gas, standard)).toContain('外压');
    expect(compare(gas, { ...gas, pressure: 200 })).toContain('越小');
  });
  it('需方向、数值同时正确，在原始数据上判定 0.005 的允许误差', () => {
    const vm = sample(gas, null).vm;
    expect(evaluate({ ...gas, answer: vm + 0.005 }).correct).toBe(true);
    expect(evaluate({ ...gas, answer: vm - 0.00501 }).correct).toBe(false);
    expect(evaluate({ ...gas, prediction: 'higher' }).correct).toBe(false);
    expect(evaluate({ ...bath, answer: 150.005 }).correct).toBe(true);
  });
  it('区分方向选错、数值填错和两者都错，保留对应的实验解释', () => {
    const trend = evaluate({ ...gas, prediction: 'higher' });
    expect(trend.feedback).toContain('数值正确，方向应选“不变”');
    expect(evaluate({ ...piston, answer: 200 }).feedback).toContain('方向正确');
    const both = evaluate({ ...bath, locked: false });
    expect(both.feedback).toContain('方向应选“不变”');
    expect(both.feedback).toContain('未锁定');
    expect(both.feedback).not.toContain('数值正确');
  });
  it('各课只接受本课量程，化学允许标准温度和标准压强独立设置', () => {
    for (const setup of [
      gas,
      bath,
      piston,
      standard,
      { ...gas, target: 273.15 },
      { ...gas, pressure: 101.325 },
      { ...gas, amount: 1.75, pressure: 200, target: 250 },
    ]) {
      expect(isSetup(setup)).toBe(true);
    }
    const invalid: unknown[] = [
      null,
      {},
      'boyle',
      { ...gas, scene: 'other' },
      { ...piston, volume: 19 },
      { ...piston, volume: 100.2 },
      { ...piston, volume: NaN },
      { ...piston, target: 350 },
      { ...piston, locked: false },
      { ...piston, amount: 0.5 },
      { ...piston, fast: 1 },
      { ...bath, volume: 51 },
      { ...bath, fast: true },
      { ...bath, target: 273.15 },
      { ...bath, pressure: 101.325 },
      { ...bath, locked: 'true' },
      { ...gas, volume: 40 },
      { ...gas, amount: 0.4 },
      { ...gas, amount: 1.1 },
      { ...gas, amount: 2.25 },
      { ...gas, pressure: 90.1 },
      { ...gas, pressure: Infinity },
      { ...gas, target: 275.1 },
      { ...gas, locked: false },
      { ...gas, fast: true },
      { ...gas, amount: '1' },
    ];
    for (const setup of invalid) {
      expect(isSetup(setup as Setup)).toBe(false);
    }
  });
  it('按课例隔离，过滤损坏记录并保留学生的错误原答', () => {
    const wrong = { ...piston, answer: 200 };
    const extra = { ...piston, actual: 999 };
    const rows = JSON.stringify([
      wrong,
      extra,
      bath,
      standard,
      null,
      { ...piston, time: 10.1 },
      { ...piston, time: 2.05 },
      { ...piston, prediction: 'other' },
    ]);
    expect(restore(rows, 'boyle')).toEqual([wrong, piston]);
    expect(restore(rows, 'idealvolume')).toEqual([standard]);
    expect(restore(rows, 'charles')).toEqual([bath]);
    expect(restore('损坏', 'boyle')).toEqual([]);
    expect(apparatus(wrong)).toEqual(fresh('boyle'));
  });
  it('导出保留取样、教材与学生文字，不执行嵌入标签', () => {
    const lesson: Lesson = {
      title: '气体摩尔体积与温度',
      scene: 'idealvolume',
      stage: '高中',
      subject: '化学',
      lessonId: 1,
      book: '本校 <第一册>',
      summary: '',
      published: true,
    };
    const html = report(
      lesson,
      [{ ...gas, reason: '<script>误答</script>', time: 3.7 }, standard],
      [standard, gas],
    );
    expect(html).toContain('本校 &lt;第一册&gt;');
    expect(html).toContain('&lt;script&gt;误答&lt;/script&gt;');
    expect(html).toContain('3.7 s（取样）');
    expect(html).toContain('22.413');
    expect(html.indexOf('标准状况组')).toBeLessThan(html.indexOf('室温组'));
  });
});
