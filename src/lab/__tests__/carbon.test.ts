// @vitest-environment happy-dom
import type { Entry, Kind } from '../carbon/model';

import {
  CylinderGeometry,
  Group,
  MathUtils,
  Mesh,
  SphereGeometry,
  Vector3,
} from 'three';
import { describe, expect, it } from 'vitest';

import {
  blank,
  compare,
  evaluate,
  evidence,
  fill,
  fresh,
  hydrogens,
  inspect,
  molecules,
  orders,
  setup,
  verdict,
} from '../carbon/model';
import { topics } from '../course/catalog';
import { chemModels } from '../course/chem-models';
import { tools } from '../course/graphics';
import { release } from '../geometry';

const targets = {
  ethane: {
    name: '乙烷',
    formula: 'C₂H₆',
    order: 1,
    shape: 'space',
    angle: 109.5,
  },
  ethene: {
    name: '乙烯',
    formula: 'C₂H₄',
    order: 2,
    shape: 'plane',
    angle: 120,
  },
  ethyne: {
    name: '乙炔',
    formula: 'C₂H₂',
    order: 3,
    shape: 'line',
    angle: 180,
  },
} as const;
const kinds = ['ethane', 'ethene', 'ethyne'] as const;
const sides = [-1, 1] as const;

function answer(kind: Kind): Entry {
  const { shape, angle } = targets[kind];
  return {
    ...fresh(kind),
    shape,
    angle,
    group: '甲组',
    slot: 0,
    reason: '分别数两端碳的键',
  };
}

describe('碳键实操的空间模型', () => {
  it('目标顺序、键级和氢的位置与原课球棍一致', () => {
    const topic = topics.organic;
    if (!topic) {
      throw new Error('缺少碳碳键课例');
    }
    for (const [i, kind] of kinds.entries()) {
      const target = targets[kind];
      expect(molecules[kind]).toMatchObject(target);
      expect(topic.evidence?.names[i]).toBe(target.name);
      expect(topic.evidence?.results[i]).toBe(orders[target.order]);
      const s = fresh(kind);
      const count = 4 - target.order;
      expect(s).toMatchObject({
        kind,
        left: count,
        right: count,
        order: target.order,
      });
      const model = new Group();
      try {
        expect(chemModels(topic, tools(model), i, topic.y[4])).toBe(true);
        const balls = model.children.filter(
          (o) => o instanceof Mesh && o.geometry instanceof SphereGeometry,
        );
        const rods = model.children.filter(
          (o) => o instanceof Mesh && o.geometry instanceof CylinderGeometry,
        );
        expect(balls).toHaveLength(2 + 2 * count);
        expect(rods).toHaveLength(target.order + 2 * count);
        for (const side of sides) {
          const [carbon, ...atoms] = balls
            .map((o) => o.position)
            .filter((p) => p.x * side > 0)
            .sort((a, b) => side * (a.x - b.x));
          if (!carbon) {
            throw new Error('缺少碳原子');
          }
          expect(atoms).toHaveLength(count);
          const directions = atoms.map((p) => p.clone().sub(carbon));
          for (const h of hydrogens(s, side)) {
            const deviation = Math.min(
              ...directions.map((d) => MathUtils.radToDeg(d.angleTo(h))),
            );
            expect(deviation).toBeLessThan(0.2);
          }
        }
      } finally {
        release(model);
      }
    }
  });

  it('乙烷扭转时仅右端绕碳轴转动，所有键角保持正四面体夹角，原子始终不全共面', () => {
    const initial = { ...fresh('ethane'), twist: 0 };
    const axis = new Vector3(1, 0, 0);
    for (let twist = 0; twist <= 180; twist += 5) {
      for (const side of sides) {
        const hs = hydrogens({ ...initial, twist }, side);
        const expected = hydrogens(initial, side);
        expect(hs).toHaveLength(3);
        for (const [i, h] of hs.entries()) {
          const ref = expected[i];
          if (!ref) {
            throw new Error('缺少扭转前的 C–H 方向');
          }
          if (side > 0) {
            ref.applyAxisAngle(axis, MathUtils.degToRad(twist));
          }
          expect(h.distanceTo(ref)).toBeCloseTo(0, 10);
          expect(h.length()).toBeCloseTo(1, 10);
          expect(h.x * -side).toBeCloseTo(-1 / 3, 10);
          for (const other of hs.slice(i + 1)) {
            expect(h.dot(other)).toBeCloseTo(-1 / 3, 10);
            expect(Math.abs(h.clone().cross(other).dot(axis))).toBeGreaterThan(
              0.7,
            );
          }
        }
      }
    }
  });

  it('乙烯六原子共面，乙炔四原子共线，切换到多重键后清除单键扭转', () => {
    const axis = new Vector3(1, 0, 0);
    for (const kind of ['ethene', 'ethyne'] as const) {
      const s = setup({ ...fresh(kind), twist: 85 });
      expect(s.twist).toBe(0);
      for (const side of sides) {
        for (const h of hydrogens(s, side)) {
          expect(h.length()).toBeCloseTo(1, 10);
          expect(h.z).toBeCloseTo(0, 10);
          const angle = MathUtils.radToDeg(
            h.angleTo(axis.clone().multiplyScalar(-side)),
          );
          expect(angle).toBeCloseTo(targets[kind].angle, 9);
          expect(h.clone().cross(axis).length()).toBeCloseTo(
            kind === 'ethene' ? Math.sqrt(3) / 2 : 0,
            10,
          );
        }
      }
    }
  });
});

