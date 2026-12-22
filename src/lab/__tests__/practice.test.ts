import type { Mistake, Settings } from '../mistakes/case';
import type { Trial } from '../workshop/lesson-log';

import { describe, expect, it } from 'vitest';

import { examples } from '../mistakes/catalog';
import {
  circuit,
  diagnose,
  meterType,
  optics,
  solution,
} from '../mistakes/diagnosis';
import { startAttempt, taskFor } from '../mistakes/tasks';
import { entryData, experimentTable } from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

function repaired(ex: Mistake): Settings {
  switch (taskFor(ex).kind) {
    case 'bench':
      return [0, 0, 0];
    case 'circuit':
      return [1, 1, 1];
    case 'filter':
      return [0, 5, 0];
    case 'lens':
      return [30, 15, 0];
    case 'meniscus':
      return [0, 30, 0];
    case 'meter':
      return [Number(meterType(ex) === 'V'), 0, 1];
    case 'quantity': {
      if (!ex.change) {
        throw new Error(ex.scene);
      }
      return [ex.change.topic[ex.change.axis][4], 0, 0];
    }
    case 'titration':
      return [20, 0, 0];
  }
}

describe('理化动手排错', () => {
  it('每个错误都能诊断并在可操作范围内修复', () => {
    const all = Object.values(examples).flat();
    expect(all).toHaveLength(207);
    for (const ex of all) {
      const key = ex.scene + ex.title;
      const task = taskFor(ex);
      const wrong = startAttempt(task).values;
      const right = repaired(ex);
      expect.soft(diagnose(ex, task, wrong).pass, key).toBe(false);
      expect.soft(diagnose(ex, task, right).pass, key).toBe(true);
      for (const [i, { axis }] of task.fields.entries()) {
        const [, , min, max, , step = 1] = axis;
        for (const row of [wrong, right]) {
          const x = row[i] ?? Number.NaN;
          expect.soft(x, key).toBeGreaterThanOrEqual(min);
          expect.soft(x, key).toBeLessThanOrEqual(max);
          const steps = (x - min) / step;
          expect.soft(steps, key).toBeCloseTo(Math.round(steps), 6);
        }
        for (const value of [min, max]) {
          const state: Settings = [...right];
          state[i] = value;
          expect
            .soft(JSON.stringify(diagnose(ex, task, state)), key)
            .not.toMatch(/NaN|Infinity|undefined/);
        }
      }
    }
  });
  it('焦内、焦点和焦外分开判断，允许多组清晰像', () => {
    expect(optics([8, 15, 0]).image).toBeNull();
    expect(optics([10, 40, 0]).image).toBeNull();
    expect(optics([20, 20, 0]).focused).toBe(true);
    expect(optics([30, 15, 0]).focused).toBe(true);
    expect(optics([30, 15.5, 0]).focused).toBe(false);
    expect(optics([15, 30, 0]).focused).toBe(true);
    expect(optics([12, 40, 0]).image).toBe(60);
  });
  it('酸碱等量、酚酞变色和滴定管读数分别判断', () => {
    expect(solution([20.3, 1, 0])).toEqual({ actual: 20, ph: 7, tint: 0 });
    expect(solution([20.05, 0, 0]).tint).toBeGreaterThan(0);
    expect(solution([19.95, 0, 0]).tint).toBe(0);
    expect(solution([19.5, 0, 0]).ph).toBeCloseTo(2.9, 2);
    expect(solution([20.5, 0, 0]).ph).toBeCloseTo(11.09, 2);
    const ex = examples.titration?.[2];
    if (!ex) {
      throw new Error('缺少滴定课例');
    }
    expect(diagnose(ex, taskFor(ex), [20.3, 1, 0]).pass).toBe(false);
  });
  it('串并联三处接点所有组合分别控制两灯', () => {
    for (const ex of examples.fault ?? []) {
      if (taskFor(ex).kind !== 'circuit') {
        continue;
      }
      for (const n of [0, 1, 2, 3, 4, 5, 6, 7]) {
        const a = n & 1;
        const b = (n >> 1) & 1;
        const c = (n >> 2) & 1;
        const state: Settings = [a, b, c];
        const result = circuit(ex, state);
        expect(result.first).toBe(
          !!(a && b && (ex.illustration === 'parallel' || c)),
        );
        expect(result.second).toBe(
          !!(a && c && (ex.illustration === 'parallel' || b)),
        );
        expect(diagnose(ex, taskFor(ex), state).pass).toBe(n === 7);
      }
    }
  });
  it('同时存在两处过滤错误，修好一处不能通过，表格和报告随实际操作更新', () => {
    const ex = examples.filter?.[0];
    if (!ex) {
      throw new Error('缺少过滤课例');
    }
    const trial = (values: Settings) =>
      ({
        group: '一组',
        question: '两处都要调整吗？',
        prediction: '有泥沙',
        thought: '观察滤液',
        note: '',
        inquiry: { scene: 'filter' },
        demo: {
          scene: 'filter',
          index: 0,
          phase: 'before',
          attempt: { values, checks: 2, checked: true },
        },
      }) as Trial;
    const rows = [
      trial([1, 9, 0]),
      trial([0, 8, 0]),
      trial([1, 7, 0]),
      trial([0, 7, 0]),
    ];
    const data = rows.map(entryData);
    expect(data.map((row) => row[2])).toEqual([
      '滤液浑浊',
      '滤液浑浊',
      '滤液浑浊',
      '滤液澄清',
    ]);
    for (const text of [
      experimentTable(rows, false),
      lessonReport('排错', [], [], rows, []),
    ]) {
      expect(text).toContain('第 2 次核对');
      expect(text).toContain('两处都需要检查');
      expect(text).toContain('滤纸 完整');
      expect(text).toContain('待改进');
      expect(text).toContain('已通过');
    }
  });
});
