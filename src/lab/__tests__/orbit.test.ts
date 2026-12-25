// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { Entry, Setup } from '../orbit/model';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import {
  compare,
  correction,
  evaluate,
  evidence,
  flight,
  inRange,
  position,
  presets,
  sample,
  setup,
  verdict,
} from '../orbit/model';
import { report, restore } from '../orbit/record';

const normal = presets.标准;
const low = presets.低速;
const weak = presets.弱场;
const top = presets.更弱场;
const off = { ...normal, powered: false };
const good: Entry = {
  ...normal,
  slot: 0,
  group: '第一组',
  reason: '走完半圆',
  edge: 'base',
  at: -20.88,
  radius: 10.44,
};
const wrong: Entry = {
  ...good,
  ...weak,
  slot: 1,
  group: '第二组',
  reason: '<script>弦长除二</script>',
  edge: 'left',
  at: 9.6,
  radius: 12.92,
};

describe('质子垂直进入有边界的匀强磁场', () => {
  it('在所有速率、磁场、板高档位下匹配原课半径，且首次接触时吸收', () => {
    const edges = new Set<string>();
    for (let speed = 1; speed <= 8; speed += 0.5) {
      for (let field = 2; field <= 10; field += 0.5) {
        const r = topics.magpath?.read(speed, field);
        expect(r).toBeCloseTo((10.44 * speed) / field);
        for (let height = 10; height <= 22; height++) {
          const s: Setup = { ...normal, speed, field, height };
          const f = flight(s);
          expect(f.radius).toBe(r);
          expect(inRange(s, f.hit)).toBe(true);
          const pt = position(s, f.hit);
          const last = sample(s, f.duration * 0.999);
          expect(last.done).toBe(false);
          expect(last.y > 0 && last.y < height && Math.abs(last.x) < 24).toBe(
            true,
          );
          expect(sample(s, f.duration + 1)).toMatchObject({
            ...pt,
            done: true,
            t: f.duration,
          });
          expect(Math.hypot(pt.x + (r ?? 0), pt.y)).toBeCloseTo(r ?? 0, 8);
          edges.add(f.hit.edge);
          if (f.hit.edge !== 'base') {
            const fix = correction(s);
            expect(flight(fix).hit.edge).toBe('base');
            expect({ ...fix, field }).toEqual(s);
            expect(
              flight({ ...fix, field: fix.field - 0.5 }).hit.edge,
            ).not.toBe('base');
          }
        }
      }
    }
    expect(edges).toEqual(new Set(['base', 'left', 'top']));
  });
  it('侧壁、上沿以及与上沿相切时均停止，弦长的一半会低估半径', () => {
    expect(evidence(weak)).toBe('左壁 y = +9.60 cm · r = 13.92 cm');
    expect(evidence(top)).toBe('上沿 x = -7.46 cm · r = 20.88 cm');
    const tangent = flight({ ...normal, height: 10.44 });
    expect(tangent.angle).toBeCloseTo(Math.PI / 2);
    expect(tangent.hit.edge).toBe('top');
    expect(sample(weak, 100).chord / 2).toBeCloseTo(12.92);
    expect(sample(normal, 100).chord / 2).toBeCloseTo(10.44);
    expect(correction(weak).field).toBe(3.5);
  });
  it('反向后左右镜像，速度与磁场力始终垂直', () => {
    for (const s of Object.values(presets)) {
      const reverse = { ...s, outward: true };
      expect(flight(reverse).duration).toBe(flight(s).duration);
      for (const t of [0, 0.1, 0.5, 0.99]) {
        const a = sample(s, t * flight(s).duration);
        const b = sample(reverse, a.t);
        expect(a.x).toBeCloseTo(-b.x);
        expect(a.y).toBeCloseTo(b.y);
        expect(a.fx).toBeCloseTo(-b.fx);
        for (const p of [a, b]) {
          expect(p.vx * p.fx + p.vy * p.fy).toBeCloseTo(0);
          expect(Math.hypot(p.vx, p.vy)).toBeCloseTo(1);
          expect(Math.hypot(p.fx, p.fy)).toBeCloseTo(1);
        }
      }
    }
    expect(flight({ ...weak, outward: true }).hit.edge).toBe('right');
    expect(sample(normal, 0)).toMatchObject({ fx: -1, vy: 1 });
  });
  it('同场下半圆用时与初速无关，断场后直飞上沿', () => {
    expect(flight(normal).duration).toBeCloseTo(8.2);
    expect(flight(normal).duration).toBeCloseTo(flight(low).duration);
    expect(compare(normal, low)).toContain('半个回旋周期');
    expect(compare(weak, low)).toContain('多个条件');
    expect(compare(normal, { ...normal, height: 10 })).toContain('上沿位置');
    expect(flight(off)).toMatchObject({
      radius: null,
      duration: 4,
      hit: { edge: 'top', at: 0 },
    });
    expect(sample(off, 1.25)).toMatchObject({ x: 0, y: 5, fx: 0, fy: 0 });
    expect(
      evaluate({ ...good, ...off, edge: 'top', at: 0, radius: null }).correct,
    ).toBe(true);
  });
});
describe('磁轨作答与课堂取证', () => {
  it('分别核对探测板、位置与半径，并指出直径、弦长与方向错误', () => {
    expect(evaluate({ ...good, at: -20.58, radius: 10.49 }).correct).toBe(true);
    expect(verdict({ ...good, at: -20.57 })).toContain('核对撞点');
    expect(verdict(wrong)).toContain('核对半径');
    expect(evaluate(wrong).feedback).toContain('弦长的一半');
    expect(evaluate({ ...good, radius: 20.88 }).feedback).toContain('直径');
    expect(evaluate({ ...good, at: 20.88 }).feedback).toContain('向左偏');
    expect(evaluate({ ...good, radius: null }).feedback).toContain('洛伦兹力');
    expect(evaluate({ ...good, edge: 'top' }).markOK).toBe(false);
    expect(setup(wrong)).toEqual(weak);
  });
  it('忽略越界、坏数据与注入的历史判分', () => {
    const invalid = [
      { field: 0 },
      { speed: 1.1 },
      { height: 23 },
      { edge: 'toString' },
      { edge: 'left', at: 17 },
      { at: -25 },
      { radius: 0 },
      { powered: 1 },
      { group: '' },
      { slot: -1 },
      { reason: 'a'.repeat(301) },
    ];
    expect(restore('??')).toEqual([]);
    expect(
      restore(
        JSON.stringify([
          null,
          ...invalid.map((x) => ({ ...good, ...x })),
          { ...good, correct: false },
        ]),
      ),
    ).toEqual([good]);
  });
  it('打印保留教材版本、原答、实测与错误原因，转义学生输入', () => {
    const lesson: Lesson = {
      lessonId: 1,
      stage: '高中',
      subject: '物理',
      title: '带电粒子在磁场中的圆轨迹',
      scene: 'magpath',
      published: true,
      book: '学校<必修>',
      summary: '',
    };
    const html = report(lesson, [good, wrong], [good, wrong]);
    for (const t of [
      '学校&lt;必修&gt;',
      '双组轨迹对照',
      '&lt;script&gt;弦长除二',
      '预测相符',
      '12.92 cm',
      '13.92 cm',
      '8.20 μs',
      '核对半径',
    ]) {
      expect(html).toContain(t);
    }
    expect(html).not.toContain('<script>');
  });
});
