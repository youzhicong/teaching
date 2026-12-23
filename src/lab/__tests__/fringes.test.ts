// @vitest-environment happy-dom
import type { Entry } from '../fringes/model';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import {
  check,
  compare,
  fresh,
  guide,
  inferred,
  intensity,
  lights,
  move,
  span,
  unit,
  valid,
} from '../fringes/model';
import { report, restore } from '../fringes/record';

function sample(single = false): Entry {
  return {
    ...fresh(single),
    group: '物理一组',
    reason: '先数间隔',
    answer: single ? 600 : 550,
    count: single ? 1 : 4,
  };
}

describe('高中光屏测量', () => {
  it('初始条纹间距与原有课例一致，单缝全宽由两个一级暗纹确定', () => {
    const a = sample();
    const b = sample(true);
    expect(unit(a)).toBeCloseTo(1.1);
    expect(topics.interference?.read(550, 0.5)).toBeCloseTo(unit(a));
    expect(topics.slit?.read(0.2, 600)).toBeCloseTo(unit(b) * 2);
    expect(span(b)).toBeCloseTo(6);
    expect(intensity(b, 3)).toBeCloseTo(0, 8);
    expect(intensity(b, -3)).toBeCloseTo(0, 8);
    expect(intensity(a, 0)).toBeCloseTo(1);
    expect(intensity(a, 0.55)).toBeCloseTo(0, 8);
    expect(intensity(a, 1.1)).toBeGreaterThan(0.98);
    expect(intensity({ ...a, covered: true }, 0)).toBeCloseTo(0.25);
    expect(intensity({ ...a, covered: true }, 0.55)).toBeGreaterThan(0.24);
  });
  it('全套光源和滑块范围内强度非负、左右对称，示范对线后能用游标反算', () => {
    for (const single of [false, true]) {
      for (const [light, source] of lights.entries()) {
        for (let pos = 8; pos <= 15; pos++) {
          for (
            let i = single ? 10 : 25;
            i <= (single ? 40 : 80);
            i += single ? 1 : 5
          ) {
            const r = {
              ...sample(single),
              light,
              distance: pos / 10,
              slit: i / 100,
            };
            const [l, h] = guide(r);
            expect(h).toBeLessThanOrEqual(12);
            for (const x of [l, h, 0.5, 3, 12]) {
              const v = intensity(r, x);
              expect(v).toBeGreaterThanOrEqual(0);
              expect(v).toBeLessThanOrEqual(1);
              expect(intensity(r, -x)).toBeCloseTo(v);
            }
            r.left = Number(l.toFixed(2));
            r.right = Number(h.toFixed(2));
            r.answer = Math.round(inferred(r, r.count));
            expect(Math.abs(r.answer - source.nm) / source.nm).toBeLessThan(
              0.03,
            );
            expect(check(r).pass).toBe(true);
          }
        }
      }
    }
  });
  it('检测错数、遮挡、单位、漏除以二、游标放反和读数误差', () => {
    const a = sample();
    const b = sample(true);
    expect(check({ ...a, count: 5, answer: 440 }).note).toContain('偏小');
    expect(check({ ...a, count: 3 }).note).toContain('偏大');
    expect(check({ ...a, covered: true }).title).toContain('消失');
    expect(check({ ...a, answer: 0.55 }).title).toContain('单位');
    expect(check({ ...b, answer: 1200 }).title).toContain('漏除');
    expect(check({ ...b, left: 0 }).title).toContain('全宽');
    expect(check({ ...a, left: -1.65 }).title).toContain('没有对准');
    expect(
      check({ ...a, left: -2.13, right: 2.13, answer: 533 }).title,
    ).toContain('超过');
    expect(valid(a, '0', '4')).toBe(false);
    expect(valid(a, '550', '0')).toBe(false);
    expect(valid(a, '550', '4')).toBe(true);
    move(a, 'right', -9);
    expect(a.right).toBeCloseTo(-2.19);
    move(a, 'left', -15);
    expect(a.left).toBe(-12);
    move(a, 'right', 16);
    expect(a.right).toBe(12);
  });
  it('对照、复现、异常数据过滤及纯文本报告', () => {
    const a = sample();
    const b = { ...a, light: 3, reason: '<script>改光源</script>' };
    expect(compare(a, b)).toContain('1.30 mm');
    expect(compare(a, { ...b, distance: 1.2 })).toContain('多个条件');
    expect(compare(a, { ...a, covered: true })).toContain('遮住');
    expect(
      restore(
        JSON.stringify([
          a,
          b,
          sample(true),
          { ...a, left: 50 },
          { ...a, light: 10 },
        ]),
        false,
      ),
    ).toEqual([a, b]);
    expect(restore('invalid', true)).toEqual([]);
    const doc = report('光学', '高中物理', [a, b]);
    expect(doc).toContain('550 nm');
    expect(doc).toContain('&lt;script&gt;改光源');
    expect(doc).not.toContain('<script>');
  });
});
