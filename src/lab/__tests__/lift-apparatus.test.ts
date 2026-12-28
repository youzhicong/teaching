import { Box3, Group } from 'three';
import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import { courseModel } from '../course/model';
import { release } from '../geometry';

function scene(id: string, a: number, b: number) {
  const topic = topics[id];
  if (!topic) {
    throw new Error('缺少课例 ' + id);
  }
  const group = new Group();
  courseModel(topic, group, a, b);
  return group;
}

describe('原课中的升降机三维秤', () => {
  it.each([
    [-9.8, 50],
    [-2, 50],
    [0, 50],
    [2, 50],
    [5, 80],
    [-9.6, 10],
  ])('加速度 %s m/s²、质量 %s kg 时，秤盘、读数和力箭头一致', (a, mass) => {
    const g = scene('weight', a, mass);
    try {
      const load = mass * (9.8 + a);
      const get = (name: string) => {
        const obj = g.getObjectByName(name);
        if (!obj) {
          throw new Error('缺少器件 ' + name);
        }
        return obj;
      };
      // 秤盘和砝码的接触面随压缩量下移，完全失重时仍可恰好接触。
      const top = get('秤盘').position.y + 0.09;
      expect(top).toBeCloseTo(-1.13 - (0.44 * load) / 1200, 7);
      expect(get('砝码底座').position.y - 0.09).toBeCloseTo(top, 7);
      const needle = get('秤指针').position;
      const angle = Math.PI * (1.2 - (1.4 * load) / 1200);
      expect(needle.x).toBeCloseTo(1.78 + 0.46 * Math.cos(angle), 6);
      expect(needle.y).toBeCloseTo(0.35 + 0.46 * Math.sin(angle), 6);
      const weight = new Box3().setFromObject(get('重力'));
      expect(0.08 - weight.min.y).toBeCloseTo((9.8 * mass) / 600, 6);
      if (load > 0) {
        const force = new Box3().setFromObject(get('支持力'));
        expect(force.max.y - 0.08).toBeCloseTo(load / 600, 6);
      } else {
        expect(g.getObjectByName('支持力')).toBeUndefined();
      }
    } finally {
      release(g);
    }
  });
  it.each(['hooke', 'shm'])('保留 %s 原有的悬挂弹簧模型', (id) => {
    const g = scene(id, 2, 5);
    try {
      expect(g.children.length).toBeGreaterThan(0);
      expect(g.getObjectByName('秤盘')).toBeUndefined();
    } finally {
      release(g);
    }
  });
});
