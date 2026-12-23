import type { Calorimeter, Change } from '../calorimeter/model';
import type { Trial } from '../workshop/lesson-log';

import { effectScope, nextTick, ref } from 'vue';

import { describe, expect, it } from 'vitest';

import { snap, target } from '../calorimeter/draw';
import {
  amounts,
  cups,
  end,
  engaged,
  expected,
  finish,
  firstTask,
  grade,
  masses,
  observe,
  operate,
  prepare,
  ready,
  tasks,
  trace,
  valid,
  verdict,
} from '../calorimeter/model';
import {
  calorimeterColumns,
  calorimeterContrast,
  calorimeterSummary,
  calorimeterView,
  pointRows,
} from '../calorimeter/record';
import { useCalorimeter } from '../calorimeter/use-calorimeter';
import { topics } from '../course/catalog';
import { seriesFor } from '../course/plot/data';
import { initialInquiry } from '../workshop/inquiry';
import {
  entryColumns,
  entryData,
  experimentTable,
} from '../workshop/lesson-log';
import { lessonReport } from '../workshop/lesson-report';

const reaction = prepare(1);
const cold = { ...prepare(0), sample: 1 };
const specific = prepare(2);
const at = (s: Calorimeter, value: number) =>
  operate(s, { kind: 'tick', value });
const mark = (s: Calorimeter, value: number) =>
  operate(at(s, value), { kind: 'mark', value });
const switchAt = (s: Calorimeter, n: number, kind: Change, value = 1) =>
  operate(at(s, n), { kind, value });
const open = switchAt(reaction, finish, 'lid');
const late = mark(open, end);
const wrong = mark(switchAt(cold, finish, 'probe'), 20);
const check = (s: Calorimeter, first: number, second: number, third: number) =>
  verdict(grade(s, { first, second, third }));

