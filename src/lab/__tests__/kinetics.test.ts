import type { Kinetics } from '../kinetics/model';
import type { Trial } from '../workshop/lesson-log';

import { effectScope, nextTick, ref } from 'vue';

import { describe, expect, it } from 'vitest';

import { topics } from '../course/catalog';
import { seriesFor } from '../course/plot/data';
import { snap, target } from '../kinetics/draw';
import {
  actual,
  analysis,
  coefficients,
  constants,
  doses,
  end,
  expected,
  factors,
  firstTask,
  grade,
  leaking,
  lives,
  multiple,
  operate,
  plateau,
  prepare,
  reading,
  ready,
  recent,
  sample,
  shifts,
  stamp,
  tasks,
  temp,
  temperatures,
  time,
  valid,
  verdict,
} from '../kinetics/model';
import {
  kineticsColumns,
  kineticsContrast,
  kineticsSummary,
  kineticsView,
  pointRows,
} from '../kinetics/record';
import { useKinetics } from '../kinetics/use-kinetics';
import { initialInquiry } from '../workshop/inquiry';
import {
  entryColumns,
  entryData,
  experimentTable,
} from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

const gas = prepare(0);
const bath = prepare(1);
const concentration = prepare(2);
const decay = prepare(3);
const at = (s: Kinetics, value: number) => operate(s, { kind: 'tick', value });
const toggle = (s: Kinetics) => operate(s, { kind: 'connection' });
const repair = (s: Kinetics) => operate(s, { kind: 'repair' });
const check = (s: Kinetics, first: number, second: number, third: number) =>
  verdict(grade(s, { first, second, third }));
