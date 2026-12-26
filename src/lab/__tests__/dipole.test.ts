// @vitest-environment happy-dom
import type { Lesson } from '@/api/teaching/model';

import type { Direction, Entry, Kind } from '../dipole/model';

import {
  CylinderGeometry,
  Group,
  MathUtils,
  Mesh,
  SphereGeometry,
  Vector3,
} from 'three';
import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import { chemModels } from '../course/chem-models';
import { tools } from '../course/graphics';
import {
  axes,
  chain,
  compare,
  cycle,
  distorted,
  evaluate,
  evidence,
  fresh,
  label,
  maximum,
  setup,
  shape,
  verdict,
} from '../dipole/model';
import { report, restore } from '../dipole/record';
import { release } from '../geometry';

const samples = [
  {
    kind: 'co2',
    name: '二氧化碳',
    angle: 180,
    shape: '直线形',
    count: 2,
    rods: 4,
    direction: 1,
    arrow: 'C → O',
  },
  {
    kind: 'water',
    name: '水',
    angle: 104.5,
    shape: '折线形',
    count: 2,
    rods: 2,
    direction: -1,
    arrow: 'H → O',
  },
  {
    kind: 'ammonia',
    name: '氨',
    angle: 107,
    shape: '三角锥形',
    count: 3,
    rods: 3,
    direction: -1,
    arrow: 'H → N',
  },
] as const;

function entry(kind: Kind): Entry {
  return {
    ...fresh(kind),
    group: '第一组',
    slot: 0,
    reason: '观察合量',
    estimate: null,
    polar: kind !== 'co2',
  };
}

