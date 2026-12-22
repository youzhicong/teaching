import type { Experiment } from '../workshop/experiment';

import { describe, expect, it } from 'vitest';

import {
  describeModel,
  measuredSection,
  moveModel,
} from '../workshop/observation';

const original: Experiment = {
  geometry: true,
  position: 0,
  direction: 'diagonal',
  slope: 42,
  length: 2,
  left: { count: 2, distance: 2 },
  right: { count: 1, distance: 3 },
  arrows: true,
  yaw: 0.32,
  pitch: 0.41,
  zoom: 1,
  split: true,
  sphere: false,
  labels: true,
  open: false,
};
describe('讲台与学生模型', () => {
  it('移动截面不会改动原题，旋转和缩放不会改变测量结果', () => {
    const model = moveModel(original, 65);
    expect(original.position).toBe(0);
    expect(original.split).toBe(true);
    expect(model.split).toBe(false);
    expect(describeModel(model).label).toBe('正三角形');
    expect(describeModel({ ...model, yaw: -1, pitch: 1, zoom: 0.75 })).toEqual(
      describeModel(model),
    );
  });
  it('横向斜率和棱长跟随题目，截面积按当前模型计算', () => {
    const oblique: Experiment = {
      ...original,
      direction: 'oblique',
      split: false,
      position: 20,
    };
    expect(describeModel(oblique).label).toBe('五边形');
    expect(measuredSection({ ...oblique, slope: 0 }).points.length).toBe(4);
    expect(measuredSection({ ...oblique, length: 4 }).area).toBeCloseTo(
      measuredSection(oblique).area * 4,
    );
  });
  it('移动右侧钩码不会改写已提交的模型', () => {
    const lever = { ...original, geometry: false };
    const submitted = moveModel(lever, 4);
    const hint = moveModel(submitted, 17);
    expect(describeModel(submitted).label).toBe('水平平衡');
    expect(describeModel(hint).label).toBe('右端下沉');
    expect(lever.right.distance).toBe(3);
    expect(hint.right.distance).toBe(6);
  });
});