describe('碳键搭建与纠错', () => {
  it('三种目标下逐一检查 144 种草图，独立核对左右碳，空间模型不放超额氢', () => {
    for (const kind of kinds) {
      for (const order of [1, 2, 3] as const) {
        const capacity = 4 - order;
        for (let left = 0; left <= 3; left++) {
          for (let right = 0; right <= 3; right++) {
            const row = { ...answer(kind), order, left, right, twist: 0 };
            const balanced = left === capacity && right === capacity;
            const matches = balanced && order === targets[kind].order;
            expect(inspect(row)).toMatchObject({
              left: left + order,
              right: right + order,
              balanced,
              matches,
            });
            expect(evaluate(row).correct).toBe(matches);
            expect(hydrogens(row, -1)).toHaveLength(Math.min(left, capacity));
            expect(hydrogens(row, 1)).toHaveLength(Math.min(right, capacity));
            expect(fill(row)).toMatchObject({
              kind,
              order,
              left: capacity,
              right: capacity,
            });
            expect(setup(row)).toEqual({ kind, order, left, right, twist: 0 });
          }
        }
      }
    }
  });

  it('补氢按当前键级满足四价，能区分错分子和欠键草图', () => {
    const start = blank('ethene');
    expect(start).toMatchObject({ left: 0, right: 0, order: 1 });
    expect(evidence(start)).toContain('草图');
    const row = { ...answer('ethene'), ...fill(start) };
    expect(inspect(row)).toMatchObject({ balanced: true, matches: false });
    expect(evidence(row)).toContain('C₂H₆');
    expect(evaluate(row).feedback).toContain('乙烷');
    expect(evaluate(row).correct).toBe(false);
  });

  it('四氢不变时区分乙烯少一键、多一键和分配错误', () => {
    const ok = answer('ethene');
    const low = { ...ok, order: 1 as const };
    const high = { ...ok, order: 3 as const };
    const uneven = { ...ok, left: 1, right: 3 };
    expect(evaluate(low).feedback).toContain('少');
    expect(evaluate(high).feedback).toContain('多');
    expect(evaluate(uneven).feedback).toContain('分配');
    expect(verdict(uneven)).toContain('搭建');
    expect(compare(low, ok)).toContain('键级不同');
    expect(compare(uneven, ok)).toContain('分配不同');
  });

  it('独立核对投影误判和键角正负一度边界', () => {
    for (const kind of kinds) {
      const row = answer(kind);
      expect(evaluate({ ...row, angle: row.angle - 1 }).correct).toBe(true);
      expect(evaluate({ ...row, angle: row.angle - 1.01 }).angleOK).toBe(false);
      if (row.angle < 180) {
        expect(evaluate({ ...row, angle: row.angle + 1 }).correct).toBe(true);
        expect(evaluate({ ...row, angle: row.angle + 1.01 }).angleOK).toBe(
          false,
        );
      }
    }
    const edge = { ...answer('ethene'), shape: 'line' as const };
    expect(evaluate(edge)).toMatchObject({
      correct: false,
      shapeOK: false,
      matches: true,
      angleOK: true,
    });
    expect(evaluate(edge).feedback).toContain('投影');
    expect(evaluate({ ...edge, angle: 180 }).feedback).toContain('120°');
  });

  it('双组对照分清绕单键扭转、键级改变和观察角度造成的差别', () => {
    const row = answer('ethane');
    const eclipsed = { ...row, twist: 0 };
    expect(evaluate(eclipsed).correct).toBe(true);
    expect(evaluate(eclipsed).feedback).toContain('重合');
    expect(compare(row, eclipsed)).toContain('相对取向');
    expect(compare(row, answer('ethyne'))).toContain('少接一个氢');
    expect(compare(row, { ...row, shape: 'line' })).toContain('投影');
  });
});