describe('极性实操的空间模型', () => {
  it('各档键角下，每根键长为一，任意两根键夹角等于滑杆值', () => {
    for (const { kind, count } of samples) {
      const max = count === 3 ? 120 : 180;
      expect(maximum(kind)).toBe(max);
      for (let angle = 90; angle <= max; angle += 0.5) {
        const vectors = axes(kind, angle);
        expect(vectors).toHaveLength(count);
        for (const [i, v] of vectors.entries()) {
          expect(v.length()).toBeCloseTo(1, 10);
          for (const other of vectors.slice(i + 1)) {
            expect(MathUtils.radToDeg(v.angleTo(other))).toBeCloseTo(angle, 7);
          }
        }
      }
    }
  });
  it('按余弦定理独立核算每档角度的正向、反向和漏画组合', () => {
    const options: Direction[] = [-1, 0, 1];
    let checked = 0;
    for (const { kind, count } of samples) {
      for (let angle = 90; angle <= maximum(kind); angle += 0.5) {
        const cos = Math.cos((angle * Math.PI) / 180);
        for (let n = 0; n < 3 ** count; n++) {
          const directions = Array.from(
            { length: count },
            (_, i) => options[Math.floor(n / 3 ** i) % 3] ?? 0,
          );
          const t = chain({ kind, angle, directions });
          // |Σv|² = Σ|v|² + 2Σ(vᵢ·vⱼ)，同种分子的键两两夹角相同。
          let squared = 0;
          for (const [i, d] of directions.entries()) {
            squared += d * d;
            for (const q of directions.slice(i + 1)) {
              squared += 2 * d * q * cos;
            }
          }
          if (
            Math.abs(t.magnitude ** 2 - squared) > 1e-10 ||
            t.complete === directions.includes(0) ||
            t.polar !== squared > 1e-10
          ) {
            throw new Error(
              JSON.stringify({
                kind,
                angle,
                directions,
                squared,
                actual: t.magnitude,
              }),
            );
          }
          checked++;
        }
      }
    }
    expect(checked).toBe(4905);
  });
  it('原课实际球棍保留双键和原子数，键轴与三种实操模型一致', () => {
    const topic = topics.polarity;
    if (!topic) {
      throw new Error('缺少极性课例');
    }
    for (const [i, s] of samples.entries()) {
      expect(topic.evidence?.names[i]).toBe(s.name);
      const model = new Group();
      try {
        expect(chemModels(topic, tools(model), i, topic.y[4])).toBe(true);
        const balls = model.children.filter(
          (o) => o instanceof Mesh && o.geometry instanceof SphereGeometry,
        );
        const rods = model.children.filter(
          (o) => o instanceof Mesh && o.geometry instanceof CylinderGeometry,
        );
        expect(rods).toHaveLength(s.rods);
        expect(balls).toHaveLength(1 + s.count);
        const [center, ...ends] = balls;
        if (!center) {
          throw new Error('缺少中心原子');
        }
        const actual = ends.map((o) =>
          o.position.clone().sub(center.position).normalize(),
        );
        const expected = axes(s.kind, s.angle);
        for (const [j, v] of actual.entries()) {
          expect(expected.some((u) => u.distanceTo(v) < 1e-8)).toBe(true);
          for (const w of actual.slice(j + 1)) {
            expect(MathUtils.radToDeg(v.angleTo(w))).toBeCloseTo(s.angle, 6);
          }
        }
        const row = entry(s.kind);
        expect(row.angle).toBe(s.angle);
        expect(row.directions).toEqual(
          Array.from({ length: s.count }, () => s.direction),
        );
        expect(label(s.kind, s.direction)).toBe(s.arrow);
        expect(shape(row)).toBe(s.shape);
        expect(evaluate(row).correct).toBe(true);
      } finally {
        release(model);
      }
    }
  });
  it('首尾相接保留各段的空间方向，俯视氨分子投影闭合时轴向合量仍存在', () => {
    for (const { kind, angle, direction } of samples) {
      const t = chain(fresh(kind));
      const vectors = axes(kind, angle);
      expect(t.points[0]).toEqual(new Vector3());
      expect(t.points.at(-1)).toEqual(t.sum);
      for (const [i, v] of vectors.entries()) {
        const from = t.points[i];
        const to = t.points[i + 1];
        if (!from || !to) {
          throw new Error('缺少箭头端点');
        }
        expect(
          to.clone().sub(from).distanceTo(v.clone().multiplyScalar(direction)),
        ).toBeCloseTo(0, 10);
      }
      expect(Math.hypot(t.sum.x, t.sum.z)).toBeCloseTo(0, 10);
      if (kind === 'co2') {
        expect(t.magnitude).toBe(0);
      } else {
        expect(t.sum.y).toBeGreaterThan(0);
      }
    }
  });
});