describe('双杯量热实操', () => {
  it('三课分别进入溶解、反应、比热任务，参照杯和原课公式相符', () => {
    expect(
      ['heatmix', 'enthalpy', 'thermal', 'thermalrod'].map(firstTask),
    ).toEqual([0, 1, 2, undefined]);
    const m = observe(reaction, finish);
    expect(m.reference).toBe(25);
    expect(m.liquid).toBe(m.reference);
    expect(m.stored / 1000).toBeCloseTo(topics.enthalpy?.read(5, 100) ?? 0, 10);
    expect(observe(specific, finish).reference - 20).toBe(
      topics.thermal?.read(2100, 100),
    );
    expect(observe(cold, finish).reference).toBe(20);
    expect(observe(prepare(0), finish).liquid).toBe(25);
    expect(observe(cold, finish).liquid).toBe(15);
    expect(expected(mark({ ...cold, sample: 2 }, finish))).toEqual({
      first: 20,
      second: 0,
      third: 2,
    });
  });
  it('延迟读数时的损失按时间衰减，盖回杯盖保留此前损失', () => {
    expect(observe(late, finish).loss).toBe(0);
    expect(observe(late).liquid).toBeCloseTo(20 + 5 / Math.E, 10);
    expect(observe(late).loss).toBeCloseTo(2100 * (1 - 1 / Math.E), 9);
    expect(check(late, 1.84, 0.77, 3)).toBe('核对正确');
    expect(check(late, 5, 2.1, 0)).toContain('标记时刻');
    expect(check(late, 1.84, 772.8, 3)).toContain('kJ');
    const closed = mark(switchAt(open, 20, 'lid', 0), end);
    expect(observe(closed).liquid).toBeCloseTo(20 + 5 * Math.exp(-0.2), 10);
    expect(observe(closed).loss).toBeCloseTo(observe(open, 20).loss, 10);
    expect(expected(closed).third).toBe(3);
    expect(expected(operate(late, { kind: 'mark', value: finish }))).toEqual({
      first: 5,
      second: 2.1,
      third: 0,
    });
  });
  it('开盖供热与供热后散热分段计算，冷样品由环境吸热', () => {
    const warm = mark(switchAt(reaction, 0, 'lid'), finish);
    expect(observe(warm).liquid).toBeCloseTo(
      20 + 25 * (1 - Math.exp(-0.2)),
      10,
    );
    const cool = mark(switchAt(cold, 0, 'lid'), finish);
    expect(observe(cool).liquid).toBeCloseTo(40 - observe(warm).liquid, 10);
    expect(observe(cool).loss).toBeLessThan(0);
    expect(check(cool, 15.47, -4.53, 1)).toBe('核对正确');
    expect(check(cool, 15.47, 4.53, 1)).toContain('负数');
  });
  it('杯体分热、提前读数与复合偏差分开核对，兼容显示值和未舍入值', () => {
    const cup = { ...reaction, capacity: 105 };
    expect(observe(cup, finish).cup).toBeCloseTo(420);
    expect(check(mark(cup, finish), 4, 1.68, 4)).toBe('核对正确');
    expect(check(mark(reaction, 5), 2.5, 1.05, 1)).toBe('核对正确');
    expect(expected(mark(cup, 5)).third).toBe(5);
    expect(expected(mark(switchAt(cup, 4, 'lid'), finish)).third).toBe(5);
    const heavy = mark({ ...reaction, mass: 250, capacity: 42 }, finish);
    const rounded = (n: number) => Number(n.toFixed(2));
    const delta = observe(heavy).sensor - 20;
    for (const d of [rounded(delta), delta]) {
      expect(check(heavy, rounded(delta), rounded(1.05 * d), 4)).toBe(
        '核对正确',
      );
    }
  });
  it('所有质量和杯体组合在开闭交替时守恒，拔探头不改变杯内能量', () => {
    for (const mass of masses) {
      for (const capacity of cups) {
        const a = switchAt(
          switchAt({ ...reaction, mass, capacity }, 2, 'lid'),
          18,
          'lid',
          0,
        );
        const b = switchAt(a, 19, 'probe');
        const values = trace(b, end);
        expect(values).toHaveLength(end + 1);
        for (const m of values) {
          expect(m.stored + m.cup + m.loss).toBeCloseTo(m.input, 8);
          expect(m.liquid).toBeLessThanOrEqual(m.reference + 1e-9);
        }
        expect(observe(b, end).liquid).toBe(observe(a, end).liquid);
      }
    }
  });
  it('离液读数向室温回归，放回时保留突变前的示数和先前的测温历史', () => {
    expect(observe(wrong).sensor).toBeCloseTo(20 - 5 * Math.exp(-20 / 12), 10);
    expect(check(wrong, 19.06, -0.94, 1)).toContain('空气');
    expect(check(wrong, 19.06, -0.94, 3)).toBe('核对正确');
    const back = switchAt(wrong, 20, 'probe', 0);
    expect(observe(back).before).toBe(observe(wrong).sensor);
    expect(observe(back).sensor).toBe(15);
    expect(observe(back, 19).lifted).toBe(true);
    expect(ready(back)).toBe(false);
    expect(check(mark(back, 20), 15, -5, 1)).toBe('核对正确');
    expect(calorimeterSummary([{ calorimeter: wrong }])).toContain(
      '离液读数 1 次',
    );
  });
  it('同温升未必同比热，质量不等、开盖散热或探头离液均需重做', () => {
    const heavy = mark({ ...specific, mass: 200 }, finish);
    expect(check(heavy, 5, 5, 0)).toContain('核对质量');
    expect(check(heavy, 5, 5, 3)).toBe('核对正确');
    const repair = operate(heavy, { kind: 'repair' });
    expect(repair).toEqual(specific);
    expect(check(mark(repair, finish), 5, 10, 1)).toBe('核对正确');
    expect(check(mark({ ...repair, liquid: 0 }, finish), 5, 5, 0)).toBe(
      '核对正确',
    );
    for (const amount of amounts) {
      const b = { ...specific, amount };
      expect(observe(b, finish).liquid - 20).toBeCloseTo(amount / 210, 9);
      expect(expected(mark(switchAt(b, 0, 'lid'), finish)).third).toBe(3);
      expect(expected(mark(switchAt(b, 0, 'probe'), finish)).third).toBe(3);
    }
  });
  it('回看不改原记录，修改历史装置从当前位置分叉，保留更早的取点', () => {
    const s = grade(late, expected(late));
    expect(at(s, 3).seen).toBe(end);
    expect(ready(at(s, 3))).toBe(false);
    const branch = switchAt(s, 3, 'probe');
    expect(branch).toMatchObject({
      tick: 3,
      seen: 3,
      events: [{ kind: 'probe', tick: 3 }],
      answer: undefined,
      mark: undefined,
    });
    expect(s.events).toEqual([{ kind: 'lid', tick: 10 }]);
    expect(s.answer).toBeDefined();
    const early = mark(reaction, 5);
    const later = switchAt(grade(early, expected(early)), 8, 'lid');
    expect(later.answer).toEqual(expected(early));
    expect(switchAt(later, 8, 'lid', 0).events).toEqual([]);
    expect(engaged(operate(later, { kind: 'repeat' }), 'lid')).toBe(true);
    expect(operate(later, { kind: 'repair' })).toEqual(reaction);
  });
  it('鼠标只在已观察的曲线上取点，时间轴可快进，探头与杯盖不混淆', () => {
    expect(target(open, 593, 214)).toBe('mark');
    expect(target(open, 920, 214)).toBeUndefined();
    expect(target(open, 920, 440)).toBe('tick');
    expect(snap(open, 'tick', 1018, 440)).toBe(60);
    expect(snap(late, 'mark', 593, 202)).toBe(10);
    expect(target(open, 283, 178)).toBe('lid');
    expect(target(open, 345, 178)).toBe('probe');
    expect(snap(open, 'probe', 345, 103)).toBe(1);
    expect(snap(open, 'probe', 345, 271)).toBe(0);
    expect(target(late, 283, 178)).toBeUndefined();
  });
  it('拒绝非法任务、越界读数、错序或重复事件和无效历史作答', () => {
    expect(valid(grade(wrong, expected(wrong)))).toBe(true);
    for (const bad of [
      { ...late, task: 3 },
      { ...late, seen: 61 },
      { ...late, tick: -1 },
      { ...late, mass: 33 },
      { ...late, mark: 0 },
      { ...cold, capacity: 42 },
      { ...late, liquid: 1 },
      { ...late, events: [...late.events, ...late.events] },
      {
        ...late,
        events: [{ kind: 'probe' as const, tick: 22 }, ...late.events],
      },
      { ...late, events: [{ kind: 'lid' as const, tick: 60 }] },
      { ...late, answer: { first: NaN, second: 3, third: 0 } },
      { ...late, answer: { first: 2, second: 3, third: 6 } },
    ]) {
      expect(valid(bad)).toBe(false);
    }
    expect(operate(open, { kind: 'mark', value: 11 })).toBe(open);
    expect(grade(open, expected(open))).toBe(open);
    expect(operate(open, { kind: 'mass', value: 60 })).toBe(open);
    expect(operate(late, { kind: 'step' })).toBe(late);
  });
  it('双组按共同时间裁切，无后续答案或操作泄漏，追问区分控制变量', () => {
    const a = grade(late, expected(late));
    const b = mark(reaction, end);
    expect(calorimeterView(a, 5)?.state).toEqual(at(reaction, 5));
    expect(calorimeterView(a, 10)?.data.slice(1, 3)).toEqual([
      '25.00 ℃',
      '25.00 ℃',
    ]);
    expect(calorimeterView(a, 60)?.data[2]).toBe('21.84 ℃');
    expect(calorimeterView(a, 61)).toBeUndefined();
    expect(calorimeterContrast(a, b, 9)).not.toContain('盖回');
    expect(calorimeterContrast(a, b, 10)).toContain('盖回');
    expect(calorimeterContrast(a, { ...b, mass: 200 }, 12)).toContain('多项');
    expect(calorimeterContrast(a, wrong, 11)).toBe('');
    expect(calorimeterContrast(a, open, 11)).toBe('');
  });
  it('刷新后保存上一组测量与作答，新组从教师设定的装置状态开始', async () => {
    const scope = effectScope();
    try {
      const q = ref('原问题');
      const desk = scope.run(() => useCalorimeter('enthalpy', q));
      desk?.choose(1);
      desk?.act({ kind: 'capacity', value: 105 });
      desk?.remember();
      desk?.act({ kind: 'tick', value: finish });
      desk?.act({ kind: 'mark', value: finish });
      desk?.check({ first: 4, second: 1.68, third: 4 });
      await nextTick();
      const copy = scope.run(() => useCalorimeter('enthalpy', q));
      expect(copy?.state.value?.answer).toEqual({
        first: 4,
        second: 1.68,
        third: 4,
      });
      copy?.reset();
      expect(copy?.state.value).toEqual({ ...reaction, capacity: 105 });
      copy?.restore();
      await nextTick();
      expect(q.value).toBe('原问题');
    } finally {
      scope.stop();
    }
  });
  it('混合记录导出包含每两秒读数、错误判断与学生原话，原课图表不混入实操', () => {
    const a = {
      group: '第一组',
      question: tasks[1][1],
      prediction: '开盖不影响测温',
      thought: '温度降低了',
      note: '为什么',
      inquiry: initialInquiry('enthalpy'),
      calorimeter: grade(late, { first: 1.84, second: 0.77, third: 0 }),
    } as Trial;
    const b = mark(reaction, end);
    const rows = [
      a,
      { ...a, calorimeter: grade(b, expected(b)) },
      { ...a, calorimeter: undefined },
    ];
    expect(entryColumns(a, [])).toEqual(calorimeterColumns);
    expect(entryData(a)[2]).toContain('估值相符');
    expect(calorimeterSummary(rows)).toContain('核对正确 1 / 2 份');
    expect(pointRows(late)[60]?.slice(0, 5)).toEqual([
      '120 s',
      '25.00',
      '21.84',
      '开盖 · 探头浸入',
      '标记',
    ]);
    expect(seriesFor(rows)[0]?.points).toHaveLength(1);
    const csv = experimentTable(rows, false);
    const html = lessonReport('量热', calorimeterColumns, [], rows, []);
    expect(
      new Set(csv.split('\r\n').map((row) => row.split('","').length)).size,
    ).toBe(1);
    for (const doc of [csv, html]) {
      expect(doc).toContain('乙液温 / ℃');
      expect(doc).toContain('温度降低了');
      expect(doc).toContain('0.77 kJ');
      expect(doc).toContain('21.84');
      expect(doc).toContain('先前散失');
    }
  });
});