const leaky = toggle(gas);
const sealed = toggle(at(leaky, 5));
const completed = at(sealed, end);
const late = at(operate(concentration, { kind: 'shift', value: 2 }), 12);
describe('反应速率双瓶实操', () => {
  it('四课入口沿用原课模型，分清秒、分钟和读数单位', () => {
    expect(
      ['catalyst', 'ratetemp', 'rate', 'halflife', 'rust'].map(firstTask),
    ).toEqual([0, 1, 2, 3, undefined]);
    expect([gas, bath, concentration, decay].map((s) => stamp(s, end))).toEqual(
      ['120 s', '120 s', '30 s', '60 min'],
    );
    expect(reading(gas, 20).b).toBe(topics.catalyst?.read(40, 2));
    expect(multiple(bath, 0)).toBe(topics.ratetemp?.read(30, 2));
    expect(reading(concentration, 10).b).toBe(topics.rate?.read(5, 0.1));
    expect(reading(decay, 10).b).toBe(topics.halflife?.read(10, 10));
  });
  it('只漏掉接头松动时段一半的产气，接好后继续累计，校正用新样品', () => {
    const a = reading(sealed);
    const b = reading(completed);
    expect(a.lost).toBeCloseTo(30 * (1 - Math.exp(-2 / 3)), 10);
    expect(a.b).toBeCloseTo(a.lost, 10);
    expect(b.lost).toBe(a.lost);
    expect(b.made).toBeCloseTo(59.98, 2);
    expect(b.b).toBeCloseTo(45.38, 2);
    expect(leaking(sealed)).toBe(false);
    expect(check(completed, 58.9, 45.4, 1)).toContain('仍然缺失');
    expect(check(completed, 58.9, 45.4, 2)).toBe('核对正确');
    expect(operate(leaky, { kind: 'repeat' }).events).toEqual([0]);
    expect(repair(completed)).toEqual(gas);
    expect(repair(leaky)).toEqual(gas);
  });
  it('多次改接头满足生成量守恒，倒回修改只清掉当前时刻之后的旧记录', () => {
    const run = at(toggle(at(toggle(at(sealed, 8)), 14)), end);
    expect(run.events).toEqual([0, 5, 8, 14]);
    const r = reading(run);
    expect(r.lost).toBeCloseTo(
      reading(sealed).lost + (reading(gas, 14).b - reading(gas, 8).b) / 2,
      10,
    );
    expect(r.b + r.lost).toBeCloseTo(r.made, 10);
    expect(toggle(run)).toBe(run);
    expect(at(run, 2).seen).toBe(end);
    const branch = toggle(at(run, 3));
    expect(branch.events).toEqual([0, 3]);
    expect(branch.seen).toBe(3);
    expect(toggle(branch).events).toEqual([0]);
    expect(pointRows(branch)).toHaveLength(4);
  });
  it('催化倍数改变初速，样品用量影响总量，按表中两管近十秒的增量判定平台', () => {
    for (const factor of factors) {
      for (const dose of doses) {
        const s = at({ ...gas, factor, dose }, end);
        expect(valid(s)).toBe(true);
        expect(reading(s).b).toBeCloseTo(
          60 * dose * (1 - Math.exp(-4 * factor)),
          10,
        );
        if (dose !== 1) {
          expect(plateau(s)).toBe(3);
        } else if (factor === 1) {
          expect(plateau(s)).toBe(4);
        } else {
          expect(plateau(s)).toBe(1);
        }
      }
    }
    expect(recent(at(gas, end))).toEqual({ a: 0.4, b: 0 });
    expect(check(at(gas, 5), 17, 29.2, 0)).toBe('核对正确');
    expect(check(at(gas, end), 58.9, 60, 1)).toBe('核对正确');
    expect(plateau(at({ ...leaky, dose: 1.5 }, 2))).toBe(2);
  });
  it('未恒温时对温度系数随时间积分，升降温均连续，达到目标后仍保留此前的差异', () => {
    for (const temperature of temperatures) {
      for (const coefficient of coefficients) {
        const steady = { ...bath, temperature, coefficient };
        const warming = operate(steady, { kind: 'steady' });
        const target = coefficient ** ((temperature - 20) / 10);
        expect(temp(warming, 0)).toBe(20);
        expect(temp(warming, 10)).toBe((20 + temperature) / 2);
        expect(temp(warming, 25)).toBe(temperature);
        expect(multiple(steady, 0)).toBeCloseTo(target, 10);
        expect(multiple(warming, 0)).toBe(1);
        const ramp = target === 1 ? 20 : (20 * (target - 1)) / Math.log(target);
        expect(reading(warming, 15).b).toBeCloseTo(
          60 * (1 - Math.exp(-(ramp + 10 * target) / 30)),
          10,
        );
        expect(repair(warming)).toEqual(steady);
      }
    }
    expect(check(at({ ...bath, steady: false }, 10), 20, 1, 1)).toBe(
      '核对正确',
    );
    expect(check(at({ ...bath, temperature: 10 }, 10), 10, 0.5, 0)).toBe(
      '核对正确',
    );
    expect(check(at({ ...bath, temperature: 20 }, 10), 20, 1, 2)).toBe(
      '核对正确',
    );
  });
  it('取样偏移同时影响浓度和时间差，能识别把实测值除以计划时长的错误', () => {
    expect(ready(at({ ...concentration, shift: 2 }, 10))).toBe(false);
    expect(ready(late)).toBe(true);
    expect(check(late, 0.5488, 0.0902, 2)).toContain('计划时长');
    expect(check(late, 0.5488, 0.0752, 2)).toBe('核对正确');
    expect(analysis(late)).toContain('0.0902');
    expect(check({ ...late, shift: -2 }, 0.6703, 0.0824, 1)).toBe('核对正确');
    expect(pointRows(late)[12]?.[4]).toBe('实际取样');
    for (const shift of shifts) {
      for (const constant of constants) {
        const s = operate(
          { ...concentration, p: 56, q: 60, constant, seen: end, tick: end },
          { kind: 'shift', value: shift },
        );
        expect(valid(s)).toBe(true);
        expect(actual(s)).toBeLessThanOrEqual(end);
        const m = sample(s);
        expect(m.delta).toBeGreaterThan(0);
        expect(m.finish).toBeCloseTo(
          Math.exp(-constant * time(s, actual(s))),
          10,
        );
        expect(m.average).toBeCloseTo((m.start - m.finish) / m.delta);
        const fromTable =
          (Number(m.start.toFixed(4)) - Number(m.finish.toFixed(4))) / m.delta;
        expect(
          check(
            s,
            Number(m.finish.toFixed(4)),
            Number(fromTable.toFixed(4)),
            expected(s).third,
          ),
        ).toBe('核对正确');
      }
    }
  });
  it('连续减半需要实际选对两个点，更换样品会清空旧答案和读数', () => {
    expect(check(at(decay, 20), 10, 25, 0)).toContain('拖动');
    for (const life of lives) {
      const s = at({ ...decay, life, p: life, q: life * 2 }, end);
      expect(reading(s, s.p).b).toBe(50);
      expect(reading(s, s.q).b).toBe(25);
      expect(check(s, life, 25, 0)).toBe('核对正确');
    }
    const solved = grade(at({ ...decay, p: 10, q: 20 }, end), {
      first: 10,
      second: 25,
      third: 0,
    });
    expect(operate(solved, { kind: 'life', value: 15 })).toMatchObject({
      tick: 0,
      seen: 0,
      answer: undefined,
    });
    expect(operate(solved, { kind: 'p', value: 21 }).p).toBeLessThan(20);
  });
  it('拒绝无效旧记录、越界时刻、未观察时作答和跨任务操作', () => {
    expect(valid({ ...gas, events: [1, 0] })).toBe(false);
    expect(valid({ ...completed, events: [4, 4] })).toBe(false);
    expect(valid({ ...gas, seen: 3, tick: 4 })).toBe(false);
    expect(valid({ ...decay, shift: 2 })).toBe(false);
    expect(valid({ ...gas, events: [0], dose: -1 })).toBe(false);
    expect(
      valid({ ...late, answer: { first: NaN, second: 0.1, third: 2 } }),
    ).toBe(false);
    expect(
      valid({ ...completed, answer: { first: 1, second: 2, third: 9 } }),
    ).toBe(false);
    expect(grade(gas, expected(gas))).toBe(gas);
    expect(operate(gas, { kind: 'life', value: 5 })).toBe(gas);
    expect(toggle(decay)).toBe(decay);
    expect(at(gas, 61)).toBe(gas);
  });
  it('画布取点和改接头在边界可用，双组追帧不提前透露后续接法与学生作答', () => {
    expect(target(gas, 677, 83)).toBe('connection');
    expect(target(completed, 677, 83)).toBeUndefined();
    expect(target(decay, 157.5, 242)).toBe('p');
    expect(target(decay, 312.5, 242)).toBe('q');
    expect(target(decay, 312.5, 300)).toBe('tick');
    for (let n = 0; n <= end; n++) {
      expect(snap(80 + n * 15.5)).toBe(n);
    }
    const view = kineticsView(grade(completed, expected(completed)), 3);
    expect(view?.state).toMatchObject({
      events: [0],
      tick: 3,
      seen: 3,
      answer: undefined,
    });
    expect(kineticsView(sealed, 6)).toBeUndefined();
    expect(kineticsContrast(completed, at(gas, 20), 10)).toContain('逸出');
    expect(kineticsContrast(completed, at(gas, 20), 21)).toBe('');
    expect(kineticsContrast(late, completed, 1)).toBe('');
    expect(kineticsContrast(late, { ...late, shift: 0 }, 10)).toContain(
      '实际取样',
    );
  });
  it('刷新恢复学生核对，下一组沿用实验起点，返回原课还原问题', async () => {
    const scope = effectScope();
    try {
      const question = ref('原来的问题');
      const desk = scope.run(() => useKinetics('catalyst', question));
      desk?.choose(0);
      desk?.remember();
      desk?.act({ kind: 'connection' });
      desk?.act({ kind: 'tick', value: 5 });
      desk?.act({ kind: 'connection' });
      desk?.act({ kind: 'tick', value: end });
      desk?.check({ first: 58.9, second: 45.4, third: 2 });
      await nextTick();
      const restored = scope.run(() => useKinetics('catalyst', question));
      expect(restored?.state.value).toMatchObject({
        events: [0, 5],
        answer: { second: 45.4 },
      });
      restored?.reset();
      expect(restored?.state.value).toEqual(gas);
      restored?.choose(1);
      expect(restored?.start.value).toBeUndefined();
      restored?.restore();
      await nextTick();
      expect(question.value).toBe('原来的问题');
    } finally {
      scope.stop();
    }
  });
  it('混合导出与报告记录完整操作和作答，排除原主题图表误收实操数据', () => {
    const a = {
      group: '一组',
      question: tasks[0][1],
      prediction: '逸出气体能恢复吗',
      thought: '重做对照',
      note: '观察平台',
      inquiry: initialInquiry('catalyst'),
      kinetics: grade(completed, expected(completed)),
    } as Trial;
    const rows = [
      a,
      {
        ...a,
        kinetics: grade(late, { first: 0.5488, second: 0.0902, third: 2 }),
      },
      { ...a, kinetics: undefined },
    ];
    expect(entryColumns(a, [])).toEqual(kineticsColumns);
    expect(entryData(a)[2]).toContain('曾经漏气');
    expect(kineticsSummary(rows)).toContain('核对正确 1 / 2 份');
    expect(seriesFor(rows)[0]?.points).toHaveLength(1);
    const csv = experimentTable(rows, false);
    const html = lessonReport('速率', kineticsColumns, [], rows, []);
    expect(
      new Set(csv.split('\r\n').map((row) => row.split('","').length)).size,
    ).toBe(1);
    for (const doc of [csv, html]) {
      expect(doc).toContain('逸出 14.6 mL');
      expect(doc).toContain('接头松动');
      expect(doc).toContain('0.0902');
      expect(doc).toContain('实际取样');
    }
  });
});
