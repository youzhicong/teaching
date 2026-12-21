import * as T from 'three';
import { describe, expect, it } from 'vitest';

import { release } from '../geometry';
import { humanities } from '../humanities';
import { activities, period } from '../lessons';
import { science } from '../science';

describe('初高中课例', () => {
  for (const [key, activity] of Object.entries(activities)) {
    it(key + ' 的滑块边界、场景和自测有效', () => {
      expect(activity.choices[activity.correct]).toBeTruthy();
      for (const v of [activity.min, activity.initial, activity.max]) {
        expect(activity.value(v)).toBeTruthy();
        expect(activity.result(v)).toBeTruthy();
        expect(activity.explain(v)).toBeTruthy();
        const model = new T.Group();
        const animate = science(key, model, v);
        humanities(key, model, v);
        animate?.(0.5);
        const bounds = new T.Box3().setFromObject(model);
        expect(bounds.isEmpty()).toBe(false);
        expect(
          [...bounds.min.toArray(), ...bounds.max.toArray()].every(
            Number.isFinite,
          ),
        ).toBe(true);
        release(model);
      }
    });
  }
  it('摆长变为四倍时，周期变为两倍', () => {
    expect(period(1)).toBeCloseTo(2 * period(0.25), 8);
  });
  it('水分子在不同拆分比例下保持约 104.5° 键角', () => {
    for (const v of [0, 50, 100]) {
      const model = new T.Group();
      science('water', model, v);
      const [oxygen, h1, h2] = model.children.filter(
        (item) =>
          item instanceof T.Mesh && item.geometry instanceof T.SphereGeometry,
      );
      if (!oxygen || !h1 || !h2) {
        throw new Error('水分子结构不完整');
      }
      const a = h1.position.clone().sub(oxygen.position);
      const b = h2.position.clone().sub(oxygen.position);
      expect(T.MathUtils.radToDeg(a.angleTo(b))).toBeCloseTo(104.5, 5);
      release(model);
    }
  });
});
