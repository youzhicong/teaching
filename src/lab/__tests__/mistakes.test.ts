import type { Trial } from '../workshop/lesson-log';

import { describe, expect, it } from 'vitest';

import sql from '../../../backend/script/sql/teaching_topics.sql?raw';
import { reading } from '../mistakes/case';
import { examples, lookup, mistakeData } from '../mistakes/catalog';
import { entryData, experimentTable } from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

describe('物理化学错因对照', () => {
  it('每节物理化学均有可区分的情境，其他学科不显示入口', () => {
    const scenes = [...sql.matchAll(/'([a-z]+)','(?:物理|化学)'/g)].map(
      (m) => m[1],
    );
    scenes.push('water', 'methane', 'lever', 'pendulum');
    expect(scenes.length).toBe(152);
    expect(Object.keys(examples).sort()).toEqual(scenes.sort());
  });
  it('所有情境都能重现原结果、偏差和改正结果', () => {
    for (const [scene, items] of Object.entries(examples)) {
      expect(items.length).toBeGreaterThan(0);
      expect(new Set(items.map((item) => item.title)).size).toBe(items.length);
      for (const [index, item] of items.entries()) {
        const demo = { scene, index, phase: 'error' } as const;
        expect(lookup(demo)).toBe(item);
        expect(
          item.why && item.fix && item.observed && item.correct,
          scene,
        ).toBeTruthy();
        expect.soft(item.observed, scene).not.toEqual(item.correct);
        expect(mistakeData(demo)[2]).toBe(item.observed);
        expect(mistakeData({ ...demo, phase: 'fixed' })[2]).toBe(item.correct);
        if (!item.change) {
          expect(item.illustration).toBeTruthy();
          continue;
        }
        const { axis, topic, target } = item.change;
        const [, , min, max] = topic[axis];
        expect(target, scene).toBeGreaterThanOrEqual(min);
        expect(target, scene).toBeLessThanOrEqual(max);
        for (let n = 0; n <= 100; n++) {
          const { x, y, value } = reading(item.change, n / 100);
          expect(Number.isFinite(value), scene).toBe(true);
          if (axis === 'x') {
            expect(y).toBe(topic.y[4]);
          } else {
            expect(x).toBe(topic.x[4]);
          }
          if (n === 100) {
            expect.soft(axis === 'x' ? x : y, scene).toBeCloseTo(target, 6);
          }
        }
      }
    }
  });
  it('报告与表格保留错因和改正方式，导出时不会按正常实验标注列', () => {
    const trial = {
      demo: { scene: 'filter', index: 0, phase: 'error' },
      inquiry: { scene: 'filter' },
      prediction: '滤纸不能拦住泥沙',
      question: '观察滤液',
      thought: '有泥沙',
      group: '甲组',
      note: '记录颜色',
    } as Trial;
    const item = lookup(trial.demo);
    const csv = experimentTable([trial], false);
    const html = lessonReport(
      '过滤',
      ['甲', '乙', '丙', '丁'],
      [],
      [trial],
      [],
    );
    expect(entryData(trial)[2]).toBe(item?.observed);
    for (const value of ['滤纸破损', '实际现象', item?.fix, item?.why]) {
      expect(html).toContain(value);
      expect(csv).toContain(value);
    }
  });
});