describe('学生纠错与双组对照', () => {
  it('箭头数量不足或超出键数时不得判对', () => {
    const wrong: Direction[][] = [[], [-1], [-1, -1, -1]];
    for (const directions of wrong) {
      const row = { ...entry('water'), directions };
      expect(chain(row).complete).toBe(false);
      expect(evaluate(row)).toMatchObject({ arrowsOK: false, correct: false });
    }
  });
  it('切换箭头可回到未画，漏画不按正确抵消判定，修改不污染原记录', () => {
    const blank = fresh('water', true);
    const first = cycle(blank, 0);
    const second = cycle(first, 0);
    expect(first.directions).toEqual([1, 0]);
    expect(second.directions).toEqual([-1, 0]);
    expect(cycle(second, 0)).toEqual(blank);
    expect(blank.directions).toEqual([0, 0]);
    expect(evidence(blank)).toContain('未画全');
    expect(evaluate({ ...entry('water'), ...second }).arrowsOK).toBe(false);
    const copy = setup(second);
    copy.directions[0] = 0;
    expect(second.directions[0]).toBe(-1);
  });
  it('水拉直、氨压平、二氧化碳弯折后，区分假设模型与真实分子的极性', () => {
    for (const { kind } of samples) {
      const actual = entry(kind);
      const wrong = { ...actual, angle: distorted(kind) };
      expect(evaluate(wrong)).toMatchObject({
        angleOK: false,
        arrowsOK: true,
        claimOK: true,
        correct: false,
        trial: { polar: !actual.polar },
        target: { polar: actual.polar },
      });
      expect(verdict(wrong)).toContain('模型待修正');
      expect(evaluate({ ...wrong, polar: !actual.polar }).claimOK).toBe(false);
    }
  });
  it('全部反向时合量大小不变，仍需核对方向。估算误差边界独立判分', () => {
    const a = entry('water');
    const b: Entry = { ...a, directions: [1, 1] };
    expect(evaluate(b).correct).toBe(false);
    expect(evaluate(b).feedback).toContain('方向');
    expect(chain(a).sum.clone().add(chain(b).sum).length()).toBeCloseTo(0, 9);
    const value = 2 * Math.cos((104.5 * Math.PI) / 360);
    expect(evaluate({ ...a, estimate: value + 0.05 }).correct).toBe(true);
    expect(evaluate({ ...a, estimate: value - 0.051 }).estimateOK).toBe(false);
    expect(evaluate({ ...a, polar: false, estimate: value }).correct).toBe(
      false,
    );
  });
  it('双组比较区分换分子、只换角度、只换偏向和同时改变多个条件', () => {
    const a = entry('ammonia');
    expect(compare(a, entry('water'))).toContain('不能用来比较实际偶极矩');
    expect(compare(a, { ...a, angle: 120 })).toContain('锥形');
    expect(compare(a, { ...a, directions: [1, 1, 1] })).toContain('反向');
    expect(compare(a, { ...a, angle: 120, directions: [1, 1, 1] })).toContain(
      '先统一箭头',
    );
    expect(compare(a, a)).toContain('相同');
  });
});

describe('极性实操记录', () => {
  it('还原合法错答和留空项，丢弃非法键角、箭头、合量及外部判分', () => {
    const a = entry('ammonia');
    const b: Entry = {
      ...entry('water'),
      angle: 180,
      estimate: 0,
      polar: false,
      directions: [-1, 0],
    };
    const invalid = [
      { kind: 'toString' },
      { kind: 'unknown' },
      { angle: 120.5 },
      { angle: 89.5 },
      { angle: 107.1 },
      { directions: [-1, -1] },
      { directions: [-1, -1, -1, -1] },
      { directions: [1, 0, -2] },
      { polar: 'true' },
      { estimate: -1 },
      { estimate: 3.01 },
      { estimate: '1' },
      { slot: -1 },
      { group: ' ' },
      { reason: '甲'.repeat(301) },
    ];
    expect(restore('损坏')).toEqual([]);
    expect(restore(null)).toEqual([]);
    expect(
      restore(
        JSON.stringify([
          null,
          ...invalid.map((o) => ({ ...a, ...o })),
          { ...a, correct: false },
          b,
        ]),
      ),
    ).toEqual([a, b]);
  });
  it('报告保留教材、原答、所画箭头、常见构型和比较结论，学生输入按原文转义', () => {
    const lesson: Lesson = {
      lessonId: 1,
      stage: '高中',
      subject: '化学',
      title: '典型分子的极性分析',
      scene: 'polarity',
      published: true,
      book: '本校<选修>',
      summary: '',
    };
    const a = entry('water');
    const b: Entry = {
      ...a,
      group: '<第二组>',
      slot: 1,
      angle: 180,
      polar: false,
      estimate: 0,
      reason: '<script>直线</script>',
    };
    const html = report(lesson, [a, b], [a, b]);
    for (const phrase of [
      '本校&lt;选修&gt;',
      '&lt;第二组&gt;',
      '&lt;script&gt;直线',
      '双组对照',
      '原答',
      '非极性 · 合量 0',
      '学生模型',
      '直线形 · 180°',
      '常见构型',
      '折线形 · 104.5°',
      'H → O',
      '模型与判断待修正',
      compare(a, b),
    ]) {
      expect(html).toContain(phrase);
    }
    expect(html).not.toContain('<script>');
  });
});
