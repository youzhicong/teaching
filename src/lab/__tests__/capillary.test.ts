// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { Entry } from '../capillary/model';

import { describe, expect, it } from 'vitest';

import {
  aligned,
  compare,
  difference,
  evaluate,
  evidence,
  presets,
  range,
  reference,
  rise,
  setup,
  tick,
  verdict,
} from '../capillary/model';
import { report, restore } from '../capillary/record';
import { topics } from '../course/catalog';
const normal = presets.标准管;
const narrow = presets.细管;
const hydrophobic = presets.疏水管;
const good: Entry = {
  ...normal,
  ...aligned(normal),
  group: '第一组',
  slot: 0,
  estimate: 29.39,
  answer: 29.5,
  reason: '以外液面为零',
};
const fall: Entry = {
  ...hydrophobic,
  ...aligned(hydrophobic),
  group: '第二组',
  slot: 1,
  estimate: -14.69,
  answer: -14.5,
  reason: '接触角大于 90°',
};

describe('毛细管液面平衡', () => {
  it('完全润湿时与原课一致，参照管半径固定，直角时为零，疏水时下降', () => {
    for (let i = 2; i <= 15; i++) {
      for (let tension = 40; tension <= 80; tension++) {
        const s = { ...normal, radius: i / 10, tension };
        expect(rise(s)).toBeCloseTo(
          topics.capillary?.read(s.radius, tension) ?? 0,
          9,
        );
        expect(reference(s)).toBeCloseTo((2 * tension) / 4.9, 9);
      }
    }
    expect(rise(normal)).toBeCloseTo(29.388, 3);
    expect(rise(narrow)).toBeCloseTo(48.98);
    expect(rise(presets.直角)).toBe(0);
    expect(rise(hydrophobic)).toBeCloseTo(-14.69);
    expect(evidence(hydrophobic)).toContain('下降');
    expect(rise({ ...normal, angle: 60 })).toBeCloseTo(-rise(hydrophobic), 10);
  });
  it('逐档检查平衡液面与错位游标量程，半毫米取整不影响读数判定', () => {
    let states = 0;
    for (let i = 2; i <= 15; i++) {
      for (let tension = 40; tension <= 80; tension++) {
        for (let angle = 0; angle <= 120; angle += 5) {
          for (let level = 50; level <= 60; level++) {
            const s = { radius: i / 10, tension, angle, level };
            const h = rise(s);
            const m = aligned(s);
            if (
              level + h < 5 ||
              level + h + 5 > range ||
              Math.abs(difference(m) - h) > 0.250000001 ||
              !evaluate({
                ...good,
                ...s,
                ...m,
                answer: difference(m),
                estimate: h,
              }).correct
            ) {
              throw new Error(JSON.stringify(s));
            }
            states++;
          }
        }
      }
    }
    expect(states).toBe(157850);
    expect(tick(-2)).toBe(0);
    expect(tick(151)).toBe(range);
  });
  it('改变管径时 r × h 不变，液槽读数移动不影响高差', () => {
    const b = { ...good, ...narrow };
    expect(rise(b) * b.radius).toBeCloseTo(rise(good) * good.radius);
    expect(compare(good, b)).toContain('r × h');
    expect(compare(good, fall)).toContain('cos θ');
    expect(compare(good, { ...good, level: 60 })).toContain('不变');
    expect(compare(good, { ...fall, radius: 1 })).toContain('多个条件');
    expect(difference(aligned({ ...normal, level: 60 }))).toBe(
      difference(aligned(normal)),
    );
  });
});
describe('毛细管实操与留档', () => {
  it('差值正确时也要检查内外标的位置，分别提示半径误用、漏减与符号错误', () => {
    expect(evaluate(good).correct).toBe(true);
    expect(evaluate(fall).correct).toBe(true);
    const shifted = { ...good, ...aligned(good, 5) };
    expect(evaluate(shifted)).toMatchObject({
      readOK: true,
      innerOK: false,
      outerOK: false,
      measureOK: false,
      correct: false,
    });
    expect(evaluate(shifted).feedback).toContain('同向偏移');
    expect(evaluate({ ...good, estimate: 14.69 }).feedback).toContain('内径');
    expect(evaluate({ ...good, answer: good.inner }).feedback).toContain(
      '还要减去外标',
    );
    expect(evaluate({ ...fall, answer: 14.5 }).feedback).toContain('正负号');
    expect(verdict({ ...fall, estimate: 14.69 })).toContain('复核预测');
    expect(
      evaluate({ ...good, ...presets.直角, estimate: 0, answer: 0, inner: 55 })
        .correct,
    ).toBe(true);
    expect(evaluate({ ...good, inner: 85, answer: 30 }).innerOK).toBe(false);
    expect(evaluate({ ...good, outer: 54.5, answer: 30 }).measureOK).toBe(true);
    expect(evaluate({ ...good, inner: 84.5, answer: 29.39 }).readOK).toBe(
      false,
    );
  });
  it('忽略坏记录、超量程和未经核对的判分', () => {
    expect(setup(good)).toEqual(normal);
    const bad = [
      { group: '' },
      { radius: 0 },
      { angle: 107 },
      { angle: 125 },
      { tension: 81 },
      { slot: -1 },
      { level: 61 },
      { estimate: null },
      { answer: 151 },
      { inner: 145.1 },
      { outer: -1 },
      { reason: 'a'.repeat(301) },
    ];
    expect(restore('??')).toEqual([]);
    expect(
      restore(
        JSON.stringify([
          null,
          ...bad.map((b) => ({ ...good, ...b })),
          { ...good, result: false },
        ]),
      ),
    ).toEqual([good]);
  });
  it('报告包含原读数、理论偏差、对照结论与教材版本，学生输入按纯文本转义', () => {
    const lesson: Lesson = {
      lessonId: 1,
      stage: '高中',
      subject: '物理',
      title: '毛细管内液面上升',
      scene: 'capillary',
      published: true,
      book: '本校<选修>',
      summary: '',
    };
    const html = report(
      lesson,
      [good, { ...fall, reason: '<script>测试</script>' }],
      [good, fall],
    );
    for (const t of [
      '本校&lt;选修&gt;',
      '双组对照',
      '&lt;script&gt;测试',
      '84.5 − 外 55.0 = 29.5',
      '-14.69 mm',
      'cos θ',
      '预测与测量相符',
    ]) {
      expect(html).toContain(t);
    }
    expect(html).not.toContain('<script>');
  });
});
